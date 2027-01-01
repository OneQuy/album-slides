export type MusicEntityType = 'song' | 'album';

export type StoryContentKind = 'fact' | 'story' | 'meaning' | 'custom';

export interface MusicEntityQuery {
  type: MusicEntityType;
  title: string;
  artist?: string;
  releaseYear?: number;
}

export interface ResolvedMusicEntity {
  type: MusicEntityType;
  title: string;
  artist: string;
  albumName?: string;
  appleMusicId?: string;
  appleMusicTitle?: string;
  appleMusicArtist?: string;
  appleMusicReleaseYear?: number;
  genre?: string;
  artworkUrl: string | null;
  bgColor?: string;
  textColor1?: string;
  textColor2?: string;
  textColor3?: string;
  textColor4?: string;
  appleMusicUrl?: string;
  error?: string;
}

export interface GeneratedStoryResponse {
  title: string;
  artist: string;
  content: string;
  costUsd: number | null;
}

export interface GeneratedRandomStoryResponse {
  entityType: MusicEntityType;
  title: string;
  artist: string;
  releaseYear?: number;
  contentType: 'fact' | 'story';
  content: string;
  costUsd: number | null;
}

export interface StoryCardResult {
  entity: ResolvedMusicEntity;
  content: string;
  contentKind: StoryContentKind;
  source: 'ai' | 'custom';
  costUsd?: number | null;
}
