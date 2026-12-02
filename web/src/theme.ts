import { useEffect, useRef, useState } from 'react';

type Theme = 'light' | 'dark';

declare global {
  interface Window {
    desktopTheme?: { setPreference: (preference: Theme | 'system') => void };
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const preference = useRef(document.documentElement.dataset.themePreference || 'system');

  useEffect(() => {
    const root = document.documentElement;
    const background = theme === 'dark' ? '#141a23' : '#eff3f8';
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    root.style.backgroundColor = background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
    window.desktopTheme?.setPreference(preference.current as Theme | 'system');
  }, [theme]);

  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const followSystem = () => {
      if (preference.current === 'system') setTheme(system.matches ? 'dark' : 'light');
    };
    followSystem();
    system.addEventListener('change', followSystem);
    return () => system.removeEventListener('change', followSystem);
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    preference.current = next;
    try { localStorage.setItem('video-collection-theme', next); } catch {}
    setTheme(next);
  }

  return { theme, toggleTheme };
}
