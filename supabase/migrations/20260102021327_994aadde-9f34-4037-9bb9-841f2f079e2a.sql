-- Drop existing SELECT policies for aeurc_transactions
DROP POLICY IF EXISTS "Users can view their own aEURC transactions" ON public.aeurc_transactions;
DROP POLICY IF EXISTS "Admins can view all aEURC transactions" ON public.aeurc_transactions;

-- Create new policy that allows viewing by wallet address (from profile)
CREATE POLICY "Users can view aEURC transactions for their wallet"
ON public.aeurc_transactions
FOR SELECT
USING (
  wallet_address IN (
    SELECT p.wallet_address FROM public.profiles p WHERE p.id = auth.uid() AND p.wallet_address IS NOT NULL
  )
  OR auth.uid() = user_id
);

-- Re-add admin policy
CREATE POLICY "Admins can view all aEURC transactions"
ON public.aeurc_transactions
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));