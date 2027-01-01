import { useCallback, useEffect, useRef, useState } from 'react';

import { useSettings } from '@/context/settings-context';
import { searchMusicEntityOnAppleMusic } from '@/services/apple-music';
import { generateEntityStory, generateRandomStory } from '@/services/openrouter';
import type { MusicEntityType, StoryCardResult } from '@/types/story';

export type StoryStatus = 'idle' | 'generating_ai' | 'fetching_artwork' | 'success' | 'error';

export type StoryAction = 'fact' | 'story' | 'meaning' | 'random' | 'custom';

function normalizeKeyPart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function makeEntityKey(type: MusicEntityType, title: string, artist: string): string {
  return `${type}::${normalizeKeyPart(title)}::${normalizeKeyPart(artist)}`;
}

export function useStoryGenerator() {
  const { settings } = useSettings();
  const [status, setStatus] = useState<StoryStatus>('idle');
  const [activeAction, setActiveAction] = useState<StoryAction | null>(null);
  const [result, setResult] = useState<StoryCardResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const recentRandomEntitiesRef = useRef<string[]>([]);
  const recentSnippetsByKeyRef = useRef<Map<string, string[]>>(new Map());

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const recordSnippet = useCallback((key: string, content: string) => {
    const existing = recentSnippetsByKeyRef.current.get(key) ?? [];
    recentSnippetsByKeyRef.current.set(key, [...existing.slice(-4), content]);
  }, []);

  const generateForEntity = useCallback(
    async ({
      entityType,
      title,
      artist,
      kind,
      wordCount,
    }: {
      entityType: MusicEntityType;
      title: string;
      artist: string;
      kind: 'fact' | 'story' | 'meaning';
      wordCount?: number;
    }) => {
      const trimmedTitle = title.trim();
      const trimmedArtist = artist.trim();
      const resolvedWordCount = wordCount ?? settings.storyWordCount;
      if (!trimmedTitle) {
        setError(`Please enter a ${entityType === 'song' ? 'song' : 'album'} name first.`);
        setStatus('error');
        setActiveAction(null);
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setError(null);
      setActiveAction(kind);
      setStatus('generating_ai');

      const snippetKey = makeEntityKey(entityType, trimmedTitle, trimmedArtist);
      const excludeSnippets = recentSnippetsByKeyRef.current.get(snippetKey) ?? [];

      try {
        if (trimmedArtist) {
          const [storyRes, entityRes] = await Promise.all([
            generateEntityStory(
              {
                entityType,
                title: trimmedTitle,
                artist: trimmedArtist,
                kind,
                wordCount: resolvedWordCount,
                model: settings.openRouterModel,
                temperature: settings.temperature,
                excludeSnippets,
              },
              controller.signal
            ),
            searchMusicEntityOnAppleMusic(
              {
                type: entityType,
                title: trimmedTitle,
                artist: trimmedArtist,
              },
              {
                storefront: settings.appleMusicStorefront,
                artworkSize: settings.artworkSize,
              },
              controller.signal
            ),
          ]);

          if (controller.signal.aborted) return;

          recordSnippet(snippetKey, storyRes.content);
          setResult({
            entity: entityRes,
            content: storyRes.content,
            contentKind: kind,
            source: 'ai',
            costUsd: storyRes.costUsd,
          });
          setStatus('success');
          setActiveAction(null);
          return;
        }

        const storyRes = await generateEntityStory(
          {
            entityType,
            title: trimmedTitle,
            kind,
            wordCount: resolvedWordCount,
            model: settings.openRouterModel,
            temperature: settings.temperature,
            excludeSnippets,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        recordSnippet(snippetKey, storyRes.content);

        setResult({
          entity: {
            type: entityType,
            title: storyRes.title,
            artist: storyRes.artist,
            artworkUrl: null,
          },
          content: storyRes.content,
          contentKind: kind,
          source: 'ai',
          costUsd: storyRes.costUsd,
        });
        setStatus('fetching_artwork');

        const entityRes = await searchMusicEntityOnAppleMusic(
          {
            type: entityType,
            title: storyRes.title,
            artist: storyRes.artist,
          },
          {
            storefront: settings.appleMusicStorefront,
            artworkSize: settings.artworkSize,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        setResult({
          entity: entityRes,
          content: storyRes.content,
          contentKind: kind,
          source: 'ai',
          costUsd: storyRes.costUsd,
        });
        setStatus('success');
        setActiveAction(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : `Failed to generate ${kind} for this ${entityType}.`;
        setError(message);
        setStatus('error');
        setActiveAction(null);
      }
    },
    [recordSnippet, settings]
  );

  const generateRandom = useCallback(
    async (wordCount?: number) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setError(null);
      setActiveAction('random');
      setStatus('generating_ai');

      const resolvedWordCount = wordCount ?? settings.storyWordCount;

      try {
        const randomRes = await generateRandomStory(
          {
            wordCount: resolvedWordCount,
            model: settings.openRouterModel,
            temperature: settings.temperature,
            excludeEntities: recentRandomEntitiesRef.current,
          },
          controller.signal
        );

      if (controller.signal.aborted) return;

      recentRandomEntitiesRef.current = [
        ...recentRandomEntitiesRef.current.slice(-14),
        `${randomRes.title} by ${randomRes.artist}`,
      ];

      setResult({
        entity: {
          type: randomRes.entityType,
          title: randomRes.title,
          artist: randomRes.artist,
          appleMusicReleaseYear: randomRes.releaseYear,
          artworkUrl: null,
        },
        content: randomRes.content,
        contentKind: randomRes.contentType,
        source: 'ai',
        costUsd: randomRes.costUsd,
      });
      setStatus('fetching_artwork');

      const entityRes = await searchMusicEntityOnAppleMusic(
        {
          type: randomRes.entityType,
          title: randomRes.title,
          artist: randomRes.artist,
          releaseYear: randomRes.releaseYear,
        },
        {
          storefront: settings.appleMusicStorefront,
          artworkSize: settings.artworkSize,
        },
        controller.signal
      );

      if (controller.signal.aborted) return;

      setResult({
        entity: entityRes,
        content: randomRes.content,
        contentKind: randomRes.contentType,
        source: 'ai',
        costUsd: randomRes.costUsd,
      });
      setStatus('success');
      setActiveAction(null);
    } catch (err) {
      if (controller.signal.aborted) return;
      const message =
        err instanceof Error ? err.message : 'Failed to generate a random music story.';
      setError(message);
      setStatus('error');
      setActiveAction(null);
    }
  }, [settings]);

  const applyCustomText = useCallback(
    async ({
      entityType,
      title,
      artist,
      customText,
    }: {
      entityType: MusicEntityType;
      title: string;
      artist: string;
      customText: string;
    }) => {
      const trimmedTitle = title.trim();
      const trimmedArtist = artist.trim();
      const trimmedText = customText.trim();

      if (!trimmedTitle) {
        setError(`Please enter a ${entityType === 'song' ? 'song' : 'album'} name first.`);
        setStatus('error');
        setActiveAction(null);
        return;
      }

      if (!trimmedText) {
        setError('Please enter or paste custom text first.');
        setStatus('error');
        setActiveAction(null);
        return;
      }

      abortControllerRef.current?.abort();
      setError(null);

      // Reuse already-fetched entity metadata & artwork when the entity matches.
      if (result?.entity?.artworkUrl && result.entity.type === entityType) {
        const inputTitleKey = normalizeKeyPart(trimmedTitle);
        const inputArtistKey = normalizeKeyPart(trimmedArtist);
        const matchesTitle =
          inputTitleKey === normalizeKeyPart(result.entity.title) ||
          (result.entity.appleMusicTitle
            ? inputTitleKey === normalizeKeyPart(result.entity.appleMusicTitle)
            : false);
        const matchesArtist =
          !inputArtistKey ||
          inputArtistKey === normalizeKeyPart(result.entity.artist) ||
          (result.entity.appleMusicArtist
            ? inputArtistKey === normalizeKeyPart(result.entity.appleMusicArtist)
            : false);

        if (matchesTitle && matchesArtist) {
          setResult({
            entity: result.entity,
            content: trimmedText,
            contentKind: 'custom',
            source: 'custom',
            costUsd: null,
          });
          setStatus('success');
          setActiveAction(null);
          return;
        }
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setActiveAction('custom');
      setStatus('fetching_artwork');
      setResult({
        entity: {
          type: entityType,
          title: trimmedTitle,
          artist: trimmedArtist,
          artworkUrl: null,
        },
        content: trimmedText,
        contentKind: 'custom',
        source: 'custom',
        costUsd: null,
      });

      try {
        const entityRes = await searchMusicEntityOnAppleMusic(
          {
            type: entityType,
            title: trimmedTitle,
            artist: trimmedArtist,
          },
          {
            storefront: settings.appleMusicStorefront,
            artworkSize: settings.artworkSize,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        setResult({
          entity: entityRes,
          content: trimmedText,
          contentKind: 'custom',
          source: 'custom',
          costUsd: null,
        });
        setStatus('success');
        setActiveAction(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : 'Failed to fetch artwork from Apple Music.';
        setError(message);
        setStatus('error');
        setActiveAction(null);
      }
    },
    [result, settings]
  );

  const clearError = useCallback(() => {
    setError(null);
    setStatus((prev) => (prev === 'error' ? (result ? 'success' : 'idle') : prev));
  }, [result]);

  const isLoading = status === 'generating_ai' || status === 'fetching_artwork';

  return {
    status,
    activeAction,
    isLoading,
    result,
    error,
    generateForEntity,
    generateRandom,
    applyCustomText,
    clearError,
  };
}
