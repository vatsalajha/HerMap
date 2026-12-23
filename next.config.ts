import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "font-src 'self'",
  "img-src 'self' data: blob: https://tiles.openfreemap.org", "connect-src 'self' https://tiles.openfreemap.org", "worker-src 'self' blob:",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  // The Dockerfile asks for a self-contained server. `next start` does not need one.
  ...(process.env.STANDALONE ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["@libsql/client", "libsql"],
  // The databases are opened by path at run time. They must not be swept into the build.
  outputFileTracingExcludes: { "/**": [".data/**", ".raw/**", "data/**"] },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" },
      // A report or a fund link should not tell other sites where the reader came from.
      { key: "Referrer-Policy", value: "same-origin" }, { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
    ] }];
  },
};
export default config;
