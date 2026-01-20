-- Create bill_payments table for tracking payment history
CREATE TABLE public.bill_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  reference_number TEXT NOT NULL UNIQUE,
  merchant TEXT NOT NULL,
  account_number TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'PHP',
  source_token TEXT NOT NULL,
  source_amount DECIMAL(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.bill_payments ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own bill payments" 
ON public.bill_payments 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own bill payments" 
ON public.bill_payments 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX idx_bill_payments_user_id ON public.bill_payments(user_id);
CREATE INDEX idx_bill_payments_created_at ON public.bill_payments(created_at DESC);