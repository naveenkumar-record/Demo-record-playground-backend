import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";
import { MemberOrganizationModel, getMemberOrganizationModel, LogoCropData } from "../models/member-organization.model";
import { MemberUserAccessModel, getMemberUserAccessModel } from "../models/member-user-access.model";


type RequesterRole = "owner" | "superadmin" | "reader";

/** Resolve requester's role within an org */
const resolveRole = async (userId: string, orgId: string): Promise<RequesterRole> => {
  const ownedOrg = await MemberOrganizationModel.findOne({ userId, orgId });
  if (ownedOrg) return "owner";

  const memberAccess = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!memberAccess) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have access to this organization");
  }
  return memberAccess.role as RequesterRole;
};

// ─── Get org settings ────────────────────────────────────────────────────────

export const getOrgSettingsService = async (userId: string, orgId: string) => {
  const role = await resolveRole(userId, orgId);

  const org = await MemberOrganizationModel.findOne({ orgId }).lean();
  if (!org) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Organization not found");

  return { org, viewerRole: role };
};

// ─── Update org settings ──────────────────────────────────────────────────────

export const updateOrgSettingsService = async (
  userId: string,
  orgId: string,
  data: {
    orgName?: string;
    orgRole?: string;
    gstNo?: string;
    streetAddress?: string;
    city?: string;
    state?: string;
    pinCode?: string;
    country?: string;
    logoUrl?: string;
    logoCropData?: LogoCropData;
  }
) => {
  const role = await resolveRole(userId, orgId);

  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot edit organization settings");
  }

  const org = await MemberOrganizationModel.findOne({ orgId });
  if (!org) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Organization not found");

  if (data.orgName !== undefined) org.orgName = data.orgName.trim();
  if (data.orgRole !== undefined) org.orgRole = data.orgRole.trim();
  if (data.gstNo !== undefined) org.gstNo = data.gstNo.trim();
  if (data.streetAddress !== undefined) org.streetAddress = data.streetAddress.trim();
  if (data.city !== undefined) org.city = data.city.trim();
  if (data.state !== undefined) org.state = data.state.trim();
  if (data.pinCode !== undefined) org.pinCode = data.pinCode.trim();
  if (data.country !== undefined) org.country = data.country.trim();
  if (data.logoUrl !== undefined) org.logoUrl = data.logoUrl;
  if (data.logoCropData !== undefined) org.logoCropData = data.logoCropData;

  await org.save();

  // Mirror to test DB — fire-and-forget
  getMemberOrganizationModel("test")
    .findOneAndUpdate({ orgId }, { $set: { ...data } })
    .catch(() => {});

  return org;
};

// ─── Delete org account ───────────────────────────────────────────────────────

export const deleteOrgAccountService = async (userId: string, orgId: string) => {
  const role = await resolveRole(userId, orgId);

  if (role === "owner") {
    // Owner deletes the entire organization — remove from both DBs
    await Promise.all([
      MemberUserAccessModel.deleteMany({ orgId }),
      getMemberUserAccessModel("test").deleteMany({ orgId }),
      MemberOrganizationModel.deleteOne({ orgId }),
      getMemberOrganizationModel("test").deleteOne({ orgId }),
    ]);
  } else {
    // Superadmin or reader — remove only themselves from both DBs
    await Promise.all([
      MemberUserAccessModel.deleteOne({ userId, orgId }),
      getMemberUserAccessModel("test").deleteOne({ userId, orgId }),
    ]);
  }

  // Check if the user still has any organizations remaining
  const stillOwns = await MemberOrganizationModel.exists({ userId });
  const stillMember = await MemberUserAccessModel.exists({ userId });
  const hasOrganization = Boolean(stillOwns || stillMember);

  return { role, hasOrganization };
};

// ─── Delete logo ─────────────────────────────────────────────────────────────

export const deleteOrgLogoService = async (userId: string, orgId: string) => {
  const role = await resolveRole(userId, orgId);

  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot delete the logo");
  }

  const org = await MemberOrganizationModel.findOne({ orgId });
  if (!org) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Organization not found");

  // Attempt to delete from Cloudinary (non-fatal if it fails)
  if (org.logoUrl && env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
    try {
      cloudinary.config({
        cloud_name: env.cloudinaryCloudName.trim(),
        api_key:    env.cloudinaryApiKey.trim(),
        api_secret: env.cloudinaryApiSecret.trim(),
      });
      await cloudinary.uploader.destroy(`org-logos/${orgId}/logo`);
    } catch (err) {
      console.warn("Cloudinary delete failed (non-fatal):", err);
    }
  }

  org.logoUrl      = "";
  org.logoCropData = undefined as unknown as typeof org.logoCropData;
  await org.save();

  // Mirror logo removal to test DB — fire-and-forget
  getMemberOrganizationModel("test")
    .findOneAndUpdate({ orgId }, { $set: { logoUrl: "", logoCropData: undefined } })
    .catch(() => {});

  return org;
};

// ─── Upload logo to Cloudinary ────────────────────────────────────────────────

export const uploadOrgLogoService = async (
  userId: string,
  orgId: string,
  fileBuffer: Buffer,
  mimeType: string
): Promise<string> => {
  const role = await resolveRole(userId, orgId);

  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot upload a logo");
  }

  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "Cloudinary is not configured");
  }

  // Configure here so it always uses the current env values
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName.trim(),
    api_key: env.cloudinaryApiKey.trim(),
    api_secret: env.cloudinaryApiSecret.trim(),
  });

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `org-logos/${orgId}`,
        resource_type: "image",
        overwrite: true,
        public_id: "logo",
      },
      (error, result) => {
        if (error || !result) {
          console.error("Cloudinary upload error:", error);
          return reject(
            new ApiError(
              HTTP_STATUS.INTERNAL_SERVER_ERROR,
              error?.message ?? "Logo upload failed",
            ),
          );
        }
        resolve(result.secure_url);
      },
    );
    uploadStream.end(fileBuffer);
  });
};
