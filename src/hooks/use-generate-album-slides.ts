import { useCallback, useEffect, useRef, useState } from 'react';

import { useSettings } from '@/context/settings-context';
import { resolveAlbumsOnAppleMusic } from '@/services/apple-music';
import { generateRandomAlbumTopic } from '@/services/openrouter';
import type { AlbumSlidesResult } from '@/types/album-slides';

export type GenerationStatus =
  | 'idle'
  | 'generating_topic'
  | 'fetching_covers'
  | 'success'
  | 'error';

export function useGenerateAlbumSlides() {
  const { settings } = useSettings();
  const [status, setStatus] = useState<GenerationStatus>('idle');
  const [result, setResult] = useState<AlbumSlidesResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recentTopicsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const generate = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setError(null);
    setStatus('generating_topic');

    try {
      const topic = await generateRandomAlbumTopic(
        {
          model: settings.openRouterModel,
          albumCount: settings.albumCount,
          topicPrompt: settings.topicPrompt,
          temperature: settings.temperature,
          excludeTopics: recentTopicsRef.current,
        },
        controller.signal
      );

      if (controller.signal.aborted) return;

      recentTopicsRef.current = [...recentTopicsRef.current.slice(-14), topic.title];

      // Show the generated topic and album list immediately while covers are loading.
      setResult({
        title: topic.title,
        shortDescription: topic.shortDescription,
        longDescription: topic.longDescription,
        hashtags: topic.hashtags,
        costUsd: topic.costUsd,
        albums: topic.albums.map((album) => ({
          ...album,
          artworkUrl: null,
        })),
      });
      setStatus('fetching_covers');

      const resolvedAlbums = await resolveAlbumsOnAppleMusic(
        topic.albums,
        {
          storefront: settings.appleMusicStorefront,
          artworkSize: settings.artworkSize,
        },
        controller.signal
      );

      if (controller.signal.aborted) return;

      setResult({
        title: topic.title,
        shortDescription: topic.shortDescription,
        longDescription: topic.longDescription,
        hashtags: topic.hashtags,
        costUsd: topic.costUsd,
        albums: resolvedAlbums,
      });
      setStatus('success');
    } catch (err) {
      if (controller.signal.aborted) return;

      const message =
        err instanceof Error ? err.message : 'Something went wrong while generating albums.';
      setError(message);
      setStatus('error');
    }
  }, [settings]);

  const isLoading = status === 'generating_topic' || status === 'fetching_covers';

  return {
    status,
    isLoading,
    result,
    error,
    generate,
  };
}
