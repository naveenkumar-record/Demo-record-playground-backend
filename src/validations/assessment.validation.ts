import { z } from "zod";

const orgIdQuery = z.object({ orgId: z.string().min(1, "Organization ID is required") });

const answerSchema = z.object({
  answerId:   z.string().optional(),
  answerText: z.string().max(5000).default(""),
  isCorrect:  z.boolean().default(false),
});

const questionSchema = z.object({
  questionId:   z.string().optional(),
  questionText: z.string().max(5000).default(""),
  marks:        z.number().min(0).default(1),
  answers:      z.array(answerSchema).max(10).default([]),
});

const sectionSchema = z.object({
  sectionId:         z.string().optional(),
  sectionType:       z.enum(["single_choice", "short_answer", "long_answer", "true_false"]),
  pointsPerQuestion: z.number().min(0).default(1),
  questions:         z.array(questionSchema).max(200).default([]),
});

const testCaseSchema = z.object({
  input:          z.string().max(2000).default(""),
  expectedOutput: z.string().max(2000).default(""),
  explanation:    z.string().max(500).default(""),
});

const codingProblemSchema = z.object({
  problemId:           z.string().optional(),
  title:               z.string().max(300).default(""),
  marks:               z.number().min(0).default(1),
  allowedLanguages:    z.array(z.string()).default([]),
  problemStatement:    z.string().max(10000).default(""),
  sampleInput:         z.string().max(2000).default(""),
  sampleOutput:        z.string().max(2000).default(""),
  solutionLanguage:    z.string().max(50).default("Python"),
  solutionCode:        z.string().max(20000).default(""),
  solutionExplanation: z.string().max(5000).default(""),
  testCases:           z.array(testCaseSchema).max(50).default([]),
});

export const assessmentValidation = {
  list: z.object({
    query: orgIdQuery.extend({
      page:      z.string().regex(/^\d+$/).optional(),
      limit:     z.string().regex(/^\d+$/).optional(),
      mode:      z.enum(["test", "live"]).optional(),
      projectId: z.string().optional(),
    }),
  }),

  getById: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  orgIdQuery,
  }),

  create: z.object({
    body: z.object({
      orgId:          z.string().min(1, "Organization ID is required"),
      name:           z.string().trim().min(1, "Assessment name is required").max(150),
      assessmentType: z.string().trim().max(80).optional(),
      description:    z.string().trim().max(500).optional(),
      mode:           z.enum(["test", "live"]).optional(),
      projectId:      z.string().trim().optional(),
      creationMethod: z.enum(["ai", "custom"]),
      // Job Details
      jobTitle:        z.string().trim().max(150).optional(),
      jobDescription:  z.string().trim().max(1500).optional(),
      roleType:        z.string().trim().max(80).optional(),
      experienceRange: z.string().trim().max(50).optional(),
      skills:          z.array(z.string().trim().min(1).max(80)).max(5).optional(),
      // Question Preferences
      questionSetType: z.string().trim().max(80).optional(),
      totalMarks:      z.number().min(0).optional(),
      passMarks:       z.number().min(0).optional(),
      duration:        z.number().min(0).optional(),
      difficulty:      z.string().trim().max(30).optional(),
    }),
  }),

  updateSections: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    body: z.object({
      orgId:    z.string().min(1),
      sections: z.array(sectionSchema).max(20),
    }),
  }),

  publish: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    body:   z.object({ orgId: z.string().min(1) }),
  }),

  update: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    body: z.object({
      orgId:           z.string().min(1, "Organization ID is required"),
      name:            z.string().trim().min(1).max(150).optional(),
      jobTitle:        z.string().trim().max(150).optional(),
      jobDescription:  z.string().trim().max(1500).optional(),
      roleType:        z.string().trim().max(80).optional(),
      experienceRange: z.string().trim().max(50).optional(),
      skills:          z.array(z.string().trim().min(1).max(80)).max(5).optional(),
      questionSetType: z.string().trim().max(80).optional(),
      totalMarks:      z.number().min(0).optional(),
      passMarks:       z.number().min(0).optional(),
      duration:        z.number().min(0).optional(),
      difficulty:      z.string().trim().max(30).optional(),
      sections:        z.array(sectionSchema).max(20).optional(),
      codingProblems:  z.array(codingProblemSchema).max(20).optional(),
      isPublished:     z.boolean().optional(),
    }),
  }),

  overview: z.object({
    query: orgIdQuery.extend({
      mode:      z.enum(["test", "live"]).optional(),
      projectId: z.string().optional(),
    }),
  }),

  recentSessions: z.object({
    query: orgIdQuery.extend({
      mode:  z.enum(["test", "live"]).optional(),
      limit: z.coerce.number().min(1).max(50).optional(),
    }),
  }),

  listSmartAi: z.object({
    query: orgIdQuery.extend({ mode: z.enum(["test", "live"]).optional() }),
  }),

  smartAiSessions: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  orgIdQuery.extend({ mode: z.enum(["test", "live"]).optional() }),
  }),

  toggleActive: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  orgIdQuery,
  }),

  delete: z.object({
    params: z.object({ assessmentId: z.string().min(1) }),
    query:  orgIdQuery,
  }),
};
