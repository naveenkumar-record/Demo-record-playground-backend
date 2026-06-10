import crypto from "crypto";
import { ApiKeyModel, getApiKeyModel, AssessConfig } from "../models/api-key.model";
import { MemberOrganizationModel } from "../models/member-organization.model";
import { MemberUserAccessModel } from "../models/member-user-access.model";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http.constants";

type RequesterRole = "owner" | "superadmin" | "reader";

const resolveRole = async (userId: string, orgId: string): Promise<RequesterRole> => {
  const ownedOrg = await MemberOrganizationModel.findOne({ userId, orgId });
  if (ownedOrg) return "owner";

  const memberAccess = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!memberAccess) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have access to this organization");
  }
  return memberAccess.role as RequesterRole;
};

const generateKeyId     = (mode: "test" | "live") => `wc_key_${mode}_${crypto.randomBytes(8).toString("hex")}`;
const generateApiKey    = (mode: "test" | "live") => `wc_ak_${mode}_${crypto.randomBytes(16).toString("hex")}`;
const generateSecretKey = (mode: "test" | "live") => `wc_sk_${mode}_${crypto.randomBytes(32).toString("hex")}`;

// ─── Create API key ───────────────────────────────────────────────────────────

export const createApiKeyService = async (
  userId: string,
  orgId: string,
  data: {
    name: string;
    mode: "test" | "live";
    projectId?: string;
    emailNotificationsEnabled?: boolean;
  },
) => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot create API keys");
  }

  const created = await getApiKeyModel(data.mode).create({
    userId,
    orgId,
    name: data.name.trim(),
    keyId: generateKeyId(data.mode),
    apiKey: generateApiKey(data.mode),
    secretKey: generateSecretKey(data.mode),
    mode: data.mode,
    isActive: true,
    projectId: data.projectId ?? "",
    emailNotificationsEnabled: data.emailNotificationsEnabled ?? false,
  });

  // Return the full document including secretKey — shown only once
  return created;
};

// ─── List API keys (secretKey excluded) ──────────────────────────────────────

export const listApiKeysService = async (
  userId: string, orgId: string, projectId?: string, mode?: "test" | "live",
) => {
  await resolveRole(userId, orgId);
  const filter: Record<string, unknown> = { orgId };
  if (projectId !== undefined) filter.projectId = projectId;

  if (mode) {
    return getApiKeyModel(mode).find(filter, { secretKey: 0 }).sort({ createdAt: -1 }).lean();
  }

  // No mode specified: return keys from both DBs
  const [live, test] = await Promise.all([
    ApiKeyModel.find(filter, { secretKey: 0 }).sort({ createdAt: -1 }).lean(),
    getApiKeyModel("test").find(filter, { secretKey: 0 }).sort({ createdAt: -1 }).lean(),
  ]);
  return [...live, ...test].sort((a, b) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
};

// ─── Update assess config ─────────────────────────────────────────────────────

export const updateAssessConfigService = async (
  userId: string,
  orgId: string,
  keyId: string,
  assessConfig: AssessConfig,
  emailNotificationsEnabled?: boolean,
) => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot update assessment configuration");
  }

  const keyMode: "test" | "live" = keyId.startsWith("wc_key_test_") ? "test" : "live";
  const update: Record<string, unknown> = { assessConfig };
  if (emailNotificationsEnabled !== undefined) {
    update.emailNotificationsEnabled = emailNotificationsEnabled;
  }

  const updated = await getApiKeyModel(keyMode).findOneAndUpdate(
    { keyId, orgId },
    { $set: update },
    { new: true, projection: { secretKey: 0 } },
  );
  if (!updated) throw new ApiError(HTTP_STATUS.NOT_FOUND, "API key not found");
  return updated;
};

// ─── Delete API key ───────────────────────────────────────────────────────────

export const deleteApiKeyService = async (
  userId: string,
  orgId: string,
  keyId: string,
) => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot delete API keys");
  }

  // Determine which DB holds this key from its prefix (wc_key_test_... vs wc_key_live_...)
  const keyMode: "test" | "live" = keyId.startsWith("wc_key_test_") ? "test" : "live";
  const result = await getApiKeyModel(keyMode).deleteOne({ keyId, orgId });
  if (result.deletedCount === 0) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "API key not found");
  }
};
