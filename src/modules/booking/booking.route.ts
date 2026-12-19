import {Router} from "express";
import auth from "../../middleware/auth.middleware";
import {bookingController} from "./booking.controller";

const router = Router();

router.post("/", auth("attendee","organizer"), bookingController.createBooking);
router.get("/", auth("attendee","organizer"), bookingController.getMyBooking);
router.patch("/:id/cancel", auth("attendee","organizer"), bookingController.cancelBooking);

export const bookingRoute = router;