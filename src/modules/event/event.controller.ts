import type{Request, Response} from "express";
import {eventService}from "./event.service";

const createEvent = async (req: Request, res: Response)=> {
    const result = await eventService.createEventIntoDB(req.body, req.user!.id);
    res.status(201).json({
        success: true,
        message: "Event created Successfully",
        data: result,
    });
};
export const eventController = {createEvent};