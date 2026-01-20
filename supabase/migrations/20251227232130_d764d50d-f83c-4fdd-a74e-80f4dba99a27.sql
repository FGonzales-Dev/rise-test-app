-- Enable realtime for additional transaction tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.bill_payments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.token_transfers;