import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Fetch USD to PHP, MXN, and INR rates from Frankfurter API (ECB reference rates)
    const [usdResponse, eurResponse] = await Promise.all([
      fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=PHP,MXN,INR'),
      fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=PHP,MXN,INR'),
    ]);

    if (!usdResponse.ok || !eurResponse.ok) {
      throw new Error('Failed to fetch exchange rates');
    }

    const usdData = await usdResponse.json();
    const eurData = await eurResponse.json();

    // Return both USD (for USDC) and EUR (for EURC) rates
    const rates = {
      USDC: {
        PHP: usdData.rates.PHP,
        MXN: usdData.rates.MXN,
        INR: usdData.rates.INR,
      },
      EURC: {
        PHP: eurData.rates.PHP,
        MXN: eurData.rates.MXN,
        INR: eurData.rates.INR,
      },
      source: 'European Central Bank via Frankfurter API',
      lastUpdated: usdData.date,
    };

    return new Response(JSON.stringify(rates), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error fetching exchange rates:', error);
    
    // Return fallback rates if API fails
    const fallbackRates = {
      USDC: { PHP: 56, MXN: 17, INR: 84 },
      EURC: { PHP: 61, MXN: 18.5, INR: 91 },
      source: 'Fallback rates',
      lastUpdated: new Date().toISOString().split('T')[0],
      error: 'Using fallback rates due to API error',
    };

    return new Response(JSON.stringify(fallbackRates), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
