-- Apply after the ticket index and phone recovery migrations.
begin;
alter table public.orders
  add column if not exists guests jsonb default '[]'::jsonb,
  add column if not exists review_note text,
  add column if not exists replacement_requested boolean not null default false,
  add column if not exists receipt_amount numeric,
  add column if not exists transaction_id text,
  add column if not exists reviewed_by text;
alter table public.tickets
  add column if not exists guest_name text,
  add column if not exists guest_email text,
  add column if not exists scanned_by text,
  add column if not exists gate text;

create unique index if not exists active_transfer on public.orders (upper(trim(instapay_reference)))
  where payment_status in ('pending','paid') and instapay_reference is not null;
create unique index if not exists active_receipt on public.orders(instapay_receipt_hash)
  where payment_status in ('pending','paid') and instapay_receipt_hash is not null;
create unique index if not exists provider_transaction on public.orders(transaction_id) where transaction_id is not null;

create table if not exists public.referral_links(
 id uuid primary key default gen_random_uuid(), code text unique not null, name text not null,
 notes text, is_active boolean default true, created_at timestamptz default now()
);
create table if not exists public.summit_settings(
 singleton boolean primary key default true check(singleton), capacity int not null check(capacity>0),
 agenda jsonb not null default '[]', published boolean default false, poster text
);
insert into public.summit_settings(capacity) values (2000) on conflict do nothing;
create table if not exists public.seat_holds(
 id uuid primary key, qty int not null check(qty between 1 and 10),
 promo text, amount int not null, expires timestamptz not null
);
create table if not exists public.activity(
 id bigint generated always as identity primary key, created_at timestamptz default now(),
 actor text, action text, subject text, detail text
);
create table if not exists public.mail_log(
 id uuid primary key default gen_random_uuid(), order_id uuid references public.orders on delete cascade,
 kind text, state text, provider_id text unique, created_at timestamptz default now()
);
create table if not exists public.throttles(
 k text primary key, hits int not null, expires timestamptz not null
);
alter table public.referral_links enable row level security;
alter table public.summit_settings enable row level security;
alter table public.seat_holds enable row level security;
alter table public.activity enable row level security;
alter table public.mail_log enable row level security;
alter table public.throttles enable row level security;
revoke all on public.summit_settings,public.seat_holds,public.activity,public.mail_log,public.throttles from public,anon,authenticated;
grant all on public.summit_settings,public.seat_holds,public.activity,public.mail_log,public.throttles,public.referral_links to service_role;

create or replace function public.take_attempt(bucket text, seconds int, quota int) returns boolean
language plpgsql set search_path=public as $$
declare n int;
begin
 if random()<0.01 then delete from throttles where expires<now(); end if;
 insert into throttles values(bucket,1,now()+seconds*interval '1 second')
 on conflict(k) do update set hits=case when throttles.expires<=now() then 1 else throttles.hits+1 end,
 expires=case when throttles.expires<=now() then excluded.expires else throttles.expires end returning hits into n;
 return n<=quota;
end $$;

create or replace function public.hold_seats(hold_id uuid, quantity int, discount_code text, unit_price int)
returns public.seat_holds language plpgsql set search_path=public as $$
declare settings summit_settings; booked int; reserved int; p promo_codes; result seat_holds;
 total int := unit_price*quantity;
begin
 select * into settings from summit_settings where singleton for update;
 delete from seat_holds where expires<=now();
 select * into result from seat_holds where id=hold_id;
 if found then
   if result.qty<>quantity or result.promo is distinct from discount_code then raise exception 'changed'; end if;
   return result;
 end if;
 if exists(select from orders where id=hold_id) then raise exception 'submitted'; end if;
 select coalesce(sum(standard_count+premium_count),0) into booked from orders where payment_status in ('paid','pending');
 select coalesce(sum(qty),0) into reserved from seat_holds;
 if booked+reserved+quantity>settings.capacity then raise exception 'capacity'; end if;
 if discount_code is not null then
   select * into p from promo_codes where code=discount_code and is_active and (expires_at is null or expires_at>now()) for update;
   if not found then raise exception 'promo'; end if;
   select coalesce(sum(qty),0) into reserved from seat_holds where promo=discount_code;
   select coalesce(sum(standard_count+premium_count),0) into booked from orders where payment_status='pending' and promo_code=discount_code;
   if p.max_uses is not null and booked+reserved+quantity+p.used_count>p.max_uses then raise exception 'promo'; end if;
   total:=greatest(0,total-case when p.discount_type='percentage' then round(total*p.discount_value/100.0)::int else p.discount_value end);
 end if;
 insert into seat_holds values(hold_id,quantity,discount_code,total,now()+interval '20 minutes') returning * into result;
 return result;
end $$;

-- The only application path that marks a payment paid also inserts the entire ticket batch.
create or replace function public.confirm_booking(booking uuid, passes jsonb, operator_name text, tx text default null)
returns boolean language plpgsql set search_path=public as $$
declare o orders; expected int; existing int;
begin
 perform 1 from summit_settings where singleton for update;
 select * into strict o from orders where id=booking for update;
 if o.payment_status='failed' or o.replacement_requested then raise exception 'review'; end if;
 expected:=greatest(1,o.standard_count+o.premium_count);
 select count(*) into existing from tickets where order_id=booking;
 if o.payment_status='paid' and existing>=expected then return false; end if;
 if existing>0 or jsonb_array_length(passes) is distinct from expected then raise exception 'ticket count'; end if;
 if o.payment_method='instapay' and o.instapay_receipt_path is null then raise exception 'receipt'; end if;
 if o.payment_method='paymob' and tx is null and o.payment_status<>'paid' then raise exception 'transaction'; end if;
 insert into tickets(id,order_id,ticket_index,ticket_type,qr_code,guest_name,guest_email)
 select (v->>'id')::uuid,booking,idx-1,v->>'ticket_type',v->>'qr_code',v->>'guest_name',v->>'guest_email'
 from jsonb_array_elements(passes) with ordinality as items(v,idx);
 update orders set payment_status='paid',status='paid',review_note=null,reviewed_by=operator_name,
 transaction_id=coalesce(tx,transaction_id) where id=booking;
 if o.promo_code is not null and o.payment_status<>'paid' then
   update promo_codes set used_count=used_count+expected where code=o.promo_code;
 end if;
 insert into activity(actor,action,subject) values(operator_name,'confirmed',booking);
 return true;
end $$;

create or replace function public.submit_booking(payload jsonb, passes jsonb)
returns boolean language plpgsql set search_path=public as $$
declare h seat_holds; o orders;
begin
 perform 1 from summit_settings where singleton for update;
 o:=jsonb_populate_record(null::orders,payload);
 if exists(select from orders where id=o.id) then return false; end if;
 select * into h from seat_holds where id=o.id and expires>now() for update;
 if not found or h.qty<>o.standard_count or h.amount<>o.total_amount or h.promo is distinct from o.promo_code then raise exception 'expired'; end if;
 if o.payment_method='instapay' and (select count(*) from orders where payment_status='pending' and user_email=o.user_email and payment_method='instapay')>=2 then raise exception 'pending'; end if;
 insert into orders(id,user_name,user_email,user_phone,job_title,company,standard_count,premium_count,total_amount,
 payment_status,status,payment_method,instapay_sender,instapay_reference,instapay_receipt_path,instapay_receipt_hash,
 promo_code,referral_code,guests,receipt_amount)
 values(o.id,o.user_name,o.user_email,o.user_phone,o.job_title,o.company,h.qty,0,h.amount,'pending','pending',
 o.payment_method,o.instapay_sender,o.instapay_reference,o.instapay_receipt_path,o.instapay_receipt_hash,
 h.promo,o.referral_code,o.guests,o.receipt_amount);
 delete from seat_holds where id=h.id;
 if h.amount=0 then perform confirm_booking(o.id,passes,'promo'); end if;
 return true;
end $$;

create table if not exists public.summit_counts(
 day date default (now() at time zone 'Africa/Cairo')::date, stage text, hits integer default 1,
 primary key(day,stage)
);
alter table public.summit_counts enable row level security;
revoke all on public.summit_counts from public,anon,authenticated;
grant all on public.summit_counts to service_role;
create or replace function public.count_visit(step text) returns void language sql set search_path=public as $$
 insert into summit_counts(stage) values(step)
 on conflict(day,stage) do update set hits=summit_counts.hits+1;
$$;
revoke all on function public.count_visit(text) from public,anon,authenticated;
grant execute on function public.count_visit(text) to service_role;
create or replace function public.summit_overview() returns jsonb language sql set search_path=public as $$
 select jsonb_build_object(
 'home',(select coalesce(sum(hits),0) from summit_counts where stage='home'),
 'register',(select coalesce(sum(hits),0) from summit_counts where stage='register'),
 'checkout',(select coalesce(sum(hits),0) from summit_counts where stage='checkout'),
 'errors',(select coalesce(sum(hits),0) from summit_counts where stage='error' and day=(now() at time zone 'Africa/Cairo')::date),
 'submitted',count(*),
 'capacity',(select capacity from summit_settings),
 'held',(select coalesce(sum(qty),0) from seat_holds where expires>now()),
 'reserved',coalesce(sum(standard_count+premium_count) filter(where payment_status in ('paid','pending')),0),
 'paid',coalesce(sum(standard_count+premium_count) filter(where payment_status='paid'),0),
 'revenue',coalesce(sum(total_amount) filter(where payment_status='paid'),0),
 'overdue',count(*) filter(where payment_status='pending' and payment_method='instapay' and created_at<now()-interval '2 hours'),
 'pending',count(*) filter(where payment_status='pending'),
 'arrived',(select count(*) from tickets where is_used),
 'failedMail',(select count(*) from mail_log where state in ('failed','bounced')),
 'unissued',(select count(*) from orders x where payment_status='paid' and not exists(select from tickets where order_id=x.id)))
 from orders;
$$;
create or replace function public.log_summit_action() returns trigger language plpgsql set search_path=public as $$
declare item jsonb:=coalesce(to_jsonb(new),to_jsonb(old));
begin
 if tg_table_name='tickets' then
   if new.is_used and not old.is_used then
     insert into activity(actor,action,subject,detail) values(new.scanned_by,'check-in',new.id,new.gate);
   end if;
 else
   insert into activity(actor,action,subject) values(coalesce(item->>'reviewed_by','admin'),tg_table_name||' '||tg_op,coalesce(item->>'id','event'));
 end if;
 return null;
end $$;
do $$
declare tbl text;
begin
 foreach tbl in array array['tickets','orders','speakers','sponsors','promo_codes','referral_links','summit_settings','sponsor_inquiries'] loop
   execute format('drop trigger if exists summit_audit on public.%I',tbl);
   execute format('create trigger summit_audit after %s on public.%I for each row execute function public.log_summit_action()',
   case when tbl in ('orders','tickets') then 'update' else 'insert or update or delete' end,tbl);
 end loop;
end $$;
revoke all on function public.take_attempt(text,int,int),public.hold_seats(uuid,int,text,int),public.confirm_booking(uuid,jsonb,text,text),public.submit_booking(jsonb,jsonb),public.summit_overview() from public,anon,authenticated;
grant execute on function public.take_attempt(text,int,int),public.hold_seats(uuid,int,text,int),public.confirm_booking(uuid,jsonb,text,text),public.submit_booking(jsonb,jsonb),public.summit_overview() to service_role;
commit;
