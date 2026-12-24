import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20">
        <p className="text-sm font-semibold text-teal-600 mb-3">LEGAL</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2">
          Privacy Policy
        </h1>
        <p className="text-sm text-gray-500 mb-10">
          Last updated: December 2026
        </p>

        <div className="space-y-8 text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              1. Who we are
            </h2>
            <p>
              COVRA operates the COVRA Summit event website and ticketing
              system. Contact:{" "}
              <a
                href="mailto:covra.team@gmail.com"
                className="text-teal-700 underline"
              >
                covra.team@gmail.com
              </a>
              · Cairo, Egypt.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              2. Data we collect
            </h2>
            <p className="mb-2">
              When you register for a ticket, we may collect:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-sm">
              <li>Full name and optional guest names and email addresses</li>
              <li>
                Booking progress in this browser tab, language preference and
                private access cookies
              </li>
              <li>
                Check-in time and gate, and delivery status of booking emails
              </li>
              <li>Email address</li>
              <li>Phone number</li>
              <li>Job title and company (if provided)</li>
              <li>Order and payment status information</li>
              <li>
                InstaPay sender details, transfer reference, and receipt image
                when you choose InstaPay
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              3. How we use your data
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-sm">
              <li>Process ticket orders and payments</li>
              <li>Send confirmation emails and ticket QR codes</li>
              <li>Manage event check-in</li>
              <li>
                Count page views and browser errors during checkout without
                recording form values
              </li>
              <li>Send essential event updates (schedule, venue, access)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              4. Payments
            </h2>
            <p>
              InstaPay transfers are reviewed by our team using the details and
              receipt you submit. Optional receipt text recognition runs on your
              device. You can edit its suggestions before sending. We do not
              store card numbers.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              5. Sharing
            </h2>
            <p>
              We do not sell your personal data. We only share what is necessary
              with service providers (payment, email delivery, optional SMS
              verification, digital wallets you choose, hosting) to run the
              event.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              6. Your rights
            </h2>
            <p>
              You may request access, correction, or deletion of your data by
              emailing{" "}
              <a
                href="mailto:covra.team@gmail.com"
                className="text-teal-700 underline"
              >
                covra.team@gmail.com
              </a>
              .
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
