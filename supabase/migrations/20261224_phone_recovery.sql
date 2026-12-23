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
