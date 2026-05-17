import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

export const orgProjectValidation = {
  // GET /projects?orgId=xxx
  list: z.object({ query: orgIdQuery }),

  // POST /projects?orgId=xxx
  create: z.object({
    query: orgIdQuery,
    body:  z.object({
      name: z.string().min(1, "Project name is required").max(100),
    }),
  }),

  // DELETE /projects/:projectId?orgId=xxx
  delete: z.object({
    query:  orgIdQuery,
    params: z.object({ projectId: z.string().min(1) }),
  }),
};
