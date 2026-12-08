import Link from "next/link";
import { Mail, MapPin } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Contact Us</h1>
        <p className="text-gray-600 mb-10">
          For ticket support, partnerships, or general inquiries, reach us using the details below.
        </p>

        <div className="space-y-6">
          <div className="flex items-start gap-4 p-5 rounded-xl border border-gray-200 bg-gray-50">
            <Mail className="w-5 h-5 text-[#0f2744] mt-0.5" />
            <div>
              <div className="font-semibold text-gray-900">Email</div>
              <a href="mailto:covra.team@gmail.com" className="text-teal-600 hover:underline">
                covra.team@gmail.com
              </a>
            </div>
          </div>

          <div className="flex items-start gap-4 p-5 rounded-xl border border-gray-200 bg-gray-50">
            <MapPin className="w-5 h-5 text-[#0f2744] mt-0.5" />
            <div>
              <div className="font-semibold text-gray-900">Address</div>
              <p className="text-gray-600">Cairo, Egypt</p>
            </div>
          </div>
        </div>

        <Link href="/" className="inline-block mt-10 text-[#0f2744] font-medium underline">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}