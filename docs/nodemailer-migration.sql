ALTER TABLE public.website_feedback DROP CONSTRAINT website_feedback_message_check, ADD CONSTRAINT website_feedback_message_check CHECK (char_length(btrim(message)) >= 1);
CREATE TABLE public.email_verification_codes (
  recipient_key text PRIMARY KEY,
  code_hash text NOT NULL,
  challenge_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  sent_at timestamptz NOT NULL,
  window_start timestamptz NOT NULL,
  sends integer NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed boolean NOT NULL DEFAULT false
);
CREATE TABLE public.email_verification_budget (budget_day date PRIMARY KEY, sends integer NOT NULL);
ALTER TABLE public.email_verification_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_verification_budget ENABLE ROW LEVEL SECURITY;
