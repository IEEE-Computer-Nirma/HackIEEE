import { NextRequest, NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { getCachedAdminUser, getCachedAuthUser, type CachedAdminUser } from "@/app/lib/db-cache";

type AdminAccess =
  | { ok: true; user: User; admin: CachedAdminUser }
  | { ok: false; response: NextResponse };

const deny = (status: number, body: Record<string, unknown>): AdminAccess => ({
  ok: false,
  response: NextResponse.json({ success: false, ...body }, { status }),
});

/** Every /api/admin route starts here: a valid session whose email is active in admin_users. */
export async function requireAdmin(req: NextRequest): Promise<AdminAccess> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return deny(401, { error: "Unauthorized: Missing authentication token. Please sign in with Google." });
  }

  const { user, error } = await getCachedAuthUser(authHeader.replace("Bearer ", "").trim());
  if (error || !user?.email) {
    return deny(401, { error: "Unauthorized: Invalid or expired session. Please sign in again." });
  }

  const userEmail = user.email.toLowerCase().trim();
  const admin = await getCachedAdminUser(userEmail);
  if (!admin) {
    return deny(403, {
      error: `Access Denied: The account "${userEmail}" is not authorized. You must be in the organizer whitelist.`,
      userEmail,
    });
  }
  return { ok: true, user, admin };
}
