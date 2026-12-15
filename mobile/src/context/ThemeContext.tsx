import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, View, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { DARK, LIGHT, themeVars, type Palette } from '../theme/colors';

export type AppearancePref = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

interface ThemeCtx {
  preference: AppearancePref;
  scheme: ColorScheme;
  colors: Palette;
  setPreference: (p: AppearancePref) => Promise<void>;
}

const ThemeContext = createContext<ThemeCtx>({
  preference: 'system',
  scheme: 'light',
  colors: LIGHT,
  setPreference: async () => {},
});

const STORAGE_KEY = 'appearance';
const VARS = { light: themeVars(LIGHT), dark: themeVars(DARK) };

/**
 * Apariencia: Sistema / Claro / Oscuro, guardada en el teléfono. Además de los colores de
 * la app, fija el modo de los controles nativos (alertas, hojas, selector de fecha, teclado)
 * con `Appearance.setColorScheme`, para que no queden claros dentro de la app oscura.
 * No pinta nada hasta leer la preferencia guardada, así la app no parpadea al abrir.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceSt] = useState<AppearancePref | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((val) => setPreferenceSt(val === 'light' || val === 'dark' ? val : 'system'))
      .catch(() => setPreferenceSt('system'));
  }, []);

  useEffect(() => {
    if (preference) Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);

  // Con 'auto' devuelve el modo del teléfono; con una preferencia fija, esa misma.
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const scheme: ColorScheme = !preference || preference === 'system' ? system : preference;

  const value = useMemo<ThemeCtx>(
    () => ({
      preference: preference ?? 'system',
      scheme,
      colors: scheme === 'dark' ? DARK : LIGHT,
      setPreference: async (p) => {
        // Antes del render: así useColorScheme ya lee el modo nuevo del teléfono.
        Appearance.setColorScheme(p === 'system' ? 'auto' : p);
        setPreferenceSt(p);
        await SecureStore.setItemAsync(STORAGE_KEY, p).catch(() => {});
      },
    }),
    [preference, scheme],
  );

  if (!preference) return null;

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1, backgroundColor: value.colors.paper }, VARS[scheme]]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

/** Colores del modo actual, para lo que no acepta clases (SVG, íconos, controles nativos). */
export const useColors = () => useContext(ThemeContext).colors;
