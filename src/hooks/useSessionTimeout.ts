import { useEffect, useRef, useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface UseSessionTimeoutOptions {
  timeoutMinutes?: number;
  warningMinutes?: number;
}

export const useSessionTimeout = ({
  timeoutMinutes = 15,
  warningMinutes = 2,
}: UseSessionTimeoutOptions = {}) => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const intervalRef = useRef<number | null>(null);
  const lastActivityAtRef = useRef<number>(Date.now());
  const showWarningRef = useRef(false);

  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const timeoutMs = timeoutMinutes * 60 * 1000;
  const warningMs = (timeoutMinutes - warningMinutes) * 60 * 1000;

  const clearAllTimers = useCallback(() => {
    if (intervalRef.current != null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const handleLogout = useCallback(async () => {
    clearAllTimers();
    setShowWarning(false);

    const { error } = await supabase.auth.signOut();
    if (!error) {
      toast({
        title: "Session Expired",
        description: "You have been logged out due to inactivity.",
        variant: "destructive",
      });
      navigate("/auth");
    }
  }, [clearAllTimers, navigate, toast]);

  const startOrResetSessionClock = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    showWarningRef.current = false;
    setShowWarning(false);
    setRemainingSeconds(Math.ceil(timeoutMs / 1000));

    if (intervalRef.current != null) return;

    intervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityAtRef.current;

      if (elapsed >= timeoutMs) {
        // Will clear timers + redirect
        void handleLogout();
        return;
      }

      const remaining = Math.max(0, Math.ceil((timeoutMs - elapsed) / 1000));
      setRemainingSeconds(remaining);

      // Show warning once we cross the warning threshold
      const shouldWarn = elapsed >= warningMs;
      if (showWarningRef.current !== shouldWarn) {
        showWarningRef.current = shouldWarn;
        setShowWarning(shouldWarn);
      }
    }, 1000);
  }, [handleLogout, timeoutMs, warningMs]);

  const extendSession = useCallback(() => {
    startOrResetSessionClock();
    toast({
      title: "Session Extended",
      description: "Your session has been extended.",
    });
  }, [startOrResetSessionClock, toast]);

  useEffect(() => {
    const activityEvents: Array<keyof DocumentEventMap> = ["pointerdown", "keydown"];

    const handleActivity = () => {
      // Keep the existing behavior: once warning is visible, user must explicitly extend.
      if (showWarningRef.current) return;
      lastActivityAtRef.current = Date.now();
    };

    let cleanupListeners: (() => void) | null = null;

    const addListeners = () => {
      activityEvents.forEach((event) => {
        document.addEventListener(event, handleActivity, { passive: true });
      });
      cleanupListeners = () => {
        activityEvents.forEach((event) => {
          document.removeEventListener(event, handleActivity);
        });
      };
    };

    const checkAuthAndSetup = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        startOrResetSessionClock();
        addListeners();
      }
    };

    checkAuthAndSetup();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        startOrResetSessionClock();
        addListeners();
      } else if (event === "SIGNED_OUT") {
        clearAllTimers();
        showWarningRef.current = false;
        setShowWarning(false);
        if (cleanupListeners) {
          cleanupListeners();
          cleanupListeners = null;
        }
      }
    });

    return () => {
      clearAllTimers();
      if (cleanupListeners) cleanupListeners();
      subscription.unsubscribe();
    };
  }, [clearAllTimers, startOrResetSessionClock]);

  return {
    showWarning,
    remainingSeconds,
    extendSession,
    logout: handleLogout,
  };
};
