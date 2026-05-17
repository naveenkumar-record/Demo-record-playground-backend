import { UserModel } from "../models/user.model";

export const userService = {
  findByEmail(email: string) {
    return UserModel.findOne({ email: email.toLowerCase() });
  },

  findByUserId(userId: string) {
    return UserModel.findOne({ userId });
  },
};
