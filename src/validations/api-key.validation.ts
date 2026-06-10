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

  // PATCH /api-keys/:keyId/assess-config?orgId=xxx
  updateAssessConfig: z.object({
    query: orgIdQuery,
    params: z.object({ keyId: z.string().min(1) }),
    body: z.object({
      emailNotificationsEnabled: z.boolean().optional(),
      assessConfig: z.object({
        difficultyLevel: z.enum(["easy", "medium", "hard"]),
        questionRows: z.array(
          z.object({
            type: z.enum(["mcq", "true-false", "short-answer", "long-answer", "coding"]),
            count: z.number().min(0),
            marksEach: z.number().min(0),
            enabled: z.boolean(),
          }),
        ).min(1),
      }),
    }),
  }),

  // DELETE /api-keys/:keyId?orgId=xxx
  delete: z.object({
    query: orgIdQuery,
    params: z.object({ keyId: z.string().min(1) }),
  }),
};
