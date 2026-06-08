import { SkillModel } from "../models/skill.model";
import {
  getRecordStudioRecordModel,
  RecordStudioSkillEntry,
} from "../models/record-studio-record.model";

export const getAllSkills = async () => {
  const skills = await SkillModel.find({ isActive: true }, { skillId: 1, name: 1, })
    .sort({ name: 1 })
    .lean();

  return skills;
};

export const getSkillEntriesByIds = async (
  skillIds: string[]
): Promise<RecordStudioSkillEntry[]> => {
  const skills = await SkillModel.find(
    { skillId: { $in: skillIds }, isActive: true },
    { skillId: 1, name: 1, _id: 0 }
  ).lean();

  const skillById = new Map(skills.map((skill) => [skill.skillId, skill.name]));

  return skillIds.map((skillId) => ({
    skillId,
    name: skillById.get(skillId) ?? skillId,
  }));
};

type SubmitRecordParams = {
  webhookEventId?: string;
  orgId: string;
  keyId: string;
  mode: "test" | "live";
  courseName: string;
  skills: RecordStudioSkillEntry[];
  username: string;
  userEmail: string;
};

export const submitRecordStudioRecord = async ({
  webhookEventId,
  orgId,
  keyId,
  mode,
  courseName,
  skills,
  username,
  userEmail,
}: SubmitRecordParams) => {
  if (webhookEventId) {
    const existingRecord = await getRecordStudioRecordModel(mode).findOne({ webhookEventId });
    if (existingRecord) {
      return {
        recordId: existingRecord.recordId,
        mode: existingRecord.mode,
        courseName: existingRecord.courseName,
        skills: existingRecord.skills,
        username: existingRecord.username,
        userEmail: existingRecord.userEmail,
        createdAt: existingRecord.createdAt,
      };
    }
  }

  const record = await getRecordStudioRecordModel(mode).create({
    webhookEventId,
    orgId,
    keyId,
    mode,
    courseName,
    skills,
    username,
    userEmail,
  });

  return {
    recordId: record.recordId,
    mode: record.mode,
    courseName: record.courseName,
    skills: record.skills,
    username: record.username,
    userEmail: record.userEmail,
    createdAt: record.createdAt,
  };
};
