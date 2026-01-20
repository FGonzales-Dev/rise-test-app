-- Fix linter: set stable search_path for SQL functions

CREATE OR REPLACE FUNCTION public.requires_ctr_report(amount_php numeric)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT amount_php >= 500000
$$;

CREATE OR REPLACE FUNCTION public.get_tier_monthly_limit(tier kyc_tier)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT CASE tier
    WHEN 'tier_1' THEN 50000
    WHEN 'tier_2' THEN 500000
    WHEN 'tier_3' THEN 1000000
    ELSE 50000
  END
$$;