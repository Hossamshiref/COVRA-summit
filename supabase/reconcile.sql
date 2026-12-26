-- Aggregate checks only. Run after preflight in the SQL Editor.
-- The signed QR text, customer details and transaction IDs are never returned.
-- A revoked ticket stays in the issued total. No entry is admitted on this report.
with per_order as (
  select o.id, o.payment_status, o.payment_method, o.payment_deadline,
    o.transaction_id is not null as has_tx,
    greatest(1,coalesce(o.standard_count,0)+coalesce(o.premium_count,0)) as expected,
    count(t.id) as issued,
    count(t.id) filter(where nullif(btrim(t.qr_code),'') is null) as missing_qr,
    count(t.id) filter(where t.revoked_at is not null) as revoked,
    count(t.id) filter(where t.is_used) as checked_in
  from public.orders o left join public.tickets t on t.order_id=o.id
  group by o.id
)
select
  (select capacity from public.summit_settings limit 1) as capacity,
  coalesce(sum(expected) filter(where payment_status='paid'),0) as paid_seats,
  coalesce(sum(issued) filter(where payment_status='paid'),0) as issued,
  coalesce(sum(revoked),0) as revoked,
  coalesce(sum(checked_in),0) as checked_in,
  count(*) filter(where payment_status='paid' and issued<>expected) as paid_orders_with_mismatch,
  coalesce(sum(missing_qr),0) as missing_qr,
  (select count(*) from public.tickets t left join public.orders o on o.id=t.order_id
    where o.payment_status is distinct from 'paid') as tickets_without_paid_order,
  count(*) filter(where payment_method='paymob' and has_tx and payment_status<>'paid') as paymob_to_reconcile,
  count(*) filter(where payment_method='paymob' and payment_status='pending' and not has_tx
    and payment_deadline<now()-interval '2 minutes') as expired_paymob,
  (select count(*) from public.mail_log where state in ('failed','bounced','complained')) as mail_alerts,
  (select count(*) from public.mail_log where state='queued' and created_at<now()-interval '15 minutes') as stuck_mail
from per_order;
