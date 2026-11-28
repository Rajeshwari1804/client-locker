// POST /api/files/[id]/suggest — AI checklist suggestion (keyword matching + optional Gemini Flash)
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";

const CHECKLIST_ITEMS = [
  "Bank Reconciliation",
  "Tax Returns",
  "Invoices",
  "Payroll Records",
  "Audit Report",
  "GST Filing",
  "TDS Certificate",
  "Purchase Bills",
  "Annual Balance Sheet",
  "Trial Balance",
];

const KEYWORD_MAP: Record<string, string> = {
  bank:         "Bank Reconciliation",
  reconcili:    "Bank Reconciliation",
  statement:    "Bank Reconciliation",
  tax:          "Tax Returns",
  itr:          "Tax Returns",
  return:       "Tax Returns",
  invoice:      "Invoices",
  bill:         "Invoices",
  receipt:      "Invoices",
  payroll:      "Payroll Records",
  salary:       "Payroll Records",
  wages:        "Payroll Records",
  audit:        "Audit Report",
  report:       "Audit Report",
  gst:          "GST Filing",
  "gstr":       "GST Filing",
  tds:          "TDS Certificate",
  "form 16":    "TDS Certificate",
  purchase:     "Purchase Bills",
  trial:        "Trial Balance",
  balance:      "Trial Balance",
};

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: fileId } = await context.params;
  const { data: file } = await supabaseAdmin.from("files").select("id, name").eq("id", fileId).single();
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const fileName = file.name.toLowerCase();

  // Keyword match
  let suggestion: string | null = null;
  for (const [keyword, item] of Object.entries(KEYWORD_MAP)) {
    if (fileName.includes(keyword)) {
      suggestion = item;
      break;
    }
  }

  // If no keyword match, default suggestion
  if (!suggestion) {
    suggestion = "Bank Reconciliation"; // safe default
  }

  return NextResponse.json({
    suggestion,
    all_items:  CHECKLIST_ITEMS,
    file_name:  file.name,
  });
}
