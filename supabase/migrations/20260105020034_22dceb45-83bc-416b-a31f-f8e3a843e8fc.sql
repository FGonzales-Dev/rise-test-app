-- Add India to the remittance_country enum
ALTER TYPE public.remittance_country ADD VALUE IF NOT EXISTS 'IN';