import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">About Us</h1>
        <div className="prose prose-gray max-w-none space-y-4 text-gray-700 leading-relaxed">
          <p>
            COVRA is an AI-powered security platform focused on autonomous vulnerability
            detection and remediation. We help engineering teams find real risks faster
            and ship safer software.
          </p>
          <p>
            <strong>COVRA Summit</strong> is our flagship event in Egypt — bringing together
            security leaders, researchers, and practitioners for keynotes and technical
            tracks on the future of AI in cybersecurity.
          </p>
          <p>
            Event date: <strong>12 December 2026</strong> · Location:{" "}
            <strong>Creativa Giza, Egypt</strong>
          </p>
          <p>
            Ticket price: <strong>625 EGP</strong> (full access pass)
          </p>
        </div>
        <Link href="/" className="inline-block mt-8 text-[#0f2744] font-medium underline">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}