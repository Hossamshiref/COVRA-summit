-- Run this in Supabase SQL Editor before deploying the updated ticket issuer.
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS ticket_index INTEGER NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_tickets_order_index
    ON public.tickets(order_id, ticket_index);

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
