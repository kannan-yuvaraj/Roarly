import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // On Vercel there is no Roarly server unless one is named, so Roarly runs
  // inside each visitor's browser instead (lib/engine.ts).
  env: {
    NEXT_PUBLIC_IN_BROWSER:
      process.env.NEXT_PUBLIC_IN_BROWSER ?? (process.env.VERCEL && !process.env.NEXT_PUBLIC_API_BASE_URL ? "1" : ""),
  },
  // Next.js 16 blocks cross-origin dev requests (including the
  // webpack-hmr WebSocket) by default. Without this, opening the dev
  // server via 127.0.0.1 or a LAN IP (anything other than the exact
  // "localhost" host it printed) silently breaks HMR: the browser falls
  // back to full-page reloads every time the socket reconnects, which
  // wipes all client state — including any file picked in a <input
  // type="file"> — before a user can act on it.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // react-resizable-panels ships ESM-only output. next/jest derives its
  // Jest transformIgnorePatterns from this list (there is no working way
  // to override transformIgnorePatterns directly in jest.config.js when
  // using next/jest — it recomputes the pattern from transpilePackages),
  // so WorkspaceShell's accessibility test can render for real.
  transpilePackages: ["react-resizable-panels"],
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Nobody else's page may put the reviewer's Accept button in a frame.
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
