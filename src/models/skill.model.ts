import { Schema, model } from "mongoose";

export type SkillDocument = {
  skillId: string;
  subSkillCategoryId: string;
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const skillSchema = new Schema<SkillDocument>(
  {
    skillId: { type: String, required: true, unique: true, trim: true, index: true },
    subSkillCategoryId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "skills" },
);

export const SkillModel = model<SkillDocument>("Skill", skillSchema);
