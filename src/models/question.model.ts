import mongoose, { Document, Schema } from "mongoose";

export type Difficulty   = "Easy" | "Medium" | "Hard";
export type QuestionType = "MCQ" | "True/False" | "Short Answer" | "Long Answer" | "Coding";

export interface IQuestion extends Document {
  assessmentId:        string;               // custom string ID, never ObjectId
  title:               string;               // coding problem title (empty for other types)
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
}

const codingTestCaseSchema = new Schema(
  {
    input:          { type: String, default: "" },
    expectedOutput: { type: String, default: "" },
    explanation:    { type: String, default: "" },
    isHidden:       { type: Boolean, default: false },
  },
  { _id: false },
);

const questionSchema = new Schema<IQuestion>(
  {
    assessmentId: {
      type:     String,      // string field – never store/query by ObjectId
      required: true,
      index:    true,
    },
    title: { type: String, default: "" },
    type: {
      type:     String,
      enum:     ["MCQ", "True/False", "Short Answer", "Long Answer", "Coding"],
      required: true,
    },
    question:            { type: String, required: true },
    options:             [{ type: String }],
    correctAnswer:       { type: String, default: "" },
    sampleSolution:      { type: String, default: "" },
    programmingLanguage: { type: String, default: "" },
    codingTestCases:     { type: [codingTestCaseSchema], default: [] },
    difficulty: {
      type:    String,
      enum:    ["Easy", "Medium", "Hard"],
      default: "Medium",
    },
    marks:            { type: Number, required: true, min: 0 },
    skills:           [{ type: String }],
    order:            { type: Number, default: 0 },
    questionSetIndex: { type: Number, default: 0 },
  },
  { timestamps: true },
);

questionSchema.index({ assessmentId: 1, questionSetIndex: 1, order: 1 });

export default mongoose.model<IQuestion>("Question", questionSchema);
