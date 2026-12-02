import type { Metadata, Viewport } from 'next';
import Splash from '@/ui/Splash';
import './globals.css';

export const metadata: Metadata = {
  title: "Joni's Mahjong",
  description: 'Mahjong chino internacional (MCR): aprende, juega contra máquinas y online con amigos.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/logo/icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/logo/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/logo/icon-180.png',
  },
  appleWebApp: { capable: true, title: "Joni's Mahjong", statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#0b4a1d',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <Splash />
        {children}
      </body>
    </html>
  );
}
