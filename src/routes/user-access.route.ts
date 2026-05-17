import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { userAccessValidation } from "../validations/user-access.validation";
import {
  inviteMember,
  getOrgMembers,
  updateMemberRole,
  removeMember,
  getUserOrganizations,
} from "../controllers/user-access.controller";

const router = Router();

// All routes require authentication
router.use(requireAuth);

router.get("/organizations", getUserOrganizations);
router.get("/members", validate(userAccessValidation.getMembers), getOrgMembers);
router.post("/invite", validate(userAccessValidation.invite), inviteMember);
router.patch("/:memberUserId/role", validate(userAccessValidation.updateRole), updateMemberRole);
router.delete("/:memberUserId", validate(userAccessValidation.removeMember), removeMember);

export default router;
