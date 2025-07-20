import type { Metadata } from 'next';
import { Toaster } from "@/components/ui/toaster"
import { ElectronMenuHandler } from '@/components/electron/electron-menu-handler'
import './globals.css';

export const metadata: Metadata = {
  title: 'SQL Administrator',
  description: 'Editor SQL gratuito con diagramas de base de datos',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Source+Code+Pro:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        <ElectronMenuHandler />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
