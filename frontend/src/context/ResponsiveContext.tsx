/**
 * ResponsiveContext.tsx
 * Provides live screen dimension values to the entire app via React Context.
 * All screens/components can call useResponsiveContext() to get responsive
 * layout values that automatically update on rotation, split-screen, or
 * when the device is a tablet vs phone.
 *
 * Usage in any screen:
 *   import { useResponsiveContext } from '../context/ResponsiveContext';
 *   const { numColumns, colWidth, scale, FONT_SIZE, SPACING } = useResponsiveContext();
 */
import React, { createContext, useContext } from 'react';
import { useWindowDimensions, PixelRatio } from 'react-native';

// -----------------------------------------------------------------
// Base design reference (360 × 800 dp — typical Android phone)
// -----------------------------------------------------------------
const BASE_WIDTH = 360;
const BASE_HEIGHT = 800;

export interface ResponsiveContextValue {
  /** Live screen width in dp */
  screenWidth: number;
  /** Live screen height in dp */
  screenHeight: number;
  /** true when device width >= 600dp (tablet) */
  isTablet: boolean;
  /** true when width > height */
  isLandscape: boolean;
  /** Recommended number of grid columns: 2 (phone portrait), 3 (landscape/tablet) */
  numColumns: number;
  /** Width string for a single grid column, e.g. "48%" or "31%" */
  colWidth: string;
  /** Scale a dp value proportional to screen width */
  scale: (size: number) => number;
  /** Scale a dp value proportional to screen height */
  verticalScale: (size: number) => number;
  /** Scale gently — prevents huge text on tablets */
  moderateScale: (size: number, factor?: number) => number;
  /** Width as % of screen width */
  wp: (pct: number) => number;
  /** Height as % of screen height */
  hp: (pct: number) => number;
  /** Shared spacing tokens */
  SPACING: {
    xs: number; sm: number; md: number; lg: number;
    xl: number; xxl: number; xxxl: number;
  };
  /** Shared font-size tokens */
  FONT_SIZE: {
    xs: number; sm: number; md: number; lg: number;
    xl: number; xxl: number; xxxl: number; h1: number;
  };
  /** Shared icon-size tokens */
  ICON_SIZE: {
    sm: number; md: number; lg: number; xl: number; xxl: number;
  };
  /** Shared border-radius tokens */
  BORDER_RADIUS: {
    sm: number; md: number; lg: number; xl: number; xxl: number; full: number;
  };
}

const ResponsiveContext = createContext<ResponsiveContextValue | null>(null);

// -----------------------------------------------------------------
// Provider — place this once at the root of your app (AppNavigator)
// -----------------------------------------------------------------
export const ResponsiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { width, height } = useWindowDimensions();

  const isTablet = width >= 600;
  const isLandscape = width > height;
  const numColumns = isTablet || isLandscape ? 3 : 2;
  const colWidth = `${Math.floor(100 / numColumns) - 2}%`;

  const dynScale = (size: number) =>
    Math.round(PixelRatio.roundToNearestPixel((width / BASE_WIDTH) * size));
  const dynVerticalScale = (size: number) =>
    Math.round(PixelRatio.roundToNearestPixel((height / BASE_HEIGHT) * size));
  const dynModerateScale = (size: number, factor = 0.5) =>
    Math.round(PixelRatio.roundToNearestPixel(size + (dynScale(size) - size) * factor));
  const dynWp = (pct: number) =>
    Math.round(PixelRatio.roundToNearestPixel((width * pct) / 100));
  const dynHp = (pct: number) =>
    Math.round(PixelRatio.roundToNearestPixel((height * pct) / 100));

  const value: ResponsiveContextValue = {
    screenWidth: width,
    screenHeight: height,
    isTablet,
    isLandscape,
    numColumns,
    colWidth,
    scale: dynScale,
    verticalScale: dynVerticalScale,
    moderateScale: dynModerateScale,
    wp: dynWp,
    hp: dynHp,
    SPACING: {
      xs:   dynScale(4),
      sm:   dynScale(8),
      md:   dynScale(12),
      lg:   dynScale(16),
      xl:   dynScale(20),
      xxl:  dynScale(24),
      xxxl: dynScale(32),
    },
    FONT_SIZE: {
      xs:   dynModerateScale(10),
      sm:   dynModerateScale(12),
      md:   dynModerateScale(14),
      lg:   dynModerateScale(16),
      xl:   dynModerateScale(18),
      xxl:  dynModerateScale(20),
      xxxl: dynModerateScale(24),
      h1:   dynModerateScale(28),
    },
    ICON_SIZE: {
      sm:  dynScale(16),
      md:  dynScale(20),
      lg:  dynScale(24),
      xl:  dynScale(28),
      xxl: dynScale(32),
    },
    BORDER_RADIUS: {
      sm:  dynScale(4),
      md:  dynScale(8),
      lg:  dynScale(12),
      xl:  dynScale(16),
      xxl: dynScale(20),
      full: 999,
    },
  };

  return (
    <ResponsiveContext.Provider value={value}>
      {children}
    </ResponsiveContext.Provider>
  );
};

// -----------------------------------------------------------------
// Hook — use this in any screen or component
// -----------------------------------------------------------------
export const useResponsiveContext = (): ResponsiveContextValue => {
  const ctx = useContext(ResponsiveContext);
  if (!ctx) {
    throw new Error('useResponsiveContext must be used inside <ResponsiveProvider>');
  }
  return ctx;
};

export default ResponsiveContext;
