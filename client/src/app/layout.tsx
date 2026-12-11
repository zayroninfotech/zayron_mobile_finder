import type { Metadata } from 'next';
import { Instrument_Sans, Red_Hat_Display, Red_Hat_Mono, Space_Grotesk, Geist } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/shared/components/ToastProvider';
import { ThemeProvider } from '@/shared/components/ThemeProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { THEME_BOOTSTRAP_SCRIPT } from '@/shared/services/theme';
import { AuthProvider } from '@/features/auth/components/AuthProvider';
import { cn } from"@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const redHatDisplay = Red_Hat_Display({
  subsets: ['latin'],
  variable: '--font-red-hat-display',
  weight: ['500', '600', '700', '800', '900'],
});

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-instrument-sans',
  weight: ['400', '500', '600', '700'],
});

const redHatMono = Red_Hat_Mono({
  subsets: ['latin'],
  variable: '--font-red-hat-mono',
  weight: ['400', '500', '600', '700'],
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'ZayroFinder — Real-Time Device Location & Zero-App Recovery',
  description:
    'Zero-app browser spatial tracking, encrypted pairing handshakes, live 5-pin motion trails, and 2400Hz acoustic recovery beacons.',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    title: 'ZayroFinder — Real-Time Device Location & Zero-App Recovery',
    description:
      'Zero-app browser spatial tracking, encrypted pairing handshakes, live 5-pin motion trails, and 2400Hz acoustic recovery beacons.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ZayroFinder — Real-Time Device Location & Zero-App Recovery',
    description:
      'Zero-app browser spatial tracking, encrypted pairing handshakes, live 5-pin motion trails, and 2400Hz acoustic recovery beacons.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={cn(redHatDisplay.variable, instrumentSans.variable, redHatMono.variable, spaceGrotesk.variable,"font-sans", geist.variable)}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_BOOTSTRAP_SCRIPT,
          }}
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
        />
      </head>
      <body
        className="bg-[#faf8ff] text-slate-900 antialiased dark:bg-obsidian-950 dark:text-slate-100"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <TooltipProvider>
            <ToastProvider>
              <AuthProvider>{children}</AuthProvider>
            </ToastProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
