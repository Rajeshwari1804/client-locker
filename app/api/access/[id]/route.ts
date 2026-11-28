// DELETE /api/access/[id] — Revoke access immediately
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { revokeAccess } from "@/lib/access";
import { logActivity } from "@/lib/activity";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "partner") return NextResponse.json({ error: "Forbidden: Partners only" }, { status: 403 });

  const { id } = await context.params;
  await revokeAccess(id);
  await logActivity({ userId: session.id, action: `revoke_access:access_id=${id}`, blocked: false });

  return NextResponse.json({ success: true });
}
