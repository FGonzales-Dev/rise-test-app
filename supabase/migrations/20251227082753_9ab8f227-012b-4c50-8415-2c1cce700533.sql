-- Update the handle_new_user function to include terms_accepted_at
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, first_name, last_name, full_name, terms_accepted_at)
  VALUES (
    new.id, 
    new.email,
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    new.raw_user_meta_data ->> 'full_name',
    CASE 
      WHEN new.raw_user_meta_data ->> 'terms_accepted_at' IS NOT NULL 
      THEN (new.raw_user_meta_data ->> 'terms_accepted_at')::timestamp with time zone
      ELSE NULL
    END
  );
  RETURN new;
END;
$$;