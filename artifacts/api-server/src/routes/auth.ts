import { z } from "zod/v4";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const AuthUserSchema = z.object({
  id: z.string(),
  email: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  profileImageUrl: z.string().nullable(),
});

const router: IRouter = Router();

// Returns the current authenticated user — no rate limit (called on every page load)
router.get("/auth/user", (req: Request, res: Response) => {
  const user = req.isAuthenticated() ? req.user : null;
  res.json({ user: user ? AuthUserSchema.parse(user) : null });
});

// POST /auth/sync — called after Supabase sign-in to ensure user exists in our DB
router.post("/auth/sync", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthenticated" });
    return;
  }
  res.json({ user: AuthUserSchema.parse(req.user) });
});

// Auth is handled client-side via Supabase. These stubs exist for API compatibility.
router.post("/auth/login", async (_req: Request, res: Response) => {
  res.status(501).json({ error: "Login is handled by Supabase client-side" });
});

router.post("/auth/signup", async (_req: Request, res: Response) => {
  res.status(501).json({ error: "Signup is handled by Supabase client-side" });
});

router.post("/auth/password-reset", async (_req: Request, res: Response) => {
  res.status(501).json({ error: "Password reset is handled by Supabase client-side" });
});

export default router;
