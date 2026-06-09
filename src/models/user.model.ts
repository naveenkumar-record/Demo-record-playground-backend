import { Schema, model, Model } from "mongoose";
import { testConn } from "../config/database";

export type UserDocument = {
  userId: string;
  email: string;
  password?: string;
  isEmailVerified: boolean;
  authProviders?: {
    google: boolean;
  };
  refreshTokens: string[];
  createdAt: Date;
  updatedAt: Date;
};

const userSchema = new Schema<UserDocument>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join(""),
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: String,
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    authProviders: {
      google: {
        type: Boolean,
      },
    },
    refreshTokens: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: "record_studio_users",
  },
);

// Live model — default mongoose connection (MONGO_URI)
export const UserModel = model<UserDocument>("User", userSchema);

// Test model — dedicated test connection (MONGO_TEST_URI)
const TestUserModel = testConn.model<UserDocument>("TestUser", userSchema, "record_studio_users");

export const getUserModel = (mode: "test" | "live"): Model<UserDocument> =>
  mode === "test" ? TestUserModel : UserModel;
