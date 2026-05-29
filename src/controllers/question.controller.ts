import { Response }             from "express";
import { AuthenticatedRequest } from "../interfaces/express.interface";
import { asyncHandler }         from "../helpers/async-handler";
import { apiResponse }          from "../utils/api-response";
import { HTTP_STATUS }          from "../constants/http.constants";
import { AUTH_MESSAGES }        from "../constants/auth.constants";
import {
  listQuestionsService,
  bulkReplaceQuestionsService,
  addQuestionService,
  updateQuestionService,
  deleteQuestionService,
} from "../services/question.service";

const unauthorized = (res: Response) =>
  res.status(HTTP_STATUS.UNAUTHORIZED).json(
    apiResponse({ success: false, message: AUTH_MESSAGES.INVALID_CREDENTIALS }),
  );

// GET /assessments/:assessmentId/questions?orgId=xxx
export const listQuestions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }
  const assessmentId = req.params.assessmentId as string;
  const orgId        = req.query.orgId as string;
  const questions    = await listQuestionsService(req.user.userId, orgId, assessmentId);
  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Questions fetched successfully", data: { questions } }),
  );
});

// PUT /assessments/:assessmentId/questions  (bulk replace)
export const bulkReplaceQuestions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }
  const assessmentId               = req.params.assessmentId as string;
  const { orgId, questions, scopeTypes } = req.body;
  const saved = await bulkReplaceQuestionsService(req.user.userId, orgId, assessmentId, questions, scopeTypes);
  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Questions saved successfully", data: { questions: saved } }),
  );
});

// POST /assessments/:assessmentId/questions
export const addQuestion = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }
  const assessmentId     = req.params.assessmentId as string;
  const { orgId, ...input } = req.body;
  const question = await addQuestionService(req.user.userId, orgId, assessmentId, input);
  res.status(HTTP_STATUS.CREATED).json(
    apiResponse({ message: "Question added successfully", data: { question } }),
  );
});

// PUT /assessments/:assessmentId/questions/:questionId
export const updateQuestion = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }
  const { assessmentId, questionId } = req.params as { assessmentId: string; questionId: string };
  const { orgId, ...input }          = req.body;
  const question = await updateQuestionService(req.user.userId, orgId, assessmentId, questionId, input);
  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Question updated successfully", data: { question } }),
  );
});

// DELETE /assessments/:assessmentId/questions/:questionId
export const deleteQuestion = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) { unauthorized(res); return; }
  const { assessmentId, questionId } = req.params as { assessmentId: string; questionId: string };
  const orgId = req.query.orgId as string;
  await deleteQuestionService(req.user.userId, orgId, assessmentId, questionId);
  res.status(HTTP_STATUS.OK).json(
    apiResponse({ message: "Question deleted successfully" }),
  );
});
