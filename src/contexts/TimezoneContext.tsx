import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';

type TimezonePreference = 'utc8' | 'local';

interface TimezoneContextType {
  preference: TimezonePreference;
  setPreference: (pref: TimezonePreference) => Promise<void>;
  isLoading: boolean;
}

const TimezoneContext = createContext<TimezoneContextType | undefined>(undefined);

export const TimezoneProvider = ({ children }: { children: ReactNode }) => {
  const [preference, setPreferenceState] = useState<TimezonePreference>('utc8');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPreference = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('timezone_preference')
          .eq('id', user.id)
          .single();
        
        if (data?.timezone_preference) {
          setPreferenceState(data.timezone_preference as TimezonePreference);
        }
      }
      setIsLoading(false);
    };

    fetchPreference();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      fetchPreference();
    });

    return () => subscription.unsubscribe();
  }, []);

  const setPreference = async (pref: TimezonePreference) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('profiles')
      .update({ timezone_preference: pref })
      .eq('id', user.id);

    if (!error) {
      setPreferenceState(pref);
    }
  };

  return (
    <TimezoneContext.Provider value={{ preference, setPreference, isLoading }}>
      {children}
    </TimezoneContext.Provider>
  );
};

export const useTimezone = () => {
  const context = useContext(TimezoneContext);
  if (!context) {
    throw new Error('useTimezone must be used within a TimezoneProvider');
  }
  return context;
};
