import { z } from "zod";

export const createMemberOrganizationSchema = z.object({
  userId: z
    .string({
      required_error: "User ID is required",
    })
    .min(1, "User ID cannot be empty"),

  orgName: z
    .string({
      required_error: "Organization name is required",
    })
    .trim()
    .min(1, "Organization name cannot be empty"),

  orgRole: z
    .string({
      required_error: "Organization role is required",
    })
    .trim()
    .min(1, "Organization role cannot be empty"),
});

export type CreateMemberOrganizationInput = z.infer<
  typeof createMemberOrganizationSchema
>;