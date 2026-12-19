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
    if(!Number.isInteger(id) || id <= 0 || id > 2147483647) {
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

const updateEventIntoDB = async (idParam: string, payload: any, userId: number)=> {
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
        throw new AppError(400, "Invalid event id");
    }

    const eventResult = await pool.query(`SELECT * FROM events WHERE id = $1`,[id]);
    const event = eventResult.rows[0];
    if (!event) {
        throw new AppError(404,"Event not found");
  }
    if (event.organizer_id!== userId) {
        throw new AppError(403, "Forbidden: you are not the owner of event");
    }

    const body = payload?? {};
    const allowed = ["title", "description", "category", "date", "location", "total_seats", "price"];
    const fields = allowed.filter((key) => body[key] !== undefined);

    if (fields.length === 0) {
        throw new AppError(400, "At least one field is required to update");
    }

    const errors: { field: string; message: string }[] = [];
    for (const key of ["title", "description", "category", "location"]) {
    if (body[key] !== undefined && (typeof body[key] !== "string" || body[key].trim() === ""))
      errors.push({ field: key, message: `${key} must be a non-empty string` });
        }
    if (body.date !== undefined && (typeof body.date !== "string" || Number.isNaN(Date.parse(body.date))))
        errors.push({ field: "date", message: "Valid date is required" });
    if (body.total_seats !== undefined && (!Number.isInteger(body.total_seats) || body.total_seats <= 0))
        errors.push({ field: "total_seats", message: "Total seats must be greater than 0" });
    if (body.price !== undefined && (typeof body.price !== "number" || body.price < 0))
        errors.push({ field: "price", message: "Price must be 0 or greater" });

    if (errors.length > 0) {
        throw new AppError(400, "Validation Error", errors);
    }

    const sets: string[] = [];
    const values: unknown[] = [];

    for (const key of fields) {
        values.push(typeof body[key] === "string"? body[key].trim(): body[key]);
        sets.push(`${key} = $${values.length}`);
    }

    if (body.total_seats!== undefined) {
    const soldResult = await pool.query(
        `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
        FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
        [id],
    );
    const available = body.total_seats - soldResult.rows[0].sold;
    if (available < 0) {
        throw new AppError(400, "Total seats cannot be less than tickets already sold");
    }
    values.push(available);
    sets.push(`available_seats = $${values.length}`);
    }

    sets.push(`updated_at = NOW()`);
    values.push(id);

    const result = await pool.query(
    `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values,
    );

    return result.rows[0];
};

const deleteEventFromDB = async (idParam: string, userId: number)=> {
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0 || id> 2147483647) {
        throw new AppError(400,"Invalid event id");
    }

    const eventResult = await pool.query(`SELECT * FROM events WHERE id = $1`, [id]);
    const event = eventResult.rows[0];
    if(!event){
        throw new AppError(404,"Event not found");
    }
    if(event.organizer_id !== userId){
        throw new AppError(403,"Forbidden: you are not the owner of this event");
    }
    const confirmed = await pool.query(`
        SELECT 1 FROM bookings WHERE 
        event_id = $1 AND status ='confirmed' LIMIT 1`
        ,[id],
    );
    if (confirmed.rowCount && confirmed.rowCount > 0){
        throw new AppError(400, "Cannot delete an event that has confirmed bookings");
    }
    await pool.query(`DELETE FROM events WHERE id =$1`,[id]);

};

export const eventService = {
    createEventIntoDB,
    getAllEventFromDB,
    getSingleEventFromDB,
    updateEventIntoDB,
    deleteEventFromDB
};