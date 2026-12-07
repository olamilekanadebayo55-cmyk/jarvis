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

    // Get all users
    const { data: users } = await supabase.auth.admin.listUsers();

    for (const user of users.users || []) {
      // Rollup goal progress from children to parents
      await rollupGoalProgress(supabase, user.id);

      // Check PV behind target
      await checkPVBehindTarget(supabase, user.id);

      // Check habit streak risks
      await checkHabitStreaks(supabase, user.id);

      // Check goal milestones
      await checkGoalMilestones(supabase, user.id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Progress rollup error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function rollupGoalProgress(supabase: any, userId: string) {
  // Get all goals for user, ordered by level (deepest first)
  const { data: goals } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', userId)
    .order('level', { ascending: false }); // daily, weekly, monthly, quarterly, yearly

  if (!goals || goals.length === 0) return;

  // Build hierarchy map
  const goalsById = new Map(goals.map(g => [g.id, g]));
  const childrenMap = new Map<string, string[]>();

  for (const goal of goals) {
    if (goal.parent_id) {
      const children = childrenMap.get(goal.parent_id) || [];
      children.push(goal.id);
      childrenMap.set(goal.parent_id, children);
    }
  }

  // Calculate progress bottom-up
  for (const goal of goals) {
    const children = childrenMap.get(goal.id) || [];

    if (children.length === 0) continue; // Leaf goal, progress set manually or via tasks

    // Calculate average progress of children
    const childProgress = children
      .map(id => goalsById.get(id)?.progress_pct || 0)
      .filter(p => p > 0);

    if (childProgress.length > 0) {
      const avgProgress = Math.round(
        childProgress.reduce((a, b) => a + b, 0) / childProgress.length
      );

      // Update parent if different
      if (goal.progress_pct !== avgProgress) {
        await supabase
          .from('goals')
          .update({ progress_pct: avgProgress, updated_at: new Date().toISOString() })
          .eq('id', goal.id);

        // Log progress change
        await supabase.from('goal_progress_log').insert({
          goal_id: goal.id,
          user_id: userId,
          progress_pct: avgProgress,
          note: 'Auto-rollup from child goals',
          source: 'auto_rollup',
        });
      }
    }
  }
}

async function checkPVBehindTarget(supabase: any, userId: string) {
  const now = new Date();
  const currentMonth = parseInt(formatInTimeZone(now, TIMEZONE, 'MM'));
  const currentYear = parseInt(formatInTimeZone(now, TIMEZONE, 'yyyy'));
  const currentDay = parseInt(formatInTimeZone(now, TIMEZONE, 'dd'));
  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const expectedProgress = (currentDay / daysInMonth) * 100;

  const { data: pv } = await supabase
    .from('neolife_personal_pv')
    .select('*')
    .eq('user_id', userId)
    .eq('year', currentYear)
    .eq('month', currentMonth)
    .single();

  if (!pv) return;

  const actualProgress = (pv.actual_pv / pv.target_pv) * 100;
  const behindBy = expectedProgress - actualProgress;

  // Alert if behind by more than 20%
  if (behindBy > 20) {
    const { data: prefs } = await supabase
      .from('user_preferences')
      .select('notification_channels')
      .eq('user_id', userId)
      .single();

    await supabase.from('notifications').insert({
      user_id: userId,
      type: 'pv_behind_target',
      urgency: behindBy > 40 ? 'critical' : 'high',
      title: 'PV Target Behind Schedule',
      message: `You're ${Math.round(behindBy)}% behind your monthly PV pace. Current: ${pv.actual_pv}/${pv.target_pv} PV. Expected by today: ${Math.round(pv.target_pv * (expectedProgress / 100))} PV.`,
      data: {
        actual_pv: pv.actual_pv,
        target_pv: pv.target_pv,
        behind_pct: Math.round(behindBy),
        expected_by_today: Math.round(pv.target_pv * (expectedProgress / 100)),
      },
      channels: prefs?.notification_channels || { web_push: true, in_app: true, email: false },
      scheduled_for: new Date().toISOString(),
      action_url: '/neolife',
      action_label: 'Log PV Activity',
    });
  }
}

async function checkHabitStreaks(supabase: any, userId: string) {
  const { data: habits } = await supabase
    .from('habits')
    .select('*')
    .eq('user_id', userId)
    .eq('archived', false);

  const today = new Date();
  const yesterday = new Date(today.getTime() - 86400000);
  const yesterdayStr = formatInTimeZone(yesterday, TIMEZONE, 'yyyy-MM-dd');

  for (const habit of habits || []) {
    const { data: entries } = await supabase
      .from('habit_entries')
      .select('date, value')
      .eq('habit_id', habit.id)
      .order('date', { ascending: false })
      .limit(30);

    // Calculate current streak
    let streak = 0;
    let expectedDate = today;

    for (const entry of entries || []) {
      const entryDate = new Date(entry.date + 'T00:00:00');
      if (entry.value >= habit.target_value) {
        const expectedStr = formatInTimeZone(expectedDate, TIMEZONE, 'yyyy-MM-dd');
        if (entry.date === expectedStr) {
          streak++;
          expectedDate = new Date(expectedDate.getTime() - 86400000);
        } else {
          break;
        }
      }
    }

    // Check if yesterday was missed (streak at risk)
    const yesterdayEntry = entries?.find(e => e.date === yesterdayStr);
    const yesterdayMet = yesterdayEntry && yesterdayEntry.value >= habit.target_value;

    if (!yesterdayMet && streak > 0) {
      const { data: prefs } = await supabase
        .from('user_preferences')
        .select('notification_channels')
        .eq('user_id', userId)
        .single();

      await supabase.from('notifications').insert({
        user_id: userId,
        type: 'habit_streak_risk',
        urgency: 'medium',
        title: `Streak at Risk: ${habit.name}`,
        message: `Your ${streak}-day streak for "${habit.name}" will break if you don't log it today.`,
        data: { habit_id: habit.id, streak, habit_name: habit.name },
        channels: prefs?.notification_channels || { web_push: true, in_app: true, email: false },
        scheduled_for: new Date().toISOString(),
        action_url: '/goals',
        action_label: 'Log Habit',
      });
    }
  }
}

async function checkGoalMilestones(supabase: any, userId: string) {
  const { data: goals } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['active', 'planned'])
    .eq('progress_pct', 100)
    .is('completed_at', null);

  for (const goal of goals || []) {
    await supabase
      .from('goals')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .eq('id', goal.id);

    const { data: prefs } = await supabase
      .from('user_preferences')
      .select('notification_channels')
      .eq('user_id', userId)
      .single();

    await supabase.from('notifications').insert({
      user_id: userId,
      type: 'goal_milestone',
      urgency: 'high',
      title: `Goal Completed: ${goal.title}`,
      message: `Congratulations! You've completed "${goal.title}" (${goal.level}).`,
      data: { goal_id: goal.id, goal_title: goal.title, level: goal.level },
      channels: prefs?.notification_channels || { web_push: true, in_app: true, email: false },
      scheduled_for: new Date().toISOString(),
      action_url: '/goals',
      action_label: 'View Goals',
    });
  }
}