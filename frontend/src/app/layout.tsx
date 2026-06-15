import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hollowfall :: On-chain AI roguelike descent',
  description:
    'Wake in a cursed dungeon and type one action per room. An injection-resistant AI dungeon master rules your fate under GenLayer validator consensus, advancing depth and health entirely on-chain.',
};

export const viewport: Viewport = {
  themeColor: '#10071a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
