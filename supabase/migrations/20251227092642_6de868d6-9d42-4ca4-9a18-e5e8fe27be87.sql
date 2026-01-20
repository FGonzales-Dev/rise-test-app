-- Create terms version history table
CREATE TABLE public.terms_version_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
  summary TEXT,
  notification_sent_at TIMESTAMP WITH TIME ZONE,
  notification_sent_count INTEGER DEFAULT 0,
  notification_failed_count INTEGER DEFAULT 0,
  created_by uuid REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.terms_version_history ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins can view all terms history"
ON public.terms_version_history
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert terms history"
ON public.terms_version_history
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update terms history"
ON public.terms_version_history
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Users can view terms history (for transparency)
CREATE POLICY "Users can view terms history"
ON public.terms_version_history
FOR SELECT
USING (auth.uid() IS NOT NULL);