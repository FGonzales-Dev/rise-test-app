-- Drop existing SELECT policies for ausdc_transactions
DROP POLICY IF EXISTS "Users can view their own aUSDC transactions" ON public.ausdc_transactions;
DROP POLICY IF EXISTS "Admins can view all aUSDC transactions" ON public.ausdc_transactions;

-- Create new policy that allows viewing by wallet address (from profile)
CREATE POLICY "Users can view aUSDC transactions for their wallet"
ON public.ausdc_transactions
FOR SELECT
USING (
  wallet_address IN (
    SELECT p.wallet_address FROM public.profiles p WHERE p.id = auth.uid() AND p.wallet_address IS NOT NULL
  )
  OR auth.uid() = user_id
);

-- Re-add admin policy
CREATE POLICY "Admins can view all aUSDC transactions"
ON public.ausdc_transactions
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));