import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler } from "../helpers/async-handler";
import { apiResponse } from "../utils/api-response";
import { HTTP_STATUS } from "../constants/http.constants";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import { getDashboardStatsService } from "../services/dashboard.service";

const unauthorized = (res: Response) =>
  res
    .status(HTTP_STATUS.UNAUTHORIZED)
    .json(apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }));


export const getDashboardStats = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) { unauthorized(res); return; }

    const orgId     = req.query.orgId     as string;
    const mode      = req.query.mode      as "test" | "live" | undefined;
    const projectId = req.query.projectId as string | undefined;
    const days      = Math.min(90, Math.max(1, parseInt((req.query.days as string) || "30", 10)));

    const result = await getDashboardStatsService(req.user.userId, orgId, mode, projectId, days);

    res.status(HTTP_STATUS.OK).json(
      apiResponse({ message: "Dashboard stats fetched successfully", data: result }),
    );
  },
);
