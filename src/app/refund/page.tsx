import Link from "next/link";

export default function RefundPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Refund & Cancellation Policy</h1>
        <div className="space-y-4 text-gray-700 leading-relaxed text-sm">
          <p>
            Tickets for COVRA Summit are priced at <strong>625 EGP</strong> per pass.
          </p>
          <p>
            <strong>Refunds:</strong> Refund requests submitted at least 7 days before the event
            date (12 December 2026) will be reviewed. Approved refunds are processed to the original
            payment method within 7–14 business days via Paymob.
          </p>
          <p>
            Requests made less than 7 days before the event, or after the event has started,
            are generally not eligible for a refund, except where required by applicable law.
          </p>
          <p>
            <strong>Cancellations / event changes:</strong> If the event is cancelled by the
            organizers, ticket holders will receive a full refund. If the date or venue changes
            materially, we will notify registered attendees by email with options.
          </p>
          <p>
            Tickets are nominal (linked to the registered attendee) and may not be resold for
            commercial purposes without our consent.
          </p>
          <p>
            For refund requests, email{" "}
            <a href="mailto:covra.team@gmail.com" className="text-teal-600 underline">
              covra.team@gmail.com
            </a>{" "}
            with your order details.
          </p>
        </div>
        <Link href="/" className="inline-block mt-8 text-[#0f2744] font-medium underline">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}