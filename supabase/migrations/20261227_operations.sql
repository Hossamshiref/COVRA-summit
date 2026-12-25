begin;
create table if not exists public.paymob_sessions(
 order_id uuid primary key references public.orders(id) on delete cascade,
 checkout_url text not null,
 visits integer not null default 1 check(visits between 1 and 3),
 retry_at timestamptz
);
alter table public.paymob_sessions enable row level security;
revoke all on public.paymob_sessions from public,anon,authenticated;
grant insert,select,update,delete on public.paymob_sessions to service_role;

create or replace function public.resume_paymob(booking uuid) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare s paymob_sessions; n integer; ts timestamptz;
begin
 perform 1 from orders where id=booking and payment_method='paymob'
 and payment_status='pending' and payment_deadline>clock_timestamp()
 and transaction_id is null and paymob_order_id is not null for update;
 if not found then return '{}'::jsonb; end if;
 select * into s from paymob_sessions where order_id=booking for update;
 if not found then return '{}'::jsonb; end if;
 ts:=clock_timestamp();
 if s.retry_at>ts then return jsonb_build_object('wait',ceil(extract(epoch from s.retry_at-ts))); end if;
 n:=case when s.visits=3 then 1 else s.visits+1 end;
 update paymob_sessions set visits=n,retry_at=case when n=3 then ts+interval '5 minutes' end where order_id=booking;
 return jsonb_build_object('url',s.checkout_url);
end $$;

create or replace function public.clear_checkout() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 delete from public.paymob_sessions where order_id=new.id;
 return new;
end $$;
drop trigger if exists clear_checkout on public.orders;
create trigger clear_checkout after update of payment_status on public.orders
for each row when (new.payment_status <> 'pending') execute function public.clear_checkout();

create or replace function public.gate_snapshot() returns table(label text,total bigint,recent bigint,last_scan timestamptz)
language sql stable set search_path=public,pg_temp as $$
 select coalesce(nullif(trim(gate),''),'Manual'),count(*),count(*) filter(where used_at>=now()-interval '5 minutes'),max(used_at)
 from public.tickets where is_used group by 1 order by 4 desc;
$$;
revoke execute on function public.resume_paymob(uuid),public.clear_checkout(),public.gate_snapshot() from public,anon,authenticated;
grant execute on function public.resume_paymob(uuid),public.gate_snapshot() to service_role;
alter table public.tickets add column if not exists revoked_at timestamptz;
create or replace function public.guard_entry() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if old.is_used and new.is_used is not true then raise exception 'entry is permanent'; end if;
 if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then raise exception 'revocation is permanent'; end if;
 if new.revoked_at is not null and new.is_used then raise exception 'revoked ticket'; end if;
 return new;
end $$;
drop trigger if exists guard_entry on public.tickets;
create trigger guard_entry before update of is_used,revoked_at on public.tickets for each row execute function public.guard_entry();

create or replace function public.revoke_refunded_pass(booking uuid,pass_id uuid,receipt text)
returns boolean language plpgsql set search_path=public,pg_temp as $$
begin
 if receipt is null or receipt !~ '^[A-Za-z0-9_-]{4,64}$'  then return false; end if;
 update tickets set revoked_at=clock_timestamp() where id=pass_id and order_id=booking and not is_used and revoked_at is null
 and exists(select 1 from orders where id=booking and payment_status='paid' and total_amount>0);
 if not found then return false; end if;
 insert into activity(actor,action,subject,detail) values('admin','refund-revocation',pass_id,'Order '||booking||' / '||receipt);
 return true;
end $$;
revoke execute on function public.guard_entry(),public.revoke_refunded_pass(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.revoke_refunded_pass(uuid,uuid,text) to service_role;
commit;
