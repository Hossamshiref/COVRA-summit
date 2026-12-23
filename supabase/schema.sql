-- ===================================================
-- COVRA Summit Database Schema for Supabase
-- ===================================================

-- 1. Orders table
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name TEXT NOT NULL,
    user_email TEXT NOT NULL,
    user_phone TEXT NOT NULL,
    job_title TEXT NULL,
    company TEXT NULL,
    standard_count INTEGER NOT NULL DEFAULT 0 CHECK (standard_count >= 0),
    premium_count INTEGER NOT NULL DEFAULT 0 CHECK (premium_count >= 0),
    total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
    payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed')),
    status TEXT NULL,
    payment_method TEXT NULL,
    instapay_sender TEXT NULL,
    instapay_reference TEXT NULL,
    instapay_receipt_path TEXT NULL,
    instapay_receipt_hash TEXT NULL,
    promo_code TEXT NULL,
    referral_code TEXT NULL,
    paymob_order_id TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Tickets table
CREATE TABLE IF NOT EXISTS public.tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    ticket_index INTEGER NULL,
    ticket_type TEXT NOT NULL CHECK (ticket_type IN ('standard', 'premium')),
    qr_code TEXT NOT NULL UNIQUE,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Safe to run on an existing installation before deploying the updated app.
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS ticket_index INTEGER NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_tickets_order_index
    ON public.tickets(order_id, ticket_index);

-- 3. Speakers table
CREATE TABLE IF NOT EXISTS public.speakers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    bio TEXT NULL,
    image_url TEXT NULL,
    badge TEXT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Sponsors table
CREATE TABLE IF NOT EXISTS public.sponsors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    tier TEXT NULL,
    image_url TEXT NULL,
    website_url TEXT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Promo codes table
CREATE TABLE IF NOT EXISTS public.promo_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
    discount_value INTEGER NOT NULL CHECK (discount_value > 0),
    max_uses INTEGER NULL,
    used_count INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE OR REPLACE FUNCTION public.increment_promo_usage(p_code text, p_count integer)
RETURNS void
LANGUAGE sql
AS $$
    UPDATE public.promo_codes
    SET used_count = used_count + p_count
    WHERE code = p_code AND p_count > 0;
$$;
REVOKE ALL ON FUNCTION public.increment_promo_usage(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_promo_usage(text, integer) TO service_role;

-- 6. Sponsor inquiries table
CREATE TABLE IF NOT EXISTS public.sponsor_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NULL,
    company TEXT NULL,
    social_link TEXT NULL,
    message TEXT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'contacted', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 7. Indexes
CREATE INDEX IF NOT EXISTS idx_orders_user_email ON public.orders(user_email);
CREATE INDEX IF NOT EXISTS idx_orders_paymob_order_id ON public.orders(paymob_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);

CREATE INDEX IF NOT EXISTS idx_tickets_order_id ON public.tickets(order_id);
CREATE INDEX IF NOT EXISTS idx_tickets_qr_code ON public.tickets(qr_code);
CREATE INDEX IF NOT EXISTS idx_tickets_is_used ON public.tickets(is_used);

-- 8. Row Level Security (RLS)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.speakers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_inquiries ENABLE ROW LEVEL SECURITY;

-- Drop overly permissive legacy policies if present
DROP POLICY IF EXISTS "Allow public select on orders by ID" ON public.orders;
DROP POLICY IF EXISTS "Allow public insert on orders" ON public.orders;
DROP POLICY IF EXISTS "Allow public select on tickets by ID" ON public.tickets;

-- Public read only for active speakers and sponsors shown on homepage
CREATE POLICY "Public read active speakers"
    ON public.speakers FOR SELECT
    USING (is_active = true);

CREATE POLICY "Public read active sponsors"
    ON public.sponsors FOR SELECT
    USING (is_active = true);

-- All orders, tickets, promo_codes, and sponsor_inquiries are accessed
-- exclusively via Next.js server routes using SUPABASE_SERVICE_ROLE_KEY.

-- Return paid tickets only. This function is called by the recovery server.
create or replace function public.recovery_ticket_ids(mobile text)
returns table(id uuid) language sql stable security invoker set search_path = '' as $$
  select t.id from public.tickets t join public.orders o on o.id = t.order_id
  where o.payment_status = 'paid'
    and regexp_replace(regexp_replace(regexp_replace(trim(o.user_phone), '[[:space:]()-]', '', 'g'),
        '^00', '+'), '^(0)(1[0125][0-9]{8})$', '+20\2')
        in (mobile, substring(mobile from 2))
  order by t.created_at;
$$;
revoke all on function public.recovery_ticket_ids(text) from public, anon, authenticated;
grant execute on function public.recovery_ticket_ids(text) to service_role;
