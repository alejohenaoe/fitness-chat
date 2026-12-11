import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type AppearancePref = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

interface ThemeCtx {
  preference: AppearancePref;
  scheme: ColorScheme;
  setPreference: (p: AppearancePref) => Promise<void>;
}

const ThemeContext = createContext<ThemeCtx>({
  preference: 'system',
  scheme: 'light',
  setPreference: async () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme() ?? 'light';
  const [preference, setPreferenceSt] = useState<AppearancePref>('system');

  useEffect(() => {
    SecureStore.getItemAsync('appearance').then((val) => {
      if (val === 'light' || val === 'dark' || val === 'system') {
        setPreferenceSt(val);
      }
    });
  }, []);

  const setPreference = async (p: AppearancePref) => {
    await SecureStore.setItemAsync('appearance', p);
    setPreferenceSt(p);
  };

  const scheme: ColorScheme = preference === 'system' ? system : preference;

  return (
    <ThemeContext.Provider value={{ preference, scheme, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
