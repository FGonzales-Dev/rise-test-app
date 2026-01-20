-- Update the function to only count small amounts as interest (true interest is typically < $0.01)
CREATE OR REPLACE FUNCTION public.get_total_ausdc_interest_for_wallet(p_wallet_address text)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(SUM(amount), 0)
  FROM ausdc_transactions
  WHERE type = 'interest'
    AND wallet_address = p_wallet_address
    AND amount < 0.01
$function$;

-- Also update the global function for admin views
CREATE OR REPLACE FUNCTION public.get_total_ausdc_interest()
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(SUM(amount), 0)
  FROM ausdc_transactions
  WHERE type = 'interest'
    AND amount < 0.01
$function$;