-- Preserve any later operator adjustment. The existing event was updated through the admin SDK.
update public.summit_settings set capacity=3000 where singleton and capacity=2000;
