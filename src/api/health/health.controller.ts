import { Request, Response } from "express";
import healthService from "../../infrastructure/health/health.service.js";

const healthController = {
  async live(req: Request, res: Response) {
    const result = await healthService.liveCheck();
    res.status(result.status === "ok" ? 200 : 503).json(result);
  },

  async ready(req: Request, res: Response) {
    const result = await healthService.readyCheck();
    res.status(result.status === "ok" ? 200 : 503).json(result);
  },
};

export default healthController;
