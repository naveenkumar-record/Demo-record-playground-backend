import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import {
  listRequests,
  getRequestDetail,
  listLogs,
  resendLog,
} from "../controllers/bluecollar-requests.controller";

const router = Router();

router.use(requireAuth);

// GET /bluecollar/requests?orgId=xxx&page=1&limit=20
router.get("/", listRequests);

// GET /bluecollar/requests/:candidateId
router.get("/:candidateId", getRequestDetail);

export default router;

// ── logs sub-router (mounted separately at /bluecollar/logs) ──────────────────

export const bluecollarLogsRouter = Router();

bluecollarLogsRouter.use(requireAuth);

// GET /bluecollar/logs?orgId=xxx&page=1&limit=20
bluecollarLogsRouter.get("/", listLogs);

// POST /bluecollar/logs/:candidateId/resend
bluecollarLogsRouter.post("/:candidateId/resend", resendLog);
