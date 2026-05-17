import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import {
  createOrgProjectService,
  listOrgProjectsService,
  deleteOrgProjectService,
} from "../services/org-project.service";

const unauthorized = (res: Response) =>
  res
    .status(HTTP_STATUS.UNAUTHORIZED)
    .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));


export const listOrgProjects = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = String(req.query.orgId ?? "");
    const projects = await listOrgProjectsService(req.user.userId, orgId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Projects fetched successfully", data: projects }),
    );
  },
);


export const createOrgProject = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId = String(req.query.orgId ?? "");
    const { name } = req.body as { name: string };

    const project = await createOrgProjectService(req.user.userId, orgId, name);

    res.status(HTTP_STATUS.CREATED).json(
      apiResponse({ message: "Project created successfully", data: project }),
    );
  },
);


export const deleteOrgProject = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId     = String(req.query.orgId    ?? "");
    const projectId = String(req.params.projectId ?? "");

    await deleteOrgProjectService(req.user.userId, orgId, projectId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Project deleted successfully" }),
    );
  },
);
