export interface ParsedEntityInput {
  artist: string;
  title: string;
}

const ARTIST_TITLE_REGEX = /^([^\n]+?)\s+[-–—]\s+([^\n]+)$/;

export function parseArtistAndTitle(input: string): ParsedEntityInput | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const match = ARTIST_TITLE_REGEX.exec(trimmed);
  if (!match) return null;

  const artist = match[1].trim();
  const title = match[2].trim();
  if (!artist || !title) return null;

  return { artist, title };
}

export function isSingleCharEdit(prev: string, next: string): boolean {
  if (Math.abs(prev.length - next.length) > 1) return false;
  let start = 0;
  const minLen = Math.min(prev.length, next.length);
  while (start < minLen && prev[start] === next[start]) start += 1;

  let prevEnd = prev.length - 1;
  let nextEnd = next.length - 1;
  while (prevEnd >= start && nextEnd >= start && prev[prevEnd] === next[nextEnd]) {
    prevEnd -= 1;
    nextEnd -= 1;
  }
  return prevEnd - start < 1 && nextEnd - start < 1;
}
