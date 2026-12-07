'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { User, LogOut, LayoutDashboard, Target, Briefcase, Users, Calendar, Settings, Bell, Mic, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/components/ui/Button';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface DashboardProps {
  user: {
    id: string;
    email: string;
    user_metadata: {
      full_name?: string;
      avatar_url?: string;
    };
  };
}

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Goals', href: '/goals', icon: Target },
  { name: 'Freelance', href: '/freelance', icon: Briefcase },
  { name: 'Neolife', href: '/neolife', icon: Users },
  { name: 'Calendar', href: '/calendar', icon: Calendar },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function Dashboard({ user }: DashboardProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/auth/login');
    router.refresh();
  };

  const handleVoiceToggle = () => {
    setVoiceActive(!voiceActive);
    if (!voiceActive) {
      toast.info('Voice listening... (STT integration pending)');
    } else {
      toast.info('Voice stopped');
    }
  };

  const userName = user.user_metadata?.full_name || user.email.split('@')[0];
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-50 h-screen w-64 bg-card border-r border-border transform transition-transform duration-200 lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between border-b border-border px-4">
            <h1 className="text-xl font-bold text-primary">JARVIS</h1>
            <button
              className="lg:hidden p-2"
              onClick={() => setSidebarOpen(false)}
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 p-4 overflow-y-auto">
            {navigation.map((item) => (
              <a
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  'hover:bg-accent hover:text-accent-foreground'
                )}
                onClick={() => setSidebarOpen(false)}
              >
                <item.icon className="h-5 w-5" />
                {item.name}
              </a>
            ))}
          </nav>

          {/* Voice button */}
          <div className="p-4 border-t border-border">
            <Button
              variant={voiceActive ? 'default' : 'outline'}
              className="w-full"
              onClick={handleVoiceToggle}
            >
              <Mic className="mr-2 h-4 w-4" />
              {voiceActive ? 'Listening...' : 'Start Voice'}
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-4 lg:px-6">
          <button
            className="lg:hidden p-2"
            onClick={() => setSidebarOpen(true)}
          >
            <LayoutDashboard className="h-6 w-6" />
          </button>

          <div className="flex-1 lg:flex-none" />

          <div className="flex items-center gap-4">
            {/* Notifications */}
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground">
                3
              </span>
            </Button>

            {/* User menu */}
            <div className="relative">
              <button
                className="flex items-center gap-2 rounded-full p-1 hover:bg-accent"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-medium">
                  {userInitial}
                </div>
                <span className="hidden lg:block text-sm font-medium">{userName}</span>
                <ChevronDown className="h-4 w-4" />
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-50 mt-2 w-56 rounded-md border border-border bg-card py-1 shadow-lg">
                    <div className="px-4 py-2 border-b border-border">
                      <p className="text-sm font-medium">{userName}</p>
                      <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                    </div>
                    <a
                      href="/settings"
                      className="flex items-center gap-2 px-4 py-2 text-sm"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <Settings className="h-4 w-4" />
                      Settings
                    </a>
                    <button
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 px-4 py-2 text-sm text-destructive"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6">
          <div className="space-y-6">
            {/* Welcome section */}
            <div>
              <h1 className="text-2xl font-bold">Good morning, {userName}</h1>
              <p className="text-muted-foreground">
                Here&apos;s your overview for today
              </p>
            </div>

            {/* Quick stats cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Today's Tasks"
                value="0"
                subtitle="0 completed"
                icon="check-square"
                href="/goals"
              />
              <StatCard
                title="Freelance Pipeline"
                value="$0"
                subtitle="0 active prospects"
                icon="dollar-sign"
                href="/freelance"
              />
              <StatCard
                title="Personal PV"
                value="0 / 250"
                subtitle="0% this month"
                icon="target"
                href="/neolife"
              />
              <StatCard
                title="Team Members"
                value="0"
                subtitle="0 active"
                icon="users"
                href="/neolife"
              />
            </div>

            {/* Main grid */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Left column - Today's focus */}
              <div className="lg:col-span-2 space-y-6">
                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">Today's Focus</h2>
                    <a href="/goals" className="text-sm text-primary hover:underline">
                      View all
                    </a>
                  </div>
                  <EmptyState
                    title="No tasks for today"
                    description="Add your first task or break down a goal into daily actions"
                    actionLabel="Add Task"
                    actionHref="/goals"
                    icon="plus-square"
                  />
                </section>

                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">Upcoming Meetings</h2>
                    <a href="/calendar" className="text-sm text-primary hover:underline">
                      View calendar
                    </a>
                  </div>
                  <EmptyState
                    title="No meetings today"
                    description="Connect Google Calendar to see your schedule"
                    actionLabel="Connect Calendar"
                    actionHref="/settings"
                    icon="calendar-plus"
                  />
                </section>

                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">Neolife Daily Report</h2>
                    <a href="/neolife" className="text-sm text-primary hover:underline">
                      View reports
                    </a>
                  </div>
                  <EmptyState
                    title="Today's report not submitted"
                    description="Track your daily Neolife activity and progress"
                    actionLabel="Submit Report"
                    actionHref="/neolife"
                    icon="file-text"
                  />
                </section>
              </div>

              {/* Right column - Quick actions & insights */}
              <div className="space-y-6">
                <section>
                  <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
                  <div className="space-y-2">
                    <QuickAction
                      label="Add Goal"
                      description="Set yearly, monthly, or weekly target"
                      href="/goals"
                      icon="target"
                    />
                    <QuickAction
                      label="Add Prospect"
                      description="New freelance lead to pipeline"
                      href="/freelance"
                      icon="user-plus"
                    />
                    <QuickAction
                      label="Log PV Activity"
                      description="Record personal Neolife order"
                      href="/neolife"
                      icon="shopping-bag"
                    />
                    <QuickAction
                      label="Add Team Member"
                      description="New distributor to your team"
                      href="/neolife"
                      icon="user-plus"
                    />
                    <QuickAction
                      label="Create Invoice"
                      description="Bill a client for completed work"
                      href="/freelance"
                      icon="file-text"
                    />
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-semibold mb-4">Key Metrics</h2>
                  <div className="space-y-4">
                    <MetricRow
                      label="2027 Freelance Target"
                      value="$20,000"
                      progress={0}
                      subtext="Freelance income only"
                    />
                    <MetricRow
                      label="Monthly PV Target"
                      value="250 PV"
                      progress={0}
                      subtext="Personal target only"
                    />
                    <MetricRow
                      label="This Month Revenue"
                      value="$0"
                      progress={0}
                      subtext="Collected payments"
                    />
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
                  <EmptyState
                    title="No activity yet"
                    description="Your actions will appear here"
                    icon="clock"
                    compact
                  />
                </section>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// Helper components
function StatCard({
  title,
  value,
  subtitle,
  icon,
  href,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: string;
  href: string;
}) {
  const icons: Record<string, React.ReactNode> = {
    'check-square': <Target className="h-5 w-5" />,
    'dollar-sign': <Briefcase className="h-5 w-5" />,
    target: <Target className="h-5 w-5" />,
    users: <Users className="h-5 w-5" />,
    'plus-square': <Target className="h-5 w-5" />,
    'user-plus': <Users className="h-5 w-5" />,
    'shopping-bag': <Briefcase className="h-5 w-5" />,
    'file-text': <Briefcase className="h-5 w-5" />,
    'calendar-plus': <Calendar className="h-5 w-5" />,
  };

  return (
    <a href={href} className="group rounded-lg border border-border bg-card p-4 hover:border-primary/50 transition-colors">
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">{title}</div>
        <div className="text-primary">{icons[icon]}</div>
      </div>
      <div className="mt-2 text-2xl font-bold">{value}</div>
      <div className="mt-1 text-sm text-muted-foreground">{subtitle}</div>
    </a>
  );
}

function QuickAction({
  label,
  description,
  href,
  icon,
}: {
  label: string;
  description: string;
  href: string;
  icon: string;
}) {
  const icons: Record<string, React.ReactNode> = {
    target: <Target className="h-4 w-4" />,
    'user-plus': <Users className="h-4 w-4" />,
    'shopping-bag': <Briefcase className="h-4 w-4" />,
    'file-text': <Briefcase className="h-4 w-4" />,
  };

  return (
    <a
      href={href}
      className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 hover:border-primary/50 hover:bg-accent transition-colors"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icons[icon]}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{label}</p>
        <p className="text-xs text-muted-foreground truncate">{description}</p>
      </div>
    </a>
  );
}

function MetricRow({
  label,
  value,
  progress,
  subtext,
}: {
  label: string;
  value: string;
  progress: number;
  subtext: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm font-semibold">{value}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full bg-primary transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{subtext}</p>
    </div>
  );
}

function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  icon,
  compact,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  icon: string;
  compact?: boolean;
}) {
  const icons: Record<string, React.ReactNode> = {
    'plus-square': <Target className="h-10 w-10" />,
    'calendar-plus': <Calendar className="h-10 w-10" />,
    'file-text': <Briefcase className="h-10 w-10" />,
    target: <Target className="h-10 w-10" />,
    'user-plus': <Users className="h-10 w-10" />,
    'shopping-bag': <Briefcase className="h-10 w-10" />,
    clock: <Calendar className="h-10 w-10" />,
  };

  return (
    <div
      className={cn(
        'rounded-lg border border-dashed border-border bg-card/50 p-6 text-center',
        compact && 'p-4'
      )}
    >
      <div className="mx-auto mb-3 text-muted-foreground/50">{icons[icon]}</div>
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      {actionLabel && actionHref && (
        <a
          href={actionHref}
          className="mt-3 inline-block text-sm text-primary hover:underline"
        >
          {actionLabel}
        </a>
      )}
    </div>
  );
}