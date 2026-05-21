import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeColor = 'blue' | 'green' | 'orange' | 'red' | 'rose' | 'violet' | 'yellow';
export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  color: ThemeColor;
  mode: ThemeMode;
  resolvedMode: 'light' | 'dark';
  setColor: (color: ThemeColor) => void;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultColor?: ThemeColor;
  defaultMode?: ThemeMode;
  storageKey?: string;
}

export function ThemeProvider({
  children,
  defaultColor = 'blue',
  defaultMode = 'system',
  storageKey = 'datalens-theme',
}: ThemeProviderProps) {
  const [color, setColorState] = useState<ThemeColor>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(`${storageKey}-color`);
      if (stored && isValidColor(stored)) return stored as ThemeColor;
    }
    return defaultColor;
  });

  const [mode, setModeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(`${storageKey}-mode`);
      if (stored && isValidMode(stored)) return stored as ThemeMode;
    }
    return defaultMode;
  });

  const [resolvedMode, setResolvedMode] = useState<'light' | 'dark'>('light');

  // Resolve system theme
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const updateResolvedMode = () => {
      if (mode === 'system') {
        setResolvedMode(mediaQuery.matches ? 'dark' : 'light');
      } else {
        setResolvedMode(mode);
      }
    };

    updateResolvedMode();
    mediaQuery.addEventListener('change', updateResolvedMode);
    return () => mediaQuery.removeEventListener('change', updateResolvedMode);
  }, [mode]);

  // Apply theme to document
  useEffect(() => {
    const root = document.documentElement;
    
    // Set color theme
    root.setAttribute('data-theme', color);
    
    // Set dark/light mode
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedMode);
  }, [color, resolvedMode]);

  const setColor = (newColor: ThemeColor) => {
    setColorState(newColor);
    localStorage.setItem(`${storageKey}-color`, newColor);
  };

  const setMode = (newMode: ThemeMode) => {
    setModeState(newMode);
    localStorage.setItem(`${storageKey}-mode`, newMode);
  };

  return (
    <ThemeContext.Provider value={{ color, mode, resolvedMode, setColor, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

function isValidColor(value: string): value is ThemeColor {
  return ['blue', 'green', 'orange', 'red', 'rose', 'violet', 'yellow'].includes(value);
}

function isValidMode(value: string): value is ThemeMode {
  return ['light', 'dark', 'system'].includes(value);
}
