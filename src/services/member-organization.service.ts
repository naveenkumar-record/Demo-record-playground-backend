import { MemberOrganizationModel } from "../models/member-organization.model";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";

export const createMemberOrganizationService = async (
  userId: string,
  orgName: string,
  orgRole: string,
) => {
  const existing = await MemberOrganizationModel.findOne({ userId });

  if (existing) {
    existing.orgName = orgName;
    existing.orgRole = orgRole;

    await existing.save();
    return existing;
  }

  return MemberOrganizationModel.create({
    userId,
    orgName,
    orgRole,
    userRole: "owner",
  });
};
