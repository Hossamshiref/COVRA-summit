# COVRA Summit

Next.js ticketing for 30 January 2027 at Sultan Hussein Kamel Palace, 30 El-Orouba Street, Heliopolis, Cairo. Doors open at 9 AM and the program runs from 10 AM to 6 PM Cairo time.

See [local review and isolated tests](REVIEW.md) and [release checklist](LAUNCH.md). Setup uses [.env.example](.env.example). Never use real service credentials for an isolated review.

## Customer journey

- English and Arabic registration and checkout. One full-day pass costs EGP 650. Choose up to 10 passes and optionally personalize each one.
- The checkout reserves seats for 20 minutes, calculates the price on the server, and accepts an InstaPay receipt. Staff verify incoming transfers. Paymob remains disabled pending approval.
- Each order has private status tracking. The team can request a clearer receipt. Passes become available on approval. Customers can save PNG and PDF passes and a separate shareable card.
- Recover bookings with an email link, an email verification code, or optional SMS verification for confirmed tickets.

## Operations

- Manage the agenda, speakers, partners, orders, promo codes, referral links, delivery alerts and attendance under /admin. Use /staff/scan for gate access.
- Use npm run dev or npm run build so the local OCR worker and trained data are copied into public/ocr.
- PostgreSQL functions reserve inventory and commit payment, ticket issuance and promo use together. The migration is required before this version can serve traffic. See the release checklist.

## 🔒 Security Architecture

1. **HMAC-SHA256 Signed QR Codes**:
   - Each QR code embeds a payload: `{ ticketId, orderId, type, name, timestamp, sig }`.
   - The server verifies `sig` against `HMAC-SHA256(ticketId:orderId:timestamp, SECRET)`.
   - Tampered QR codes are immediately rejected by `/api/ticket/verify`.
2. **Double-Scan Protection**:
   - Once a ticket is admitted, `is_used` is set to `true` with `used_at` timestamp.
   - Any subsequent scan triggers a warning banner for staff.
3. **Paymob Webhook HMAC Verification**:
   - Validates Paymob's HMAC-SHA512 transaction callback to prevent fake webhook attacks.
4. **Rate Limiting**:
   - PostgreSQL tracks shared limits for checkout, login and recovery attempts.
