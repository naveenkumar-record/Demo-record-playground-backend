import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { notFoundHandler, globalErrorHandler } from "./middlewares/error.middleware";
import { apiRoutes } from "./routes";

const app = express();

app.set("etag", false);

const STATIC_ORIGINS = [
  "http://localhost:3000",
  "https://record-studio-frontend.vercel.app",
  "https://skills.userecord.io",
  "https://workforce.userecord.io",
  "https://workforce-staging.vercel.app"
];

if (process.env.CLIENT_URL && !STATIC_ORIGINS.includes(process.env.CLIENT_URL)) {
  STATIC_ORIGINS.push(process.env.CLIENT_URL);
}

function isOriginAllowed(origin: string): boolean {
  if (STATIC_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/record-studio-frontend[^.]*\.vercel\.app$/.test(origin)) return true;
  return false;
}

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error(`CORS: origin not allowed - ${origin}`));
    },
    credentials: true,
  }),
);

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    frameguard: false,
  }),
);

app.use(morgan("dev"));
app.use(
  express.json({
    // Capture the raw body buffer so the webhook controller can verify
    // Meta's X-Hub-Signature-256 HMAC without a separate raw-body middleware.
    verify: (req: express.Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.status(200).json({ success: true, message: "Backend is healthy" });
});

app.use("/api/v1", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use("/api/v1", apiRoutes);

app.get("/debug", (_req, res) => {
  res.send("Debug route works");
});

app.get("/api/v1/debug", (_req, res) => {
  res.send("API v1 working");
});

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
