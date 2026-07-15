/**
 * responsive.ts
 * Centralised responsive helpers for the Employee Dashboard app.
 * All screens & components should import from here instead of hardcoding
 * pixel values so the UI looks consistent on every Android/iOS device.
 *
 * Uses useWindowDimensions for dynamic adaptation to screen rotations
 * and different device form factors (phones, tablets, foldables).
 */
import { Dimensions, PixelRatio, Platform, useWindowDimensions } from 'react-native';

// -----------------------------------------------------------------
// Static values (snapshot at app launch — used in StyleSheet.create)
// -----------------------------------------------------------------
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Base design dimensions (designed for a 360×800 dp reference screen)
const BASE_WIDTH = 360;
const BASE_HEIGHT = 800;

/**
 * Scale a size proportionally to the device width.
 * Use for widths, paddings, margins, icon sizes.
 */
export const scale = (size: number): number =>
  Math.round(PixelRatio.roundToNearestPixel((SCREEN_WIDTH / BASE_WIDTH) * size));

/**
 * Scale a size proportionally to the device height.
 * Use for heights only when absolutely necessary.
 */
export const verticalScale = (size: number): number =>
  Math.round(PixelRatio.roundToNearestPixel((SCREEN_HEIGHT / BASE_HEIGHT) * size));

/**
 * A gentler scale that prevents text/icons from growing too large on tablets.
 * @param size   – the design value (in dp)
 * @param factor – how aggressively to scale (0 = no scale, 1 = full scale). Default 0.5
 */
export const moderateScale = (size: number, factor = 0.5): number =>
  Math.round(PixelRatio.roundToNearestPixel(size + (scale(size) - size) * factor));

/**
 * Width as a percentage of the screen width.  wp(50) → 50% of screen width.
 */
export const wp = (percentage: number): number =>
  Math.round(PixelRatio.roundToNearestPixel((SCREEN_WIDTH * percentage) / 100));

/**
 * Height as a percentage of the screen height.  hp(10) → 10% of screen height.
 */
export const hp = (percentage: number): number =>
  Math.round(PixelRatio.roundToNearestPixel((SCREEN_HEIGHT * percentage) / 100));

// Convenience export
export const SCREEN = { width: SCREEN_WIDTH, height: SCREEN_HEIGHT };

// -----------------------------------------------------------------
// Shared spacing / typography / icon / border-radius scale
// -----------------------------------------------------------------
export const SPACING = {
  xs:   scale(4),
  sm:   scale(8),
  md:   scale(12),
  lg:   scale(16),
  xl:   scale(20),
  xxl:  scale(24),
  xxxl: scale(32),
};

export const FONT_SIZE = {
  xs:   moderateScale(10),
  sm:   moderateScale(12),
  md:   moderateScale(14),
  lg:   moderateScale(16),
  xl:   moderateScale(18),
  xxl:  moderateScale(20),
  xxxl: moderateScale(24),
  h1:   moderateScale(28),
};

export const ICON_SIZE = {
  sm:  scale(16),
  md:  scale(20),
  lg:  scale(24),
  xl:  scale(28),
  xxl: scale(32),
};

export const BORDER_RADIUS = {
  sm:  scale(4),
  md:  scale(8),
  lg:  scale(12),
  xl:  scale(16),
  xxl: scale(20),
  full: 999,
};

// Header / footer heights (StatusBar-aware)
export const HEADER_HEIGHT = verticalScale(Platform.OS === 'android' ? 56 : 44);
export const FOOTER_HEIGHT = verticalScale(56);

// -----------------------------------------------------------------
// Dynamic hook — re-renders when screen dimensions change
// (e.g. rotation, foldables, split-screen)
// -----------------------------------------------------------------
export interface ResponsiveValues {
  /** Current screen width in dp */
  screenWidth: number;
  /** Current screen height in dp */
  screenHeight: number;
  /** true on tablets (width >= 600dp) */
  isTablet: boolean;
  /** true when in landscape orientation */
  isLandscape: boolean;
  /** Number of grid columns recommended for the current width */
  numColumns: number;
  /** Dynamic scale – proportional to live screen width */
  scale: (size: number) => number;
  /** Dynamic moderate scale */
  moderateScale: (size: number, factor?: number) => number;
  /** Dynamic vertical scale */
  verticalScale: (size: number) => number;
  /** Dynamic wp */
  wp: (pct: number) => number;
  /** Dynamic hp */
  hp: (pct: number) => number;
  /** Dynamic SPACING */
  SPACING: typeof SPACING;
  /** Dynamic FONT_SIZE */
  FONT_SIZE: typeof FONT_SIZE;
  /** Dynamic ICON_SIZE */
  ICON_SIZE: typeof ICON_SIZE;
  /** Dynamic BORDER_RADIUS */
  BORDER_RADIUS: typeof BORDER_RADIUS;
}

export const useResponsive = (): ResponsiveValues => {
  const { width, height } = useWindowDimensions();

  const isTablet = width >= 600;
  const isLandscape = width > height;

  // Number of columns for grid layouts
  const numColumns = isTablet ? 3 : isLandscape ? 3 : 2;

  // Dynamic scale helpers (re-computed on dimension change)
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

  const dynSPACING = {
    xs:   dynScale(4),
    sm:   dynScale(8),
    md:   dynScale(12),
    lg:   dynScale(16),
    xl:   dynScale(20),
    xxl:  dynScale(24),
    xxxl: dynScale(32),
  };

  const dynFONT_SIZE = {
    xs:   dynModerateScale(10),
    sm:   dynModerateScale(12),
    md:   dynModerateScale(14),
    lg:   dynModerateScale(16),
    xl:   dynModerateScale(18),
    xxl:  dynModerateScale(20),
    xxxl: dynModerateScale(24),
    h1:   dynModerateScale(28),
  };

  const dynICON_SIZE = {
    sm:  dynScale(16),
    md:  dynScale(20),
    lg:  dynScale(24),
    xl:  dynScale(28),
    xxl: dynScale(32),
  };

  const dynBORDER_RADIUS = {
    sm:  dynScale(4),
    md:  dynScale(8),
    lg:  dynScale(12),
    xl:  dynScale(16),
    xxl: dynScale(20),
    full: 999,
  };

  return {
    screenWidth: width,
    screenHeight: height,
    isTablet,
    isLandscape,
    numColumns,
    scale: dynScale,
    moderateScale: dynModerateScale,
    verticalScale: dynVerticalScale,
    wp: dynWp,
    hp: dynHp,
    SPACING: dynSPACING,
    FONT_SIZE: dynFONT_SIZE,
    ICON_SIZE: dynICON_SIZE,
    BORDER_RADIUS: dynBORDER_RADIUS,
  };
};
