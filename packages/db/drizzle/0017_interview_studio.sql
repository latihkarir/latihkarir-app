-- LamarIn AI Video Interview Studio Migration:
-- 1. Support `interview` in `public.ai_usage_logs` and `public.ai_feature_configs` (default 40 credits)
-- 2. Create `public.interview_sessions` and `public.interview_turns` with RLS & indexes

-- ==============================================================================
-- 1. AI Usage Logs & Feature Configs (`interview`)
-- ==============================================================================

ALTER TABLE public.ai_usage_logs
  DROP CONSTRAINT IF EXISTS chk_ai_usage_logs_action_type;

ALTER TABLE public.ai_usage_logs
  ADD CONSTRAINT chk_ai_usage_logs_action_type CHECK (
    action_type IN ('cv_review', 'nl_search', 'deep_match', 'cv_builder', 'interview')
  );

ALTER TABLE public.ai_feature_configs
  DROP CONSTRAINT IF EXISTS chk_ai_feature_configs_key;

ALTER TABLE public.ai_feature_configs
  ADD CONSTRAINT chk_ai_feature_configs_key CHECK (
    feature_key IN ('cv_review', 'deep_match', 'nl_search', 'cv_builder', 'interview')
  );

INSERT INTO public.ai_feature_configs (
  feature_key,
  is_enabled,
  credit_cost,
  gemini_model,
  temperature,
  max_output_tokens,
  burst_limit_per_min,
  daily_quota_limit,
  maintenance_message,
  custom_guidance
)
VALUES (
  'interview',
  true,
  40,
  NULL,
  0.65,
  500,
  12,
  10,
  NULL,
  NULL
)
ON CONFLICT (feature_key) DO NOTHING;

-- ==============================================================================
-- 2. Interview Sessions (`public.interview_sessions`)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.interview_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  cv_profile_id uuid REFERENCES public.cv_profiles(id) ON DELETE SET NULL,
  cv_snapshot_json jsonb,
  target_role text NOT NULL,
  target_jd_text text,
  persona_key text NOT NULL,
  language text NOT NULL,
  brutal_consent_at timestamptz,
  status text NOT NULL DEFAULT 'active',
  current_turn_index integer NOT NULL DEFAULT 0,
  max_turns integer NOT NULL DEFAULT 14,
  max_duration_seconds integer NOT NULL DEFAULT 720,
  elapsed_seconds integer NOT NULL DEFAULT 0,
  credits_charged integer NOT NULL DEFAULT 40,
  credit_ref_id text NOT NULL,
  camera_metrics_json jsonb,
  report_json jsonb,
  roast_quote text,
  overall_score smallint,
  verdict text,
  expires_at timestamptz NOT NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_interview_sessions_credit_ref UNIQUE (credit_ref_id),
  CONSTRAINT chk_interview_sessions_persona CHECK (
    persona_key IN ('rina', 'bima', 'dian', 'raka')
  ),
  CONSTRAINT chk_interview_sessions_language CHECK (
    language IN ('id', 'en', 'mix')
  ),
  CONSTRAINT chk_interview_sessions_status CHECK (
    status IN ('active', 'debriefing', 'completed', 'abandoned', 'refunded')
  ),
  CONSTRAINT chk_interview_sessions_brutal_consent CHECK (
    persona_key <> 'raka' OR brutal_consent_at IS NOT NULL
  ),
  CONSTRAINT chk_interview_sessions_overall_score CHECK (
    overall_score IS NULL OR overall_score BETWEEN 0 AND 100
  ),
  CONSTRAINT chk_interview_sessions_verdict CHECK (
    verdict IS NULL OR verdict IN ('hire', 'consider', 'no_hire')
  ),
  CONSTRAINT chk_interview_sessions_bounds CHECK (
    current_turn_index >= 0
    AND max_turns BETWEEN 1 AND 30
    AND max_duration_seconds BETWEEN 60 AND 1800
    AND elapsed_seconds >= 0
    AND credits_charged >= 0
  )
);

CREATE INDEX IF NOT EXISTS idx_interview_sessions_user_created
  ON public.interview_sessions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_interview_sessions_user_active
  ON public.interview_sessions (user_id, updated_at DESC)
  WHERE status = 'active';

-- ==============================================================================
-- 3. Interview Turns (`public.interview_turns`)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.interview_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
  turn_index integer NOT NULL,
  phase text NOT NULL,
  speaker text NOT NULL,
  transcript_text text NOT NULL,
  emotion_clip text,
  reaction_clip text,
  action text,
  tts_direction text,
  tts_provider text,
  audio_duration_ms integer,
  filler_words_json jsonb,
  wpm smallint,
  latency_ms integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_interview_turns_session_idx_speaker UNIQUE (session_id, turn_index, speaker),
  CONSTRAINT chk_interview_turns_phase CHECK (
    phase IN ('small_talk', 'core', 'followup', 'closing')
  ),
  CONSTRAINT chk_interview_turns_speaker CHECK (
    speaker IN ('ai', 'user')
  ),
  CONSTRAINT chk_interview_turns_action CHECK (
    action IS NULL OR action IN ('small_talk', 'ask_cv', 'followup_probe', 'challenge_claim', 'close')
  ),
  CONSTRAINT chk_interview_turns_tts_provider CHECK (
    tts_provider IS NULL OR tts_provider IN ('elevenlabs', 'gemini_tts', 'openai_tts')
  ),
  CONSTRAINT chk_interview_turns_nonneg CHECK (
    turn_index >= 0
    AND (audio_duration_ms IS NULL OR audio_duration_ms >= 0)
    AND (wpm IS NULL OR wpm >= 0)
    AND (latency_ms IS NULL OR latency_ms >= 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_interview_turns_session_order
  ON public.interview_turns (session_id, turn_index ASC, created_at ASC);

-- ==============================================================================
-- 4. Row Level Security (RLS)
-- ==============================================================================

ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_turns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS interview_sessions_select_own ON public.interview_sessions;
CREATE POLICY interview_sessions_select_own
  ON public.interview_sessions
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    AND public.is_verified_user()
  );

DROP POLICY IF EXISTS interview_sessions_delete_own ON public.interview_sessions;
CREATE POLICY interview_sessions_delete_own
  ON public.interview_sessions
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
    AND public.is_verified_user()
  );

DROP POLICY IF EXISTS interview_turns_select_own ON public.interview_turns;
CREATE POLICY interview_turns_select_own
  ON public.interview_turns
  FOR SELECT
  TO authenticated
  USING (
    public.is_verified_user()
    AND EXISTS (
      SELECT 1
      FROM public.interview_sessions s
      WHERE s.id = interview_turns.session_id
        AND s.user_id = auth.uid()
    )
  );
