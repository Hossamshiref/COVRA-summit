import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Privacy Policy</h1>
        <div className="space-y-4 text-gray-700 leading-relaxed text-sm">
          <p>Last updated: December 2026</p>
          <p>
            COVRA (&quot;we&quot;, &quot;us&quot;) collects personal information you provide when registering
            for COVRA Summit, including name, email, phone number, job title, and company.
          </p>
          <p>
            We use this data to process ticket orders, send confirmation emails, manage event
            check-in, and communicate event-related updates.
          </p>
          <p>
            Payment data is processed by our payment partner Paymob. We do not store full card details
            on our servers.
          </p>
          <p>
            We do not sell your personal data. We may share necessary information with service
            providers (email delivery, payment processing, hosting) solely to operate the event.
          </p>
          <p>
            You may request access, correction, or deletion of your data by contacting{" "}
            <a href="mailto:covra.team@gmail.com" className="text-teal-600 underline">
              covra.team@gmail.com
            </a>
            .
          </p>
          <p>Business address: Cairo, Egypt.</p>
        </div>
        <Link href="/" className="inline-block mt-8 text-[#0f2744] font-medium underline">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}