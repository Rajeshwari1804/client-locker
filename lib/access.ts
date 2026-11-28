import { supabaseAdmin } from "./supabase";

export type UserRole = "partner" | "staff" | "auditor" | "client";

/**
 * Check whether userId can access clientId.
 * - Partners always pass.
 * - Staff and auditors must have an active, unexpired row in client_access.
 * - Clients may never access via this check (they use their own route).
 */
export async function checkAccess(
  userId: string,
  userRole: UserRole,
  clientId: string
): Promise<boolean> {
  if (userRole === "partner") return true;
  if (userRole === "client") return false; // clients use their own dedicated route

  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("client_access")
    .select("id, expires_at")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .single();

  if (error || !data) return false;

  // Block if access has an expiry that has passed
  if (data.expires_at && new Date(data.expires_at) < new Date(now)) return false;

  return true;
}

/**
 * Returns all clientIds a user has access to.
 * Partners get all clients.
 */
export async function getAccessibleClientIds(
  userId: string,
  userRole: UserRole
): Promise<string[] | "all"> {
  if (userRole === "partner") return "all";

  const now = new Date().toISOString();
  const query = supabaseAdmin
    .from("client_access")
    .select("client_id, expires_at")
    .eq("user_id", userId);

  const { data, error } = await query;
  if (error || !data) return [];

  return data
    .filter((row) => !row.expires_at || new Date(row.expires_at) >= new Date(now))
    .map((row) => row.client_id);
}

/**
 * Grant a user access to a client.
 */
export async function grantAccess(
  userId: string,
  clientId: string,
  grantedBy: string,
  expiresAt?: string
): Promise<void> {
  await supabaseAdmin.from("client_access").upsert(
    {
      user_id: userId,
      client_id: clientId,
      given_by: grantedBy,
      expires_at: expiresAt || null,
    },
    { onConflict: "user_id,client_id" }
  );
}

/**
 * Revoke a user's access to a client immediately.
 */
export async function revokeAccess(accessId: string): Promise<void> {
  await supabaseAdmin.from("client_access").delete().eq("id", accessId);
}
