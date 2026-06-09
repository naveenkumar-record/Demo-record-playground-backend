import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

export const apiKeyValidation = {
  // GET /api-keys?orgId=xxx&mode=test
  list: z.object({
    query: orgIdQuery.extend({
      mode:      z.enum(["test", "live"]).optional(),
      projectId: z.string().optional(),
    }),
  }),

  // POST /api-keys?orgId=xxx
  create: z.object({
    query: orgIdQuery,
    body: z.object({
      name: z.string().min(1, "Name is required").max(100),
      mode: z.enum(["test", "live"]),
      projectId: z.string().optional(),
      emailNotificationsEnabled: z.boolean().optional(),
    }),
  }),

  // DELETE /api-keys/:keyId?orgId=xxx
  delete: z.object({
    query: orgIdQuery,
    params: z.object({ keyId: z.string().min(1) }),
  }),
};
