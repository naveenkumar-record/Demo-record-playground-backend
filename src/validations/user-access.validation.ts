import { z } from "zod";

const orgIdField = z.string().min(1, "Organization ID is required");
const memberUserIdField = z.string().min(1, "Member user ID is required");
const roleEnum = z.enum(["superadmin", "reader"], {
  errorMap: () => ({ message: "Role must be superadmin or reader" }),
});

export const userAccessValidation = {
  // POST /user-access/invite  — orgId + email + role in body
  invite: z.object({
    body: z.object({
      orgId: orgIdField,
      email: z.string().email("Invalid email address"),
      role: roleEnum,
    }),
  }),

  // GET /user-access/members?orgId=xxx
  getMembers: z.object({
    query: z.object({
      orgId: orgIdField,
    }),
  }),

  // PATCH /user-access/:memberUserId/role  — orgId + role in body
  updateRole: z.object({
    params: z.object({
      memberUserId: memberUserIdField,
    }),
    body: z.object({
      orgId: orgIdField,
      role: roleEnum,
    }),
  }),

  // DELETE /user-access/:memberUserId?orgId=xxx
  removeMember: z.object({
    params: z.object({
      memberUserId: memberUserIdField,
    }),
    query: z.object({
      orgId: orgIdField,
    }),
  }),
};
