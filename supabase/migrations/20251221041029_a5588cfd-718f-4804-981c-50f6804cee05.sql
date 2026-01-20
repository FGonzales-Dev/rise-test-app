-- Add separate name fields to profiles table
ALTER TABLE public.profiles 
ADD COLUMN first_name text,
ADD COLUMN middle_name text,
ADD COLUMN last_name text;

-- Add separate name fields to recipients table
ALTER TABLE public.recipients 
ADD COLUMN first_name text,
ADD COLUMN middle_name text,
ADD COLUMN last_name text;

-- Make email required on recipients (update existing nulls first)
UPDATE public.recipients SET email = '' WHERE email IS NULL;
ALTER TABLE public.recipients ALTER COLUMN email SET NOT NULL;
ALTER TABLE public.recipients ALTER COLUMN email SET DEFAULT '';

-- Migrate existing data from name to first_name for recipients
UPDATE public.recipients SET first_name = name WHERE first_name IS NULL;

-- Migrate existing data from full_name to first_name for profiles
UPDATE public.profiles SET first_name = full_name WHERE first_name IS NULL AND full_name IS NOT NULL;