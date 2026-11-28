import { toJpeg } from 'html-to-image';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

export type CardViewRef = RefObject<ComponentRef<typeof View> | null>;

export function buildCardFilename(index: number, title: string, artist: string): string {
  const prefix = String(index + 1).padStart(2, '0');
  const slug = `${title}-${artist}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return `${prefix}-${slug || 'album'}.jpg`;
}

export async function saveViewAsJpg(
  ref: CardViewRef,
  filename: string,
  backgroundColor = '#161617'
): Promise<void> {
  const node = ref.current as unknown as HTMLElement | null;
  if (!node) {
    throw new Error('Album card is not ready to capture.');
  }

  const dataUrl = await toJpeg(node, {
    quality: 0.95,
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor,
  });

  const link = document.createElement('a');
  link.download = filename.endsWith('.jpg') ? filename : `${filename}.jpg`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
