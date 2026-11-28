export interface GeneratedAlbum {
  title: string;
  mainArtist: string;
  releaseYear: number;
}

export interface GeneratedTopicResponse {
  title: string;
  shortDescription: string;
  longDescription: string;
  hashtags: string;
  albums: GeneratedAlbum[];
  costUsd?: number | null;
}

export interface ResolvedAlbum extends GeneratedAlbum {
  appleMusicId?: string;
  appleMusicTitle?: string;
  appleMusicArtist?: string;
  appleMusicReleaseYear?: number;
  genre?: string;
  isLossless?: boolean;
  artworkUrl: string | null;
  bgColor?: string;
  textColor1?: string;
  textColor2?: string;
  textColor3?: string;
  textColor4?: string;
  appleMusicUrl?: string;
  error?: string;
}

export interface AlbumSlidesResult {
  title: string;
  shortDescription: string;
  longDescription: string;
  hashtags: string;
  albums: ResolvedAlbum[];
  costUsd?: number | null;
}
