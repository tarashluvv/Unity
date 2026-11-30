import type { Metadata, Viewport } from 'next';
import './global.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { Providers } from '@/app/providers';
import TelegramInit from '@/components/TelegramInit';
import OfflineBanner from '@/components/OfflineBanner';

export const metadata: Metadata = {
  title: 'Unity mini app',
  description: 'UNITY',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script src="https://telegram.org/js/telegram-web-app.js?63"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const theme = localStorage.getItem('theme') || 'dark';
                document.documentElement.classList.toggle('dark', theme === 'dark');
              })();
            `,
          }}
        />
      </head>
      <body className="font-sf">
        <Providers>
          <AuthProvider>
            <OfflineBanner />
            <TelegramInit />
            {children}
          </AuthProvider>
        </Providers>
      </body>
    </html>
  );
}
