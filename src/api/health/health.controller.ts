import { Request, Response } from "express";
import healthService from "../../infrastructure/health/health.service.js";

const healthController = {
  async check(req: Request, res: Response) {
    const result = await healthService.check();
    res.status(result.status === "ok" ? 200 : 503).json(result);
  },
};

export default healthController;
