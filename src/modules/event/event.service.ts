import {pool} from "../../config/db";
import AppError from "../../utils/AppError";

const createEventIntoDB = async (payload: any, organizerId: number)=> {
    const {title, description, category, date, location, total_seats, price} = payload?? {};
    const errors: {field: string; message: string}[] = [];

    if(typeof title !== "string" || title.trim() ==="")
        errors.push({field:"title", message:"Title is required"});
    
    if(typeof description  !== "string" || description .trim() ==="")
        errors.push({field:"description ", message:"description is required"});
        
    if(typeof category  !== "string" || category .trim() ==="")
        errors.push({field:"category ", message:"category is required"});
    
    if(typeof location !== "string" || location.trim() ==="")
        errors.push({field:"location", message:"location is required"});

    if(typeof date !== "string" || Number.isNaN(Date.parse(date)))
        errors.push({field:"date", message:"Valid date is required"});

    if(!Number.isInteger(total_seats) || total_seats <= 0)
        errors.push({field:"price", message: "Price must be 0 or greater"});

    if(typeof price !== "number" || price< 0)
        errors.push({field: "price", message: "Price must be 0 or greater"});

    if(errors.length > 0){
        throw new AppError(400,"Validation Error", errors);
    }

    const result = await pool.query(`
        INSERT INTO events
        (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
        VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8)
        RETURNING *
        `,[title.trim(), description.trim(), category.trim(), date, location.trim(), total_seats, price, organizerId],
    );
    return result.rows[0];
};
export const eventService = {createEventIntoDB};