import { Response }              from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler }         from "../helpers/async-handler";
import { apiResponse }          from "../utils/api-response";
import { HTTP_STATUS }          from "../constants/http.constants";
import { AUTH_MESSAGES }        from "../constants/auth.constants";
import {
  getBillingOverviewService,
  getBillingHistoryService,
  createRazorpayOrderService,
  verifyPaymentService,
} from "../services/billing.service";

const unauthorized = (res: Response) =>
  res
    .status(HTTP_STATUS.UNAUTHORIZED)
    .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));

// GET /billing/overview?orgId=xxx
export const getBillingOverview = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId  = req.query.orgId as string;
    const result = await getBillingOverviewService(req.user.userId, orgId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Billing overview fetched", data: result }),
    );
  },
);

// GET /billing/history?orgId=xxx
export const getBillingHistory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId  = req.query.orgId as string;
    const result = await getBillingHistoryService(req.user.userId, orgId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Billing history fetched", data: result }),
    );
  },
);

// POST /billing/order?orgId=xxx  { invoiceId }
export const createRazorpayOrder = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId     = req.query.orgId as string;
    const invoiceId = req.body.invoiceId as string;
    const result    = await createRazorpayOrderService(req.user.userId, orgId, invoiceId);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Razorpay order created", data: result }),
    );
  },
);

// POST /billing/verify?orgId=xxx  { invoiceId, razorpayOrderId, razorpayPaymentId, razorpaySignature }
export const verifyPayment = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId  = req.query.orgId as string;
    const result = await verifyPaymentService(req.user.userId, orgId, req.body);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Payment verified successfully", data: result }),
    );
  },
);
