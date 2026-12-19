import express, {type Request,type Response } from "express";
import { authRoute } from "./modules/auth/auth.route";
import errorMiddleware from "./middleware/error.middleware";
import {eventRoute} from "./modules/event/event.route";
import {bookingRoute} from "./modules/booking/booking.route";

const app = express();

app.use(express.json());
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);

app.get("/",(req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: "SERVER is Running",
    });
});

app.use(errorMiddleware);

export default app;