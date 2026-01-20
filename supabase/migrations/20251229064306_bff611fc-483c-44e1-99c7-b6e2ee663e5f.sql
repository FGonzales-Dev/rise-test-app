-- Create validation function for interest entries
CREATE OR REPLACE FUNCTION public.validate_ausdc_interest_amount()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Only validate interest type transactions
  IF NEW.type = 'interest' AND NEW.amount >= 0.01 THEN
    RAISE EXCEPTION 'Interest amount must be less than $0.01. Use deposit type for larger amounts.';
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger for insert validation
CREATE TRIGGER validate_ausdc_interest_before_insert
BEFORE INSERT ON public.ausdc_transactions
FOR EACH ROW
EXECUTE FUNCTION public.validate_ausdc_interest_amount();

-- Create trigger for update validation (in case type is changed)
CREATE TRIGGER validate_ausdc_interest_before_update
BEFORE UPDATE ON public.ausdc_transactions
FOR EACH ROW
EXECUTE FUNCTION public.validate_ausdc_interest_amount();