import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import {
  clearTeacherTokens,
  getTeacherAccessToken,
  getTeacherRefreshToken,
  saveTeacherTokens,
  teacherApiFetch,
} from "@/lib/api/client";
import type {
  TeacherAuthResponse,
  TeacherBrandSummary,
  TeacherUserInfo,
} from "@/types/teacher";

const ACTIVE_BRAND_KEY = "bm_teacher_active_brand_id";
const ONBOARDING_SEEN_KEY = "bm_teacher_onboarding_seen";

function pickDefaultAcademicYear(brand: TeacherBrandSummary | null) {
  if (!brand || brand.academicYears.length === 0) return null;
  const active = brand.academicYears.find((y) => y.status === "ACTIVE");
  return (active ?? brand.academicYears[0]).id;
}

interface TeacherAuthState {
  isHydrated: boolean;
  isAuthenticated: boolean;
  hasSeenOnboarding: boolean;
  user: TeacherUserInfo | null;
  brands: TeacherBrandSummary[];
  activeBrandId: string | null;
  selectedAcademicYearId: string | null;
  hydrate: () => Promise<void>;
  markOnboardingSeen: () => Promise<void>;
  applyAuthResponse: (res: TeacherAuthResponse) => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  syncBrandTheme: (brand: {
    brandId: string;
    name: string;
    code: string;
    logoUrl: string | null;
    primaryColor: string;
  }) => void;
  switchBrand: (brandId: string) => Promise<void>;
  setAcademicYearId: (yearId: string | null) => void;
  logout: (expoPushToken?: string) => Promise<void>;
}

export const useTeacherAuthStore = create<TeacherAuthState>((set, get) => ({
  isHydrated: false,
  isAuthenticated: false,
  hasSeenOnboarding: false,
  user: null,
  brands: [],
  activeBrandId: null,
  selectedAcademicYearId: null,

  hydrate: async () => {
    try {
      const [seenRaw, savedBrandId, token] = await Promise.all([
        AsyncStorage.getItem(ONBOARDING_SEEN_KEY),
        AsyncStorage.getItem(ACTIVE_BRAND_KEY),
        getTeacherAccessToken(),
      ]);

      const hasSeenOnboarding = seenRaw === "true";
      if (!token) {
        set({
          isHydrated: true,
          isAuthenticated: false,
          hasSeenOnboarding,
        });
        return;
      }

      const data = await teacherApiFetch<{
        user: TeacherUserInfo;
        brands: TeacherBrandSummary[];
      }>("/api/teacher/v1/me");

      const activeBrand =
        data.brands.find((b) => b.brandId === savedBrandId) ??
        data.brands[0] ??
        null;

      set({
        isHydrated: true,
        isAuthenticated: true,
        hasSeenOnboarding: true,
        user: data.user,
        brands: data.brands,
        activeBrandId: activeBrand?.brandId ?? null,
        selectedAcademicYearId: pickDefaultAcademicYear(activeBrand),
      });
    } catch {
      await clearTeacherTokens();
      const seenRaw = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY);
      set({
        isHydrated: true,
        isAuthenticated: false,
        hasSeenOnboarding: seenRaw === "true",
        user: null,
        brands: [],
        activeBrandId: null,
        selectedAcademicYearId: null,
      });
    }
  },

  markOnboardingSeen: async () => {
    await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, "true");
    set({ hasSeenOnboarding: true });
  },

  applyAuthResponse: async (res: TeacherAuthResponse) => {
    await saveTeacherTokens(res.accessToken, res.refreshToken);
    await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, "true");

    const savedBrandId = await AsyncStorage.getItem(ACTIVE_BRAND_KEY);
    const activeBrand =
      res.brands.find((b) => b.brandId === savedBrandId) ??
      res.brands[0] ??
      null;

    if (activeBrand) {
      await AsyncStorage.setItem(ACTIVE_BRAND_KEY, activeBrand.brandId);
    }

    set({
      isAuthenticated: true,
      hasSeenOnboarding: true,
      user: res.user,
      brands: res.brands,
      activeBrandId: activeBrand?.brandId ?? null,
      selectedAcademicYearId: pickDefaultAcademicYear(activeBrand),
    });
  },

  switchBrand: async (brandId: string) => {
    const target = get().brands.find((b) => b.brandId === brandId);
    if (!target) return;
    await AsyncStorage.setItem(ACTIVE_BRAND_KEY, brandId);
    set({
      activeBrandId: brandId,
      selectedAcademicYearId: pickDefaultAcademicYear(target),
    });
  },

  refreshBootstrap: async () => {
    const data = await teacherApiFetch<{
      user: TeacherUserInfo;
      brands: TeacherBrandSummary[];
    }>("/api/teacher/v1/me");
    const curBrandId = get().activeBrandId;
    const activeBrand =
      data.brands.find((b) => b.brandId === curBrandId) ??
      data.brands[0] ??
      null;
    set({
      user: data.user,
      brands: data.brands,
      activeBrandId: activeBrand?.brandId ?? null,
    });
  },

  syncBrandTheme: (brand) => {
    const currentBrands = get().brands;
    let changed = false;
    const nextBrands = currentBrands.map((b) => {
      if (b.brandId !== brand.brandId) return b;
      if (
        b.primaryColor === brand.primaryColor &&
        b.logoUrl === brand.logoUrl &&
        b.name === brand.name &&
        b.code === brand.code
      ) {
        return b;
      }
      changed = true;
      return { ...b, ...brand };
    });
    if (changed) {
      set({ brands: nextBrands });
    }
  },

  setAcademicYearId: (yearId: string | null) => {
    set({ selectedAcademicYearId: yearId });
  },

  logout: async (expoPushToken?: string) => {
    try {
      const refreshToken = await getTeacherRefreshToken();
      await teacherApiFetch("/api/teacher/v1/auth/logout", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ refreshToken, expoPushToken }),
      });
    } catch {
      // ignore network failure
    }
    await clearTeacherTokens();
    await AsyncStorage.removeItem(ACTIVE_BRAND_KEY);
    set({
      isAuthenticated: false,
      user: null,
      brands: [],
      activeBrandId: null,
      selectedAcademicYearId: null,
    });
  },
}));
