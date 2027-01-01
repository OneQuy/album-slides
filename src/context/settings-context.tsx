import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  DEFAULT_SETTINGS,
  DEFAULT_STORY_WORD_COUNT,
  DEFAULT_STORY_WORD_COUNT_PRESETS,
  MAX_ALBUM_COUNT,
  MAX_BANNER_FONT_SIZE,
  MAX_STORY_WORD_COUNT,
  MIN_ALBUM_COUNT,
  MIN_BANNER_FONT_SIZE,
  MIN_STORY_WORD_COUNT,
  type AppSettings,
} from '@/types/settings';

const STORAGE_KEY = 'album-slides:settings:v1';

interface SettingsContextValue {
  settings: AppSettings;
  isLoaded: boolean;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function sanitizeSettings(raw: Partial<AppSettings>): AppSettings {
  const albumCount = Number.isFinite(raw.albumCount)
    ? Math.min(MAX_ALBUM_COUNT, Math.max(MIN_ALBUM_COUNT, Math.round(raw.albumCount!)))
    : DEFAULT_SETTINGS.albumCount;

  const temperature = Number.isFinite(raw.temperature)
    ? Math.min(2, Math.max(0, Math.round(raw.temperature! * 100) / 100))
    : DEFAULT_SETTINGS.temperature;

  const artworkSize = Number.isFinite(raw.artworkSize)
    ? Math.min(3000, Math.max(200, Math.round(raw.artworkSize!)))
    : DEFAULT_SETTINGS.artworkSize;

  const webColumns = Number.isFinite(raw.webColumns)
    ? Math.min(4, Math.max(1, Math.round(raw.webColumns!)))
    : DEFAULT_SETTINGS.webColumns;

  const mobileColumns = Number.isFinite(raw.mobileColumns)
    ? Math.min(3, Math.max(1, Math.round(raw.mobileColumns!)))
    : DEFAULT_SETTINGS.mobileColumns;

  const bannerFontSize = Number.isFinite(raw.bannerFontSize)
    ? Math.min(MAX_BANNER_FONT_SIZE, Math.max(MIN_BANNER_FONT_SIZE, Math.round(raw.bannerFontSize!)))
    : DEFAULT_SETTINGS.bannerFontSize;

  const parsedWordCountPresets = Array.isArray(raw.storyWordCountPresets)
    ? Array.from(
        new Set(
          raw.storyWordCountPresets
            .filter((item): item is number => typeof item === 'number' && Number.isFinite(item))
            .map((item) =>
              Math.min(MAX_STORY_WORD_COUNT, Math.max(MIN_STORY_WORD_COUNT, Math.round(item)))
            )
        )
      ).sort((a, b) => a - b)
    : [];
  const storyWordCountPresets =
    parsedWordCountPresets.length > 0 ? parsedWordCountPresets : DEFAULT_STORY_WORD_COUNT_PRESETS;

  const storyWordCount =
    typeof raw.storyWordCount === 'number' && Number.isFinite(raw.storyWordCount)
      ? Math.min(
          MAX_STORY_WORD_COUNT,
          Math.max(MIN_STORY_WORD_COUNT, Math.round(raw.storyWordCount))
        )
      : (storyWordCountPresets[0] ?? DEFAULT_STORY_WORD_COUNT);

  return {
    openRouterModel:
      typeof raw.openRouterModel === 'string'
        ? raw.openRouterModel
        : DEFAULT_SETTINGS.openRouterModel,
    modelPresets: Array.isArray(raw.modelPresets)
      ? Array.from(
          new Set(
            raw.modelPresets
              .filter((item): item is string => typeof item === 'string')
              .map((item) => item.trim())
              .filter(Boolean)
          )
        )
      : DEFAULT_SETTINGS.modelPresets,
    albumCount,
    topicPrompt:
      typeof raw.topicPrompt === 'string' ? raw.topicPrompt : DEFAULT_SETTINGS.topicPrompt,
    temperature,
    appleMusicStorefront:
      typeof raw.appleMusicStorefront === 'string'
        ? raw.appleMusicStorefront
        : DEFAULT_SETTINGS.appleMusicStorefront,
    artworkSize,
    cardAspectRatio:
      typeof raw.cardAspectRatio === 'string'
        ? raw.cardAspectRatio
        : DEFAULT_SETTINGS.cardAspectRatio,
    useArtworkColors:
      typeof raw.useArtworkColors === 'boolean'
        ? raw.useArtworkColors
        : DEFAULT_SETTINGS.useArtworkColors,
    webColumns,
    mobileColumns,
    bannerBrandText:
      typeof raw.bannerBrandText === 'string'
        ? raw.bannerBrandText
        : DEFAULT_SETTINGS.bannerBrandText,
    bannerSloganText:
      typeof raw.bannerSloganText === 'string'
        ? raw.bannerSloganText
        : DEFAULT_SETTINGS.bannerSloganText,
    bannerBgColor:
      typeof raw.bannerBgColor === 'string' ? raw.bannerBgColor : DEFAULT_SETTINGS.bannerBgColor,
    bannerBrandColor:
      typeof raw.bannerBrandColor === 'string'
        ? raw.bannerBrandColor
        : DEFAULT_SETTINGS.bannerBrandColor,
    bannerSloganColor:
      typeof raw.bannerSloganColor === 'string'
        ? raw.bannerSloganColor
        : DEFAULT_SETTINGS.bannerSloganColor,
    bannerFontSize,
    storyWordCountPresets,
    storyWordCount,
  };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadSettings() {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored && mounted) {
          const parsed = JSON.parse(stored) as Partial<AppSettings>;
          setSettings(sanitizeSettings(parsed));
        }
      } catch {
        // Ignore storage read errors and fall back to defaults.
      } finally {
        if (mounted) {
          setIsLoaded(true);
        }
      }
    }

    loadSettings();

    return () => {
      mounted = false;
    };
  }, []);

  const persist = useCallback((next: AppSettings) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {
      // Ignore storage write errors.
    });
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = sanitizeSettings({ ...prev, ...partial });
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    persist(DEFAULT_SETTINGS);
  }, [persist]);

  return (
    <SettingsContext.Provider value={{ settings, isLoaded, updateSettings, resetSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider.');
  }
  return ctx;
}
