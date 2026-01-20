import { useEffect, useRef, useState, useCallback } from 'react';
import { useReconnect, useAccount, useDisconnect, useConnectors } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';

/**
 * Hook to automatically reconnect wallet when user logs in
 * Each user's wallet address is stored in their profile, ensuring
 * proper per-user wallet reconnection on login.
 */
export const useWalletReconnect = () => {
  const { reconnect } = useReconnect();
  const { disconnect } = useDisconnect();
  const { address, isConnected } = useAccount();
  const connectors = useConnectors();
  const hasTriedReconnect = useRef(false);
  const [storedWalletAddress, setStoredWalletAddress] = useState<string | null>(null);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const currentUserId = useRef<string | null>(null);

  // Fetch stored wallet address from profile
  const fetchStoredWallet = useCallback(async (userId: string): Promise<string | null> => {
    const { data } = await supabase
      .from('profiles')
      .select('wallet_address')
      .eq('id', userId)
      .maybeSingle();
    
    if (data?.wallet_address) {
      setStoredWalletAddress(data.wallet_address);
      return data.wallet_address;
    }
    return null;
  }, []);

  // Save wallet address to profile
  const saveWalletAddress = useCallback(async (walletAddress: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from('profiles')
      .update({ wallet_address: walletAddress })
      .eq('id', user.id);
  }, []);

  // Clear wallet address from profile (for manual disconnect)
  const clearWalletAddress = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from('profiles')
      .update({ wallet_address: null })
      .eq('id', user.id);
    
    setStoredWalletAddress(null);
  }, []);

  // Attempt reconnection with all available connectors
  const attemptReconnect = useCallback(() => {
    if (isConnected) {
      setIsReconnecting(false);
      return;
    }
    
    setIsReconnecting(true);
    
    // Try reconnecting with all connectors that support it
    reconnect({ connectors });
    
    // Clear reconnecting state after timeout
    setTimeout(() => {
      setIsReconnecting(false);
    }, 5000);
  }, [reconnect, connectors, isConnected]);

  // Save wallet address when connected
  useEffect(() => {
    if (isConnected && address && currentUserId.current) {
      setIsReconnecting(false);
      
      // Update profile with connected address
      if (!storedWalletAddress || address.toLowerCase() !== storedWalletAddress.toLowerCase()) {
        saveWalletAddress(address);
        setStoredWalletAddress(address);
      }
    }
  }, [isConnected, address, storedWalletAddress, saveWalletAddress]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // When user signs in, fetch stored wallet and attempt to reconnect
      if (event === 'SIGNED_IN' && session && !hasTriedReconnect.current) {
        hasTriedReconnect.current = true;
        currentUserId.current = session.user.id;
        
        // Fetch stored wallet and reconnect
        setTimeout(async () => {
          const walletAddress = await fetchStoredWallet(session.user.id);
          
          // Attempt reconnection if user has a stored wallet
          if (walletAddress) {
            // Delay to ensure wagmi is fully initialized
            setTimeout(() => {
              attemptReconnect();
            }, 500);
          }
        }, 100);
      }
      
      // Reset state when user signs out
      if (event === 'SIGNED_OUT') {
        hasTriedReconnect.current = false;
        currentUserId.current = null;
        setStoredWalletAddress(null);
        setIsReconnecting(false);
      }
    });

    // On initial mount, check session and attempt reconnection
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user && !hasTriedReconnect.current) {
        currentUserId.current = session.user.id;
        hasTriedReconnect.current = true;
        
        fetchStoredWallet(session.user.id).then((walletAddress) => {
          if (walletAddress && !isConnected) {
            // Delay to ensure wagmi and connectors are fully initialized
            setTimeout(() => {
              attemptReconnect();
            }, 500);
          }
        });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchStoredWallet, isConnected, attemptReconnect]);

  return { storedWalletAddress, isReconnecting, clearWalletAddress };
};
