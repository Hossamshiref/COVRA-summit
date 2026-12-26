import { privateLink } from "./access";
import { reference } from "./event";
import { supabaseAdmin as db } from "@/lib/supabase";

// Only individual issued pass IDs leave the paid ticket query.
function issued() {
  return db!
    .from("tickets")
    .select("id,qr_code,order:orders!inner(payment_status)")
    .eq("order.payment_status", "paid")
    .is("revoked_at", null)
    .order("created_at")
    .order("ticket_index")
    .order("id");
}

export async function recoverablePasses(
  scope: { email: string } | { ids: string[] },
) {
  const queries =
    "email" in scope
      ? [
          issued().eq("order.user_email", scope.email),
          issued().eq("guest_email", scope.email),
        ]
      : Array.from({ length: Math.ceil(scope.ids.length / 100) }, (_, i) =>
          issued().in("id", scope.ids.slice(i * 100, i * 100 + 100)),
        );
  const ids = new Set<string>();
  for (const { data, error } of await Promise.all(queries)) {
    if (error) throw error;
    for (const row of data || []) if (row.qr_code?.trim()) ids.add(row.id);
  }
  return [...ids];
}

// Only the buyer's verified contact may recover payment reviews, never a guest address.
export async function recoverableReviews(
  scope: { email: string } | { mobile: string },
) {
  const query = db!
    .from("orders")
    .select("id,replacement_requested,created_at")
    .eq("payment_method", "instapay")
    .eq("payment_status", "pending")
    .not("instapay_receipt_path", "is", null)
    .neq("instapay_receipt_path", "")
    .order("created_at", { ascending: false });
  let result;
  if ("email" in scope) result = await query.eq("user_email", scope.email);
  else {
    const { mobile } = scope;
    // New checkout stores either a local Egyptian mobile or the full international number.
    const phones = /^\+201[0125]\d{8}$/.test(mobile)
      ? [mobile, mobile.slice(2)]
      : [mobile];
    result = await query.in("user_phone", phones);
  }
  if (result.error) throw result.error;
  return (result.data || []).map((row) => ({
    url: privateLink("order", row.id),
    reference: reference(row.id),
    replace: !!row.replacement_requested,
    created: row.created_at,
  }));
}
