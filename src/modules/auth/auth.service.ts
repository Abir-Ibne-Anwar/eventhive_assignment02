import { getSystemErrorMessage } from "node:util";
import {AppError} from "../../utils/AppError";
import { pool } from "../../config/db";
import bcrypt from "bcrypt";

const signupUserIntoDB = async (payload:any) => {
    const {name,email,password,role} = payload?? {};

    const error: {field: string; message: string}[] = [];
    if(typeof name !=="string" || name.trim() ==="")
        error.push({field:"name", message: "Name is Requird"});

    if(typeof email !=="string" || !/^\S+@\S+\.\S+$/.test(email))
        error.push({field:"email", message: "email is Requird"});

    if(typeof password !=="string" || password.length< 4 )
        error.push({field:"password", message: "paassword must be 4 charaters"});

    if(role !=="undefined" && role !=="attendee" && role !=="organizer")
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
export const authService = {signupUserIntoDB};