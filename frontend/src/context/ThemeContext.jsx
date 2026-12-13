import { createContext, useContext, useEffect, useState } from 'react';
const ThemeContext = createContext(null);
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => localStorage.getItem('agrosmart_theme') || 'light');
  const setTheme = (v) => { setThemeState(v); localStorage.setItem('agrosmart_theme', v); };
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);
  return <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isDark: theme === 'dark' }}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
