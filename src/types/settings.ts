export const DEFAULT_MODEL_PRESETS: string[] = [
  'openai/gpt-4o-mini',
  'openai/gpt-4.1-mini',
  'anthropic/claude-3.5-haiku',
  'google/gemini-2.5-flash',
];

export interface AppSettings {
  openRouterModel: string;
  modelPresets: string[];
  albumCount: number;
  topicPrompt: string;
  temperature: number;
  appleMusicStorefront: string;
  artworkSize: number;
  cardAspectRatio: string;
  useArtworkColors: boolean;
  webColumns: number;
  mobileColumns: number;
  bannerBrandText: string;
  bannerSloganText: string;
  bannerBgColor: string;
  bannerBrandColor: string;
  bannerSloganColor: string;
  bannerFontSize: number;
  storyWordCountPresets: number[];
  storyWordCount: number;
}

export const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function resolveHexColor(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim() ?? '';
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return HEX_COLOR_REGEX.test(withHash) ? withHash : fallback;
}

export const MIN_ALBUM_COUNT = 1;
export const MAX_ALBUM_COUNT = 10;

export const MIN_STORY_WORD_COUNT = 10;
export const MAX_STORY_WORD_COUNT = 1000;
export const DEFAULT_STORY_WORD_COUNT_PRESETS: number[] = [30, 50, 80, 100, 200];
export const DEFAULT_STORY_WORD_COUNT = 50;

export const DEFAULT_OPENROUTER_MODEL =
  process.env.EXPO_PUBLIC_OPENROUTER_MODEL?.trim() || 'openai/gpt-4o-mini';

export const DEFAULT_APPLE_MUSIC_STOREFRONT =
  process.env.EXPO_PUBLIC_APPLE_MUSIC_STOREFRONT?.trim() || 'us';

export const DEFAULT_TOPIC_PROMPT = `You are an excellent music curator creating viral TikTok photo carousel slides about awesome albums.
Return ONLY valid JSON matching the exact schema requested.
Rules:
- Pick a specific random vibe, mood, aesthetic, era, or listening scenario.
- Choose {{albumCount}} real, well-known or critically acclaimed studio albums that are available on Apple Music and fit the topic closely.
- Vary genres and eras naturally across albums (soul, indie, hip-hop, jazz, R&B, rock, folk, funk, electronic, pop, etc.) and use a different artist for each album whenever possible.
- "title": short catchy TikTok title starting with "Albums for...", exept the first char lowercase the rest, max 7 words.
- "shortDescription": starts with "Here are {{albumCount}} albums that...", min 10 words,max 20 words.
- "longDescription": starts with "Here are {{albumCount}} albums that...", 2-3 vivid sentences describing the topic, why these records fit and which scenario/action those albums fit into.
- "hashtags": a single string of space-separated lowercase hashtags for the artists of those albums (no spaces inside each hashtag, e.g. "#frankocean #tameimpala #chromatics").
- "albums": array of exactly {{albumCount}} objects with "title", "mainArtist", and numeric "releaseYear".`;

export const DEFAULT_SETTINGS: AppSettings = {
  openRouterModel: DEFAULT_OPENROUTER_MODEL,
  modelPresets: DEFAULT_MODEL_PRESETS,
  albumCount: 5,
  topicPrompt: DEFAULT_TOPIC_PROMPT,
  temperature: 1,
  appleMusicStorefront: DEFAULT_APPLE_MUSIC_STOREFRONT,
  artworkSize: 1000,
  cardAspectRatio: '4/5',
  useArtworkColors: true,
  webColumns: 2,
  mobileColumns: 1,
  bannerBrandText: 'elebean.com',
  bannerSloganText: 'an Apple Music stats app',
  bannerBgColor: '#000000',
  bannerBrandColor: '#FFD700',
  bannerSloganColor: '#FFFFFF',
  bannerFontSize: 12,
  storyWordCountPresets: DEFAULT_STORY_WORD_COUNT_PRESETS,
  storyWordCount: DEFAULT_STORY_WORD_COUNT,
};

export const MIN_BANNER_FONT_SIZE = 8;
export const MAX_BANNER_FONT_SIZE = 40;
export const BANNER_FONT_SIZE_PRESETS = [10, 12, 14, 16, 20, 24] as const;

export const BANNER_COLOR_PRESETS = [
  '#000000',
  '#FFFFFF',
  '#FFD700',
  '#FA2D48',
  '#FF6B9D',
  '#30A46C',
  '#3B82F6',
] as const;

export const WEB_COLUMNS_PRESETS = [1, 2, 3, 4] as const;
export const MOBILE_COLUMNS_PRESETS = [1, 2, 3] as const;

export const CARD_RATIO_PRESETS = [
  { label: '4:5', value: '4/5' },
  { label: '3:4', value: '3/4' },
  { label: '9:16', value: '9/16' },
  { label: '1:1', value: '1/1' },
] as const;

export function parseCardAspectRatio(value: string): number {
  const parts = value
    .trim()
    .split(/[/:]/)
    .map((p) => Number.parseFloat(p.trim()));

  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[0] > 0 && parts[1] > 0) {
    const ratio = parts[0] / parts[1];
    return Math.min(2, Math.max(0.4, ratio));
  }

  return 4 / 5;
}

export const ALBUM_COUNT_PRESETS = [3, 5, 7, 10] as const;

export const TEMPERATURE_PRESETS = [
  { label: 'Focused (0.3)', value: 0.3 },
  { label: 'Balanced (0.7)', value: 0.7 },
  { label: 'Creative (1.0)', value: 1 },
  { label: 'Wild (1.3)', value: 1.3 },
] as const;

export const STOREFRONT_PRESETS = ['us', 'gb', 'jp', 'vn', 'ca', 'au'] as const;

export const ARTWORK_SIZE_PRESETS = [600, 1000, 1500, 3000] as const;
