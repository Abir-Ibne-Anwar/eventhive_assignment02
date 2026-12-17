import {AppError} from "../../utils/AppError";
import { pool } from "../../config/db";
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import config from "../../config/env";

const signupUserIntoDB = async (payload:any) => {
    const {name,email,password,role} = payload?? {};

    const error: {field: string; message: string}[] = [];
    if(typeof name !=="string" || name.trim() ==="")
        error.push({field:"name", message: "Name is Required"});

    if(typeof email !=="string" || !/^\S+@\S+\.\S+$/.test(email))
        error.push({field:"email", message: "email is Required"});

    if(typeof password !=="string" || password.length< 4 )
        error.push({field:"password", message: "password must be 4 characters"});

    if(role !== undefined && role !=="attendee" && role !=="organizer")
        error.push({field:"role", message: "Role must be attendee or organizer"});

    if(error.length > 0){
        throw new AppError(400, "Validation Error", error);
    }
    
    const existing = await pool.query(`
        SELECT id FROM users WHERE email =$1
        `,[email]
    );
        if(existing.rowCount && existing.rowCount> 0){
            throw new AppError(409,"email allready registered");
        }
    const hashedPassword = await bcrypt.hash(password,10);

    const result = await pool.query(`
        INSERT INTO users (name,email,password,role)
        VALUES ($1,$2,$3,COALESCE($4,'attendee'))
        RETURNING id, name, email, role, created_at, updated_at
        `,[name.trim(),email,hashedPassword, role?? null],
    );
    return result.rows[0];
};

const loginUserIntoDB = async (payload: any)=> {
    const {email, password} = payload?? {};

    const errors: { field: string; message: string }[] = [];
        if (typeof email !== "string" || email.trim() === "")
        errors.push({ field: "email", message: "Email is required" });
    
    if (typeof password !== "string" || password === "")
        errors.push({ field: "password", message: "Password is required" });

    if (errors.length > 0) {
        throw new AppError(400, "Validation failure", errors);
    }

    const result = await pool.query(`
        SELECT id, name, email, password, role FROM users WHERE email= $1
        `,[email],
    );
    const user = result.rows[0];
        if(!user){
            throw new AppError(401,"Invalid email or password");
        }
    const isMatch = await bcrypt.compare(password, user.password);
        if(!isMatch){
            throw new AppError(401,"Invalid email or password");
        }
    const options: SignOptions = {
    expiresIn: config.jwt_expires_in || "7d",
    };
    
    const token = jwt.sign(
        {id: user.id, role: user.role },
        config.jwt_secret,
        options
        );
        return{
            user: {id: user.id, name: user.name, email: user.email, role: user.role},token
        };
};
export const authService = {
    signupUserIntoDB,
    loginUserIntoDB
};