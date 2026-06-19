/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Лёгкий self-contained сервер для pm2 на VPS (.next/standalone/server.js).
  output: "standalone",
};

module.exports = nextConfig;
