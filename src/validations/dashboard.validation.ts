import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

export const dashboardValidation = {
  // GET /dashboard/stats?orgId=xxx&mode=live
  stats: z.object({
    query: orgIdQuery.extend({
      mode: z.enum(["test", "live"]).optional(),
    }),
  }),
};
