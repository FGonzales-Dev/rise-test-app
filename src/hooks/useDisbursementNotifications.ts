import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import type { RealtimePostgresUpdatePayload } from '@supabase/supabase-js';
import type { Tables } from '@/integrations/supabase/types';

type DisbursementTracking = Tables<'disbursement_tracking'>;

const RAIL_LABELS: Record<string, string> = {
  instapay: 'InstaPay',
  gcash: 'GCash',
  spei: 'SPEI',
  oxxo: 'OXXO',
  wallet: 'Wallet Transfer',
  mobile_load: 'Mobile Load',
  bills: 'Bill Payment',
  recarga: 'Recarga',
  pagar_facturas: 'Pagar Facturas',
};

export const useDisbursementNotifications = () => {
  useEffect(() => {
    const channel = supabase
      .channel('disbursement-status-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'disbursement_tracking',
        },
        (payload: RealtimePostgresUpdatePayload<DisbursementTracking>) => {
          const { new: newRecord, old: oldRecord } = payload;
          
          // Only notify on status changes to completed or failed
          if (oldRecord?.status === newRecord.status) return;
          
          const railLabel = RAIL_LABELS[newRecord.rail] || newRecord.rail;
          
          if (newRecord.status === 'completed') {
            toast({
              title: 'Disbursement Completed',
              description: `${railLabel} transaction ${newRecord.transaction_id.slice(0, 8)}... has been completed successfully.${newRecord.bank_reference ? ` Ref: ${newRecord.bank_reference}` : ''}`,
            });
          } else if (newRecord.status === 'failed') {
            toast({
              title: 'Disbursement Failed',
              description: `${railLabel} transaction ${newRecord.transaction_id.slice(0, 8)}... has failed.${newRecord.status_message ? ` Reason: ${newRecord.status_message}` : ''}`,
              variant: 'destructive',
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);
};