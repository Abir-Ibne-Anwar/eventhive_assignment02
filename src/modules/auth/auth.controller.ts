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
const login = async (req: Request, res: Response)=> {
    const result = await authService.loginUserIntoDB(req.body);
    res.status(200).json({
        success: true,
        message: "User logged in Successfully",
        data: result,
    });
};
export const authController = {signup, login};