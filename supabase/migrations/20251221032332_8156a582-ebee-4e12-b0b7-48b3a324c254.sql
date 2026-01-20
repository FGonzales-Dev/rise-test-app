-- Add country enum for multi-corridor support
CREATE TYPE public.remittance_country AS ENUM ('PH', 'MX');

-- Add Mexico-specific KYC tier enum
CREATE TYPE public.mexico_kyc_level AS ENUM ('level_1', 'level_2', 'level_3');

-- Add country field to recipients
ALTER TABLE public.recipients 
ADD COLUMN country public.remittance_country DEFAULT 'PH';

-- Add CLABE field for Mexican bank accounts (18-digit)
ALTER TABLE public.recipients 
ADD COLUMN clabe TEXT;

-- Add Mexico KYC data to recipient_kyc
ALTER TABLE public.recipient_kyc 
ADD COLUMN mexico_level public.mexico_kyc_level DEFAULT 'level_1',
ADD COLUMN curp_verified BOOLEAN DEFAULT false,
ADD COLUMN rfc TEXT,
ADD COLUMN state_of_birth TEXT;

-- Add country field to remittance_transactions for multi-corridor tracking
ALTER TABLE public.remittance_transactions 
ADD COLUMN destination_country public.remittance_country DEFAULT 'PH',
ADD COLUMN amount_local_currency NUMERIC,
ADD COLUMN local_currency TEXT DEFAULT 'PHP';

-- Add SAT reporting threshold tracking
ALTER TABLE public.compliance_reports
ADD COLUMN country public.remittance_country DEFAULT 'PH';

-- Create CLABE validation check constraint
ALTER TABLE public.recipients
ADD CONSTRAINT clabe_format_check CHECK (
  clabe IS NULL OR 
  (country = 'MX' AND length(clabe) = 18 AND clabe ~ '^[0-9]+$')
);

-- Add index for country-based queries
CREATE INDEX idx_recipients_country ON public.recipients(country);
CREATE INDEX idx_transactions_country ON public.remittance_transactions(destination_country);

-- Create Mexico transaction limits table
CREATE TABLE public.mexico_transaction_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  recipient_id UUID NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  month_year TEXT NOT NULL DEFAULT to_char(CURRENT_DATE, 'YYYY-MM'),
  daily_total_mxn NUMERIC NOT NULL DEFAULT 0,
  monthly_total_mxn NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on Mexico limits table
ALTER TABLE public.mexico_transaction_limits ENABLE ROW LEVEL SECURITY;

-- RLS policies for Mexico limits
CREATE POLICY "Users can view their own Mexico limits"
ON public.mexico_transaction_limits
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own Mexico limits"
ON public.mexico_transaction_limits
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own Mexico limits"
ON public.mexico_transaction_limits
FOR UPDATE
USING (auth.uid() = user_id);

-- Add trigger for updated_at
CREATE TRIGGER update_mexico_limits_updated_at
BEFORE UPDATE ON public.mexico_transaction_limits
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();