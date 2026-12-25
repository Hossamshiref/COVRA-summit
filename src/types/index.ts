export type PaymentStatus = "pending" | "paid" | "failed";

export type TicketType = "standard" | "premium";

export interface Order {
  guests?: import("@/lib/event").Guest[];
  review_note?: string | null;
  replacement_requested?: boolean;
  receipt_amount?: number | null;
  id: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  job_title: string | null;
  company: string | null;
  standard_count: number;
  premium_count: number;
  total_amount: number;
  payment_status: PaymentStatus;
  payment_method?: string | null;
  instapay_sender?: string | null;
  instapay_reference?: string | null;
  instapay_receipt_path?: string | null;
  instapay_receipt_hash?: string | null;
  paymob_order_id: string | null;
  promo_code?: string | null;
  referral_code?: string | null;
  created_at: string;
}

export interface ReferralLink {
  id: string;
  code: string;
  name: string;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Ticket {
  revoked_at?: string | null;
  guest_name?: string | null;
  guest_email?: string | null;
  id: string;
  order_id: string;
  ticket_index?: number;
  ticket_type: TicketType;
  qr_code: string;
  is_used: boolean;
  created_at: string;
  used_at?: string | null;
  order?: Order;
}

export interface RegisterFormData {
  fullName: string;
  email: string;
  phone: string;
  jobTitle?: string;
  company?: string;
}

export interface TicketSelection {
  standardCount: number;
  premiumCount: number;
}

export interface CreateOrderRequest {
  user_name: string;
  user_email: string;
  user_phone: string;
  job_title?: string;
  company?: string;
  standard_count: number;
  premium_count: number;
}

export interface QRDataPayload {
  ticketId: string;
  orderId: string;
  type: TicketType;
  name: string;
  timestamp: number;
  sig: string;
}
