import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// USDC and EURC contract addresses on Base mainnet
const TOKEN_CONTRACTS = {
  USDC: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  EURC: '0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { walletAddress } = await req.json();
    
    if (!walletAddress) {
      console.error('Missing wallet address');
      return new Response(
        JSON.stringify({ error: 'Wallet address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const alchemyApiKey = Deno.env.get('ALCHEMY_API_KEY');
    if (!alchemyApiKey) {
      console.error('ALCHEMY_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Alchemy API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Fetching transfers for wallet: ${walletAddress}`);

    // Fetch incoming USDC transfers
    const usdcTransfers = await fetchAlchemyTransfers(
      alchemyApiKey,
      walletAddress,
      TOKEN_CONTRACTS.USDC,
      'USDC'
    );

    // Fetch incoming EURC transfers
    const eurcTransfers = await fetchAlchemyTransfers(
      alchemyApiKey,
      walletAddress,
      TOKEN_CONTRACTS.EURC,
      'EURC'
    );

    const allTransfers = [...usdcTransfers, ...eurcTransfers]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    console.log(`Found ${allTransfers.length} total incoming transfers`);

    return new Response(
      JSON.stringify({ transfers: allTransfers }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching wallet transfers:', errorMessage);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function fetchAlchemyTransfers(
  apiKey: string,
  walletAddress: string,
  contractAddress: string,
  tokenSymbol: string
) {
  const alchemyUrl = `https://base-mainnet.g.alchemy.com/v2/${apiKey}`;

  const response = await fetch(alchemyUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'alchemy_getAssetTransfers',
      params: [{
        fromBlock: '0x0',
        toBlock: 'latest',
        toAddress: walletAddress,
        contractAddresses: [contractAddress],
        category: ['erc20'],
        withMetadata: true,
        maxCount: '0x32', // 50 transfers
        order: 'desc',
      }],
    }),
  });

  // Check if response is OK before parsing
  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Alchemy API HTTP error for ${tokenSymbol}: ${response.status} - ${errorText}`);
    return [];
  }

  // Safely parse JSON
  let data;
  try {
    data = await response.json();
  } catch (parseError) {
    const text = await response.text().catch(() => 'Unable to read response');
    console.error(`Failed to parse Alchemy response for ${tokenSymbol}:`, text);
    return [];
  }
  
  if (data.error) {
    console.error(`Alchemy API error for ${tokenSymbol}:`, data.error);
    return [];
  }

  const transfers = data.result?.transfers || [];
  console.log(`Found ${transfers.length} incoming ${tokenSymbol} transfers`);

  return transfers.map((tx: any) => ({
    id: tx.hash,
    type: 'receive',
    amount: tx.value || 0,
    currency: tokenSymbol,
    date: tx.metadata?.blockTimestamp || new Date().toISOString(),
    description: `Received ${tokenSymbol}${tx.from ? ` from ${tx.from.slice(0, 6)}...${tx.from.slice(-4)}` : ''}`,
    status: 'completed',
    txHash: tx.hash,
    senderAddress: tx.from,
  }));
}
