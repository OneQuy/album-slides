import type { GeneratedAlbum, ResolvedAlbum } from '@/types/album-slides';
import { DEFAULT_APPLE_MUSIC_STOREFRONT, DEFAULT_SETTINGS } from '@/types/settings';

const APPLE_MUSIC_API_BASE = 'https://api.music.apple.com/v1/catalog';

export interface AppleMusicSearchOptions {
  storefront?: string;
  artworkSize?: number;
}

interface AppleMusicArtworkResource {
  url: string;
  width?: number;
  height?: number;
  bgColor?: string;
  textColor1?: string;
  textColor2?: string;
  textColor3?: string;
  textColor4?: string;
}

interface AppleMusicAlbumResource {
  id: string;
  type: 'albums';
  attributes?: {
    name?: string;
    artistName?: string;
    releaseDate?: string;
    genreNames?: string[];
    audioTraits?: string[];
    url?: string;
    artwork?: AppleMusicArtworkResource;
  };
}

interface AppleMusicSearchResponse {
  results?: {
    albums?: {
      data?: AppleMusicAlbumResource[];
    };
  };
}

class AppleMusicAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppleMusicAuthError';
  }
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatHexColor(hex?: string): string | undefined {
  if (!hex) return undefined;
  const trimmed = hex.trim();
  if (!trimmed) return undefined;
  return trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
}

function formatArtworkUrl(
  artwork: AppleMusicArtworkResource | undefined,
  targetSize: number
): string | null {
  if (!artwork?.url) {
    return null;
  }
  const width = artwork.width ? Math.min(targetSize, artwork.width) : targetSize;
  const height = artwork.height ? Math.min(targetSize, artwork.height) : targetSize;

  return artwork.url.replace('{w}', String(width)).replace('{h}', String(height));
}

function scoreCandidate(candidate: AppleMusicAlbumResource, target: GeneratedAlbum): number {
  const attrs = candidate.attributes;
  if (!attrs) return -1;

  let score = 0;
  const targetTitle = normalizeText(target.title);
  const targetArtist = normalizeText(target.mainArtist);
  const candidateTitle = normalizeText(attrs.name ?? '');
  const candidateArtist = normalizeText(attrs.artistName ?? '');

  if (candidateTitle === targetTitle) {
    score += 50;
  } else if (candidateTitle.includes(targetTitle) || targetTitle.includes(candidateTitle)) {
    score += 25;
  }

  if (candidateArtist === targetArtist) {
    score += 40;
  } else if (candidateArtist.includes(targetArtist) || targetArtist.includes(candidateArtist)) {
    score += 20;
  }

  if (attrs.releaseDate) {
    const candidateYear = Number.parseInt(attrs.releaseDate.slice(0, 4), 10);
    if (candidateYear === target.releaseYear) {
      score += 15;
    } else if (Math.abs(candidateYear - target.releaseYear) <= 1) {
      score += 8;
    }
  }

  if (attrs.artwork?.url) {
    score += 5;
  }

  return score;
}

function pickBestMatch(
  candidates: AppleMusicAlbumResource[],
  target: GeneratedAlbum
): AppleMusicAlbumResource | undefined {
  if (candidates.length === 0) return undefined;

  let best = candidates[0];
  let bestScore = scoreCandidate(best, target);

  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const score = scoreCandidate(candidate, target);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  return best;
}

export async function searchAlbumOnAppleMusic(
  album: GeneratedAlbum,
  options: AppleMusicSearchOptions = {},
  signal?: AbortSignal
): Promise<ResolvedAlbum> {
  const token = process.env.EXPO_PUBLIC_APPLE_MUSIC_TOKEN?.trim();
  if (!token) {
    throw new AppleMusicAuthError(
      'Missing EXPO_PUBLIC_APPLE_MUSIC_TOKEN. Add your Apple Music developer JWT to .env.local and restart Expo.'
    );
  }

  const storefront = options.storefront?.trim().toLowerCase() || DEFAULT_APPLE_MUSIC_STOREFRONT;
  const artworkSize = Math.min(
    3000,
    Math.max(200, Math.round(options.artworkSize ?? DEFAULT_SETTINGS.artworkSize))
  );
  const term = `${album.title} ${album.mainArtist}`;
  const params = new URLSearchParams({
    term,
    types: 'albums',
    limit: '5',
  });

  const url = `${APPLE_MUSIC_API_BASE}/${encodeURIComponent(storefront)}/search?${params.toString()}`;

  const response = await fetch(url, {
    method: 'GET',
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new AppleMusicAuthError(
      `Apple Music API authentication failed (${response.status}). Check that EXPO_PUBLIC_APPLE_MUSIC_TOKEN is a valid, non-expired developer token.`
    );
  }

  if (!response.ok) {
    return {
      ...album,
      artworkUrl: null,
      error: `Apple Music search failed (${response.status})`,
    };
  }

  const data = (await response.json()) as AppleMusicSearchResponse;
  const candidates = data.results?.albums?.data ?? [];
  const bestMatch = pickBestMatch(candidates, album);

  if (!bestMatch?.attributes) {
    return {
      ...album,
      artworkUrl: null,
      error: 'Album not found on Apple Music',
    };
  }

  const primaryGenre =
    bestMatch.attributes.genreNames?.find((g) => g.toLowerCase() !== 'music') ??
    bestMatch.attributes.genreNames?.[0];

  const parsedYear = bestMatch.attributes.releaseDate
    ? Number.parseInt(bestMatch.attributes.releaseDate.slice(0, 4), 10)
    : Number.NaN;

  const audioTraits = bestMatch.attributes.audioTraits;
  const isLossless =
    !audioTraits ||
    audioTraits.some((trait) => trait.toLowerCase().includes('lossless'));

  return {
    ...album,
    appleMusicId: bestMatch.id,
    appleMusicTitle: bestMatch.attributes.name,
    appleMusicArtist: bestMatch.attributes.artistName,
    appleMusicReleaseYear: Number.isFinite(parsedYear) ? parsedYear : undefined,
    genre: primaryGenre,
    isLossless,
    artworkUrl: formatArtworkUrl(bestMatch.attributes.artwork, artworkSize),
    bgColor: formatHexColor(bestMatch.attributes.artwork?.bgColor),
    textColor1: formatHexColor(bestMatch.attributes.artwork?.textColor1),
    textColor2: formatHexColor(bestMatch.attributes.artwork?.textColor2),
    textColor3: formatHexColor(bestMatch.attributes.artwork?.textColor3),
    textColor4: formatHexColor(bestMatch.attributes.artwork?.textColor4),
    appleMusicUrl: bestMatch.attributes.url,
  };
}

export async function resolveAlbumsOnAppleMusic(
  albums: GeneratedAlbum[],
  options: AppleMusicSearchOptions = {},
  signal?: AbortSignal
): Promise<ResolvedAlbum[]> {
  return Promise.all(albums.map((album) => searchAlbumOnAppleMusic(album, options, signal)));
}
