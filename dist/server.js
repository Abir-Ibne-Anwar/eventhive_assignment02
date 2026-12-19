
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/config/env.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
var config = {
  port: process.env.PORT,
  connection_string: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET,
  jwt_expires_in: process.env.JWT_EXPIRES_IN
};
var env_default = config;

// src/config/db.ts
import { Pool } from "pg";
var pool = new Pool({
  connectionString: env_default.connection_string
});
var initDB = async () => {
  try {
    await pool.query(`
            CREATE TABLE IF NOT EXISTS users(
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'attendee'
            CHECK(role IN ('attendee','organizer')),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
            );
        `);
    await pool.query(`
            CREATE TABLE IF NOT EXISTS events(
            id SERIAL PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            description TEXT NOT NULL,
            category VARCHAR(100) NOT NULL,
            date TIMESTAMPTZ NOT NULL,
            location VARCHAR(255) NOT NULL,
            total_seats INT NOT NULL CHECK (total_seats >0),
            available_seats INT NOT NULL
            CHECK (available_seats >= 0 AND available_seats <= total_seats),
            price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
            organizer_id INT NOT NULL REFERENCES users(id),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
            );
        `);
    await pool.query(`
            CREATE TABLE IF NOT EXISTS bookings(
            id SERIAL PRIMARY KEY,
            event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            attendee_id INT NOT NULL REFERENCES users(id),
            tickets_booked INT NOT NULL CHECK (tickets_booked> 0),
            total_price NUMERIC(10,2) NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
            CHECK (status IN ('confirmed', 'cancelled')),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
            );
        `);
    console.log("Database CONNECTED");
  } catch (error) {
    console.log("Database connection failed", error);
    throw error;
  }
};

// src/app.ts
import express from "express";

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/utils/AppError.ts
var AppError = class extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
  statusCode;
  errors;
};
var AppError_default = AppError;

// src/modules/auth/auth.service.ts
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
var signupUserIntoDB = async (payload) => {
  const { name, email, password, role } = payload ?? {};
  const error = [];
  if (typeof name !== "string" || name.trim() === "")
    error.push({ field: "name", message: "Name is Required" });
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email))
    error.push({ field: "email", message: "email is Required" });
  if (typeof password !== "string" || password.length < 4)
    error.push({ field: "password", message: "password must be 4 characters" });
  if (role !== void 0 && role !== "attendee" && role !== "organizer")
    error.push({ field: "role", message: "Role must be attendee or organizer" });
  if (error.length > 0) {
    throw new AppError(400, "Validation Error", error);
  }
  const existing = await pool.query(
    `
        SELECT id FROM users WHERE email =$1
        `,
    [email]
  );
  if (existing.rowCount && existing.rowCount > 0) {
    throw new AppError(409, "email allready registered");
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `
        INSERT INTO users (name,email,password,role)
        VALUES ($1,$2,$3,COALESCE($4,'attendee'))
        RETURNING id, name, email, role, created_at, updated_at
        `,
    [name.trim(), email, hashedPassword, role ?? null]
  );
  return result.rows[0];
};
var loginUserIntoDB = async (payload) => {
  const { email, password } = payload ?? {};
  const errors = [];
  if (typeof email !== "string" || email.trim() === "")
    errors.push({ field: "email", message: "Email is required" });
  if (typeof password !== "string" || password === "")
    errors.push({ field: "password", message: "Password is required" });
  if (errors.length > 0) {
    throw new AppError(400, "Validation failure", errors);
  }
  const result = await pool.query(
    `
        SELECT id, name, email, password, role FROM users WHERE email= $1
        `,
    [email]
  );
  const user = result.rows[0];
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }
  const options = {
    expiresIn: env_default.jwt_expires_in || "7d"
  };
  const token = jwt.sign(
    { id: user.id, role: user.role },
    env_default.jwt_secret,
    options
  );
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token
  };
};
var authService = {
  signupUserIntoDB,
  loginUserIntoDB
};

// src/modules/auth/auth.controller.ts
var signup = async (req, res) => {
  const result = await authService.signupUserIntoDB(req.body);
  res.status(201).json({
    success: true,
    message: "User register Successfully",
    data: result
  });
};
var login = async (req, res) => {
  const result = await authService.loginUserIntoDB(req.body);
  res.status(200).json({
    success: true,
    message: "User logged in Successfully",
    data: result
  });
};
var authController = { signup, login };

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/signup", authController.signup);
router.post("/login", authController.login);
var authRoute = router;

// src/middleware/error.middleware.ts
var errorMiddleware = (err, req, res, next) => {
  if (err instanceof AppError_default) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...err.errors && { error: err.errors }
    });
  } else {
    console.error(err);
    res.status(500).json({
      success: false,
      message: "Internal SERVER Error"
    });
  }
};
var error_middleware_default = errorMiddleware;

// src/modules/event/event.route.ts
import { Router as Router2 } from "express";

// src/middleware/auth.middleware.ts
import jwt2 from "jsonwebtoken";
var auth = (...roles) => {
  return (req, res, next) => {
    const header = req.headers.authorization;
    if (!header) {
      throw new AppError_default(401, "Unauthorized: token is missing");
    }
    const token = header.replace("Bearer ", "");
    let decoded;
    try {
      decoded = jwt2.verify(token, env_default.jwt_secret);
    } catch {
      throw new AppError_default(401, "Unauthorized: Invalid token");
    }
    if (typeof decoded.id !== "number" || decoded.role !== "attendee" && decoded.role !== "organizer") {
      throw new AppError_default(401, "Unauthorized: invalid token");
    }
    if (roles.length > 0 && !roles.includes(decoded.role)) {
      throw new AppError_default(403, "Forbidden do not have permission");
    }
    req.user = { id: decoded.id, role: decoded.role };
    next();
  };
};
var auth_middleware_default = auth;

// src/modules/event/event.service.ts
var createEventIntoDB = async (payload, organizerId) => {
  const { title, description, category, date, location, total_seats, price } = payload ?? {};
  const errors = [];
  if (typeof title !== "string" || title.trim() === "")
    errors.push({ field: "title", message: "Title is required" });
  if (typeof description !== "string" || description.trim() === "")
    errors.push({ field: "description ", message: "description is required" });
  if (typeof category !== "string" || category.trim() === "")
    errors.push({ field: "category ", message: "category is required" });
  if (typeof location !== "string" || location.trim() === "")
    errors.push({ field: "location", message: "location is required" });
  if (typeof date !== "string" || Number.isNaN(Date.parse(date)))
    errors.push({ field: "date", message: "Valid date is required" });
  if (!Number.isInteger(total_seats) || total_seats <= 0)
    errors.push({ field: "price", message: "Price must be 0 or greater" });
  if (typeof price !== "number" || price < 0)
    errors.push({ field: "price", message: "Price must be 0 or greater" });
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  const result = await pool.query(
    `
        INSERT INTO events
        (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
        VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8)
        RETURNING *
        `,
    [title.trim(), description.trim(), category.trim(), date, location.trim(), total_seats, price, organizerId]
  );
  return result.rows[0];
};
var getAllEventFromDB = async (search) => {
  if (search) {
    const result2 = await pool.query(
      `
            SELECT * FROM events
            WHERE title ILIKE $1 OR description ILIKE $1
            ORDER BY created_at DESC`,
      [`%${search}%`]
    );
    return result2.rows;
  }
  const result = await pool.query(`
        SELECT * FROM events ORDER BY created_at DESC
    `);
  return result.rows;
};
var getSingleEventFromDB = async (idParam) => {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError_default(400, "Invalid event id");
  }
  const eventResult = await pool.query(
    `
        SELECT * FROM events WHERE id = $1
        `,
    [id]
  );
  const event = eventResult.rows[0];
  if (!event) {
    throw new AppError_default(404, "Event not found");
  }
  const organizerResult = await pool.query(
    `
        SELECT id, name, email FROM users WHERE id = $1
        `,
    [event.organizer_id]
  );
  return { ...event, organizer: organizerResult.rows[0] };
};
var updateEventIntoDB = async (idParam, payload, userId) => {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError_default(400, "Invalid event id");
  }
  const eventResult = await pool.query(`SELECT * FROM events WHERE id = $1`, [id]);
  const event = eventResult.rows[0];
  if (!event) {
    throw new AppError_default(404, "Event not found");
  }
  if (event.organizer_id !== userId) {
    throw new AppError_default(403, "Forbidden: you are not the owner of event");
  }
  const body = payload ?? {};
  const allowed = ["title", "description", "category", "date", "location", "total_seats", "price"];
  const fields = allowed.filter((key) => body[key] !== void 0);
  if (fields.length === 0) {
    throw new AppError_default(400, "At least one field is required to update");
  }
  const errors = [];
  for (const key of ["title", "description", "category", "location"]) {
    if (body[key] !== void 0 && (typeof body[key] !== "string" || body[key].trim() === ""))
      errors.push({ field: key, message: `${key} must be a non-empty string` });
  }
  if (body.date !== void 0 && (typeof body.date !== "string" || Number.isNaN(Date.parse(body.date))))
    errors.push({ field: "date", message: "Valid date is required" });
  if (body.total_seats !== void 0 && (!Number.isInteger(body.total_seats) || body.total_seats <= 0))
    errors.push({ field: "total_seats", message: "Total seats must be greater than 0" });
  if (body.price !== void 0 && (typeof body.price !== "number" || body.price < 0))
    errors.push({ field: "price", message: "Price must be 0 or greater" });
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  const sets = [];
  const values = [];
  for (const key of fields) {
    values.push(typeof body[key] === "string" ? body[key].trim() : body[key]);
    sets.push(`${key} = $${values.length}`);
  }
  if (body.total_seats !== void 0) {
    const soldResult = await pool.query(
      `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
        FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
      [id]
    );
    const available = body.total_seats - soldResult.rows[0].sold;
    if (available < 0) {
      throw new AppError_default(400, "Total seats cannot be less than tickets already sold");
    }
    values.push(available);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push(`updated_at = NOW()`);
  values.push(id);
  const result = await pool.query(
    `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values
  );
  return result.rows[0];
};
var deleteEventFromDB = async (idParam, userId) => {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError_default(400, "Invalid event id");
  }
  const eventResult = await pool.query(`SELECT * FROM events WHERE id = $1`, [id]);
  const event = eventResult.rows[0];
  if (!event) {
    throw new AppError_default(404, "Event not found");
  }
  if (event.organizer_id !== userId) {
    throw new AppError_default(403, "Forbidden: you are not the owner of this event");
  }
  const confirmed = await pool.query(
    `
        SELECT 1 FROM bookings WHERE 
        event_id = $1 AND status ='confirmed' LIMIT 1`,
    [id]
  );
  if (confirmed.rowCount && confirmed.rowCount > 0) {
    throw new AppError_default(400, "Cannot delete an event that has confirmed bookings");
  }
  await pool.query(`DELETE FROM events WHERE id =$1`, [id]);
};
var eventService = {
  createEventIntoDB,
  getAllEventFromDB,
  getSingleEventFromDB,
  updateEventIntoDB,
  deleteEventFromDB
};

// src/modules/event/event.controller.ts
var createEvent = async (req, res) => {
  const result = await eventService.createEventIntoDB(req.body, req.user.id);
  res.status(201).json({
    success: true,
    message: "Event created Successfully",
    data: result
  });
};
var getAllEvents = async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : void 0;
  const result = await eventService.getAllEventFromDB(search);
  res.status(200).json({
    successs: true,
    message: "Events retrived Successfully",
    data: result
  });
};
var getSingleEvent = async (req, res) => {
  const result = await eventService.getSingleEventFromDB(req.params.id);
  res.status(200).json({
    successs: true,
    message: "Events retrived Successfully",
    data: result
  });
};
var updateEvent = async (req, res) => {
  const result = await eventService.updateEventIntoDB(
    req.params.id,
    req.body,
    req.user.id
  );
  res.status(200).json({
    success: true,
    message: "Event Updated successfully",
    data: result
  });
};
var deleteEvent = async (req, res) => {
  await eventService.deleteEventFromDB(req.params.id, req.user.id);
  res.status(200).json({
    success: true,
    message: "Event deleted successfully",
    data: null
  });
};
var eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent
};

// src/modules/event/event.route.ts
var router2 = Router2();
router2.post("/", auth_middleware_default("organizer"), eventController.createEvent);
router2.get("/", eventController.getAllEvents);
router2.get("/:id", eventController.getSingleEvent);
router2.patch("/:id", auth_middleware_default("organizer"), eventController.updateEvent);
router2.delete("/:id", auth_middleware_default("organizer"), eventController.deleteEvent);
var eventRoute = router2;

// src/modules/booking/booking.route.ts
import { Router as Router3 } from "express";

// src/modules/booking/booking.service.ts
var createBookingIntoDB = async (payload, userId) => {
  const { event_id, tickets_booked } = payload ?? {};
  const errors = [];
  if (!Number.isInteger(event_id) || event_id <= 0 || event_id > 2147483647)
    errors.push({ field: "event_id", message: "Valid event id is required" });
  if (!Number.isInteger(tickets_booked) || tickets_booked < 1)
    errors.push({ field: "tickets_booked", message: "Must be at least 1" });
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      `
            SELECT * FROM events WHERE id = $1 FOR UPDATE`,
      [event_id]
    );
    const event = eventResult.rows[0];
    if (!event) {
      throw new AppError_default(404, "Event not found");
    }
    if (event.organizer_id === userId) {
      throw new AppError_default(403, "Organizers cannot book their own events");
    }
    if (new Date(event.date) <= /* @__PURE__ */ new Date()) {
      throw new AppError_default(400, "Event has already passed");
    }
    if (event.available_seats < tickets_booked) {
      throw new AppError_default(400, "Insufficient available seats for this event");
    }
    await client.query(
      `
        UPDATE events
        SET available_seats = available_seats - $1, updated_at = NOW()
        WHERE id = $2`,
      [tickets_booked, event_id]
    );
    const bookingResult = await client.query(
      `
        INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
        VALUES ($1, $2, $3::int, $3::int * $4::numeric)
        RETURNING *`,
      [event_id, userId, tickets_booked, event.price]
    );
    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var getMyBookingFromDB = async (userId) => {
  const result = await pool.query(
    `
        SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
        e.id AS event_id, e.title, e.date, e.location
        FROM bookings b
        JOIN events e ON e.id = b.event_id
        WHERE b.attendee_id = $1
        ORDER BY b.created_at DESC, b.id DESC`,
    [userId]
  );
  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.title,
      date: row.date,
      location: row.location
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at
  }));
};
var cancelBookingIntoDB = async (idParam, userId) => {
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError_default(400, "Invalid Booking id");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookingResult = await client.query(
      `
            SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
      [id]
    );
    const booking = bookingResult.rows[0];
    if (!booking) {
      throw new AppError_default(404, "Booking not found");
    }
    if (booking.attendee_id !== userId) {
      throw new AppError_default(403, "Forbidden: this booking belongs to another user");
    }
    if (booking.status === "cancelled") {
      throw new AppError_default(409, "Booking is already cancelled");
    }
    const eventResult = await client.query(
      `
            SELECT date FROM events WHERE id = $1 FOR UPDATE`,
      [booking.event_id]
    );
    if (new Date(eventResult.rows[0].date) <= /* @__PURE__ */ new Date()) {
      throw new AppError_default(400, "Cannot cancel booking ticket after the event started");
    }
    const updated = await client.query(
      `
            UPDATE bookings
            SET status = 'cancelled', updated_at = NOW()
            WHERE id = $1
            RETURNING *`,
      [id]
    );
    await client.query(
      `
            UPDATE events SET available_seats = available_seats + $1, updated_at = NOW()
            WHERE id = $2`,
      [booking.tickets_booked, booking.event_id]
    );
    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var bookingService = {
  createBookingIntoDB,
  getMyBookingFromDB,
  cancelBookingIntoDB
};

// src/modules/booking/booking.controller.ts
var createBooking = async (req, res) => {
  const result = await bookingService.createBookingIntoDB(req.body, req.user.id);
  res.status(201).json({
    success: true,
    message: "Ticket Booked Successfully",
    data: result
  });
};
var getMyBooking = async (req, res) => {
  const result = await bookingService.getMyBookingFromDB(req.user.id);
  res.status(200).json({
    success: true,
    message: "Bookings Retrieved successfully",
    data: result
  });
};
var cancelBooking = async (req, res) => {
  const result = await bookingService.cancelBookingIntoDB(
    req.params.id,
    req.user.id
  );
  res.status(200).json({
    success: true,
    message: "Booking cancelled successfully",
    data: result
  });
};
var bookingController = { createBooking, getMyBooking, cancelBooking };

// src/modules/booking/booking.route.ts
var router3 = Router3();
router3.post("/", auth_middleware_default("attendee", "organizer"), bookingController.createBooking);
router3.get("/", auth_middleware_default("attendee", "organizer"), bookingController.getMyBooking);
router3.patch("/:id/cancel", auth_middleware_default("attendee", "organizer"), bookingController.cancelBooking);
var bookingRoute = router3;

// src/app.ts
var app = express();
app.use(express.json());
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SERVER is Running"
  });
});
app.use(error_middleware_default);
var app_default = app;

// src/server.ts
var serverRunning = async () => {
  await initDB();
  app_default.listen(Number(env_default.port) || 8e3, () => {
    console.log(`Express server running on port ${env_default.port}`);
  });
};
serverRunning();
//# sourceMappingURL=server.js.map