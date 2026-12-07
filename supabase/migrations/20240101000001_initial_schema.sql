-- JARVIS Initial Database Schema
-- Phase 0: Foundation tables

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- USER PREFERENCES & SETTINGS
-- ============================================
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    timezone TEXT NOT NULL DEFAULT 'Africa/Lagos',
    morning_briefing_time TIME NOT NULL DEFAULT '07:00',
    weekly_review_day INT NOT NULL DEFAULT 0, -- 0 = Sunday
    weekly_review_time TIME NOT NULL DEFAULT '19:00',
    daily_report_reminder_time TIME NOT NULL DEFAULT '20:00',
    quiet_hours_start TIME NOT NULL DEFAULT '22:00',
    quiet_hours_end TIME NOT NULL DEFAULT '07:00',
    notification_channels JSONB NOT NULL DEFAULT '{"web_push": true, "in_app": true, "email": false}',
    notification_urgency JSONB NOT NULL DEFAULT '{"critical": ["web_push", "in_app"], "high": ["in_app"], "medium": ["in_app"], "low": ["in_app"]}',
    voice_language TEXT NOT NULL DEFAULT 'en-NG',
    voice_enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id)
);

-- ============================================
-- GOALS HIERARCHY
-- ============================================
CREATE TYPE goal_level AS ENUM ('yearly', 'quarterly', 'monthly', 'weekly', 'daily');
CREATE TYPE goal_status AS ENUM ('planned', 'active', 'completed', 'paused', 'cancelled');
CREATE TYPE goal_area AS ENUM ('personal', 'freelance', 'neolife', 'health', 'learning', 'finance');

CREATE TABLE goals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES goals(id) ON DELETE SET NULL,
    level goal_level NOT NULL,
    area goal_area NOT NULL DEFAULT 'personal',
    title TEXT NOT NULL,
    description TEXT,
    target_date DATE,
    start_date DATE,
    status goal_status NOT NULL DEFAULT 'planned',
    progress_pct INT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
    target_value NUMERIC, -- For quantitative goals (e.g., $20000, 250 PV)
    current_value NUMERIC NOT NULL DEFAULT 0,
    unit TEXT, -- e.g., 'USD', 'PV', 'hours'
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_goals_user_id ON goals(user_id);
CREATE INDEX idx_goals_parent_id ON goals(parent_id);
CREATE INDEX idx_goals_level ON goals(level);
CREATE INDEX idx_goals_status ON goals(status);
CREATE INDEX idx_goals_target_date ON goals(target_date);

-- Goal progress history (for tracking changes over time)
CREATE TABLE goal_progress_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    goal_id UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    progress_pct INT NOT NULL CHECK (progress_pct BETWEEN 0 AND 100),
    current_value NUMERIC,
    note TEXT,
    source TEXT NOT NULL DEFAULT 'manual', -- 'manual', 'auto_rollup', 'task_completion'
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_goal_progress_log_goal_id ON goal_progress_log(goal_id);

-- ============================================
-- TASKS & DAILY EXECUTION
-- ============================================
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'completed', 'skipped', 'blocked');
CREATE TYPE task_priority AS ENUM ('high', 'medium', 'low');
CREATE TYPE task_energy AS ENUM ('high', 'medium', 'low');

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    goal_id UUID REFERENCES goals(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    due_date DATE,
    due_time TIME,
    duration_min INT,
    status task_status NOT NULL DEFAULT 'todo',
    priority task_priority NOT NULL DEFAULT 'medium',
    energy task_energy NOT NULL DEFAULT 'medium',
    sort_order INT NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tasks_user_id ON tasks(user_id);
CREATE INDEX idx_tasks_goal_id ON tasks(goal_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_status ON tasks(status);

-- ============================================
-- HABITS
-- ============================================
CREATE TABLE habits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    target_value NUMERIC NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'count', -- 'count', 'minutes', 'hours'
    frequency TEXT NOT NULL DEFAULT 'daily', -- 'daily', 'weekly', 'custom'
    custom_schedule JSONB, -- For custom frequencies
    color TEXT NOT NULL DEFAULT '#3B82F6',
    archived BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, name)
);

CREATE TABLE habit_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    value NUMERIC NOT NULL DEFAULT 0,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (habit_id, date)
);

CREATE INDEX idx_habit_entries_habit_id ON habit_entries(habit_id);
CREATE INDEX idx_habit_entries_date ON habit_entries(date);

-- ============================================
-- FREELANCE: PROSPECTS & PIPELINE
-- ============================================
CREATE TYPE pipeline_stage AS ENUM (
    'discovered', 'researched', 'qualified', 'outreach_drafted',
    'outreach_sent', 'replied', 'meeting_scheduled', 'proposal_sent',
    'won', 'lost', 'in_progress', 'completed', 'paid', 'payment_outstanding'
);

CREATE TABLE prospects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    contact_name TEXT,
    contact_email TEXT,
    contact_linkedin TEXT,
    website TEXT,
    industry TEXT,
    company_size TEXT,
    location TEXT,
    stage pipeline_stage NOT NULL DEFAULT 'discovered',
    source TEXT, -- How they were discovered
    source_url TEXT,
    research_notes TEXT,
    research_date DATE,
    estimated_value NUMERIC,
    currency TEXT NOT NULL DEFAULT 'USD',
    probability_pct INT NOT NULL DEFAULT 10 CHECK (probability_pct BETWEEN 0 AND 100),
    next_action TEXT,
    next_action_date DATE,
    last_contact_date DATE,
    tags TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_prospects_user_id ON prospects(user_id);
CREATE INDEX idx_prospects_stage ON prospects(stage);
CREATE INDEX idx_prospects_next_action_date ON prospects(next_action_date);

-- Pipeline stage history
CREATE TABLE prospect_stage_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    prospect_id UUID NOT NULL REFERENCES prospects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    from_stage pipeline_stage,
    to_stage pipeline_stage NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- FREELANCE: CLIENTS & PROJECTS
-- ============================================
CREATE TYPE project_status AS ENUM ('active', 'on_hold', 'completed', 'cancelled');
CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'cancelled');
CREATE TYPE payment_status AS ENUM ('pending', 'received', 'partial', 'refunded');

CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    prospect_id UUID REFERENCES prospects(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT,
    company TEXT,
    phone TEXT,
    address TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    prospect_id UUID REFERENCES prospects(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT,
    status project_status NOT NULL DEFAULT 'active',
    project_type TEXT NOT NULL DEFAULT 'fixed_price', -- 'fixed_price', 'hourly', 'retainer', 'milestone'
    quoted_value NUMERIC NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    start_date DATE,
    end_date DATE,
    actual_end_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE project_milestones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    due_date DATE,
    completed_date DATE,
    value NUMERIC NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'completed', 'paid'
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    invoice_number TEXT NOT NULL,
    status invoice_status NOT NULL DEFAULT 'draft',
    amount NUMERIC NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    paid_date DATE,
    notes TEXT,
    pdf_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, invoice_number)
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    amount NUMERIC NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    status payment_status NOT NULL DEFAULT 'pending',
    received_date DATE,
    payment_method TEXT,
    reference TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    category TEXT NOT NULL,
    description TEXT,
    amount NUMERIC NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    receipt_url TEXT,
    tax_deductible BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- NEOLIFE: PERSONAL PERFORMANCE
-- ============================================
CREATE TABLE neolife_personal_pv (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    year INT NOT NULL,
    month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
    target_pv INT NOT NULL DEFAULT 250,
    actual_pv INT NOT NULL DEFAULT 0,
    carried_over_pv INT NOT NULL DEFAULT 0, -- From previous month
    confirmed BOOLEAN NOT NULL DEFAULT false,
    confirmed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, year, month)
);

CREATE TABLE neolife_personal_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    pv_month_id UUID NOT NULL REFERENCES neolife_personal_pv(id) ON DELETE CASCADE,
    order_date DATE NOT NULL,
    product_name TEXT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    pv_value INT NOT NULL DEFAULT 0,
    amount NUMERIC,
    currency TEXT NOT NULL DEFAULT 'USD',
    customer_name TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- NEOLIFE: TEAM
-- ============================================
CREATE TYPE member_status AS ENUM ('active', 'inactive', 'prospect', 'left');

CREATE TABLE neolife_team_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    whatsapp TEXT,
    join_date DATE,
    status member_status NOT NULL DEFAULT 'prospect',
    sponsor_id UUID REFERENCES neolife_team_members(id) ON DELETE SET NULL,
    current_rank TEXT,
    target_rank TEXT,
    monthly_pv_target INT NOT NULL DEFAULT 250,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_neolife_team_members_user_id ON neolife_team_members(user_id);
CREATE INDEX idx_neolife_team_members_status ON neolife_team_members(status);

CREATE TABLE neolife_member_pv (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    member_id UUID NOT NULL REFERENCES neolife_team_members(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    year INT NOT NULL,
    month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
    personal_pv INT NOT NULL DEFAULT 0,
    group_pv INT NOT NULL DEFAULT 0,
    confirmed BOOLEAN NOT NULL DEFAULT false,
    confirmed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (member_id, year, month)
);

CREATE TABLE neolife_member_activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    member_id UUID NOT NULL REFERENCES neolife_team_members(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
    activity_type TEXT NOT NULL, -- 'training', 'coaching', 'follow_up', 'meeting', 'order', 'other'
    description TEXT,
    duration_min INT,
    outcome TEXT,
    next_follow_up_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- NEOLIFE: DAILY REPORTS
-- ============================================
CREATE TABLE neolife_daily_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    report_date DATE NOT NULL DEFAULT CURRENT_DATE,
    people_introduced INT NOT NULL DEFAULT 0,
    new_distributors INT NOT NULL DEFAULT 0,
    customer_conversations INT NOT NULL DEFAULT 0,
    customer_orders INT NOT NULL DEFAULT 0,
    personal_pv_activity INT NOT NULL DEFAULT 0,
    confirmed_pv INT NOT NULL DEFAULT 0,
    follow_ups_completed INT NOT NULL DEFAULT 0,
    team_members_contacted INT NOT NULL DEFAULT 0,
    training_sessions_conducted INT NOT NULL DEFAULT 0,
    team_activity_updates TEXT,
    challenges_blockers TEXT,
    income_received NUMERIC NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    tomorrow_commitments TEXT,
    ai_summary TEXT,
    ai_suggested_actions TEXT[],
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, report_date)
);

CREATE INDEX idx_neolife_daily_reports_user_date ON neolife_daily_reports(user_id, report_date DESC);

-- ============================================
-- GMAIL & COMMUNICATIONS
-- ============================================
CREATE TABLE email_threads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    gmail_thread_id TEXT NOT NULL,
    subject TEXT,
    participants TEXT[],
    last_message_date TIMESTAMPTZ,
    last_message_snippet TEXT,
    unread_count INT NOT NULL DEFAULT 0,
    linked_prospect_id UUID REFERENCES prospects(id) ON DELETE SET NULL,
    linked_client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    linked_project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    labels TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, gmail_thread_id)
);

CREATE TABLE email_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    thread_id UUID NOT NULL REFERENCES email_threads(id) ON DELETE CASCADE,
    gmail_message_id TEXT NOT NULL,
    from_email TEXT NOT NULL,
    to_emails TEXT[],
    cc_emails TEXT[],
    subject TEXT,
    body_text TEXT,
    body_html TEXT,
    sent_date TIMESTAMPTZ NOT NULL,
    is_from_user BOOLEAN NOT NULL DEFAULT false,
    is_read BOOLEAN NOT NULL DEFAULT false,
    labels TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, gmail_message_id)
);

CREATE TABLE email_drafts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    thread_id UUID REFERENCES email_threads(id) ON DELETE SET NULL,
    to_emails TEXT[] NOT NULL,
    cc_emails TEXT[],
    bcc_emails TEXT[],
    subject TEXT NOT NULL,
    body_text TEXT NOT NULL,
    body_html TEXT,
    status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'pending_approval', 'approved', 'sent', 'rejected'
    ai_generated BOOLEAN NOT NULL DEFAULT false,
    ai_prompt TEXT,
    approved_at TIMESTAMPTZ,
    approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    sent_at TIMESTAMPTZ,
    gmail_draft_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- CALENDAR
-- ============================================
CREATE TABLE calendar_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    google_event_id TEXT,
    title TEXT NOT NULL,
    description TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    all_day BOOLEAN NOT NULL DEFAULT false,
    location TEXT,
    meeting_link TEXT,
    attendees TEXT[],
    status TEXT NOT NULL DEFAULT 'confirmed', -- 'confirmed', 'tentative', 'cancelled'
    calendar_id TEXT,
    reminders JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, google_event_id)
);

CREATE INDEX idx_calendar_events_user_time ON calendar_events(user_id, start_time);

-- ============================================
-- NOTIFICATIONS & REMINDERS
-- ============================================
CREATE TYPE notification_type AS ENUM (
    'task_reminder', 'daily_report_due', 'weekly_review_due',
    'prospect_follow_up', 'client_deadline', 'payment_due',
    'pv_behind_target', 'team_member_follow_up',
    'email_reply', 'meeting_soon', 'meeting_prep',
    'goal_milestone', 'habit_streak_risk', 'custom'
);
CREATE TYPE notification_urgency AS ENUM ('critical', 'high', 'medium', 'low');
CREATE TYPE notification_channel AS ENUM ('web_push', 'in_app', 'email', 'voice');

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type notification_type NOT NULL,
    urgency notification_urgency NOT NULL DEFAULT 'medium',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    data JSONB,
    channels notification_channel[] NOT NULL DEFAULT '{in_app}',
    read BOOLEAN NOT NULL DEFAULT false,
    dismissed BOOLEAN NOT NULL DEFAULT false,
    action_url TEXT,
    action_label TEXT,
    related_entity_type TEXT, -- 'task', 'prospect', 'project', 'goal', etc.
    related_entity_id UUID,
    scheduled_for TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(read);
CREATE INDEX idx_notifications_scheduled_for ON notifications(scheduled_for);

-- ============================================
-- AUDIT LOG
-- ============================================
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL, -- 'goal', 'task', 'prospect', 'project', etc.
    entity_id UUID NOT NULL,
    action TEXT NOT NULL, -- 'create', 'update', 'delete', 'status_change', 'approve', 'send'
    old_values JSONB,
    new_values JSONB,
    source TEXT NOT NULL DEFAULT 'user', -- 'user', 'ai', 'scheduler', 'webhook', 'integration'
    ai_reasoning TEXT,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_user_entity ON audit_logs(user_id, entity_type, entity_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE goal_progress_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE prospects ENABLE ROW LEVEL SECURITY;
ALTER TABLE prospect_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE neolife_personal_pv ENABLE ROW LEVEL SECURITY;
ALTER TABLE neolife_personal_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE neolife_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE neolife_member_pv ENABLE ROW LEVEL SECURITY;
ALTER TABLE neolife_member_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE neolife_daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their own data
CREATE POLICY "Users can manage own preferences" ON user_preferences FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own goals" ON goals FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own goal progress" ON goal_progress_log FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own tasks" ON tasks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own habits" ON habits FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own habit entries" ON habit_entries FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own prospects" ON prospects FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own prospect history" ON prospect_stage_history FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own clients" ON clients FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own projects" ON projects FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own milestones" ON project_milestones FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own invoices" ON invoices FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own payments" ON payments FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own expenses" ON expenses FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own neolife pv" ON neolife_personal_pv FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own neolife orders" ON neolife_personal_orders FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own team members" ON neolife_team_members FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own member pv" ON neolife_member_pv FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own member activities" ON neolife_member_activities FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own daily reports" ON neolife_daily_reports FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own email threads" ON email_threads FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own email messages" ON email_messages FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own email drafts" ON email_drafts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own calendar events" ON calendar_events FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own notifications" ON notifications FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own audit logs" ON audit_logs FOR SELECT USING (auth.uid() = user_id);

-- ============================================
-- UPDATED_AT TRIGGERS
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_user_preferences_updated_at BEFORE UPDATE ON user_preferences FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_goals_updated_at BEFORE UPDATE ON goals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_habits_updated_at BEFORE UPDATE ON habits FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_habit_entries_updated_at BEFORE UPDATE ON habit_entries FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_prospects_updated_at BEFORE UPDATE ON prospects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON clients FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_project_milestones_updated_at BEFORE UPDATE ON project_milestones FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON expenses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_neolife_personal_pv_updated_at BEFORE UPDATE ON neolife_personal_pv FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_neolife_personal_orders_updated_at BEFORE UPDATE ON neolife_personal_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_neolife_team_members_updated_at BEFORE UPDATE ON neolife_team_members FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_neolife_member_pv_updated_at BEFORE UPDATE ON neolife_member_pv FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_neolife_member_activities_updated_at BEFORE UPDATE ON neolife_member_activities FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_neolife_daily_reports_updated_at BEFORE UPDATE ON neolife_daily_reports FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_email_threads_updated_at BEFORE UPDATE ON email_threads FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_email_drafts_updated_at BEFORE UPDATE ON email_drafts FOR ALL USING (auth.uid() = user_id);
CREATE TRIGGER update_calendar_events_updated_at BEFORE UPDATE ON calendar_events FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();