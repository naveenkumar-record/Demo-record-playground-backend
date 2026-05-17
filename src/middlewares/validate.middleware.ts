import { NextFunction, Request, Response } from "express";
import { AnyZodObject, ZodError } from "zod";

import { HTTP_STATUS } from "../constants/http.constants";

export const validate = (schema: AnyZodObject) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(HTTP_STATUS.UNPROCESSABLE_ENTITY).json({
          success: false,
          message: "Validation failed",
          errors: error.flatten(),
        });
        return;
      }
      next(error);
    }
  };
};
