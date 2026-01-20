import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { TERMS_LAST_UPDATED } from "@/config/termsVersion";

export function useTermsReacceptance() {
  const [userId, setUserId] = useState<string | null>(null);
  const [termsAcceptedAt, setTermsAcceptedAt] = useState<string | null>(null);
  const [needsReacceptance, setNeedsReacceptance] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkTermsAcceptance = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        setLoading(false);
        return;
      }

      setUserId(user.id);

      const { data: profile } = await supabase
        .from("profiles")
        .select("terms_accepted_at")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        setTermsAcceptedAt(profile.terms_accepted_at);
        
        if (!profile.terms_accepted_at) {
          setNeedsReacceptance(true);
        } else {
          const acceptedDate = new Date(profile.terms_accepted_at);
          setNeedsReacceptance(acceptedDate < TERMS_LAST_UPDATED);
        }
      }

      setLoading(false);
    };

    checkTermsAcceptance();
  }, []);

  const refresh = async () => {
    if (!userId) return;
    
    const { data: profile } = await supabase
      .from("profiles")
      .select("terms_accepted_at")
      .eq("id", userId)
      .maybeSingle();

    if (profile) {
      setTermsAcceptedAt(profile.terms_accepted_at);
      
      if (!profile.terms_accepted_at) {
        setNeedsReacceptance(true);
      } else {
        const acceptedDate = new Date(profile.terms_accepted_at);
        setNeedsReacceptance(acceptedDate < TERMS_LAST_UPDATED);
      }
    }
  };

  return {
    userId,
    termsAcceptedAt,
    needsReacceptance,
    loading,
    refresh,
  };
}
