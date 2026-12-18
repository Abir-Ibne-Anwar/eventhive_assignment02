import {Router} from "express";
import auth from "../../middleware/auth.middleware";
import {eventController} from "./event.controller";

const router = Router();

router.post("/", auth("organizer"),eventController.createEvent);
router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getSingleEvent);

export const eventRoute = router;