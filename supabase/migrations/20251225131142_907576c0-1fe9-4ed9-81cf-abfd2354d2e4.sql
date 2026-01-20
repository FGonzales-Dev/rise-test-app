-- Create table for aUSDC transaction history
CREATE TABLE public.ausdc_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  wallet_address TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdrawal', 'interest')),
  amount NUMERIC NOT NULL,
  balance_after NUMERIC NOT NULL,
  tx_hash TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ausdc_transactions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own aUSDC transactions"
ON public.ausdc_transactions
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own aUSDC transactions"
ON public.ausdc_transactions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX idx_ausdc_transactions_user_id ON public.ausdc_transactions(user_id);
CREATE INDEX idx_ausdc_transactions_wallet ON public.ausdc_transactions(wallet_address);
CREATE INDEX idx_ausdc_transactions_created ON public.ausdc_transactions(created_at DESC);