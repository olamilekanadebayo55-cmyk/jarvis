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

    // Only run during business hours (9 AM)
    if (currentHour !== 9) {
      return NextResponse.json({ success: true, skipped: 'Not business hours' });
    }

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

      // Prospects needing follow-up (no contact in 3+ days, not won/lost)
      const { data: staleProspects } = await supabase
        .from('prospects')
        .select('*')
        .eq('user_id', pref.user_id)
        .not('stage', 'in', ['won', 'lost', 'completed', 'paid'])
        .or(`last_contact_date.is.null,last_contact_date.lte.${new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0]}`)
        .limit(10);

      // Overdue invoices
      const { data: overdueInvoices } = await supabase
        .from('invoices')
        .select('*')
        .eq('user_id', pref.user_id)
        .eq('status', 'sent')
        .lt('due_date', new Date().toISOString().split('T')[0])
        .limit(10);

      // Payments outstanding
      const { data: outstandingPayments } = await supabase
        .from('payments')
        .select('*')
        .eq('user_id', pref.user_id)
        .eq('status', 'pending')
        .lt('received_date', new Date().toISOString().split('T')[0])
        .limit(10);

      const totalAlerts = (staleProspects?.length || 0) + (overdueInvoices?.length || 0) + (outstandingPayments?.length || 0);

      if (totalAlerts > 0) {
        await supabase.from('notifications').insert({
          user_id: pref.user_id,
          type: 'prospect_follow_up',
          urgency: overdueInvoices && overdueInvoices.length > 0 ? 'high' : 'medium',
          title: 'Business Follow-ups Needed',
          message: `${staleProspects?.length || 0} prospects need follow-up. ${overdueInvoices?.length || 0} invoices overdue. ${outstandingPayments?.length || 0} payments outstanding.`,
          data: {
            staleProspects: staleProspects?.map(p => ({ id: p.id, name: p.company_name, stage: p.stage })) || [],
            overdueInvoices: overdueInvoices?.map(i => ({ id: i.id, number: i.invoice_number, amount: i.amount })) || [],
            outstandingPayments: outstandingPayments?.map(p => ({ id: p.id, amount: p.amount })) || [],
          },
          channels: pref.notification_channels || { web_push: true, in_app: true, email: false },
          scheduled_for: new Date().toISOString(),
          action_url: '/freelance',
          action_label: 'View Pipeline',
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Business follow-ups error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}