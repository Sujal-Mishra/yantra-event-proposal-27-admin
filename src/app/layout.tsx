import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '../styles/globals.css';

export const metadata: Metadata = {
  title: "Yantra'27",
  robots: { index: false, follow: false },
  icons: { icon: '/images/logo.webp' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2e3191',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><div id="root">{children}</div></body></html>;
}
