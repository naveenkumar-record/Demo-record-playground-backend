import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { listRequests, getRequestDetail } from "../controllers/bluecollar-requests.controller";

const router = Router();

router.use(requireAuth);

// GET /bluecollar/requests?orgId=xxx&page=1&limit=20
router.get("/", listRequests);

// GET /bluecollar/requests/:candidateId
router.get("/:candidateId", getRequestDetail);

export default router;
