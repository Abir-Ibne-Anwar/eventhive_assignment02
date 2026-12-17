import type { Request, Response } from "express";
import { authService } from "./auth.service";

const signup = async (req: Request, res: Response)=> {
    const result = await authService.signupUserIntoDB(req.body);

    res.status(201).json({
        success: true,
        message: "User register Successfully",
        data: result,
    });
};
export const authController = {signup};