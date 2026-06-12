import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

export type QuestionRowConfig = {
  type: "mcq" | "true-false" | "short-answer" | "long-answer" | "coding";
  count: number;
  marksEach: number;
  enabled: boolean;
};

export type AssessConfig = {
  questionRows: QuestionRowConfig[];
  difficultyLevel: "easy" | "medium" | "hard";
};

export type ApiKeyDocument = {
  userId: string;
  orgId: string;
  name: string;
  keyId: string;
  apiKey: string;
  secretKey: string;
  mode: "test" | "live";
  projectId: string;
  isActive: boolean;
  verifiedProfiles: number;
  totalRequests: string;
  emailNotificationsEnabled: boolean;
  assessConfig?: AssessConfig;
  createdAt: Date;
  updatedAt: Date;
};

const apiKeySchema = new Schema<ApiKeyDocument>(
  {
    userId: { type: String, required: true, trim: true, index: true },
    orgId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    keyId: { type: String, required: true, unique: true, trim: true },
    apiKey: { type: String, required: true, unique: true, trim: true },
    secretKey: { type: String, required: true, trim: true },
    mode: { type: String, enum: ["test", "live"], required: true, default: "test" },
    projectId: { type: String, default: "", trim: true, index: true },
    isActive: { type: Boolean, required: true, default: true },
    verifiedProfiles: { type: Number, default: 0 },
    totalRequests: { type: String, default: "0" },
    emailNotificationsEnabled: { type: Boolean, default: false },
    assessConfig: {
      type: new Schema(
        {
          difficultyLevel: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
          questionRows: [
            {
              type:       { type: String, enum: ["mcq","true-false","short-answer","long-answer","coding"] },
              count:      { type: Number, default: 0 },
              marksEach:  { type: Number, default: 0 },
              enabled:    { type: Boolean, default: false },
            },
          ],
        },
        { _id: false },
      ),
      default: undefined,
    },
  },
  { timestamps: true, collection: "whitecollar_api_keys" },
);

// Live model uses the default mongoose connection (MONGO_URI).
// Test model uses the dedicated test connection (MONGO_TEST_URI).
export const ApiKeyModel = model<ApiKeyDocument>("whitecollar_api_keys", apiKeySchema);
const ApiKeyTestModel  = testConn.model<ApiKeyDocument>("whitecollar_api_keys", apiKeySchema);

export const getApiKeyModel = (mode: "test" | "live"): Model<ApiKeyDocument> =>
  mode === "test" ? ApiKeyTestModel : ApiKeyModel;
