-- Add terms acceptance timestamp column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN terms_accepted_at timestamp with time zone;