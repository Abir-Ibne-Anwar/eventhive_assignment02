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

const getAllEvents = async (req: Request, res: Response)=> {
    const search = typeof req.query.search ==="string"? req.query.search: undefined;
    const result = await eventService.getAllEventFromDB(search);
    res.status(200).json({
        successs: true,
        message: "Events retrived Successfully",
        data: result,
    });
};

const getSingleEvent = async (req: Request, res: Response)=> {
    const result = await eventService.getSingleEventFromDB(req.params.id as string);
    res.status(200).json({
        successs: true,
        message: "Events retrived Successfully",
        data: result,
    });
};

export const eventController = {createEvent, getAllEvents, getSingleEvent};