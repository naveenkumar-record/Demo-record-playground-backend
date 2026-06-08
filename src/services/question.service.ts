import QuestionModel, { type QuestionType, type Difficulty } from "../models/question.model";
import { resolveAssessmentModel } from "../models/assessment.model";
import { MemberOrganizationModel }   from "../models/member-organization.model";
import { MemberUserAccessModel }     from "../models/member-user-access.model";
import { ApiError }                  from "../utils/api-error";
import { HTTP_STATUS }               from "../constants/http.constants";

// ── Types ─────────────────────────────────────────────────────────────────────

export type QuestionItem = {
  _id:                 string;
  assessmentId:        string;   // always a string, never ObjectId
  title:               string;
  type:                QuestionType;
  question:            string;
  options:             string[];
  correctAnswer:       string;
  sampleSolution:      string;
  programmingLanguage: string;
  codingTestCases: {
    input:          string;
    expectedOutput: string;
    explanation:    string;
    isHidden:       boolean;
  }[];
  difficulty:       Difficulty;
  marks:            number;
  skills:           string[];
  order:            number;
  questionSetIndex: number;
  createdAt:        Date;
  updatedAt:        Date;
};

export type QuestionInput = {
  title?:              string;
  type:                QuestionType;
  question:            string;
  options?:            string[];
  correctAnswer?:      string;
  sampleSolution?:     string;
  programmingLanguage?: string;
  codingTestCases?: {
    input:          string;
    expectedOutput: string;
    explanation:    string;
    isHidden:       boolean;
  }[];
  difficulty?:      Difficulty;
  marks:            number;
  skills?:          string[];
  order?:           number;
  questionSetIndex?: number;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

type RequesterRole = "owner" | "superadmin" | "reader";

const resolveRole = async (userId: string, orgId: string): Promise<RequesterRole> => {
  const ownedOrg = await MemberOrganizationModel.findOne({ userId, orgId });
  if (ownedOrg) return "owner";
  const memberAccess = await MemberUserAccessModel.findOne({ userId, orgId });
  if (!memberAccess) throw new ApiError(HTTP_STATUS.FORBIDDEN, "You don't have access to this organization");
  return memberAccess.role as RequesterRole;
};

// Verify assessment belongs to org without using _id
const requireAssessment = async (assessmentId: string, orgId: string) => {
  const model = await resolveAssessmentModel(assessmentId, orgId);
  const exists = await model.exists({ assessmentId, orgId });
  if (!exists) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Assessment not found");
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toItem = (doc: any): QuestionItem => ({
  _id:                 doc._id.toString(),
  assessmentId:        doc.assessmentId,          // already a string
  title:               doc.title               ?? "",
  type:                doc.type,
  question:            doc.question,
  options:             doc.options             ?? [],
  correctAnswer:       doc.correctAnswer       ?? "",
  sampleSolution:      doc.sampleSolution      ?? "",
  programmingLanguage: doc.programmingLanguage ?? "",
  codingTestCases:     doc.codingTestCases     ?? [],
  difficulty:          doc.difficulty          ?? "Medium",
  marks:               doc.marks,
  skills:              doc.skills              ?? [],
  order:               doc.order               ?? 0,
  questionSetIndex:    doc.questionSetIndex    ?? 0,
  createdAt:           doc.createdAt,
  updatedAt:           doc.updatedAt,
});

// ── List ──────────────────────────────────────────────────────────────────────

export const listQuestionsService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
): Promise<QuestionItem[]> => {
  await resolveRole(userId, orgId);
  await requireAssessment(assessmentId, orgId);

  const questions = await QuestionModel
    .find({ assessmentId })                    // string lookup, no ObjectId
    .sort({ questionSetIndex: 1, order: 1, createdAt: 1 })
    .lean();

  return questions.map(toItem);
};

// ── Bulk replace (used by the build page) ─────────────────────────────────────

export const bulkReplaceQuestionsService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
  questions:    QuestionInput[],
  scopeTypes?:  string[],
): Promise<QuestionItem[]> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot modify assessments");

  await requireAssessment(assessmentId, orgId);

  // Delete only questions of the specified types (or all if no scope given)
  const deleteFilter: Record<string, unknown> = { assessmentId };
  if (scopeTypes && scopeTypes.length > 0) {
    deleteFilter.type = { $in: scopeTypes };
  }
  await QuestionModel.deleteMany(deleteFilter);

  if (questions.length === 0) return [];

  const docs = await QuestionModel.insertMany(
    questions.map((q, i) => ({
      assessmentId,
      title:               q.title               ?? "",
      type:                q.type,
      question:            q.question,
      options:             q.options             ?? [],
      correctAnswer:       q.correctAnswer       ?? "",
      sampleSolution:      q.sampleSolution      ?? "",
      programmingLanguage: q.programmingLanguage ?? "",
      codingTestCases:     q.codingTestCases     ?? [],
      difficulty:          q.difficulty          ?? "Medium",
      marks:               q.marks,
      skills:              q.skills              ?? [],
      order:               q.order               ?? i,
      questionSetIndex:    q.questionSetIndex    ?? 0,
    })),
  );

  return docs.map(toItem);
};

// ── Add single ────────────────────────────────────────────────────────────────

export const addQuestionService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
  input:        QuestionInput,
): Promise<QuestionItem> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot modify assessments");

  await requireAssessment(assessmentId, orgId);

  const order = input.order !== undefined
    ? input.order
    : await QuestionModel.countDocuments({ assessmentId });

  const question = await QuestionModel.create({
    assessmentId,
    title:               input.title               ?? "",
    type:                input.type,
    question:            input.question,
    options:             input.options             ?? [],
    correctAnswer:       input.correctAnswer       ?? "",
    sampleSolution:      input.sampleSolution      ?? "",
    programmingLanguage: input.programmingLanguage ?? "",
    codingTestCases:     input.codingTestCases     ?? [],
    difficulty:          input.difficulty          ?? "Medium",
    marks:               input.marks,
    skills:              input.skills              ?? [],
    order,
    questionSetIndex:    input.questionSetIndex    ?? 0,
  });

  return toItem(question);
};

// ── Update single ─────────────────────────────────────────────────────────────

export const updateQuestionService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
  questionId:   string,
  input:        QuestionInput,
): Promise<QuestionItem> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot modify assessments");

  await requireAssessment(assessmentId, orgId);

  const question = await QuestionModel.findOneAndUpdate(
    { _id: questionId, assessmentId },          // assessmentId is string
    {
      $set: {
        title:               input.title               ?? "",
        type:                input.type,
        question:            input.question,
        options:             input.options             ?? [],
        correctAnswer:       input.correctAnswer       ?? "",
        sampleSolution:      input.sampleSolution      ?? "",
        programmingLanguage: input.programmingLanguage ?? "",
        codingTestCases:     input.codingTestCases     ?? [],
        difficulty:          input.difficulty          ?? "Medium",
        marks:               input.marks,
        skills:              input.skills              ?? [],
        ...(input.order !== undefined ? { order: input.order } : {}),
        questionSetIndex: input.questionSetIndex ?? 0,
      },
    },
    { new: true },
  ).lean();

  if (!question) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Question not found");
  return toItem(question);
};

// ── Delete single ─────────────────────────────────────────────────────────────

export const deleteQuestionService = async (
  userId:       string,
  orgId:        string,
  assessmentId: string,
  questionId:   string,
): Promise<void> => {
  const role = await resolveRole(userId, orgId);
  if (role === "reader") throw new ApiError(HTTP_STATUS.FORBIDDEN, "Readers cannot modify assessments");

  await requireAssessment(assessmentId, orgId);

  const result = await QuestionModel.deleteOne({ _id: questionId, assessmentId });
  if (result.deletedCount === 0) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Question not found");
};
