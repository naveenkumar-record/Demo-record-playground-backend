import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { apiKeyValidation } from "../validations/api-key.validation";
import { listApiKeys, createApiKey, deleteApiKey, updateAssessConfig } from "../controllers/api-key.controller";

const router = Router();

router.use(requireAuth);

router.get("/", validate(apiKeyValidation.list), listApiKeys);
router.post("/", validate(apiKeyValidation.create), createApiKey);
router.patch("/:keyId/assess-config", validate(apiKeyValidation.updateAssessConfig), updateAssessConfig);
router.delete("/:keyId", validate(apiKeyValidation.delete), deleteApiKey);

export default router;
