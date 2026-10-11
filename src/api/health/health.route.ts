import { Router } from "express";
import healthController from "./health.controller.js";
import asyncHandler from "../../shared/utils/async.handler.js";

const router = Router();

router.get("/", asyncHandler(healthController.live));
router.get("/live", asyncHandler(healthController.live));
router.get("/ready", asyncHandler(healthController.ready));

export default router;
