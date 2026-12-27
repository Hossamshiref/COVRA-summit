import { AdminHeader } from "@/components/AdminHeader";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { supabaseAdmin as db } from "@/lib/supabase";
import { redirect } from "next/navigation";
import PassList, { type Row } from "./PassList";
export const dynamic = "force-dynamic";

export default async function TicketAdmin({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  const { view } = await searchParams;
  const filter =
    view === "checked_in"
      ? "Checked in"
      : view === "unused"
        ? "Unused"
        : "All issued";
  const rows: Row[] = [];
  const mail = new Map<string, string>();
  await Promise.all([
    (async () => {
      for (let n = 0; ; n += 500) {
        const { data, error } = await db!
          .from("tickets")
          .select(
            "id,order_id,guest_name,guest_email,ticket_index,created_at,is_used,used_at,gate,revoked_at,orders!inner(user_name,user_email,payment_status)",
          )
          .eq("orders.payment_status", "paid")
          .order("created_at", { ascending: false })
          .order("id")
          .range(n, n + 499);
        if (error) throw Error("Could not load issued tickets");
        for (const t of data || []) {
          const buyer = Array.isArray(t.orders) ? t.orders[0] : t.orders;
          rows.push({
            id: t.id,
            order: t.order_id,
            name: t.guest_name || buyer.user_name,
            email: t.guest_email || buyer.user_email,
            seat: t.ticket_index == null ? null : t.ticket_index + 1,
            date: t.created_at,
            gate: t.gate,
            used: t.used_at,
            state: t.revoked_at
              ? "Cancelled"
              : t.is_used
                ? "Checked in"
                : "Unused",
            mail: "Unknown",
          });
        }
        if (!data || data.length < 500) break;
      }
    })(),
    (async () => {
      for (let n = 0; ; n += 500) {
        const { data, error } = await db!
          .from("mail_log")
          .select("order_id,state")
          .eq("kind", "tickets")
          .order("created_at", { ascending: false })
          .order("id")
          .range(n, n + 499);
        if (error) throw Error("Could not load delivery history");
        for (const m of data || [])
          if (!mail.has(m.order_id))
            mail.set(
              m.order_id,
              m.state.startsWith("sending:") ? "sending" : m.state,
            );
        if (!data || data.length < 500) break;
      }
    })(),
  ]);
  for (const row of rows) row.mail = mail.get(row.order) || "Unknown";
  return (
    <div className="board min-h-screen">
      <AdminHeader />
      <div className="board-main board-section">
        <PassList rows={rows} key={filter} initialStatus={filter} />
      </div>
    </div>
  );
}
