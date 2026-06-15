/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  basePath: '/hollowfall',
  trailingSlash: true,
};

module.exports = nextConfig;
