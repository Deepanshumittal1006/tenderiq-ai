-- TenderIQ AI — Phase 6B Supabase PostgreSQL Schema & Strict RLS Policies
-- Run this in your Supabase SQL Editor before enabling NEXT_PUBLIC_SUPABASE_URL.

-- 1. Global Live Synced Tenders (Readable by authenticated users; written by service_role only)
CREATE TABLE IF NOT EXISTS public.live_tenders (
  id TEXT PRIMARY KEY,
  portal TEXT NOT NULL,
  reference_number TEXT,
  title TEXT NOT NULL,
  source_url TEXT,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.live_tenders ADD COLUMN IF NOT EXISTS reference_number TEXT;
ALTER TABLE public.live_tenders ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE public.live_tenders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_live_tenders_portal ON public.live_tenders (portal);
CREATE INDEX IF NOT EXISTS idx_live_tenders_updated_at ON public.live_tenders (updated_at DESC);

ALTER TABLE public.live_tenders ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.live_tenders TO service_role;

DROP POLICY IF EXISTS "Service role full access to live_tenders" ON public.live_tenders;
CREATE POLICY "Service role full access to live_tenders"
  ON public.live_tenders
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can read live_tenders" ON public.live_tenders;
CREATE POLICY "Authenticated users can read live_tenders"
  ON public.live_tenders
  FOR SELECT
  TO authenticated
  USING (true);

-- 2. Portal Sync Logs (Readable by authenticated users; written by service_role only)
CREATE TABLE IF NOT EXISTS public.sync_logs (
  connector_id TEXT PRIMARY KEY,
  portal TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  fetched_count INTEGER NOT NULL DEFAULT 0,
  new_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL DEFAULT '',
  synced_at TIMESTAMPTZ
);

ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS source_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS new_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS updated_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS message TEXT NOT NULL DEFAULT '';
ALTER TABLE public.sync_logs ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ;

ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.sync_logs TO service_role;

DROP POLICY IF EXISTS "Service role full access to sync_logs" ON public.sync_logs;
CREATE POLICY "Service role full access to sync_logs"
  ON public.sync_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can read sync_logs" ON public.sync_logs;
CREATE POLICY "Authenticated users can read sync_logs"
  ON public.sync_logs
  FOR SELECT
  TO authenticated
  USING (true);

-- 3. Multi-Tenant Isolated User Workspaces (Strict per-user RLS: auth.uid() = user_id)
CREATE TABLE IF NOT EXISTS public.user_workspaces (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  license_tier TEXT NOT NULL DEFAULT 'enterprise'
    CHECK (license_tier IN ('startup', 'si', 'oem', 'enterprise')),
  company_profile JSONB,
  oem_profile JSONB,
  custom_tenders JSONB NOT NULL DEFAULT '[]'::jsonb,
  tracked_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_template JSONB,
  maf_requests JSONB NOT NULL DEFAULT '[]'::jsonb,
  alert_preferences JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_workspaces ADD COLUMN IF NOT EXISTS alert_preferences JSONB;

ALTER TABLE public.user_workspaces ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.user_workspaces TO service_role;

DROP POLICY IF EXISTS "Service role full access to user_workspaces" ON public.user_workspaces;
CREATE POLICY "Service role full access to user_workspaces"
  ON public.user_workspaces
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Users can select own workspace" ON public.user_workspaces;
CREATE POLICY "Users can select own workspace"
  ON public.user_workspaces
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own workspace" ON public.user_workspaces;
CREATE POLICY "Users can insert own workspace"
  ON public.user_workspaces
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own workspace" ON public.user_workspaces;
CREATE POLICY "Users can update own workspace"
  ON public.user_workspaces
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own workspace" ON public.user_workspaces;
CREATE POLICY "Users can delete own workspace"
  ON public.user_workspaces
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Column-level privilege hardening: prevent authenticated/anon clients from
-- directly self-upgrading license_tier via the Supabase REST API.
REVOKE UPDATE (license_tier) ON public.user_workspaces FROM authenticated, anon;

CREATE OR REPLACE FUNCTION public.prevent_workspace_tier_tampering()
RETURNS TRIGGER AS $$
BEGIN
  -- Allow privileged server-side roles (service_role / database owner) to manage tiers
  IF current_user IN ('postgres', 'service_role') OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.license_tier IS DISTINCT FROM OLD.license_tier THEN
    RAISE EXCEPTION 'Forbidden: only administrators may modify license_tier.'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'INSERT' AND NEW.license_tier IS DISTINCT FROM 'startup' AND NEW.license_tier IS DISTINCT FROM 'enterprise' THEN
    RAISE EXCEPTION 'Forbidden: invalid initial license_tier.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_prevent_workspace_tier_tampering ON public.user_workspaces;
CREATE TRIGGER trg_prevent_workspace_tier_tampering
  BEFORE INSERT OR UPDATE ON public.user_workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_workspace_tier_tampering();

-- Shared updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_live_tenders_updated_at ON public.live_tenders;
CREATE TRIGGER trg_live_tenders_updated_at
  BEFORE UPDATE ON public.live_tenders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_workspaces_updated_at ON public.user_workspaces;
CREATE TRIGGER trg_user_workspaces_updated_at
  BEFORE UPDATE ON public.user_workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Sent Email Alert Deduplication Log (Prevents duplicate alerts unless corrigendum/deadline changes)
CREATE TABLE IF NOT EXISTS public.sent_alerts (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tender_id TEXT NOT NULL,
  alert_fingerprint TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, tender_id, alert_fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_sent_alerts_user_tender ON public.sent_alerts (user_id, tender_id);

ALTER TABLE public.sent_alerts ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.sent_alerts TO service_role;

DROP POLICY IF EXISTS "Service role full access to sent_alerts" ON public.sent_alerts;
CREATE POLICY "Service role full access to sent_alerts"
  ON public.sent_alerts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Users can select own sent_alerts" ON public.sent_alerts;
CREATE POLICY "Users can select own sent_alerts"
  ON public.sent_alerts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
