import { z } from "zod";

const candidateSchema = z.object({
  name:  z.string().trim().min(1, "Candidate name is required").max(150),
  email: z.string().trim().email("Invalid email").max(150),
});

export const assignmentValidation = {
  // POST /:assessmentId/assign
  create: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    body: z.object({
      orgId:      z.string().min(1, "Organization ID is required"),
      mode:       z.enum(["test", "live"]).default("live"),
      batchName:  z.string().trim().min(1, "Batch name is required").max(150),
      tag:        z.string().trim().max(80).default(""),
      candidates: z.array(candidateSchema).min(1, "At least one candidate is required").max(500),
    }),
  }),

  // GET /assignments?orgId=xxx&mode=test&projectId=xxx  (org-wide)
  listOrg: z.object({
    query: z.object({
      orgId:     z.string().min(1, "Organization ID is required"),
      mode:      z.enum(["test", "live"]).optional(),
      projectId: z.string().optional(),
    }),
  }),

  // GET /:assessmentId/assignments
  list: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  z.object({ orgId: z.string().min(1, "Organization ID is required") }),
  }),

  // GET /assignments/:assignmentId?orgId=xxx  (single assignment detail)
  detail: z.object({
    params: z.object({ assignmentId: z.string().min(1) }),
    query:  z.object({ orgId: z.string().min(1, "Organization ID is required") }),
  }),

  // POST /:assessmentId/assign/check  (preview duplicates)
  check: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    body: z.object({
      orgId:  z.string().min(1),
      emails: z.array(z.string().email()).min(1).max(500),
    }),
  }),

  // GET /candidate-session/:candidateId
  candidateSession: z.object({
    params: z.object({ candidateId: z.string().min(1) }),
  }),
};
