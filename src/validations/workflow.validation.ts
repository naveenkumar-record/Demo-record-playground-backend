import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

export const workflowValidation = {
  create: z.object({
    body: z.object({
      orgId: z.string().min(1, "Organization ID is required"),
      name: z.string().trim().min(1, "Workflow name is required").max(120),
      workflowType: z.string().trim().min(1, "Workflow type is required").max(80),
      jobTitle: z.string().trim().max(120).optional(),
      roleType: z.string().trim().max(80).optional(),
      experienceRange: z.string().trim().max(80).optional(),
      jobDescription: z.string().trim().max(1500).optional(),
      startMessage: z.string().trim().max(400).optional(),
      completionMessage: z.string().trim().max(400).optional(),
      skillIds: z.array(z.string().trim().min(1)).min(1, "Select at least one skill").max(2),
      verificationMethod: z.enum(["text", "voice", "video"]),
      mode: z.enum(["test", "live"]).optional(),
      projectId: z.string().trim().optional(),
    }),
  }),
  createCandidates: z.object({
    params: z.object({
      workflowId: z.string().min(1, "Workflow ID is required"),
    }),
    body: z.object({
      candidates: z.array(z.object({
        name: z.string().trim().min(1, "Candidate name is required").max(120),
        phoneNumber: z.string().trim().min(8, "Phone number is required").max(20),
        role: z.string().trim().max(120).optional(),
      })).min(1, "Add at least one candidate").max(200),
    }),
  }),
  // GET /workflows?orgId=xxx&page=1&limit=10&mode=live
  list: z.object({
    query: orgIdQuery.extend({
      page:  z.string().regex(/^\d+$/, "Page must be a number").optional(),
      limit: z.string().regex(/^\d+$/, "Limit must be a number").optional(),
      mode:  z.enum(["test", "live"]).optional(),
    }),
  }),
};
