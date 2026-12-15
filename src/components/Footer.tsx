import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-[#0f2744] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <div className="font-bold text-lg mb-2">COVRA Summit</div>
            <p className="text-sm text-blue-200 leading-relaxed">
              Technology · Business · Entrepreneurship
              <br />
              30 January 2027 · Creativa Innovation Hub, Giza
            </p>
            <p className="text-sm text-blue-200 mt-3">Tickets: 650 EGP</p>
          </div>

          <div>
            <div className="font-semibold text-sm mb-3">Event</div>
            <ul className="space-y-2 text-sm text-blue-200">
              <li>
                <Link href="/#about" className="hover:text-white">
                  About
                </Link>
              </li>
              <li>
                <Link href="/#speakers" className="hover:text-white">
                  Speakers
                </Link>
              </li>
              <li>
                <Link href="/#sponsors" className="hover:text-white">
                  Partners
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white">
                  Register
                </Link>
              </li>
              <li>
                <Link href="/sponsor" className="hover:text-white">
                  Be a Sponsor
                </Link>
              </li>
              <li>
                <Link href="/my-tickets" className="hover:text-white">
                  Find my tickets
                </Link>
              </li>
              <li>
                <a
                  href="https://maps.app.goo.gl/5X8kghvh6QyU7oDJ8"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  Venue on Maps
                </a>
              </li>
            </ul>
          </div>

          <div>
            <div className="font-semibold text-sm mb-3">Legal & Support</div>
            <ul className="space-y-2 text-sm text-blue-200">
              <li>
                <Link href="/about" className="hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/shipping" className="hover:text-white">
                  Delivery & Shipping
                </Link>
              </li>
              <li>
                <Link href="/refund" className="hover:text-white">
                  Refund & Cancellation
                </Link>
              </li>
            </ul>
            <div className="text-xs text-blue-300 mt-4 space-y-1">
              <p>covra.team@gmail.com</p>
              <p>+201020465591</p>
              <p>Cairo, Egypt</p>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 mt-10 pt-6 text-center text-xs text-blue-300">
          © {new Date().getFullYear()} COVRA. All rights reserved.
        </div>
      </div>
    </footer>
  );
}