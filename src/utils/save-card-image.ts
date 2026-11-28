import { Asset, requestPermissionsAsync } from 'expo-media-library';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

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
  _filename: string,
  _backgroundColor?: string
): Promise<void> {
  if (!ref.current) {
    throw new Error('Album card is not ready to capture.');
  }

  const permission = await requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) {
    throw new Error('Photo library permission is required to save images.');
  }

  const uri = await captureRef(ref as unknown as Parameters<typeof captureRef>[0], {
    format: 'jpg',
    quality: 0.95,
    result: 'tmpfile',
  });

  await Asset.create(uri);
}
