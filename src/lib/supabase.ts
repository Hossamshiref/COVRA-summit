import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { Order, Ticket } from "@/types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith("http") &&
  supabaseAnonKey.length > 10,
);

// In-memory fallback database for local development and live testing without Supabase credentials
class MockDatabase {
  orders: Map<string, Order> = new Map();
  tickets: Map<string, Ticket> = new Map();

  constructor() {
    // Optional demo seed data if needed
  }
}

// Global singleton for mock db across hot-reloads
const globalForDb = globalThis as unknown as { mockDb?: MockDatabase };
export const mockDb = globalForDb.mockDb || new MockDatabase();
if (process.env.NODE_ENV !== "production") globalForDb.mockDb = mockDb;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

export const supabaseAdmin: SupabaseClient | null =
  supabaseUrl && /^https?:\/\//.test(supabaseUrl) && supabaseServiceKey
    ? createClient(supabaseUrl!, supabaseServiceKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          // Never reuse checkout, pass or moderation data across requests.
          fetch: (url, options) =>
            fetch(url, { ...options, cache: "no-store" }),
        },
      })
    : null;

/**
 * High-level database operations with automatic fallback to mock store if Supabase credentials are missing.
 */
export const db = {
  // Orders
  async createOrder(order: Omit<Order, "created_at">): Promise<Order> {
    const fullOrder: Order = {
      ...order,
      created_at: new Date().toISOString(),
    };

    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("orders")
        .insert([fullOrder])
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Order;
    }

    mockDb.orders.set(order.id, fullOrder);
    return fullOrder;
  },

  async getOrderById(id: string): Promise<Order | null> {
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("orders")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as Order) || null;
    }

    return mockDb.orders.get(id) || null;
  },

  async updateOrderStatus(
    orderId: string,
    status: Order["payment_status"],
    paymobOrderId?: string,
  ): Promise<Order | null> {
    const updates: Partial<Order> = { payment_status: status };
    if (paymobOrderId) updates.paymob_order_id = paymobOrderId;

    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("orders")
        .update(updates)
        .eq("id", orderId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Order;
    }

    const existing = mockDb.orders.get(orderId);
    if (!existing) return null;
    const updated = { ...existing, ...updates };
    mockDb.orders.set(orderId, updated);
    return updated;
  },

  async updatePendingOrderStatus(
    orderId: string,
    status: Order["payment_status"],
  ): Promise<Order | null> {
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("orders")
        .update({ payment_status: status, status })
        .eq("id", orderId)
        .eq("payment_status", "pending")
        .select()
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as Order) || null;
    }
    const existing = mockDb.orders.get(orderId);
    if (!existing || existing.payment_status !== "pending") return null;
    const updated = { ...existing, payment_status: status };
    mockDb.orders.set(orderId, updated);
    return updated;
  },

  // Tickets
  async createTickets(
    tickets: Omit<Ticket, "created_at">[],
  ): Promise<Ticket[]> {
    const fullTickets: Ticket[] = tickets.map((t) => ({
      ...t,
      created_at: new Date().toISOString(),
    }));

    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("tickets")
        .upsert(fullTickets, {
          onConflict: "order_id,ticket_index",
          ignoreDuplicates: true,
        })
        .select();
      if (error) throw new Error(error.message);
      return data as Ticket[];
    }

    for (const t of fullTickets) {
      mockDb.tickets.set(t.id, t);
    }
    return fullTickets;
  },

  async getTicketById(
    id: string,
  ): Promise<(Ticket & { order: Order | null }) | null> {
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("tickets")
        .select("*, order:orders(*)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        ...data,
        order: data.order as Order | null,
      };
    }

    const ticket = mockDb.tickets.get(id);
    if (!ticket) return null;
    const order = mockDb.orders.get(ticket.order_id) || null;
    return { ...ticket, order } as Ticket & { order: Order | null };
  },

  async getTicketsByOrderId(orderId: string): Promise<Ticket[]> {
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("tickets")
        .select("*")
        .eq("order_id", orderId);
      if (error) throw new Error(error.message);
      return (data as Ticket[]) || [];
    }

    const list: Ticket[] = [];
    for (const t of mockDb.tickets.values()) {
      if (t.order_id === orderId) {
        list.push(t);
      }
    }
    return list;
  },

  async markTicketAsUsed(
    id: string,
    info: { gate: string; scanned_by: string },
  ): Promise<{ success: boolean; alreadyUsed?: boolean; ticket?: Ticket }> {
    const nowIso = new Date().toISOString();

    if (supabaseAdmin) {
      // Atomic conditional update prevents concurrent duplicate check-ins
      const { data: updated, error: updateError } = await supabaseAdmin
        .from("tickets")
        .update({ is_used: true, used_at: nowIso, ...info })
        .eq("id", id)
        .eq("is_used", false)
        .select()
        .maybeSingle();

      if (updateError) throw new Error(updateError.message);
      if (updated) {
        return { success: true, ticket: updated as Ticket };
      }

      // Either ticket does not exist or was already used
      const { data: existing, error: fetchError } = await supabaseAdmin
        .from("tickets")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (fetchError) throw new Error(fetchError.message);
      if (!existing) return { success: false };
      return { success: false, alreadyUsed: true, ticket: existing as Ticket };
    }

    const ticket = mockDb.tickets.get(id);
    if (!ticket) return { success: false };
    if (ticket.is_used) {
      return { success: false, alreadyUsed: true, ticket };
    }

    ticket.is_used = true;
    ticket.used_at = nowIso;
    mockDb.tickets.set(id, ticket);
    return { success: true, ticket };
  },
};

export async function adminOrders(withTickets = false) {
  const rows: Order[] = [];
  for (let i = 0; ; i += 500) {
    const table = supabaseAdmin!.from("orders");
    const query = withTickets
      ? table.select("*,tickets(id)")
      : table.select("*");
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(i, i + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500)
      return { data: rows as (Order & Record<string, unknown>)[] };
  }
}
