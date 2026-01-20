-- Create a function to calculate total interest earned from all aUSDC transactions
CREATE OR REPLACE FUNCTION public.get_total_ausdc_interest()
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(SUM(amount), 0)
  FROM ausdc_transactions
  WHERE type = 'interest'
$$;