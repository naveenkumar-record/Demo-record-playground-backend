import { OrgProjectModel, getOrgProjectModel } from "../models/org-project.model";
import { WorkflowModel, getWorkflowModel } from "../models/workflow.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel } from "../models/member-user-access.model";
import { UserModel } from "../models/user.model";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";

// ── Role guard ────────────────────────────────────────────────────────────────

const resolveRole = async (userId: string, orgId: string) => {
  const owned = await MemberOrganizationModel.findOne({ userId, orgId });
  if (owned) return "owner";

  const access = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!access) throw new ApiError(HTTP_STATUS.FORBIDDEN, "No access to this organization");
  return access.role as string;
};

// ── Create project ────────────────────────────────────────────────────────────

export const createOrgProjectService = async (
  userId: string,
  orgId:  string,
  name:   string,
) => {
  await resolveRole(userId, orgId);

  const trimmed = name.trim();
  if (!trimmed) throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Project name is required");

  // Prevent duplicate names within the same org
  const exists = await OrgProjectModel.findOne({ orgId, name: trimmed }).lean();
  if (exists) throw new ApiError(HTTP_STATUS.CONFLICT, "A project with this name already exists");

  const project = await OrgProjectModel.create({
    orgId,
    name:      trimmed,
    createdBy: userId,
  });

  // Mirror to test DB — fire-and-forget so a test DB hiccup never blocks the response
  getOrgProjectModel("test")
    .findOneAndUpdate(
      { projectId: project.projectId },
      { $setOnInsert: { projectId: project.projectId, orgId, name: trimmed, createdBy: userId } },
      { upsert: true, new: true },
    )
    .catch(() => {});

  return {
    ...project.toObject(),
    workflowCount: 0,
  };
};



export const listOrgProjectsService = async (userId: string, orgId: string) => {
  await resolveRole(userId, orgId);

  const projects = await OrgProjectModel.find({ orgId }).sort({ createdAt: 1 }).lean();

  // Resolve creator emails in one query
  const userIds = [...new Set(projects.map(p => p.createdBy))];
  const users   = await UserModel.find({ userId: { $in: userIds } }, { userId: 1, email: 1, _id: 0 }).lean();
  const emailMap = Object.fromEntries(users.map(u => [u.userId, u.email]));

  const projectIds = projects.map(p => p.projectId);
  const [liveCounts, testCounts] = await Promise.all([
    WorkflowModel.aggregate<{ _id: string; count: number }>([
      { $match: { orgId, projectId: { $in: projectIds } } },
      { $group: { _id: "$projectId", count: { $sum: 1 } } },
    ]),
    getWorkflowModel("test").aggregate<{ _id: string; count: number }>([
      { $match: { orgId, projectId: { $in: projectIds } } },
      { $group: { _id: "$projectId", count: { $sum: 1 } } },
    ]),
  ]);
  const countMap: Record<string, number> = {};
  for (const row of [...liveCounts, ...testCounts]) {
    countMap[row._id] = (countMap[row._id] ?? 0) + row.count;
  }

  return projects.map(p => ({
    ...p,
    createdByEmail: emailMap[p.createdBy] ?? p.createdBy,
    workflowCount:  countMap[p.projectId] ?? 0,
  }));
};



export const deleteOrgProjectService = async (
  userId:    string,
  orgId:     string,
  projectId: string,
) => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot delete projects");
  }

  const result = await OrgProjectModel.deleteOne({ projectId, orgId });
  if (result.deletedCount === 0) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Project not found");
  }

  // Remove project and its workflows from both DBs
  await Promise.all([
    getOrgProjectModel("test").deleteOne({ projectId, orgId }),
    WorkflowModel.deleteMany({ orgId, projectId }),
    getWorkflowModel("test").deleteMany({ orgId, projectId }),
  ]);
};
