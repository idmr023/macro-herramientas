import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["@libsql/client", "libsql"],
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
};

export default config;
