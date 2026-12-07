import { redirect } from 'next/navigation';
import { getUser } from '@/lib/supabase/server';
import { Dashboard } from '@/components/dashboard/Dashboard';

export default async function HomePage() {
  const user = await getUser();

  if (!user) {
    redirect('/auth/login');
  }

  return <Dashboard user={user} />;
}