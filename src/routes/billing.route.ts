import { Router }            from "express";
import { requireAuth }      from "../middlewares/auth.middleware";
import { validate }         from "../middlewares/validate.middleware";
import { billingValidation } from "../validations/billing.validation";
import {
  getBillingOverview,
  getBillingHistory,
  createRazorpayOrder,
  verifyPayment,
} from "../controllers/billing.controller";

const router = Router();

router.use(requireAuth);

// GET /billing/overview?orgId=xxx
router.get("/overview", validate(billingValidation.overview), getBillingOverview);

// GET /billing/history?orgId=xxx
router.get("/history", validate(billingValidation.history), getBillingHistory);

// POST /billing/order?orgId=xxx
router.post("/order", validate(billingValidation.createOrder), createRazorpayOrder);

// POST /billing/verify?orgId=xxx
router.post("/verify", validate(billingValidation.verifyPayment), verifyPayment);

export default router;
