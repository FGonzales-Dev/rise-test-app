-- Create a table for tracking incoming token transfers
CREATE TABLE public.token_transfers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount NUMERIC NOT NULL,
  token TEXT NOT NULL CHECK (token IN ('USDC', 'EURC')),
  direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  sender_address TEXT,
  recipient_address TEXT,
  tx_hash TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.token_transfers ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own token transfers"
ON public.token_transfers
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own token transfers"
ON public.token_transfers
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX idx_token_transfers_user_created ON public.token_transfers(user_id, created_at DESC);