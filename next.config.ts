import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
    unoptimized: true, // Para Electron
  },
  // Configuración para Electron
  trailingSlash: true,
  experimental: {
    serverComponentsExternalPackages: ['pg', 'mssql'],
  },
  // Configuración condicional para exportación estática
  ...(process.env.NODE_ENV === 'production' && process.env.BUILD_STANDALONE !== 'true' ? {
    output: 'export',
    distDir: 'out',
  } : {}),
};

export default nextConfig;
