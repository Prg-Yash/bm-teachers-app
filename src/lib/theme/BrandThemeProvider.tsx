import React, { createContext, useContext, useMemo } from "react";
import { useTeacherAuthStore } from "@/store/authStore";
import type { TeacherBrandSummary } from "@/types/teacher";

export interface TeacherThemeTokens {
  canvas: string;
  surface: string;
  surfaceTranslucent: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  brandPrimary: string;
  brandDeep: string;
  gradientTop: string;
  gradientMid: string;
  gradientBottom: string;
  brandSoft: string;
  brandGlass: string;
  brandBorder: string;
  onBrandPrimary: string;
  successBg: string;
  successText: string;
  warningBg: string;
  warningText: string;
  dangerBg: string;
  dangerText: string;
  brand: TeacherBrandSummary | null;
}

function normalizeHex(hex: string | null | undefined, fallback = "#3B9DF8"): string {
  if (!hex) return fallback;
  const clean = hex.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(clean)) return clean;
  if (/^#[0-9A-Fa-f]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return fallback;
}

function parseRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixWithWhite(hex: string, whiteRatio: number): string {
  const [r, g, b] = parseRgb(hex);
  const mr = Math.round(r + (255 - r) * whiteRatio);
  const mg = Math.round(g + (255 - g) * whiteRatio);
  const mb = Math.round(b + (255 - b) * whiteRatio);
  return `#${mr.toString(16).padStart(2, "0")}${mg.toString(16).padStart(2, "0")}${mb.toString(16).padStart(2, "0")}`;
}

function darkenHex(hex: string, ratio: number): string {
  const [r, g, b] = parseRgb(hex);
  const dr = Math.round(r * (1 - ratio));
  const dg = Math.round(g * (1 - ratio));
  const db = Math.round(b * (1 - ratio));
  return `#${dr.toString(16).padStart(2, "0")}${dg.toString(16).padStart(2, "0")}${db.toString(16).padStart(2, "0")}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getContrastColor(hex: string): string {
  const [r, g, b] = parseRgb(hex);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.64 ? "#0F172A" : "#FFFFFF";
}

const ThemeContext = createContext<TeacherThemeTokens | null>(null);

export function BrandThemeProvider({ children }: { children: React.ReactNode }) {
  const activeBrand = useTeacherAuthStore((s) =>
    s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0] ?? null,
  );

  const tokens = useMemo<TeacherThemeTokens>(() => {
    const brandPrimary = normalizeHex(activeBrand?.primaryColor, "#3B9DF8");

    return {
      canvas: mixWithWhite(brandPrimary, 0.95),
      surface: "#FFFFFF",
      surfaceTranslucent: "rgba(255, 255, 255, 0.9)",
      border: hexToRgba(brandPrimary, 0.14),
      text: "#0F172A",
      textSecondary: "#475569",
      textMuted: "#94A3B8",
      brandPrimary,
      brandDeep: darkenHex(brandPrimary, 0.18),
      gradientTop: mixWithWhite(brandPrimary, 0.18),
      gradientMid: mixWithWhite(brandPrimary, 0.68),
      gradientBottom: mixWithWhite(brandPrimary, 0.96),
      brandSoft: hexToRgba(brandPrimary, 0.12),
      brandGlass: hexToRgba(brandPrimary, 0.22),
      brandBorder: hexToRgba(brandPrimary, 0.28),
      onBrandPrimary: getContrastColor(brandPrimary),
      successBg: "#ECFDF5",
      successText: "#047857",
      warningBg: "#FFFBEB",
      warningText: "#B45309",
      dangerBg: "#FEF2F2",
      dangerText: "#DC2626",
      brand: activeBrand,
    };
  }, [activeBrand]);

  return (
    <ThemeContext.Provider value={tokens}>{children}</ThemeContext.Provider>
  );
}

export function useTeacherTheme(): TeacherThemeTokens {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTeacherTheme must be used inside BrandThemeProvider");
  }
  return ctx;
}
