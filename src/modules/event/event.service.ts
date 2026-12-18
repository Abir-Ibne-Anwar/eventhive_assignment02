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

const getAllEventFromDB = async (search?: string) => {
    if(search){
        const result = await pool.query(`
            SELECT * FROM events
            WHERE title ILIKE $1 OR description ILIKE $1
            ORDER BY created_at DESC`
            ,[`%${search}%`],    
        );
        return result.rows;
    }
    const result = await pool.query(`
        SELECT * FROM events ORDER BY created_at DESC
    `)
    return result.rows;
};

const getSingleEventFromDB = async (idParam: string)=> {
    const id = Number(idParam);
    if(!Number.isInteger(id) || id <= 0 || id > Number.MAX_SAFE_INTEGER) {
        throw new AppError(400, "Invalid event id");
    }

    const eventResult = await pool.query(`
        SELECT * FROM events WHERE id = $1
        `,[id]
    );
    const event = eventResult.rows[0];
    if(!event){
        throw new AppError(404, "Event not found");
    }

    const organizerResult = await pool.query(`
        SELECT id, name, email FROM users WHERE id = $1
        `, [event.organizer_id],
    );
    return {...event, organizer: organizerResult.rows[0]};
};

export const eventService = {createEventIntoDB, getAllEventFromDB, getSingleEventFromDB};