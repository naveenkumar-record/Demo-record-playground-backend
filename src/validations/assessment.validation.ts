import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

export const assessmentValidation = {
  list: z.object({
    query: orgIdQuery.extend({
      page:      z.string().regex(/^\d+$/, "Page must be a number").optional(),
      limit:     z.string().regex(/^\d+$/, "Limit must be a number").optional(),
      mode:      z.enum(["test", "live"]).optional(),
      projectId: z.string().optional(),
    }),
  }),

  create: z.object({
    body: z.object({
      orgId:          z.string().min(1, "Organization ID is required"),
      name:           z.string().trim().min(1, "Assessment name is required").max(150),
      assessmentType: z.string().trim().max(80).optional(),
      description:    z.string().trim().max(500).optional(),
      mode:           z.enum(["test", "live"]).optional(),
      projectId:      z.string().trim().optional(),
      creationMethod: z.enum(["ai", "custom"]),
      // AI Step 1
      jobTitle:        z.string().trim().max(150).optional(),
      jobDescription:  z.string().trim().max(1500).optional(),
      roleType:        z.string().trim().max(80).optional(),
      experienceRange: z.string().trim().max(50).optional(),
      skills:          z.array(z.string().trim().min(1).max(80)).max(5).optional(),
      // AI Step 2
      questionSetType: z.string().trim().max(80).optional(),
      totalMarks:      z.number().min(0).optional(),
      passMarks:       z.number().min(0).optional(),
      duration:        z.number().min(0).optional(),
      difficulty:      z.string().trim().max(30).optional(),
    }),
  }),

  toggleActive: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  orgIdQuery,
  }),

  delete: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  orgIdQuery,
  }),
};
