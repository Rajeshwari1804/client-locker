import { supabaseAdmin } from "./supabase";

export interface ActivityParams {
  userId: string | null;
  fileId?: string | null;
  clientId?: string | null;
  action: string;
  blocked: boolean;
}

/**
 * Insert a row into activity_log.
 * Never throws — logging failure must not break the main request.
 */
export async function logActivity(params: ActivityParams): Promise<void> {
  try {
    await supabaseAdmin.from("activity_log").insert({
      user_id: params.userId,
      file_id: params.fileId ?? null,
      client_id: params.clientId ?? null,
      action: params.action,
      blocked: params.blocked,
    });
  } catch (err) {
    console.error("[activity_log] insert failed:", err);
  }
}
