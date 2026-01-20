-- Enable realtime for transaction tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.ausdc_transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.remittance_transactions;