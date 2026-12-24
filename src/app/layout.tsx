import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '../styles/styles.css';
import '../styles/faculty.css';
import '../styles/analytics.css';
import '../styles/quickVenueChange.css';
import '../styles/schedulingSuggestions.css';
import '../styles/venueManagement.css';
import '../styles/venueSchedule.css';

export const metadata: Metadata = {
  title: "YANTRA '27 | Admin",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#111b21',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><div id="root">{children}</div></body></html>;
}
