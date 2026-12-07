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
      .select('user_id, daily_report_reminder_time, notification_channels, quiet_hours_start, quiet_hours_end');

    const now = new Date();
    const currentHour = parseInt(formatInTimeZone(now, TIMEZONE, 'HH'));
    const currentMinute = parseInt(formatInTimeZone(now, TIMEZONE, 'mm'));

    for (const pref of preferences || []) {
      const reminderTime = pref.daily_report_reminder_time || '20:00';
      const [reminderHour, reminderMinute] = reminderTime.split(':').map(Number);

      if (currentHour === reminderHour && Math.abs(currentMinute - reminderMinute) <= 5) {
        // Check quiet hours
        const quietStart = pref.quiet_hours_start || '22:00';
        const quietEnd = pref.quiet_hours_end || '07:00';
        const [quietStartHour] = quietStart.split(':').map(Number);
        const [quietEndHour] = quietEnd.split(':').map(Number);

        const isQuietHours = quietStartHour > quietEndHour
          ? currentHour >= quietStartHour || currentHour < quietEndHour
          : currentHour >= quietStartHour && currentHour < quietEndHour;

        if (isQuietHours) continue;

        // Check if today's report already submitted
        const todayStr = formatInTimeZone(now, TIMEZONE, 'yyyy-MM-dd');
        const { data: existingReport } = await supabase
          .from('neolife_daily_reports')
          .select('id')
          .eq('user_id', pref.user_id)
          .eq('report_date', todayStr)
          .single();

        if (existingReport) continue; // Already submitted

        await supabase.from('notifications').insert({
          user_id: pref.user_id,
          type: 'daily_report_due',
          urgency: 'medium',
          title: 'Daily Neolife Report Due',
          message: 'Submit your daily Neolife activity report to track progress toward your 250 PV target.',
          data: { report_date: todayStr },
          channels: pref.notification_channels || { web_push: true, in_app: true, email: false },
          scheduled_for: new Date().toISOString(),
          action_url: '/neolife',
          action_label: 'Submit Report',
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Daily report reminder error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}