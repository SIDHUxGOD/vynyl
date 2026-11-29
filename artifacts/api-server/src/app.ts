import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import router from "./routes";
import { logger } from "./lib/logger";
import { authMiddleware } from "./middlewares/authMiddleware";
import { publicLimiter, authLimiter } from "./middlewares/rateLimiter";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// Build the allowed-origins list from env (comma-separated) + Render external URL
const ALLOWED_ORIGINS = new Set([
  ...(process.env.ALLOWED_ORIGINS?.split(",").map(s => s.trim()).filter(Boolean) ?? []),
  ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL] : []),
  "https://vynyl.onrender.com",
]);
app.use(cors({
  credentials: true,
  origin: (origin, callback) => {
    // Allow: no origin (mobile app / curl / server-to-server)
    if (!origin) return callback(null, true);
    // Always allow localhost & Capacitor WebView
    if (origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) return callback(null, true);
    if (origin.startsWith("https://localhost") || origin.startsWith("capacitor://")) return callback(null, true);
    // Allow any origin in dev mode
    if (process.env.NODE_ENV !== "production") return callback(null, true);
    // In production: check against explicit allow-list
    if (ALLOWED_ORIGINS.has(origin)) return callback(null, true);
    callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
}));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  if (req.path === "/healthz") { next(); return; }
  authMiddleware(req, res, next);
});

// Rate limiting: auth routes get a tighter limit, all other API routes get a general limit
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/signup", authLimiter);
app.use("/api/auth/password-reset", authLimiter);
app.use("/api", publicLimiter);

app.use("/api", router);

// Serve frontend static files (for Capacitor app loading from this server)
const frontendDist = join(__dirname, "../../vynyl/dist/public");
app.use(express.static(frontendDist));
// SPA fallback - serve index.html for any non-API, non-file route
app.use((req, res, next) => {
  if (req.path.startsWith("/api")) return next();
  if (req.method !== "GET") return next();
  const ext = req.path.split(".").pop();
  if (ext && ext.length <= 4) return next();
  res.sendFile(join(frontendDist, "index.html"));
});

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error({ err }, "Unhandled server error");
  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default app;
