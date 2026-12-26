-- Read-only. Run in SQL Editor on an existing COVRA database.
-- Only names, states and counts are returned, never customer details.
with required(name) as (
  values ('orders'), ('tickets'), ('promo_codes'), ('speakers'), ('sponsors'),
         ('sponsor_inquiries')
), checks as (
  select 'Base table ' || name as item,
    case when to_regclass('public.' || name) is null then 'MISSING' else 'OK' end as status
  from required
  union all
  select '01 Ticket index',
    case when to_regclass('public.idx_tickets_order_index') is null then 'CHECK MIGRATION' else 'OK' end
  union all
  select '02 Phone recovery',
    case when to_regprocedure('public.recovery_ticket_ids(text)') is null then 'CHECK MIGRATION' else 'OK' end
  union all
  select '03 Summit operations',
    case when to_regprocedure('public.take_attempt(text,integer,integer)') is not null
      and to_regprocedure('public.hold_seats(uuid,integer,text,integer)') is not null
      and to_regprocedure('public.submit_booking(jsonb,jsonb)') is not null
      and to_regprocedure('public.confirm_booking(uuid,jsonb,text,text)') is not null
      and to_regprocedure('public.summit_overview()') is not null
      and to_regclass('public.summit_settings') is not null
      then 'OK' else 'CHECK MIGRATION' end
  union all
  select '04 Payment resumption & gate',
    case when to_regprocedure('public.resume_paymob(uuid)') is not null
      and to_regprocedure('public.gate_snapshot()') is not null
      and to_regprocedure('public.revoke_refunded_pass(uuid,uuid,text)') is not null
      and to_regclass('public.paymob_sessions') is not null
      and exists(select 1 from pg_trigger where tgrelid=to_regclass('public.tickets')
        and tgname='guard_entry' and tgenabled in ('O','A'))
      then 'OK' else 'CHECK MIGRATION' end
  union all
  select '05 Paid order & ticket deletion protection',
    case when (select count(*) from pg_trigger
      where ((tgrelid=to_regclass('public.tickets') and tgname in ('protect_issued_tickets','prevent_truncating_tickets'))
        or (tgrelid=to_regclass('public.orders') and tgname in ('protect_paid_orders','prevent_truncating_orders')))
        and tgfoid=to_regprocedure('public.protect_issued_records()') and tgenabled in ('O','A')
    )=4 then 'OK' else 'CHECK MIGRATION' end
  union all
  select 'Storage ' || b.bucket,
    case when s.id is null then 'MISSING'
         when s.public is distinct from b.visible then 'CHECK VISIBILITY'
         else 'OK' end
  from (values ('receipts',false),('speakers',true),('sponsors',true)) b(bucket,visible)
  left join storage.buckets s on s.id=b.bucket
)
select item, status from checks order by item;
