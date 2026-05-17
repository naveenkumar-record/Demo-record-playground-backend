import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

export const settingsValidation = {
  // GET /settings?orgId=xxx
  getSettings: z.object({ query: orgIdQuery }),

  // PATCH /settings?orgId=xxx
  updateSettings: z.object({
    query: orgIdQuery,
    body: z.object({
      orgName: z.string().min(1).max(100).optional(),
      orgRole: z.string().min(1).max(100).optional(),
      gstNo: z
        .string()
        .max(15)
        .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, {
          message: "Invalid GST number format (e.g. 29ABCDE1234F1Z5)",
        })
        .optional()
        .or(z.literal("")),
      streetAddress: z.string().max(300).optional(),
      city: z.string().max(100).optional(),
      state: z.string().max(100).optional(),
      pinCode: z.string().max(20).optional(),
      country: z.string().max(100).optional(),
      logoUrl: z.string().url().optional().or(z.literal("")),
      logoCropData: z
        .object({
          x: z.number(),
          y: z.number(),
          width: z.number().positive(),
          height: z.number().positive(),
          zoom: z.number().min(1),
        })
        .optional(),
    }),
  }),

  // POST /settings/logo?orgId=xxx
  uploadLogo: z.object({ query: orgIdQuery }),

  // DELETE /settings/logo?orgId=xxx
  deleteLogo: z.object({ query: orgIdQuery }),

  // DELETE /settings?orgId=xxx
  deleteAccount: z.object({ query: orgIdQuery }),
};
