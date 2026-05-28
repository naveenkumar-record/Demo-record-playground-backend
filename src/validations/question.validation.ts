import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

const codingTestCaseSchema = z.object({
  input:          z.string().max(5000).default(""),
  expectedOutput: z.string().max(5000).default(""),
  explanation:    z.string().max(1000).default(""),
  isHidden:       z.boolean().default(false),
});

const singleQuestionBody = z.object({
  title:               z.string().max(200).default(""),
  type:                z.enum(["MCQ", "True/False", "Short Answer", "Long Answer", "Coding"]),
  question:            z.string().trim().min(1, "Question text is required").max(5000),
  options:             z.array(z.string().max(500)).max(10).default([]),
  correctAnswer:       z.string().max(2000).default(""),
  sampleSolution:      z.string().max(5000).default(""),
  programmingLanguage: z.string().max(50).default(""),
  codingTestCases:     z.array(codingTestCaseSchema).max(50).default([]),
  difficulty:          z.enum(["Easy", "Medium", "Hard"]).default("Medium"),
  marks:               z.number().min(0),
  skills:              z.array(z.string().max(80)).max(10).default([]),
  order:               z.number().int().min(0).optional(),
  questionSetIndex:    z.number().int().min(0).default(0),
});

export const questionValidation = {
  list: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  orgIdQuery,
  }),

  bulkReplace: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    body: z.object({
      orgId:      z.string().min(1, "Organization ID is required"),
      questions:  z.array(singleQuestionBody).max(500),
      scopeTypes: z.array(z.enum(["MCQ", "True/False", "Short Answer", "Long Answer", "Coding"])).optional(),
    }),
  }),

  add: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    body:   singleQuestionBody.extend({ orgId: z.string().min(1) }),
  }),

  update: z.object({
    params: z.object({
      assessmentId: z.string().min(1),
      questionId:   z.string().min(1),
    }),
    body: singleQuestionBody.extend({ orgId: z.string().min(1) }),
  }),

  delete: z.object({
    params: z.object({
      assessmentId: z.string().min(1),
      questionId:   z.string().min(1),
    }),
    query: orgIdQuery,
  }),
};
