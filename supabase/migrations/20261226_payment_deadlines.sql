-- Apply after 20261225_summit.sql. Safe to rerun.
begin;
alter table public.orders add column if not exists payment_deadline timestamptz;
-- Older Paymob orders no longer have the original hold. Allow 20 minutes from submission.
update public.orders set payment_deadline=created_at+interval '20 minutes'
where payment_method='paymob' and payment_status='pending' and payment_deadline is null
  and transaction_id is null and instapay_receipt_path is null;

create index if not exists pending_paymob_deadline on public.orders(payment_deadline)
where payment_method='paymob' and payment_status='pending';

create or replace function public.release_unpaid_seats() returns void
language plpgsql set search_path=public as $$
begin
 perform 1 from summit_settings where singleton for update;
 delete from seat_holds where expires<=clock_timestamp();
 update orders o set payment_status='failed',status='expired',reviewed_by='timeout',
   review_note='Payment window expired. If charged, contact support before paying again.'
 where payment_method='paymob' and payment_status='pending'
   and payment_deadline<=clock_timestamp() and transaction_id is null
   and instapay_receipt_path is null
   and not exists(select 1 from tickets where order_id=o.id);
end $$;
revoke all on function public.release_unpaid_seats() from public,anon,authenticated;
grant execute on function public.release_unpaid_seats() to service_role;

create or replace function public.hold_seats(hold_id uuid, quantity int, discount_code text, unit_price int)
returns public.seat_holds language plpgsql set search_path=public as $$
declare settings summit_settings; booked int; reserved int; p promo_codes; result seat_holds;
 total int := unit_price*quantity;
begin
 select * into settings from summit_settings where singleton for update;
 perform public.release_unpaid_seats();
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

create or replace function public.submit_booking(payload jsonb, passes jsonb)
returns boolean language plpgsql set search_path=public as $$
declare h seat_holds; o orders;
begin
 perform 1 from summit_settings where singleton for update;
 o:=jsonb_populate_record(null::orders,payload);
 if exists(select from orders where id=o.id) then return false; end if;
 select * into h from seat_holds where id=o.id and expires>clock_timestamp() for update;
 if not found or h.qty<>o.standard_count or h.amount<>o.total_amount or h.promo is distinct from o.promo_code then raise exception 'expired'; end if;
 if o.payment_method='instapay' and (select count(*) from orders where payment_status='pending' and user_email=o.user_email and payment_method='instapay')>=2 then raise exception 'pending'; end if;
 insert into orders(id,user_name,user_email,user_phone,job_title,company,standard_count,premium_count,total_amount,
 payment_status,status,payment_method,instapay_sender,instapay_reference,instapay_receipt_path,instapay_receipt_hash,
 promo_code,referral_code,guests,receipt_amount,payment_deadline)
 values(o.id,o.user_name,o.user_email,o.user_phone,o.job_title,o.company,h.qty,0,h.amount,'pending','pending',
 o.payment_method,o.instapay_sender,o.instapay_reference,o.instapay_receipt_path,o.instapay_receipt_hash,
 h.promo,o.referral_code,o.guests,o.receipt_amount,case when o.payment_method='paymob' then h.expires end);
 delete from seat_holds where id=h.id;
 if h.amount=0 then perform confirm_booking(o.id,passes,'promo'); end if;
 return true;
end $$;

create or replace function public.summit_overview() returns jsonb language sql set search_path=public as $$
 select jsonb_build_object(
 'home',(select coalesce(sum(hits),0) from summit_counts where stage='home'),
 'register',(select coalesce(sum(hits),0) from summit_counts where stage='register'),
 'checkout',(select coalesce(sum(hits),0) from summit_counts where stage='checkout'),
 'errors',(select coalesce(sum(hits),0) from summit_counts where stage='error' and day=(now() at time zone 'Africa/Cairo')::date),
 'submitted',count(*),
 'capacity',(select capacity from summit_settings),
 'held',(select coalesce(sum(qty),0) from seat_holds where expires>now()),
 'reserved',coalesce(sum(standard_count+premium_count) filter(where payment_status in ('paid','pending') and (payment_deadline is null or payment_deadline>now() or payment_status='paid' or transaction_id is not null)),0),
 'paid',coalesce(sum(standard_count+premium_count) filter(where payment_status='paid'),0),
 'revenue',coalesce(sum(total_amount) filter(where payment_status='paid'),0),
 'overdue',count(*) filter(where payment_status='pending' and payment_method='instapay' and created_at<now()-interval '2 hours'),
 'pending',count(*) filter(where payment_status='pending' and (payment_deadline is null or payment_deadline>now() or transaction_id is not null)),
 'arrived',(select count(*) from tickets where is_used),
 'failedMail',(select count(*) from mail_log where state in ('failed','bounced')),
 'unissued',(select count(*) from orders x where payment_status='paid' and not exists(select from tickets where order_id=x.id)))
 from orders;
$$;

-- A new reservation always runs cleanup first, even without the background job.
do $$
begin
 if exists(select from pg_available_extensions where name='pg_cron') then
   create extension if not exists pg_cron;
   perform cron.schedule('covra-release-unpaid','* * * * *','select public.release_unpaid_seats()');
 else
   raise notice 'pg_cron unavailable. Cleanup runs on seat requests.';
 end if;
end $$;
select public.release_unpaid_seats();
commit;

select '20-minute reservation deadline installed' as result,
  exists(select from pg_extension where extname='pg_cron') as cron_enabled;
