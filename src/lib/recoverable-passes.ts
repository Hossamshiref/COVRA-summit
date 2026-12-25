import { supabaseAdmin as db } from "@/lib/supabase";

// Keep payment tracking separate. Only individual pass IDs leave this module.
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
