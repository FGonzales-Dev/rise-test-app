import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface ExchangeRates {
  USDC: { PHP: number; MXN: number; INR: number };
  EURC: { PHP: number; MXN: number; INR: number };
  source: string;
  lastUpdated: string;
}

const FALLBACK_RATES: ExchangeRates = {
  USDC: { PHP: 56, MXN: 17, INR: 84 },
  EURC: { PHP: 61, MXN: 18.5, INR: 91 },
  source: 'Fallback rates',
  lastUpdated: new Date().toISOString().split('T')[0],
};

export function useExchangeRates() {
  const [rates, setRates] = useState<ExchangeRates>(FALLBACK_RATES);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRates = async () => {
      try {
        setIsLoading(true);
        const { data, error } = await supabase.functions.invoke('get-exchange-rates');

        if (error) {
          console.error('Error fetching rates:', error);
          setError('Failed to fetch live rates');
          return;
        }

        setRates(data);
        setError(null);
      } catch (err) {
        console.error('Error fetching rates:', err);
        setError('Failed to fetch live rates');
      } finally {
        setIsLoading(false);
      }
    };

    fetchRates();
    
    // Refresh rates every 5 minutes
    const interval = setInterval(fetchRates, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return { rates, isLoading, error, refetch: () => {} };
}
