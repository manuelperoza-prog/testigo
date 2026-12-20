import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ThemePreference } from '@/src/theme/tokens';
import type { Tables } from '@/src/types/database';

const isServer = Platform.OS === 'web' && typeof window === 'undefined';
const safeStorage = isServer
  ? {
      getItem: async () => null,
      setItem: async () => {},
      removeItem: async () => {},
    }
  : AsyncStorage;

type Profile = Tables<'profiles'>;

interface AppState {
  session: Session | null;
  profile: Profile | null;
  authInitialized: boolean;
  themePreference: ThemePreference;
  notificationModalOpen: boolean;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setAuthInitialized: (ready: boolean) => void;
  setThemePreference: (pref: ThemePreference) => void;
  setNotificationModalOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      session: null,
      profile: null,
      authInitialized: false,
      themePreference: 'dark',
      notificationModalOpen: false,
      setSession: (session) => set({ session }),
      setProfile: (profile) => set({ profile }),
      setAuthInitialized: (authInitialized) => set({ authInitialized }),
      setThemePreference: (themePreference) => set({ themePreference }),
      setNotificationModalOpen: (notificationModalOpen) => set({ notificationModalOpen }),
    }),
    {
      name: 'testigo-app-storage',
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        themePreference: state.themePreference,
      }),
    }
  )
);
