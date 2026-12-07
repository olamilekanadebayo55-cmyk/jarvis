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

    const now = new Date();
    const currentHour = parseInt(formatInTimeZone(now, TIMEZONE, 'HH'));
    const currentMinute = parseInt(formatInTimeZone(now, TIMEZONE, 'mm'));
    const todayStr = formatInTimeZone(now, TIMEZONE, 'yyyy-MM-dd');

    // Get all users with task reminders enabled
    const { data: preferences } = await supabase
      .from('user_preferences')
      .select('user_id, notification_channels, quiet_hours_start, quiet_hours_end');

    for (const pref of preferences || []) {
      // Check quiet hours
      const quietStart = pref.quiet_hours_start || '22:00';
      const quietEnd = pref.quiet_hours_end || '07:00';
      const [quietStartHour] = quietStart.split(':').map(Number);
      const [quietEndHour] = quietEnd.split(':').map(Number);

      const isQuietHours = quietStartHour > quietEndHour
        ? currentHour >= quietStartHour || currentHour < quietEndHour
        : currentHour >= quietStartHour && currentHour < quietEndHour;

      if (isQuietHours) continue;

      // Get tasks due in the next 15 minutes that haven't been reminded
      const reminderWindowStart = formatInTimeZone(
        new Date(now.getTime() - 15 * 60000),
        TIMEZONE,
        'HH:mm'
      );
      const reminderWindowEnd = formatInTimeZone(
        new Date(now.getTime() + 15 * 60000),
        TIMEZONE,
        'HH:mm'
      );

      const { data: tasks } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', pref.user_id)
        .eq('due_date', todayStr)
        .neq('status', 'completed')
        .not('due_time', 'is', null);

      for (const task of tasks || []) {
        const taskTime = task.due_time; // HH:mm:ss format
        const [taskHour, taskMinute] = taskTime.split(':').map(Number);

        // Check if task is due within 15 minutes
        const taskDateTime = new Date();
        taskDateTime.setHours(taskHour, taskMinute, 0, 0);
        const nowDateTime = new Date();
        nowDateTime.setHours(currentHour, currentMinute, 0, 0);

        const diffMinutes = (taskDateTime.getTime() - nowDateTime.getTime()) / 60000;

        if (diffMinutes >= 0 && diffMinutes <= 15) {
          // Check if we already sent a reminder for this task recently
          const { data: existingReminder } = await supabase
            .from('notifications')
            .select('id')
            .eq('user_id', pref.user_id)
            .eq('type', 'task_reminder')
            .eq('related_entity_id', task.id)
            .gte('created_at', new Date(now.getTime() - 30 * 60000).toISOString()) // Last 30 min
            .single();

          if (existingReminder) continue;

          await supabase.from('notifications').insert({
            user_id: pref.user_id,
            type: 'task_reminder',
            urgency: diffMinutes <= 5 ? 'high' : 'medium',
            title: `Task Due Soon: ${task.title}`,
            message: `Due in ${Math.round(diffMinutes)} minutes${task.due_time ? ` at ${formatInTimeZone(taskDateTime, TIMEZONE, 'h:mm a')}` : ''}`,
            data: { task_id: task.id, due_time: task.due_time },
            channels: pref.notification_channels || { web_push: true, in_app: true, email: false },
            scheduled_for: new Date().toISOString(),
            related_entity_type: 'task',
            related_entity_id: task.id,
            action_url: '/goals',
            action_label: 'View Task',
          });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Task reminder error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}