-- Create table to track Circle Mint settlements
CREATE TABLE public.circle_settlements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  token TEXT NOT NULL CHECK (token IN ('USDC', 'EURC')),
  amount NUMERIC NOT NULL,
  tx_hash TEXT,
  circle_wallet TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  settled_transaction_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Create table to track unsettled balance per user/token
CREATE TABLE public.settlement_queue (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  token TEXT NOT NULL CHECK (token IN ('USDC', 'EURC')),
  unsettled_amount NUMERIC NOT NULL DEFAULT 0,
  threshold_amount NUMERIC NOT NULL DEFAULT 10000,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, token)
);

-- Enable RLS
ALTER TABLE public.circle_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_queue ENABLE ROW LEVEL SECURITY;

-- RLS policies for circle_settlements
CREATE POLICY "Users can view their own settlements"
  ON public.circle_settlements FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own settlements"
  ON public.circle_settlements FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own settlements"
  ON public.circle_settlements FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all settlements"
  ON public.circle_settlements FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for settlement_queue
CREATE POLICY "Users can view their own queue"
  ON public.settlement_queue FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own queue"
  ON public.settlement_queue FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own queue"
  ON public.settlement_queue FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all queues"
  ON public.settlement_queue FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));