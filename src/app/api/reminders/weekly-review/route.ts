import { createServerClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { formatInTimeZone } from 'date-fns-tz';

const TIMEZONE = 'Africa/Lagos';

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('Authorization');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!serviceKey || authHeader !== `Bearer ${serviceKey}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    const { data: preferences } = await supabase
      .from('user_preferences')
      .select('user_id, weekly_review_day, weekly_review_time, notification_channels, quiet_hours_start, quiet_hours_end');

    const now = new Date();
    const currentDay = parseInt(formatInTimeZone(now, TIMEZONE, 'EEEE')); // 0 = Sunday
    const currentHour = parseInt(formatInTimeZone(now, TIMEZONE, 'HH'));
    const currentMinute = parseInt(formatInTimeZone(now, TIMEZONE, 'mm'));

    for (const pref of preferences || []) {
      if (pref.weekly_review_day !== currentDay) continue;

      const reviewTime = pref.weekly_review_time || '19:00';
      const [reviewHour, reviewMinute] = reviewTime.split(':').map(Number);

      if (currentHour === reviewHour && Math.abs(currentMinute - reviewMinute) <= 5) {
        // Check quiet hours
        const quietStart = pref.quiet_hours_start || '22:00';
        const quietEnd = pref.quiet_hours_end || '07:00';
        const [quietStartHour] = quietStart.split(':').map(Number);
        const [quietEndHour] = quietEnd.split(':').map(Number);

        const isQuietHours = quietStartHour > quietEndHour
          ? currentHour >= quietStartHour || currentHour < quietEndHour
          : currentHour >= quietStartHour && currentHour < quietEndHour;

        if (isQuietHours) continue;

        const reviewData = await generateWeeklyReview(supabase, pref.user_id);

        await supabase.from('notifications').insert({
          user_id: pref.user_id,
          type: 'weekly_review_due',
          urgency: 'high',
          title: 'Weekly Review Time',
          message: reviewData.summary,
          data: reviewData,
          channels: pref.notification_channels || { web_push: true, in_app: true, email: false },
          scheduled_for: new Date().toISOString(),
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Weekly review error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function generateWeeklyReview(supabase: any, userId: string) {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  const weekStartStr = formatInTimeZone(weekStart, TIMEZONE, 'yyyy-MM-dd');
  const weekEndStr = formatInTimeZone(new Date(weekStart.getTime() + 6 * 86400000), TIMEZONE, 'yyyy-MM-dd');

  // Tasks completed this week
  const { data: completedTasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'completed')
    .gte('completed_at', `${weekStartStr}T00:00:00Z`)
    .lte('completed_at', `${weekEndStr}T23:59:59Z`);

  // Goals progress
  const { data: goals } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', userId)
    .in('level', ['weekly', 'monthly', 'quarterly', 'yearly']);

  // Freelance progress
  const { data: prospects } = await supabase
    .from('prospects')
    .select('*')
    .eq('user_id', userId)
    .gte('created_at', `${weekStartStr}T00:00:00Z`)
    .lte('created_at', `${weekEndStr}T23:59:59Z`);

  const { data: wonDeals } = await supabase
    .from('prospects')
    .select('estimated_value')
    .eq('user_id', userId)
    .eq('stage', 'won')
    .gte('updated_at', `${weekStartStr}T00:00:00Z`)
    .lte('updated_at', `${weekEndStr}T23:59:59Z`);

  // Neolife PV
  const currentMonth = parseInt(formatInTimeZone(now, TIMEZONE, 'MM'));
  const currentYear = parseInt(formatInTimeZone(now, TIMEZONE, 'yyyy'));
  const { data: pv } = await supabase
    .from('neolife_personal_pv')
    .select('*')
    .eq('user_id', userId)
    .eq('year', currentYear)
    .eq('month', currentMonth)
    .single();

  // Payments received
  const { data: payments } = await supabase
    .from('payments')
    .select('amount')
    .eq('user_id', userId)
    .eq('status', 'received')
    .gte('received_date', weekStartStr)
    .lte('received_date', weekEndStr);

  const revenue = payments?.reduce((sum: number, p: any) => sum + Number(p.amount), 0) || 0;
  const wonValue = wonDeals?.reduce((sum: number, d: any) => sum + Number(d.estimated_value || 0), 0) || 0;

  return {
    week: `${weekStartStr} to ${weekEndStr}`,
    summary: `Week complete: ${completedTasks?.length || 0} tasks done. $${revenue} revenue collected. ${wonValue ? `$${wonValue} deals won. ` : ''}PV: ${pv?.actual_pv || 0}/${pv?.target_pv || 250}. ${prospects?.length || 0} new prospects.`,
    tasksCompleted: completedTasks?.length || 0,
    revenueCollected: revenue,
    dealsWon: wonValue,
    pvProgress: pv ? { actual: pv.actual_pv, target: pv.target_pv } : { actual: 0, target: 250 },
    newProspects: prospects?.length || 0,
    goals: goals?.map((g: any) => ({ title: g.title, progress: g.progress_pct, level: g.level })) || [],
  };
}