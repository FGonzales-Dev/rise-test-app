-- Add timezone preference column to profiles
ALTER TABLE public.profiles 
ADD COLUMN timezone_preference text NOT NULL DEFAULT 'utc8' 
CHECK (timezone_preference IN ('utc8', 'local'));