import { createServerClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { format, formatInTimeZone } from 'date-fns-tz';

const TIMEZONE = 'Africa/Lagos';

export async function POST(request: Request) {
  try {
    // Verify authorization
    const authHeader = request.headers.get('Authorization');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!serviceKey || authHeader !== `Bearer ${serviceKey}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    // Get all users with preferences (in production, you'd batch this)
    const { data: preferences, error: prefError } = await supabase
      .from('user_preferences')
      .select('user_id, morning_briefing_time, notification_channels, quiet_hours_start, quiet_hours_end');

    if (prefError) throw prefError;

    const now = new Date();
    const currentHour = parseInt(formatInTimeZone(now, TIMEZONE, 'HH'));
    const currentMinute = parseInt(formatInTimeZone(now, TIMEZONE, 'mm'));

    for (const pref of preferences || []) {
      const briefingTime = pref.morning_briefing_time || '07:00';
      const [briefingHour, briefingMinute] = briefingTime.split(':').map(Number);

      // Check if it's time for this user's briefing (within 5 min window)
      if (currentHour === briefingHour && Math.abs(currentMinute - briefingMinute) <= 5) {
        // Check quiet hours
        const quietStart = pref.quiet_hours_start || '22:00';
        const quietEnd = pref.quiet_hours_end || '07:00';
        const [quietStartHour] = quietStart.split(':').map(Number);
        const [quietEndHour] = quietEnd.split(':').map(Number);

        const isQuietHours = quietStartHour > quietEndHour
          ? currentHour >= quietStartHour || currentHour < quietEndHour
          : currentHour >= quietStartHour && currentHour < quietEndHour;

        if (isQuietHours) continue;

        // Get user's data for briefing
        const briefingData = await generateMorningBriefing(supabase, pref.user_id);

        // Create notification
        await supabase.from('notifications').insert({
          user_id: pref.user_id,
          type: 'daily_report_due',
          urgency: 'high',
          title: 'Good Morning! Your Daily Briefing',
          message: briefingData.summary,
          data: briefingData,
          channels: pref.notification_channels || { web_push: true, in_app: true, email: false },
          scheduled_for: new Date().toISOString(),
        });

        // TODO: Send web push notification here
      }
    }

    return NextResponse.json({ success: true, processed: preferences?.length || 0 });
  } catch (error) {
    console.error('Morning briefing error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function generateMorningBriefing(supabase: any, userId: string) {
  const today = new Date();
  const todayStr = formatInTimeZone(today, TIMEZONE, 'yyyy-MM-dd');
  const weekStart = formatInTimeZone(new Date(today.setDate(today.getDate() - today.getDay())), TIMEZONE, 'yyyy-MM-dd');
  const weekEnd = formatInTimeZone(new Date(today.setDate(today.getDate() + 6)), TIMEZONE, 'yyyy-MM-dd');

  // Get today's tasks
  const { data: tasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .eq('due_date', todayStr)
    .order('due_time', { ascending: true });

  // Get this week's goals
  const { data: weeklyGoals } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', userId)
    .eq('level', 'weekly')
    .gte('target_date', weekStart)
    .lte('target_date', weekEnd);

  // Get freelance pipeline
  const { data: prospects } = await supabase
    .from('prospects')
    .select('*')
    .eq('user_id', userId)
    .in('stage', ['outreach_sent', 'replied', 'meeting_scheduled', 'proposal_sent']);

  // Get Neolife PV
  const currentMonth = parseInt(formatInTimeZone(new Date(), TIMEZONE, 'MM'));
  const currentYear = parseInt(formatInTimeZone(new Date(), TIMEZONE, 'yyyy'));
  const { data: pv } = await supabase
    .from('neolife_personal_pv')
    .select('*')
    .eq('user_id', userId)
    .eq('year', currentYear)
    .eq('month', currentMonth)
    .single();

  // Get today's calendar events
  const { data: events } = await supabase
    .from('calendar_events')
    .select('*')
    .eq('user_id', userId)
    .gte('start_time', `${todayStr}T00:00:00Z`)
    .lte('start_time', `${todayStr}T23:59:59Z`)
    .order('start_time', { ascending: true });

  const taskCount = tasks?.length || 0;
  const completedTasks = tasks?.filter((t: any) => t.status === 'completed').length || 0;
  const pvProgress = pv ? Math.round((pv.actual_pv / pv.target_pv) * 100) : 0;

  return {
    date: todayStr,
    summary: `You have ${taskCount} tasks today (${completedTasks} done). ${weeklyGoals?.length || 0} weekly goals active. PV: ${pv?.actual_pv || 0}/${pv?.target_pv || 250} (${pvProgress}%). ${events?.length || 0} meetings. ${prospects?.length || 0} active prospects.`,
    tasks: tasks?.slice(0, 5) || [],
    weeklyGoals: weeklyGoals?.slice(0, 3) || [],
    pv: pv || { actual_pv: 0, target_pv: 250 },
    events: events?.slice(0, 5) || [],
    prospects: prospects?.slice(0, 3) || [],
  };
}