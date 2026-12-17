import type { NextFunction, Request, Response } from 'express';
import AppError from '../utils/AppError';
import jwt, {type JwtPayload } from 'jsonwebtoken';
import config from '../config/env';


type Role = "attendee" | "organizer";

const auth = (...roles: Role[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const header = req.headers.authorization;
        if (!header) {
            throw new AppError(401, "Unauthorized: token is missing");
        }

        const token = header.replace("Bearer ","");
        let decoded: JwtPayload;
        try{
            decoded = jwt.verify(token, config.jwt_secret) as JwtPayload;
        } catch {
            throw new AppError(401, "Unauthorized: Invalid token");
        }
        if(typeof decoded.id !== "number" || (decoded.role !== "attendee" && decoded.role !== "organizer")){
            throw new AppError(401,"Unauthorized: invalid token")
        }
        if(roles.length >0 && !roles.includes(decoded.role)){
            throw new AppError(403, "Forbidden do not have permission");
        }

        req.user = {id: decoded.id, role: decoded.role};
        next();
    };
};
export default auth;