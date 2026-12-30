/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: "/registration", destination: "/register", permanent: false },
      ...["partners", "partnership", "be-a-sponsor"].map((name) => ({
        source: "/" + name,
        destination: "/sponsor",
        permanent: false,
      })),
      { source: "/favicon.ico", destination: "/media/icon.png", permanent: false },
    ];
  },
  // Keep PassKit's dynamic template loader out of the bundled wallet route.
  serverExternalPackages: ["passkit-generator"],
  outputFileTracingIncludes: {
    "/api/ticket/*/wallet": ["public/media/icon.png"],
  },
  outputFileTracingExcludes: {
    "/api/ticket/*/wallet": [".next/export-detail.json", ".next/lock", ".env*", ".git/**", ".vercel/**"],
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default nextConfig;
