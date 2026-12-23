# COVRA Summit launch steps

## Before deploying this version

1. Run [`supabase/migrations/20261223_ticket_index.sql`](supabase/migrations/20261223_ticket_index.sql) in the existing Supabase project's SQL Editor. This adds a unique ticket slot per order and an atomic promo counter. Existing tickets keep working.
2. Set `NEXT_PUBLIC_BASE_URL=https://summit.covra.site` in the deployment environment.
3. Confirm Supabase URL and service role key, `INSTAPAY_HANDLE` or `INSTAPAY_LINK`, `INSTAPAY_ACCOUNT_NAME`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ADMIN_AUTH_SECRET`, and `QR_SIGNING_SECRET` are set in the deployment environment. Keep secrets server-side.
4. Keep `PAYMOB_ENABLED=false` or unset. Paymob stays hidden and its order and webhook APIs stay closed until approval, credentials, and a complete test payment.
5. Confirm the `receipts` Supabase Storage bucket exists and is private. The server can create it on first upload, but creating it before launch avoids the first customer's upload doing setup work.

## Smoke test on the deployed site

1. Open `https://summit.covra.site` on a phone. Check the 650 EGP price, 30 January 2027 date, doors at 9:00 AM, and contact number 01029465591.
2. Complete an InstaPay test order using a team email. Confirm the exact amount, account name, payment link, receipt upload, and pending status. Verify the bank account actually received the transfer before approving the order.
3. Approve the order once in admin. Confirm the order page shows the correct number of QR tickets and the email arrives. Reopen the same order and confirm no extra tickets appeared.
4. Use **Find my tickets** with that email. The website should send the links to the inbox and should never show ticket IDs on the search page.
5. Scan one QR with staff access twice. The first scan should admit the guest; the second should report already used.

## When Paymob approves the merchant account

Add the Paymob credentials and set `PAYMOB_ENABLED=true` only after testing a successful payment, a failed payment, a repeated webhook, and the return URL. Check the enabled payment methods with Paymob before naming them on the site.

## Optional SMS recovery

Apply supabase/migrations/20261224_phone_recovery.sql before setting the three TWILIO variables in .env.example. Use a dedicated Verify service configured for SMS delivery to attendees. Test with a team booking before enabling in production.
