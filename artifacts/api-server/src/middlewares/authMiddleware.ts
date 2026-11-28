import { type Request, type Response, type NextFunction } from "express";
import { createClient } from "@supabase/supabase-js";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY — auth will not work");
}

const supabaseAdmin = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey)
  : null;

declare global {
  namespace Express {
    interface User {
      id: string;
      email: string | null;
      firstName: string | null;
      lastName: string | null;
      profileImageUrl: string | null;
    }

    interface Request {
      isAuthenticated(): this is AuthedRequest;
      user?: User | undefined;
    }

    export interface AuthedRequest {
      user: User;
    }
  }
}

async function upsertUser(supabaseUser: Record<string, unknown>) {
  const id = supabaseUser.id as string;
  const email = (supabaseUser.email as string) || null;
  const meta = (supabaseUser.user_metadata || {}) as Record<string, string>;
  const firstName = meta.full_name?.split(" ")[0] ?? meta.first_name ?? null;
  const lastName = meta.full_name?.split(" ").slice(1).join(" ") ?? meta.last_name ?? null;
  const profileImageUrl = (meta.avatar_url || meta.picture) as string | null;

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!existing) {
    await db.insert(usersTable).values({
      id,
      email,
      firstName,
      lastName,
      profileImageUrl,
    }).onConflictDoNothing();
  }

  return { id, email, firstName, lastName, profileImageUrl };
}

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  req.isAuthenticated = function (this: Request) {
    return this.user != null;
  } as Request["isAuthenticated"];

  // 1. Try Supabase JWT from Authorization header
  const authHeader = req.headers["authorization"];
  if (authHeader?.startsWith("Bearer ") && supabaseAdmin) {
    const token = authHeader.slice(7);
    try {
      const { data: { user: supabaseUser }, error } = await supabaseAdmin.auth.getUser(token);
      if (!error && supabaseUser) {
        req.user = await upsertUser(supabaseUser as unknown as Record<string, unknown>);
        next();
        return;
      }
    } catch {
      // Fall through to next tier
    }
  }

  // 2. Fallback: accept X-User-Id header (DEV ONLY — never in production)
  if (process.env.NODE_ENV !== "production") {
    const devUserId = req.headers["x-user-id"] as string | undefined;
    if (devUserId) {
      const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, devUserId));
      if (!existing) {
        await db.insert(usersTable).values({
          id: devUserId,
          email: `${devUserId}@vynyl.local`,
          firstName: "User",
        }).onConflictDoNothing();
      }
      req.user = { id: devUserId, email: `${devUserId}@vynyl.local`, firstName: "User", lastName: null, profileImageUrl: null };
      next();
      return;
    }
  }

  next();
}
