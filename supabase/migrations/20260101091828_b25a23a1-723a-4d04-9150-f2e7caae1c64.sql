-- Create aEURC transactions table for tracking EURC staking
CREATE TABLE public.aeurc_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  wallet_address TEXT NOT NULL,
  type TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  balance_after NUMERIC NOT NULL,
  tx_hash TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.aeurc_transactions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own aEURC transactions"
  ON public.aeurc_transactions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own aEURC transactions"
  ON public.aeurc_transactions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all aEURC transactions"
  ON public.aeurc_transactions
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Add validation trigger (same as aUSDC)
CREATE TRIGGER validate_aeurc_interest_amount
  BEFORE INSERT ON public.aeurc_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_ausdc_interest_amount();

-- Create function to get total aEURC interest for a wallet
CREATE OR REPLACE FUNCTION public.get_total_aeurc_interest_for_wallet(p_wallet_address text)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(amount), 0)
  FROM aeurc_transactions
  WHERE type = 'interest'
    AND wallet_address = p_wallet_address
    AND amount < 0.01
$$;