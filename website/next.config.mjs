/** @type {import('next').NextConfig} */
const rawBasePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").trim().replace(/\/+$/, "");

const nextConfig = {
  output: "export",
  basePath: rawBasePath || undefined,
  assetPrefix: rawBasePath || undefined,
  images: { unoptimized: true },
  reactStrictMode: true,
  trailingSlash: true
};

export default nextConfig;
