import type { NextConfig } from "next";
const config: NextConfig = {
  env: {
    NEXT_PUBLIC_UPLOAD_MB: process.env.VERCEL === "1" ? "4" : "25",
  },
  serverExternalPackages: ["nodemailer"],
  outputFileTracingIncludes: {
    "/api/v1/**": ["./node_modules/nodemailer/**/*"],
  },
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Permissions-Policy",
            value: "microphone=(self), camera=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; script-src 'self' 'unsafe-inline'" +
              (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
              "; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://accounts.google.com",
          },
        ],
      },
    ];
  },
};
export default config;
