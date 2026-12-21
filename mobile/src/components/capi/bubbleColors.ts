import { useTheme } from '../../context/ThemeContext';
import { DARK, LIGHT } from '../../theme/colors';

/**
 * Colores de lo que dice Capi (su burbuja, el aviso sobre el campo y «Anotado…»): los del modo
 * contrario al de la app, para que resalten (oscuros con la app clara y claros con la app oscura).
 */
export function useCapiBubbleColors() {
  const { scheme } = useTheme();
  const p = scheme === 'dark' ? LIGHT : DARK;
  return { bg: p.card, border: p.line, text: p.ink };
}
