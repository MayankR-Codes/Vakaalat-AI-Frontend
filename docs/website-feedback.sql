CREATE TABLE public.website_feedback (
  id uuid PRIMARY KEY,
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 1500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX website_feedback_created_at_idx ON public.website_feedback (created_at DESC);
ALTER TABLE public.website_feedback ENABLE ROW LEVEL SECURITY;
