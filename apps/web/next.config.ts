import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  reactCompiler: { compilationMode: "annotation" },
  output: "export"
};

export default nextConfig;
