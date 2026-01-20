-- Create recipients table for storing saved recipient information
CREATE TABLE public.recipients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  email TEXT,
  address TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('PHP', 'MXN', 'PKR')),
  payment_method TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.recipients ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own recipients"
ON public.recipients
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own recipients"
ON public.recipients
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own recipients"
ON public.recipients
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own recipients"
ON public.recipients
FOR DELETE
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_recipients_updated_at
BEFORE UPDATE ON public.recipients
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster queries
CREATE INDEX idx_recipients_user_id ON public.recipients(user_id);