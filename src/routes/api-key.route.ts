import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { apiKeyValidation } from "../validations/api-key.validation";
import { listApiKeys, createApiKey, deleteApiKey } from "../controllers/api-key.controller";

const router = Router();

router.use(requireAuth);

router.get("/", validate(apiKeyValidation.list), listApiKeys);
router.post("/", validate(apiKeyValidation.create), createApiKey);
router.delete("/:keyId", validate(apiKeyValidation.delete), deleteApiKey);

export default router;
