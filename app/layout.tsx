// app/layout.tsx
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import SecurityGuard from '@/components/layout/SecurityGuard';
import ScrollManager from '@/components/layout/ScrollManager';
import { MaintenanceProvider } from '@/context/MaintenanceContext';
import { AuthProvider } from '@/context/AuthContext';
import MaintenanceModal from '@/components/errors/MaintenanceModal';
import CookieBanner from '@/components/layout/CookieBanner';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MangasRem | Sitio web oficial',
  description: 'Plataforma de Lectura de Manga',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: 'yes',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const isSecurityEnabled = process.env.NEXT_PUBLIC_SECURITY_ENABLED === 'true';

  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-[#08062a] text-[#effffa]">
        {/* 3. Envolvemos la app con el Provider global */}
        <MaintenanceProvider>
          <SecurityGuard isEnabled={isSecurityEnabled}>
            <AuthProvider>
              <main className="flex-1 w-full flex flex-col">
                {children}
                <CookieBanner />
              </main>
            </AuthProvider>
          </SecurityGuard>
          
          {/* 4. Colocamos el modal y el gestor de scroll aquí */}
          <MaintenanceModal />
          <ScrollManager />
        </MaintenanceProvider>
      </body>
    </html>
  );
}