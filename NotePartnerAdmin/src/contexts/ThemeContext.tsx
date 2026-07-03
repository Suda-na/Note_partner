import { createContext, useContext, useState, useEffect, useMemo, useCallback, type ReactNode } from 'react';
import { ThemeProvider as MuiThemeProvider, createTheme, type Theme } from '@mui/material';
import CssBaseline from '@mui/material/CssBaseline';

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  mode: ThemeMode;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const STORAGE_KEY = 'themeMode';

const getSystemTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const getSavedTheme = (): ThemeMode => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && ['light', 'dark', 'system'].includes(saved)) {
    return saved as ThemeMode;
  }
  return 'light';
};

const createAppTheme = (isDark: boolean): Theme => {
  const baseTheme = createTheme({
    palette: {
      mode: isDark ? 'dark' : 'light',
      primary: {
        main: '#6366f1',
        light: '#818cf8',
        dark: '#4f46e5',
        contrastText: '#ffffff',
      },
      secondary: {
        main: '#f59e0b',
        light: '#fbbf24',
        dark: '#d97706',
      },
      error: {
        main: '#ef4444',
        light: '#f87171',
        dark: '#dc2626',
      },
      warning: {
        main: '#f59e0b',
        light: '#fbbf24',
        dark: '#d97706',
      },
      success: {
        main: '#10b981',
        light: '#34d399',
        dark: '#059669',
      },
      info: {
        main: '#3b82f6',
        light: '#60a5fa',
        dark: '#2563eb',
      },
      background: {
        default: isDark ? '#0f172a' : '#f1f5f9',
        paper: isDark ? '#1e293b' : '#ffffff',
      },
      text: {
        primary: isDark ? '#f1f5f9' : '#1e293b',
        secondary: isDark ? '#94a3b8' : '#64748b',
        disabled: isDark ? '#475569' : '#cbd5e1',
      },
      divider: isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(30, 41, 59, 0.08)',
      action: {
        hover: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(30, 41, 59, 0.04)',
        selected: isDark ? 'rgba(99, 102, 241, 0.16)' : 'rgba(99, 102, 241, 0.08)',
      },
    },
    typography: {
      fontFamily: [
        'Inter',
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'Roboto',
        '"Helvetica Neue"',
        'Arial',
        'sans-serif',
      ].join(','),
      h3: { fontWeight: 800, letterSpacing: '-0.02em' },
      h4: { fontWeight: 700, letterSpacing: '-0.01em' },
      h5: { fontWeight: 700, letterSpacing: '-0.01em' },
      h6: { fontWeight: 700, letterSpacing: '-0.01em' },
      subtitle1: { fontWeight: 600 },
      subtitle2: { fontWeight: 600 },
      body1: { lineHeight: 1.7 },
      body2: { lineHeight: 1.6 },
    },
    shape: {
      borderRadius: 12,
    },
    shadows: isDark
      ? [
          'none',
          '0 1px 2px rgba(0,0,0,0.3)',
          '0 2px 4px rgba(0,0,0,0.3)',
          '0 4px 8px rgba(0,0,0,0.3)',
          '0 6px 12px rgba(0,0,0,0.3)',
          '0 8px 16px rgba(0,0,0,0.35)',
          '0 12px 24px rgba(0,0,0,0.35)',
          '0 16px 32px rgba(0,0,0,0.35)',
          '0 20px 40px rgba(0,0,0,0.4)',
          '0 24px 48px rgba(0,0,0,0.4)',
          '0 28px 56px rgba(0,0,0,0.4)',
          '0 32px 64px rgba(0,0,0,0.45)',
          '0 36px 72px rgba(0,0,0,0.45)',
          '0 40px 80px rgba(0,0,0,0.45)',
          '0 44px 88px rgba(0,0,0,0.5)',
          '0 48px 96px rgba(0,0,0,0.5)',
          '0 52px 104px rgba(0,0,0,0.5)',
          '0 56px 112px rgba(0,0,0,0.55)',
          '0 60px 120px rgba(0,0,0,0.55)',
          '0 64px 128px rgba(0,0,0,0.55)',
          '0 68px 136px rgba(0,0,0,0.6)',
          '0 72px 144px rgba(0,0,0,0.6)',
          '0 76px 152px rgba(0,0,0,0.6)',
          '0 80px 160px rgba(0,0,0,0.65)',
          '0 84px 168px rgba(0,0,0,0.65)',
        ]
      : [
          'none',
          '0 1px 2px rgba(0,0,0,0.04)',
          '0 2px 4px rgba(0,0,0,0.04)',
          '0 4px 8px rgba(0,0,0,0.06)',
          '0 6px 12px rgba(0,0,0,0.06)',
          '0 8px 16px rgba(0,0,0,0.06)',
          '0 12px 24px rgba(0,0,0,0.08)',
          '0 16px 32px rgba(0,0,0,0.08)',
          '0 20px 40px rgba(0,0,0,0.1)',
          '0 24px 48px rgba(0,0,0,0.1)',
          '0 28px 56px rgba(0,0,0,0.1)',
          '0 32px 64px rgba(0,0,0,0.12)',
          '0 36px 72px rgba(0,0,0,0.12)',
          '0 40px 80px rgba(0,0,0,0.12)',
          '0 44px 88px rgba(0,0,0,0.14)',
          '0 48px 96px rgba(0,0,0,0.14)',
          '0 52px 104px rgba(0,0,0,0.14)',
          '0 56px 112px rgba(0,0,0,0.16)',
          '0 60px 120px rgba(0,0,0,0.16)',
          '0 64px 128px rgba(0,0,0,0.16)',
          '0 68px 136px rgba(0,0,0,0.18)',
          '0 72px 144px rgba(0,0,0,0.18)',
          '0 76px 152px rgba(0,0,0,0.18)',
          '0 80px 160px rgba(0,0,0,0.2)',
          '0 84px 168px rgba(0,0,0,0.2)',
        ],
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            borderRadius: 10,
            padding: '8px 20px',
            transition: 'all 0.2s ease',
          },
          contained: {
            boxShadow: 'none',
            '&:hover': {
              boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)',
            },
          },
          outlined: {
            borderWidth: 1.5,
            '&:hover': {
              borderWidth: 1.5,
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderRadius: 16,
            border: isDark ? '1px solid rgba(148, 163, 184, 0.1)' : '1px solid rgba(30, 41, 59, 0.06)',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderRadius: 16,
            border: isDark ? '1px solid rgba(148, 163, 184, 0.1)' : '1px solid rgba(30, 41, 59, 0.06)',
          },
          outlined: {
            borderColor: isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(30, 41, 59, 0.06)',
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 8,
          },
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: {
            '& .MuiOutlinedInput-root': {
              borderRadius: 10,
            },
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 20,
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            borderRadius: 8,
            fontWeight: 500,
            fontSize: 12,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
          },
        },
      },
    },
  });

  return baseTheme;
};

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [mode, setMode] = useState<ThemeMode>(getSavedTheme);
  const [systemIsDark, setSystemIsDark] = useState(getSystemTheme() === 'dark');

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  const isDark = useMemo(() => {
    if (mode === 'system') return systemIsDark;
    return mode === 'dark';
  }, [mode, systemIsDark]);

  const theme = useMemo(() => createAppTheme(isDark), [isDark]);

  const toggleTheme = useCallback(() => {
    setMode(prev => {
      if (prev === 'light') return 'dark';
      if (prev === 'dark') return 'system';
      return 'light';
    });
  }, []);

  const contextValue = useMemo(
    () => ({
      mode,
      isDark,
      setMode,
      toggleTheme,
    }),
    [mode, isDark, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
}

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export default ThemeContext;
