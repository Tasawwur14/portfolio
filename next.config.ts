import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Plain HTML, CSS and JavaScript in ./out. No server and no login.
  output: 'export',
  trailingSlash: true,
  turbopack: { root: __dirname },
  // Lets a phone on the same Wi-Fi open the development preview. Without this its scripts are refused.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  // The development badge sits on top of the music button.
  devIndicators: false,
};

export default nextConfig;
