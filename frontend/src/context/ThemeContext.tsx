import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';

// Extended to cover all common colors used across the frontend modules
export type ColorsType = {
  primary: string;
  secondary: string;
  white: string;
  black: string;
  gray: string;
  lightGray: string;
  error: string;
  success: string;
  warning: string;
  info: string;
  background: string;
  cardBg: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  filterBg: string;
  red: string;
  redLight: string;
  indigo: string;
  indigoLight: string;
  blue: string;
  blueLight: string;
  green: string;
  greenLight: string;
  purple: string;
  purpleLight: string;
  orange: string;
  orangeLight?: string;
  darkBlue: string;
  selectedBg: string;
  dropdownBg: string;
  pink?: string;
  pinkLight?: string;
  teal?: string;
  tealLight?: string;
  amber?: string;
  amberLight?: string;
  [key: string]: string | undefined; // Fallback
};

const lightColors: ColorsType = {
  primary: '#0A0F2C',
  secondary: '#1A237E',
  white: '#FFFFFF',
  black: '#000000',
  gray: '#666666',
  lightGray: '#E5E7EB',
  error: '#EF4444',
  success: '#10B981',
  warning: '#F59E0B',
  info: '#3B82F6',
  background: '#F9FAFB', // F5F7FA
  cardBg: '#FFFFFF',
  border: '#E5E7EB', // E8ECF0
  textPrimary: '#111827', // 2C3E50
  textSecondary: '#4B5563', // 7F8C8D
  filterBg: '#F9FAFB', // F8FAFC
  red: '#EF4444', // e74c3c
  redLight: '#FEE2E2',
  indigo: '#4F46E5',
  indigoLight: '#EEF2FF',
  blue: '#3B82F6', // 3498db
  blueLight: '#DBEAFE', // EBF5FF
  green: '#10B981', // 27ae60
  greenLight: '#D1FAE5',
  purple: '#8B5CF6', // 9b59b6
  purpleLight: '#EDE9FE',
  orange: '#F59E0B', // f39c12
  orangeLight: '#FEF3C7',
  darkBlue: '#1e2b58',
  selectedBg: '#E6F0FF',
  dropdownBg: '#FFFFFF',
  pink: '#EC4899',
  pinkLight: '#FCE7F3',
  teal: '#14B8A6',
  tealLight: '#CCFBF1',
  amber: '#F59E0B',
  amberLight: '#FEF3C7',
};

const darkColors: ColorsType = {
  primary: '#0A0F2C', // Or #121212
  secondary: '#1A237E',
  white: '#1E1E1E', 
  black: '#FFFFFF',
  gray: '#9CA3AF',
  lightGray: '#374151',
  error: '#EF4444',
  success: '#10B981',
  warning: '#F59E0B',
  info: '#3B82F6',
  background: '#121212',
  cardBg: '#1E1E1E',
  border: '#374151',
  textPrimary: '#F9FAFB',
  textSecondary: '#D1D5DB',
  filterBg: '#1E1E1E',
  red: '#EF4444',
  redLight: '#7F1D1D',
  indigo: '#4F46E5',
  indigoLight: '#312E81',
  blue: '#3B82F6',
  blueLight: '#1E3A8A',
  green: '#10B981',
  greenLight: '#064E3B',
  purple: '#8B5CF6',
  purpleLight: '#4C1D95',
  orange: '#F59E0B',
  orangeLight: '#78350F',
  darkBlue: '#1e2b58',
  selectedBg: '#1E3A8A',
  dropdownBg: '#2D3748',
  pink: '#EC4899',
  pinkLight: '#831843',
  teal: '#14B8A6',
  tealLight: '#134E4A',
  amber: '#F59E0B',
  amberLight: '#78350F',
};

type ThemeContextType = {
  colors: ColorsType;
  isDarkMode: boolean;
  toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextType>({
  colors: lightColors,
  isDarkMode: false,
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [isDarkMode, setIsDarkMode] = useState(systemColorScheme === 'dark');

  useEffect(() => {
    setIsDarkMode(systemColorScheme === 'dark');
  }, [systemColorScheme]);

  const toggleTheme = () => setIsDarkMode(prev => !prev);
  const colors = isDarkMode ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ colors, isDarkMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
