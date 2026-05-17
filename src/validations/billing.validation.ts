import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "orgId is required") });

export const billingValidation = {

  overview: z.object({
    query: orgIdQuery,
  }),

  history: z.object({
    query: orgIdQuery,
  }),

  createOrder: z.object({
    query: orgIdQuery,
    body:  z.object({
      invoiceId: z.string().min(1, "invoiceId is required"),
    }),
  }),

  verifyPayment: z.object({
    query: orgIdQuery,
    body:  z.object({
      invoiceId:         z.string().min(1),
      razorpayOrderId:   z.string().min(1),
      razorpayPaymentId: z.string().min(1),
      razorpaySignature: z.string().min(1),
    }),
  }),

};
