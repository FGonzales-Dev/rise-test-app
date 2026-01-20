-- Create storage bucket for KYC documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kyc-documents', 
  'kyc-documents', 
  false,
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
);

-- Storage policies for KYC documents
CREATE POLICY "Users can upload their own KYC documents"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'kyc-documents' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own KYC documents"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'kyc-documents' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own KYC documents"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'kyc-documents' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Add KYC document tracking table
CREATE TABLE public.kyc_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  recipient_id UUID NOT NULL REFERENCES public.recipients(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  document_type TEXT NOT NULL, -- 'gov_id', 'proof_of_address', 'source_of_wealth'
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.kyc_documents ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own KYC documents"
ON public.kyc_documents FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can upload their own KYC documents"
ON public.kyc_documents FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own KYC documents"
ON public.kyc_documents FOR DELETE
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_kyc_documents_updated_at
BEFORE UPDATE ON public.kyc_documents
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add sanctions screening results table
CREATE TABLE public.sanctions_checks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  recipient_id UUID NOT NULL REFERENCES public.recipients(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  check_type TEXT NOT NULL, -- 'OFAC', 'AMLC', 'PEP'
  result TEXT NOT NULL, -- 'clear', 'match', 'pending'
  match_details JSONB,
  checked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.sanctions_checks ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own sanctions checks"
ON public.sanctions_checks FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own sanctions checks"
ON public.sanctions_checks FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Add disbursement tracking table
CREATE TABLE public.disbursement_tracking (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  transaction_id UUID NOT NULL REFERENCES public.remittance_transactions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'initiated', -- 'initiated', 'processing', 'sent_to_bank', 'completed', 'failed'
  rail TEXT NOT NULL, -- 'instapay', 'pesonet', 'gcash', 'spei', 'oxxo'
  bank_reference TEXT,
  status_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.disbursement_tracking ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own disbursement tracking"
ON public.disbursement_tracking FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own disbursement tracking"
ON public.disbursement_tracking FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own disbursement tracking"
ON public.disbursement_tracking FOR UPDATE
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_disbursement_tracking_updated_at
BEFORE UPDATE ON public.disbursement_tracking
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for disbursement tracking
ALTER PUBLICATION supabase_realtime ADD TABLE public.disbursement_tracking;