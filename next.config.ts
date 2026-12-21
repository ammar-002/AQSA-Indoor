import type { NextConfig } from "next";
const config: NextConfig = {
  env: {
    INDOOR_BUILD_REVISION:
      process.env.INDOOR_BUILD_REVISION ?? require("./scripts/revision.cjs")(),
  },
  poweredByHeader: false,
  devIndicators: false,
  logging: { incomingRequests: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
      {
        source: "/:section(admin|track|book)/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};
export default config;
