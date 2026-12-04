import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.167.1.240", "192.168.0.100"],
  output: "export",
  ...(isGitHubPages ? { basePath: "/GPX_Video" } : {}),
};

export default nextConfig;
