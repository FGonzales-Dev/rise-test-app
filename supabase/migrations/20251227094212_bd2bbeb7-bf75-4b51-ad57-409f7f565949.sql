-- Add RLS policy for admins to view all aUSDC transactions
CREATE POLICY "Admins can view all aUSDC transactions" 
ON public.ausdc_transactions 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::app_role));