import AppError from '../utils/AppError';
import type { Request, Response, NextFunction} from 'express';

const errorMiddleware = (req: Request, res: Response, err: unknown, next: NextFunction,) => {
    if(err instanceof AppError){
        res.status(err.statusCode).json({
            success: false,
            message: err.message, ...(err.errors && {error: err.errors}),
        });
    } else {
        console.error(err);
        res.status(500).json({
            success: false,
            message: "Internal SERVER error",
        });
    }
};
export default errorMiddleware;
