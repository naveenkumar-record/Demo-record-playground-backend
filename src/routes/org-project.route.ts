import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { orgProjectValidation } from "../validations/org-project.validation";
import { listOrgProjects, createOrgProject, deleteOrgProject } from "../controllers/org-project.controller";

const router = Router();

router.use(requireAuth);

router.get("/",             validate(orgProjectValidation.list),   listOrgProjects);
router.post("/",            validate(orgProjectValidation.create),  createOrgProject);
router.delete("/:projectId", validate(orgProjectValidation.delete), deleteOrgProject);

export default router;
