import { CssBaseline } from "@mui/material/";
import {
  createTheme,
  ThemeProvider as MUIThemeProvider,
} from "@mui/material/styles";
import ThemeContext from "contexts/ThemeContext";
import { ThemeContextProps } from "global";
import React, { ReactNode, useCallback, useEffect, useMemo, useState } from "react";

const getInitialTheme = (): boolean => {
  const saved = localStorage.getItem('theme');
  if (saved) return saved === 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

const applyTheme = (isDark: boolean) => {
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
};

const ThemeProvider = ({ children }: ThemeContextProps): ReactNode => {
  const [isDarkMode, setIsDarkMode] = useState(getInitialTheme);

  // 初始化时立即应用主题，避免闪烁
  useEffect(() => {
    applyTheme(isDarkMode);
  }, [isDarkMode]);

  // 监听系统主题变化（仅当用户未手动设置时跟随）
  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem('theme')) {
        setIsDarkMode(e.matches);
        applyTheme(e.matches);
      }
    };
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDarkMode(prev => {
      const next = !prev;
      if (document.startViewTransition) {
        document.startViewTransition(() => {
          applyTheme(next);
        });
      } else {
        applyTheme(next);
      }
      return next;
    });
  }, []);

  // Define the theme based on the current state
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: isDarkMode ? "dark" : "light",
          primary: {
            main: isDarkMode ? "#ffffff" : "#202020",
          },
          background: {
            default: isDarkMode ? "#202020" : "#ffffff", // Change background color here
            paper: isDarkMode ? "#202020" : "#ffffff", // For MUI components
          },
        },
        components: {
          MuiCssBaseline: {
            styleOverrides: {
              body: {
                backgroundColor: isDarkMode ? "#202020" : "#ffffff", // Global background color
                color: isDarkMode ? "#ffffff" : "#202020", // Global text color
                transition: "background-color 0.3s ease", // Smooth transition on toggle
              },
            },
          },
          MuiSvgIcon: {
            styleOverrides: {
              root: {
                color: "#484848",
              },
            },
          },
        },
      }),
    [isDarkMode]
  );

  // Pass down the context value
  const themeContextValue = useMemo(
    () => ({
      isDarkMode,
      toggleTheme,
    }),
    [isDarkMode, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={themeContextValue}>
      <MUIThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MUIThemeProvider>
    </ThemeContext.Provider>
  );
};

export default ThemeProvider;
