import { Response } from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler }         from "../helpers/async-handler";
import { apiResponse }          from "../utils/api-response";
import { HTTP_STATUS }          from "../constants/http.constants";
import { AUTH_MESSAGES }        from "../constants/auth.constants";
import {
  listAssessmentsService,
  getAssessmentByIdService,
  createAssessmentService,
  updateAssessmentService,
  updateKnowledgeAssessmentService,
  publishAssessmentService,
  toggleAssessmentActiveService,
  deleteAssessmentService,
  getAssessmentOverviewService,
  getRecentSessionsService,
  listSmartAiAssessmentsService,
  getSmartAiAssessmentSessionsService,
} from "../services/assessment.service";

const unauthorized = (res: Response) =>
  res.status(HTTP_STATUS.UNAUTHORIZED).json(
    apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }),
  );

// GET /assessments
export const listAssessments = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const orgId     = req.query.orgId     as string;
  const page      = Math.max(1, parseInt((req.query.page  as string) || "1",  10));
  const limit     = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || "10", 10)));
  const mode      = req.query.mode      as "test" | "live" | undefined;
  const projectId = req.query.projectId as string | undefined;

  const result = await listAssessmentsService(req.user.userId, orgId, page, limit, mode, projectId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Assessments fetched successfully", data: result }),
  );
});

// GET /assessments/:assessmentId?orgId=xxx
export const getAssessmentById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const assessmentId = req.params.assessmentId as string;
  const orgId        = req.query.orgId         as string;

  const assessment = await getAssessmentByIdService(req.user.userId, orgId, assessmentId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Assessment fetched successfully", data: { assessment } }),
  );
});

// POST /assessments
export const createAssessment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const assessment = await createAssessmentService(req.user.userId, req.body);

  res.status(HTTP_STATUS.CREATED).json(
    apiResponse({ message: "Assessment created successfully", data: { assessment } }),
  );
});

// PUT /assessments/:assessmentId
export const updateAssessment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const assessmentId      = req.params.assessmentId as string;
  const { orgId, ...input } = req.body;

  const assessment = await updateAssessmentService(req.user.userId, orgId, assessmentId, input);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Assessment updated successfully", data: { assessment } }),
  );
});

// PUT /assessments/:assessmentId/sections
export const updateSections = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const assessmentId = req.params.assessmentId as string;
  const { orgId, sections } = req.body;

  const assessment = await updateKnowledgeAssessmentService(
    req.user.userId, orgId, assessmentId, sections,
  );

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Knowledge assessment saved", data: { assessment } }),
  );
});

// PATCH /assessments/:assessmentId/publish
export const publishAssessment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const assessmentId = req.params.assessmentId as string;
  const { orgId }    = req.body;

  const assessment = await publishAssessmentService(req.user.userId, orgId, assessmentId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Assessment published successfully", data: { assessment } }),
  );
});

// PATCH /assessments/:assessmentId/toggle
export const toggleAssessmentActive = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const assessmentId = req.params.assessmentId as string;
  const orgId        = req.query.orgId as string;

  const assessment = await toggleAssessmentActiveService(req.user.userId, orgId, assessmentId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Assessment status updated", data: { assessment } }),
  );
});

// DELETE /assessments/:assessmentId
export const deleteAssessment = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const assessmentId = req.params.assessmentId as string;
  const orgId        = req.query.orgId as string;

  await deleteAssessmentService(req.user.userId, orgId, assessmentId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Assessment deleted successfully" }),
  );
});

// GET /assessments/overview?orgId=xxx
export const getAssessmentOverview = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const orgId     = req.query.orgId     as string;
  const mode      = req.query.mode      as "test" | "live" | undefined;
  const projectId = req.query.projectId as string | undefined;
  const overview = await getAssessmentOverviewService(req.user.userId, orgId, mode, projectId);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Overview fetched successfully", data: { overview } }),
  );
});

// GET /assessments/recent-sessions?orgId=xxx&mode=live&limit=10
export const getRecentSessions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }

  const orgId = req.query.orgId as string;
  const mode  = (req.query.mode  as "test" | "live" | undefined) ?? "live";
  const limit = Math.min(Number(req.query.limit ?? 10), 50);

  const sessions = await getRecentSessionsService(req.user.userId, orgId, mode, limit);

  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Recent sessions fetched successfully", data: { sessions } }),
  );
});

// GET /assessments/smart-ai?orgId=xxx&mode=live
export const listSmartAiAssessments = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }
  const orgId = req.query.orgId as string;
  const mode  = (req.query.mode as "test" | "live" | undefined) ?? "live";
  const assessments = await listSmartAiAssessmentsService(req.user.userId, orgId, mode);
  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Smart AI assessments fetched", data: { assessments } }),
  );
});

// GET /assessments/smart-ai/:assessmentId/sessions?orgId=xxx&mode=live
export const getSmartAiSessions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }
  const { assessmentId } = req.params as { assessmentId: string };
  const orgId = req.query.orgId as string;
  const mode  = (req.query.mode as "test" | "live" | undefined) ?? "live";
  const sessions = await getSmartAiAssessmentSessionsService(req.user.userId, orgId, assessmentId, mode);
  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Smart AI sessions fetched", data: { sessions } }),
  );
});
