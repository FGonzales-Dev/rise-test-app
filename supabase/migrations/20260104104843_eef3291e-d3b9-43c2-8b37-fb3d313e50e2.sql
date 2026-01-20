
-- Function to prevent duplicate interest records within 30-minute windows
CREATE OR REPLACE FUNCTION public.prevent_duplicate_interest()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  bucket_start TIMESTAMP WITH TIME ZONE;
  bucket_end TIMESTAMP WITH TIME ZONE;
  existing_count INTEGER;
BEGIN
  -- Only check for interest type transactions
  IF NEW.type != 'interest' THEN
    RETURN NEW;
  END IF;

  -- Calculate 30-minute bucket boundaries
  bucket_start := date_trunc('hour', NEW.created_at) + 
    INTERVAL '30 min' * FLOOR(EXTRACT(MINUTE FROM NEW.created_at) / 30);
  bucket_end := bucket_start + INTERVAL '30 min';

  -- Check for existing interest record in same bucket for same wallet
  IF TG_TABLE_NAME = 'ausdc_transactions' THEN
    SELECT COUNT(*) INTO existing_count
    FROM ausdc_transactions
    WHERE wallet_address = NEW.wallet_address
      AND type = 'interest'
      AND created_at >= bucket_start
      AND created_at < bucket_end;
  ELSIF TG_TABLE_NAME = 'aeurc_transactions' THEN
    SELECT COUNT(*) INTO existing_count
    FROM aeurc_transactions
    WHERE wallet_address = NEW.wallet_address
      AND type = 'interest'
      AND created_at >= bucket_start
      AND created_at < bucket_end;
  END IF;

  IF existing_count > 0 THEN
    RAISE EXCEPTION 'Duplicate interest record: already exists within 30-minute window for wallet %', NEW.wallet_address;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for ausdc_transactions
CREATE TRIGGER prevent_duplicate_ausdc_interest
  BEFORE INSERT ON ausdc_transactions
  FOR EACH ROW
  EXECUTE FUNCTION prevent_duplicate_interest();

-- Create trigger for aeurc_transactions
CREATE TRIGGER prevent_duplicate_aeurc_interest
  BEFORE INSERT ON aeurc_transactions
  FOR EACH ROW
  EXECUTE FUNCTION prevent_duplicate_interest();
