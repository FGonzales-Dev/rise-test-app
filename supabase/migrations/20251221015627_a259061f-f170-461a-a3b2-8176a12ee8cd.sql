-- Create enum for KYC tiers (BSP Circular 1108)
CREATE TYPE public.kyc_tier AS ENUM ('tier_1', 'tier_2', 'tier_3');

-- Create enum for remittance transaction status
CREATE TYPE public.remittance_status AS ENUM ('pending', 'kyc_required', 'ctr_report', 'str_flagged', 'processing', 'completed', 'failed', 'cancelled');

-- Create enum for compliance report type
CREATE TYPE public.compliance_report_type AS ENUM ('ctr', 'str');

-- KYC profiles for recipients (extends basic recipient info)
CREATE TABLE public.recipient_kyc (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  recipient_id UUID NOT NULL REFERENCES public.recipients(id) ON DELETE CASCADE,
  tier kyc_tier NOT NULL DEFAULT 'tier_1',
  gov_id_type TEXT, -- PhilID, Passport, UMID, etc.
  gov_id_number TEXT,
  gov_id_verified BOOLEAN DEFAULT FALSE,
  liveness_check_passed BOOLEAN DEFAULT FALSE,
  proof_of_address TEXT, -- utility bill document reference
  employer TEXT,
  job_title TEXT,
  source_of_wealth TEXT, -- ITR, payslips, business permit
  sow_verified BOOLEAN DEFAULT FALSE,
  monthly_limit_php NUMERIC NOT NULL DEFAULT 50000, -- Tier 1 default
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(recipient_id)
);

-- Remittance transactions table
CREATE TABLE public.remittance_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  recipient_id UUID NOT NULL REFERENCES public.recipients(id) ON DELETE RESTRICT,
  amount_usdc NUMERIC NOT NULL,
  amount_php NUMERIC NOT NULL,
  fx_rate NUMERIC NOT NULL,
  fee_usdc NUMERIC DEFAULT 0,
  status remittance_status NOT NULL DEFAULT 'pending',
  tx_hash TEXT, -- Base blockchain transaction hash
  disbursement_method TEXT, -- 'instapay', 'pesonet', 'gcash', 'maya'
  disbursement_reference TEXT, -- Bank/e-wallet reference number
  travel_rule_packet JSONB, -- Travel rule data for cross-border compliance
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Daily/Monthly transaction aggregates for limit checking
CREATE TABLE public.user_transaction_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  recipient_id UUID NOT NULL REFERENCES public.recipients(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  daily_total_php NUMERIC NOT NULL DEFAULT 0,
  monthly_total_php NUMERIC NOT NULL DEFAULT 0,
  month_year TEXT NOT NULL DEFAULT to_char(CURRENT_DATE, 'YYYY-MM'),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, recipient_id, date)
);

-- Compliance reports (CTR/STR filings)
CREATE TABLE public.compliance_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  transaction_id UUID REFERENCES public.remittance_transactions(id) ON DELETE SET NULL,
  user_id UUID NOT NULL,
  report_type compliance_report_type NOT NULL,
  amount_php NUMERIC NOT NULL,
  reason TEXT NOT NULL,
  report_data JSONB NOT NULL, -- Full AMLC report payload
  filed_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, filed, acknowledged
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.recipient_kyc ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remittance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_transaction_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compliance_reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies for recipient_kyc (users access their own recipients' KYC)
CREATE POLICY "Users can view KYC for their recipients"
ON public.recipient_kyc FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.recipients r 
    WHERE r.id = recipient_kyc.recipient_id 
    AND r.user_id = auth.uid()
  )
);

CREATE POLICY "Users can create KYC for their recipients"
ON public.recipient_kyc FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.recipients r 
    WHERE r.id = recipient_kyc.recipient_id 
    AND r.user_id = auth.uid()
  )
);

CREATE POLICY "Users can update KYC for their recipients"
ON public.recipient_kyc FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.recipients r 
    WHERE r.id = recipient_kyc.recipient_id 
    AND r.user_id = auth.uid()
  )
);

-- RLS Policies for remittance_transactions
CREATE POLICY "Users can view their own remittance transactions"
ON public.remittance_transactions FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own remittance transactions"
ON public.remittance_transactions FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own remittance transactions"
ON public.remittance_transactions FOR UPDATE
USING (auth.uid() = user_id);

-- RLS Policies for user_transaction_limits
CREATE POLICY "Users can view their own transaction limits"
ON public.user_transaction_limits FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own transaction limits"
ON public.user_transaction_limits FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own transaction limits"
ON public.user_transaction_limits FOR UPDATE
USING (auth.uid() = user_id);

-- RLS Policies for compliance_reports (read-only for users)
CREATE POLICY "Users can view their own compliance reports"
ON public.compliance_reports FOR SELECT
USING (auth.uid() = user_id);

-- Trigger for updated_at on recipient_kyc
CREATE TRIGGER update_recipient_kyc_updated_at
BEFORE UPDATE ON public.recipient_kyc
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger for updated_at on remittance_transactions
CREATE TRIGGER update_remittance_transactions_updated_at
BEFORE UPDATE ON public.remittance_transactions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger for updated_at on user_transaction_limits
CREATE TRIGGER update_user_transaction_limits_updated_at
BEFORE UPDATE ON public.user_transaction_limits
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to check if amount triggers CTR requirement (PHP 500,000+)
CREATE OR REPLACE FUNCTION public.requires_ctr_report(amount_php NUMERIC)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT amount_php >= 500000
$$;

-- Function to get KYC tier limits
CREATE OR REPLACE FUNCTION public.get_tier_monthly_limit(tier kyc_tier)
RETURNS NUMERIC
LANGUAGE sql
STABLE
AS $$
  SELECT CASE tier
    WHEN 'tier_1' THEN 50000
    WHEN 'tier_2' THEN 500000
    WHEN 'tier_3' THEN 1000000
    ELSE 50000
  END
$$;