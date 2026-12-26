-- Apply after a verified backup. Prevent accidental deletes without changing refund/check-in flows.
begin;
create or replace function public.protect_issued_records() returns trigger
language plpgsql set search_path = public,pg_temp as $$
begin
 if tg_op = 'TRUNCATE' then
   raise exception 'Bulk removal of event records is disabled';
 end if;
 if tg_table_name = 'tickets' then
   raise exception 'Issued ticket records are protected. Use the refund workflow.';
 end if;
 if old.payment_status = 'paid' then
   raise exception 'Paid order records are protected';
 end if;
 return old;
end;
$$;
revoke execute on function public.protect_issued_records() from public,anon,authenticated;
drop trigger if exists protect_issued_tickets on public.tickets;
create trigger protect_issued_tickets before delete on public.tickets for each row
 execute function public.protect_issued_records();
drop trigger if exists protect_paid_orders on public.orders;
create trigger protect_paid_orders before delete on public.orders for each row
 execute function public.protect_issued_records();
drop trigger if exists prevent_truncating_tickets on public.tickets;
create trigger prevent_truncating_tickets before truncate on public.tickets for each statement
 execute function public.protect_issued_records();
drop trigger if exists prevent_truncating_orders on public.orders;
create trigger prevent_truncating_orders before truncate on public.orders for each statement
 execute function public.protect_issued_records();
commit;
