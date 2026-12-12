import Link from "next/link";

export default function RefundPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20">
        <p className="text-sm font-semibold text-teal-600 mb-3">LEGAL</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2">
          Refund & Cancellation Policy
        </h1>
        <p className="text-sm text-gray-500 mb-10">COVRA Summit · Ticket price 650 EGP</p>

        <div className="space-y-8 text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              1. Ticket price
            </h2>
            <p>
              Each Summit Pass costs <span className="font-medium text-gray-900">650 EGP</span>{" "}
              and includes full access to the event program.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              2. Refund eligibility
            </h2>
            <p className="mb-2">
              Refund requests sent at least <span className="font-medium">7 days</span> before
              the event date (<span className="font-medium">30 January 2027</span>) will be
              reviewed. Approved refunds are returned to the original payment method within
              7–14 business days via Paymob.
            </p>
            <p>
              Requests made less than 7 days before the event, or after the event has
              started, are generally not eligible — except where required by applicable law.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              3. Event cancellation or major changes
            </h2>
            <p>
              If the organizers cancel the event, ticket holders receive a full refund.
              If the date or venue changes materially, registered attendees will be notified
              by email with available options.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              4. Ticket transfer
            </h2>
            <p>
              Tickets are issued in the attendee’s name. Commercial resale is not allowed
              without our prior consent.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              5. How to request a refund
            </h2>
            <p>
              Email{" "}
              <a href="mailto:covra.team@gmail.com" className="text-teal-700 underline">
                covra.team@gmail.com
              </a>{" "}
              with your full name, order email, and payment reference.
            </p>
          </section>
        </div>

        <Link
          href="/"
          className="inline-block mt-12 text-sm font-medium text-[#0f2744] hover:underline"
        >
          ← Back to home
        </Link>
      </div>
    </div>
  );
}