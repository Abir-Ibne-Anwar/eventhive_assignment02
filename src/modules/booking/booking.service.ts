import {pool} from "../../config/db";
import AppError from "../../utils/AppError";

const createBookingIntoDB = async (payload: any, userId: number)=> {
    const {event_id, tickets_booked}= payload?? {};

    const errors: { field: string; message: string }[] = [];
    if(!Number.isInteger(event_id) || event_id <= 0 || event_id > 2147483647)
        errors.push({ field: "event_id", message: "Valid event id is required" });
    
    if(!Number.isInteger(tickets_booked) || tickets_booked < 1)
        errors.push({ field: "tickets_booked", message:"Must be at least 1" });

    if(errors.length> 0){
        throw new AppError(400,"Validation Error", errors);
    }

    const client = await pool.connect();
    try{
        await client.query("BEGIN");
        const eventResult = await client.query(`
            SELECT * FROM events WHERE id = $1 FOR UPDATE`,[event_id],
        );
    const event = eventResult.rows[0];

    if(!event) {
      throw new AppError(404,"Event not found");
    }
    if(event.organizer_id === userId){
      throw new AppError(403,"Organizers cannot book their own events");
    }
    if(new Date(event.date) <= new Date()){
      throw new AppError(400,"Event has already passed");
    }
    if(event.available_seats < tickets_booked){
      throw new AppError(400,"Insufficient available seats for this event");
    }
    await client.query(`
        UPDATE events
        SET available_seats = available_seats - $1, updated_at = NOW()
        WHERE id = $2`,
        [tickets_booked, event_id],
    );

    const bookingResult = await client.query(`
        INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
        VALUES ($1, $2, $3::int, $3::int * $4::numeric)
        RETURNING *`,
       [event_id, userId, tickets_booked, event.price],
    );
    await client.query("COMMIT");
    return bookingResult.rows[0];
    } catch(error) {
        await client.query("ROLLBACK");
        throw error;
    } finally{
        client.release();
    }
    
};

const getMyBookingFromDB = async (userId: number)=>{
    const result = await pool.query(`
        SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
        e.id AS event_id, e.title, e.date, e.location
        FROM bookings b
        JOIN events e ON e.id = b.event_id
        WHERE b.attendee_id = $1
        ORDER BY b.created_at DESC, b.id DESC`,
        [userId],
    );
    return result.rows.map((row)=> ({
    id: row.id,
    event:{
        id: row.event_id,
        title: row.title,
        date: row.date,
        location: row.location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
    }));

};
const cancelBookingIntoDB = async (idParam: string, userId: number)=> {
    const id = Number(idParam);
    if(!Number.isInteger(id) || id<= 0 || id > 2147483647){
        throw new AppError(400,"Invalid Booking id");
    }

    const client = await pool.connect();
    try{
        await client.query("BEGIN");
        const bookingResult = await client.query(`
            SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
            [id],
        );
        const booking = bookingResult.rows[0];

        if(!booking){
            throw new AppError(404, "Booking not found");
        }
        if (booking.attendee_id !== userId){
            throw new AppError(403, "Forbidden: this booking belongs to another user");
        }
        if(booking.status === "cancelled"){
            throw new AppError(409, "Booking is already cancelled");
        }

        const eventResult = await client.query(`
            SELECT date FROM events WHERE id = $1 FOR UPDATE`,
            [booking.event_id],
        );
        if(new Date(eventResult.rows[0].date) <= new Date()){
            throw new AppError(400,"Cannot cancel booking ticket after the event started");
        }

        const updated = await client.query(`
            UPDATE bookings
            SET status = 'cancelled', updated_at = NOW()
            WHERE id = $1
            RETURNING *`,
            [id],
        );
        await client.query(`
            UPDATE events SET available_seats = available_seats + $1, updated_at = NOW()
            WHERE id = $2`,
            [booking.tickets_booked, booking.event_id],
        );
        await client.query("COMMIT");
        return updated.rows[0];

    } catch (error){
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const bookingService = { 
    createBookingIntoDB,
    getMyBookingFromDB,
    cancelBookingIntoDB
};