import type{Request, Response} from "express";
import {bookingService} from "./booking.service";
const createBooking = async (req: Request, res: Response)=> {
    const result = await bookingService.createBookingIntoDB(req.body, req.user!.id);
    res.status(201).json({
        success: true,
        message: "Ticket Booked Successfully",
        data: result,
    });
};

const getMyBooking = async (req: Request, res: Response) =>{
  const result = await bookingService.getMyBookingFromDB(req.user!.id);

  res.status(200).json({
    success: true,
    message: "Bookings Retrieved successfully",
    data: result,
  });
};

const cancelBooking = async (req: Request, res: Response)=> {
    const result = await bookingService.cancelBookingIntoDB(
        req.params.id as string,
        req.user!.id,
    );
    res.status(200).json({
    success: true,
    message: "Booking cancelled successfully",
    data: result,
  });
};

export const bookingController = {createBooking, getMyBooking, cancelBooking};