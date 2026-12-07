'use client';

import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { Target, Briefcase, Users, CalendarDays, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';

const cards = [
  { title: 'Goals', text: 'Yearly to daily goals', icon: Target },
  { title: 'Freelance', text: 'Pipeline, clients, invoices', icon: Briefcase },
  { title: 'Neolife', text: 'Personal 250 PV and team', icon: Users },
  { title: 'Calendar', text: 'Meetings and reminders', icon: CalendarDays },
];

export function Dashboard({ user }: { user: User }) {
  const router = useRouter();

  const signOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/auth/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <h1 className="text-xl font-bold">JARVIS</h1>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-muted-foreground sm:inline">{user.email}</span>
          <Button variant="outline" size="sm" onClick={signOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl p-4">
        <h2 className="mb-1 text-2xl font-semibold">Welcome back</h2>
        <p className="mb-6 text-muted-foreground">Your personal AI chief of staff is live.</p>

        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map(({ title, text, icon: Icon }) => (
            <div key={title} className="rounded-lg border bg-card p-4">
              <Icon className="mb-2 h-5 w-5 text-primary" />
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm text-muted-foreground">{text}</p>
              <p className="mt-2 text-xs text-muted-foreground">Coming soon</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
