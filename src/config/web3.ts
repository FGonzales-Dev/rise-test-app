import { http } from 'wagmi';
import { base } from 'wagmi/chains';
import { getDefaultConfig } from '@rainbow-me/rainbowkit';

// Stablecoin contract addresses on Base
export const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
export const EURC_ADDRESS = '0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42';
// Legacy/bridged USDC (commonly used for deep DEX liquidity on Base)
export const USDBC_ADDRESS = '0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA';
// Canonical WETH on Base
export const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';
// Aave V3 on BASE
export const AAVE_POOL_ADDRESS = '0xA238Dd80C259a72e81d7e4664a9801593F98d1c5'; // Aave V3 Pool
export const AUSDC_ADDRESS = '0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB'; // aBasUSDC (Aave USDC on BASE)
export const AEURC_ADDRESS = '0x90DA57E0A6C0d166Bf15764E03b83745Dc90025B'; // aBasEURC (Aave EURC on BASE)

// Aerodrome DEX on BASE (for USDC/EURC swaps)
export const AERODROME_ROUTER = '0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43';
export const AERODROME_USDC_EURC_POOL = '0x4b9babc72f8ce21c5d7a59866c66e8c2f5b8f8c5'; // USDC/EURC stable pool

export const config = getDefaultConfig({
  appName: 'RISE on BASE',
  projectId: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || 'a0b1c2d3e4f5g6h7i8j9k0l1m2n3o4p5', // Fallback for development
  chains: [base],
  transports: {
    [base.id]: http(),
  },
  ssr: false,
});
