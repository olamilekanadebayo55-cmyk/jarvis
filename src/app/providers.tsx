'use client';

import { SessionProvider } from '@supabase/auth-helpers-react';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            className: 'bg-card border border-border',
            duration: 4000,
          }}
        />
      </ThemeProvider>
    </SessionProvider>
  );
}