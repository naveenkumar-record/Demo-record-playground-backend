import { MemberOrganizationModel, getMemberOrganizationModel } from "../models/member-organization.model";

export const createMemberOrganizationService = async (
  userId: string,
  orgName: string,
  orgRole: string,
) => {
  // Write to live DB
  const liveExisting = await MemberOrganizationModel.findOne({ userId });
  let liveOrg;
  if (liveExisting) {
    liveExisting.orgName = orgName;
    liveExisting.orgRole = orgRole;
    liveOrg = await liveExisting.save();
  } else {
    liveOrg = await MemberOrganizationModel.create({ userId, orgName, orgRole, userRole: "owner" });
  }

  // Mirror to test DB — fire-and-forget so a test DB hiccup never blocks the response
  const TestOrgModel = getMemberOrganizationModel("test");
  TestOrgModel.findOneAndUpdate(
    { userId },
    {
      $set: { orgName, orgRole },
      $setOnInsert: { orgId: liveOrg.orgId, userId, userRole: "owner" },
    },
    { upsert: true, new: true },
  ).catch(() => {});

  return liveOrg;
};
