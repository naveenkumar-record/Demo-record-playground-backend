import { NextFunction, Request, Response, Router } from "express";
import multer from "multer";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { settingsValidation } from "../validations/settings.validation";
import {
  getOrgSettings,
  updateOrgSettings,
  uploadOrgLogo,
  deleteOrgAccount,
  deleteOrgLogo,
} from "../controllers/settings.controller";
import { HTTP_STATUS } from "../constants/http.constants";
import { apiResponse } from "../utils/api-response";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});


const handleLogoUpload = (req: Request, res: Response, next: NextFunction) => {
  upload.single("logo")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "File too large. Maximum allowed size is 10 MB."
          : `Upload error: ${err.message}`;
      res
        .status(HTTP_STATUS.BAD_REQUEST)
        .json(apiResponse({ success: false, message }));
      return;
    }
    if (err instanceof Error) {
      res
        .status(HTTP_STATUS.BAD_REQUEST)
        .json(apiResponse({ success: false, message: err.message }));
      return;
    }
    next();
  });
};

router.use(requireAuth);

router.get("/", validate(settingsValidation.getSettings), getOrgSettings);
router.patch("/", validate(settingsValidation.updateSettings), updateOrgSettings);
router.post(
  "/logo",
  validate(settingsValidation.uploadLogo),
  handleLogoUpload,
  uploadOrgLogo
);
router.delete("/logo", validate(settingsValidation.deleteLogo), deleteOrgLogo);
router.delete("/", validate(settingsValidation.deleteAccount), deleteOrgAccount);

export default router;
