import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { env } from "./config/env";
import { AppError } from "./lib/app-error";
import { errorHandler } from "./middleware/error-handler";

// A function (not top-level code) so tests can build an app without starting a server.
export function createApp() {
  const app = express();

  app.use(helmet()); // sets safe default security headers
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true })); // ONE allowed origin, never "*"
  app.use(express.json({ limit: "10kb" })); // small body limit blocks oversized payloads
  app.use(cookieParser());
  if (env.NODE_ENV !== "test") app.use(morgan("dev")); // logs method + URL + status, NOT bodies

  app.get("/api/v1/health", (_req, res) => {
    res.json({ success: true, data: { status: "ok" } });
  });

  // Anything not matched above is a 404 in our standard envelope.
  app.use((_req, _res, next) => next(new AppError(404, "NOT_FOUND", "Route not found")));
  app.use(errorHandler); // MUST be last

  return app;
}
