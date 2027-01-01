import type { GeneratedAlbum, GeneratedTopicResponse } from '@/types/album-slides';
import type {
  GeneratedRandomStoryResponse,
  GeneratedStoryResponse,
  MusicEntityType,
} from '@/types/story';
import {
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_SETTINGS,
  DEFAULT_STORY_WORD_COUNT,
  DEFAULT_TOPIC_PROMPT,
  MAX_ALBUM_COUNT,
  MAX_STORY_WORD_COUNT,
  MIN_ALBUM_COUNT,
  MIN_STORY_WORD_COUNT,
} from '@/types/settings';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export interface GenerateTopicOptions {
  model?: string;
  albumCount?: number;
  topicPrompt?: string;
  temperature?: number;
  excludeTopics?: string[];
}

function createTopicJsonSchema(albumCount: number) {
  return {
    name: 'album_slides_topic',
    strict: true,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'shortDescription', 'longDescription', 'hashtags', 'albums'],
      properties: {
        title: {
          type: 'string',
          description: 'Short title starting with "Albums for...", max 7 words, for TikTok title',
        },
        shortDescription: {
          type: 'string',
          description: `Short description starting with "Here are ${albumCount} albums that...", max 20 words`,
        },
        longDescription: {
          type: 'string',
          description: `Longer description starting with "Here are ${albumCount} albums that..."`,
        },
        hashtags: {
          type: 'string',
          description: 'Space-separated lowercase hashtags of the artists of the albums',
        },
        albums: {
          type: 'array',
          minItems: albumCount,
          maxItems: albumCount,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['title', 'mainArtist', 'releaseYear'],
            properties: {
              title: { type: 'string' },
              mainArtist: { type: 'string' },
              releaseYear: { type: 'integer' },
            },
          },
        },
      },
    },
  } as const;
}

function renderTopicPrompt(template: string, albumCount: number): string {
  const source = template.trim() || DEFAULT_TOPIC_PROMPT;
  return source.replaceAll('{{albumCount}}', String(albumCount));
}

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function buildFallbackHashtags(albums: GeneratedAlbum[]): string {
  const tags = new Set<string>();
  for (const album of albums) {
    const cleaned = album.mainArtist
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
    if (cleaned) {
      tags.add(`#${cleaned}`);
    }
  }
  return Array.from(tags).join(' ');
}

function validateTopicResponse(
  data: unknown,
  albumCount: number,
  costUsd: number | null
): GeneratedTopicResponse {
  if (!data || typeof data !== 'object') {
    throw new Error('OpenRouter returned an invalid response format.');
  }

  const record = data as Record<string, unknown>;
  const { title, shortDescription, longDescription, hashtags, albums } = record;

  if (
    typeof title !== 'string' ||
    typeof shortDescription !== 'string' ||
    typeof longDescription !== 'string' ||
    !Array.isArray(albums) ||
    albums.length === 0
  ) {
    throw new Error('OpenRouter JSON is missing required fields.');
  }

  const parsedAlbums: GeneratedAlbum[] = albums.slice(0, albumCount).map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Album at index ${index} is invalid.`);
    }
    const albumRecord = item as Record<string, unknown>;
    const albumTitle = typeof albumRecord.title === 'string' ? albumRecord.title.trim() : '';
    const mainArtist =
      typeof albumRecord.mainArtist === 'string' ? albumRecord.mainArtist.trim() : '';
    const releaseYear = Number(albumRecord.releaseYear);

    if (!albumTitle || !mainArtist || !Number.isFinite(releaseYear)) {
      throw new Error(`Album at index ${index} is missing title, mainArtist, or releaseYear.`);
    }

    return {
      title: albumTitle,
      mainArtist,
      releaseYear: Math.trunc(releaseYear),
    };
  });

  const resolvedHashtags =
    typeof hashtags === 'string' && hashtags.trim().length > 0
      ? hashtags.trim()
      : buildFallbackHashtags(parsedAlbums);

  return {
    title: title.trim(),
    shortDescription: shortDescription.trim(),
    longDescription: longDescription.trim(),
    hashtags: resolvedHashtags,
    albums: parsedAlbums,
    costUsd,
  };
}

export async function generateRandomAlbumTopic(
  options: GenerateTopicOptions = {},
  signal?: AbortSignal
): Promise<GeneratedTopicResponse> {
  const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Missing EXPO_PUBLIC_OPENROUTER_API_KEY. Add it to your .env.local file and restart Expo.'
    );
  }

  const albumCount = Math.min(
    MAX_ALBUM_COUNT,
    Math.max(MIN_ALBUM_COUNT, Math.round(options.albumCount ?? DEFAULT_SETTINGS.albumCount))
  );
  const model = options.model?.trim() || DEFAULT_OPENROUTER_MODEL;
  const temperature = Number.isFinite(options.temperature)
    ? Math.min(2, Math.max(0, options.temperature!))
    : DEFAULT_SETTINGS.temperature;
  const systemPrompt = renderTopicPrompt(
    options.topicPrompt ?? DEFAULT_TOPIC_PROMPT,
    albumCount
  );
  const excludeList = options.excludeTopics?.filter(Boolean).slice(-15) ?? [];
  const exclusionNote =
    excludeList.length > 0
      ? ` Do NOT repeat or closely resemble any of these previous topics: ${excludeList.map((t) => `"${t}"`).join(', ')}.`
      : '';

  const userMessage = `Generate a music topic with ${albumCount} ${albumCount === 1 ? 'album' : 'albums'} following the instructions.${exclusionNote} Return only the JSON object.`;

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-Title': 'Album Slides',
    },
    body: JSON.stringify({
      model,
      temperature,
      usage: {
        include: true,
      },
      response_format: {
        type: 'json_schema',
        json_schema: createTopicJsonSchema(albumCount),
      },
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userMessage,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `OpenRouter request failed (${response.status}): ${errorText || response.statusText}`
    );
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
    usage?: { cost?: number };
    error?: { message?: string };
  };

  if (payload.error?.message) {
    throw new Error(`OpenRouter error: ${payload.error.message}`);
  }

  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenRouter returned an empty response.');
  }

  const costUsd =
    typeof payload.usage?.cost === 'number' && Number.isFinite(payload.usage.cost)
      ? payload.usage.cost
      : null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonString(content));
  } catch {
    throw new Error('Failed to parse JSON from OpenRouter response.');
  }

  return validateTopicResponse(parsed, albumCount, costUsd);
}

export interface GenerateEntityStoryOptions {
  entityType: MusicEntityType;
  title: string;
  artist?: string;
  kind: 'fact' | 'story' | 'meaning';
  wordCount?: number;
  model?: string;
  temperature?: number;
  excludeSnippets?: string[];
}

export interface GenerateRandomStoryOptions {
  wordCount?: number;
  model?: string;
  temperature?: number;
  excludeEntities?: string[];
}

function resolveWordCountRange(wordCount?: number): {
  targetWords: number;
  minWords: number;
  maxWords: number;
} {
  const targetWords =
    typeof wordCount === 'number' && Number.isFinite(wordCount)
      ? Math.min(MAX_STORY_WORD_COUNT, Math.max(MIN_STORY_WORD_COUNT, Math.round(wordCount)))
      : DEFAULT_STORY_WORD_COUNT;
  const minWords = Math.max(MIN_STORY_WORD_COUNT, Math.round(targetWords * 0.85));
  const maxWords = Math.round(targetWords * 1.15);
  return { targetWords, minWords, maxWords };
}

const ENTITY_STORY_JSON_SCHEMA = {
  name: 'music_entity_story',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'artist', 'content'],
    properties: {
      title: {
        type: 'string',
        description: 'Canonical song or album title matching Apple Music',
      },
      artist: {
        type: 'string',
        description: 'Canonical primary artist name matching Apple Music',
      },
      content: {
        type: 'string',
        description: 'Plain prose fact or story with no markdown, bullets, or headings',
      },
    },
  },
} as const;

const RANDOM_STORY_JSON_SCHEMA = {
  name: 'random_music_story',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['entityType', 'title', 'artist', 'releaseYear', 'contentType', 'content'],
    properties: {
      entityType: {
        type: 'string',
        enum: ['song', 'album'],
      },
      title: {
        type: 'string',
        description: 'Canonical song or album title available on Apple Music',
      },
      artist: {
        type: 'string',
        description: 'Canonical primary artist name matching Apple Music',
      },
      releaseYear: {
        type: 'integer',
        description: 'Original release year of the song or album',
      },
      contentType: {
        type: 'string',
        enum: ['fact', 'story'],
      },
      content: {
        type: 'string',
        description: 'Plain prose fact or story with no markdown, bullets, or headings',
      },
    },
  },
} as const;

async function callOpenRouterJson(
  {
    model,
    temperature,
    jsonSchema,
    systemPrompt,
    userMessage,
  }: {
    model?: string;
    temperature?: number;
    jsonSchema: Record<string, unknown>;
    systemPrompt: string;
    userMessage: string;
  },
  signal?: AbortSignal
): Promise<{ parsed: unknown; costUsd: number | null }> {
  const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Missing EXPO_PUBLIC_OPENROUTER_API_KEY. Add it to your .env.local file and restart Expo.'
    );
  }

  const resolvedModel = model?.trim() || DEFAULT_OPENROUTER_MODEL;
  const resolvedTemperature = Number.isFinite(temperature)
    ? Math.min(2, Math.max(0, temperature!))
    : DEFAULT_SETTINGS.temperature;

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-Title': 'Album Slides',
    },
    body: JSON.stringify({
      model: resolvedModel,
      temperature: resolvedTemperature,
      usage: {
        include: true,
      },
      response_format: {
        type: 'json_schema',
        json_schema: jsonSchema,
      },
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userMessage,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `OpenRouter request failed (${response.status}): ${errorText || response.statusText}`
    );
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
    usage?: { cost?: number };
    error?: { message?: string };
  };

  if (payload.error?.message) {
    throw new Error(`OpenRouter error: ${payload.error.message}`);
  }

  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenRouter returned an empty response.');
  }

  const costUsd =
    typeof payload.usage?.cost === 'number' && Number.isFinite(payload.usage.cost)
      ? payload.usage.cost
      : null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonString(content));
  } catch {
    throw new Error('Failed to parse JSON from OpenRouter response.');
  }

  return { parsed, costUsd };
}

export async function generateEntityStory(
  options: GenerateEntityStoryOptions,
  signal?: AbortSignal
): Promise<GeneratedStoryResponse> {
  const { entityType, title, artist, kind, wordCount, model, temperature, excludeSnippets } = options;
  const trimmedTitle = title.trim();
  const trimmedArtist = artist?.trim() ?? '';
  const { targetWords, minWords, maxWords } = resolveWordCountRange(wordCount);

  const systemPrompt =
    kind === 'fact'
      ? `You are a music historian writing punchy, shareable social-media cards.
Return ONLY valid JSON matching the requested schema.
Rules:
- Write one surprising, verifiable, engaging music fact about the specified ${entityType}.
- Target approximately ${targetWords} words (strictly between ${minWords} and ${maxWords} words).
- Plain prose only — no markdown, no bullets, no headings, no emojis, no quotes wrapping the whole paragraph.
- Return the canonical "title" and primary "artist" names suitable for Apple Music search.`
      : kind === 'meaning'
        ? `You are a music critic and lyric analyst writing insightful, shareable social-media cards.
Return ONLY valid JSON matching the requested schema.
Rules:
- Explain the deeper meaning, core themes, symbolism, or message of the specified ${entityType}.
- Target approximately ${targetWords} words (strictly between ${minWords} and ${maxWords} words).
- Plain prose only — no markdown, no bullets, no headings, no emojis, no quotes wrapping the whole paragraph.
- Return the canonical "title" and primary "artist" names suitable for Apple Music search.`
        : `You are a music storyteller writing captivating social-media cards.
Return ONLY valid JSON matching the requested schema.
Rules:
- Tell a compelling, true behind-the-scenes story about the creation, recording, inspiration, or cultural impact of the specified ${entityType}.
- Target approximately ${targetWords} words (strictly between ${minWords} and ${maxWords} words).
- Plain prose only — no markdown, no bullets, no headings, no emojis, no quotes wrapping the whole paragraph.
- Return the canonical "title" and primary "artist" names suitable for Apple Music search.`;

  const exclusions = (excludeSnippets ?? [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(-5);
  const exclusionNote =
    exclusions.length > 0
      ? ` Tell a completely different ${kind} and do not repeat these previous ones: ${exclusions.map((s) => `"${s.slice(0, 100)}"`).join('; ')}.`
      : '';

  const targetDescription = trimmedArtist
    ? `${entityType} "${trimmedTitle}" by "${trimmedArtist}"`
    : `${entityType} "${trimmedTitle}"`;

  const userMessage =
    kind === 'meaning'
      ? `Explain the meaning behind the ${targetDescription} in about ${targetWords} words.${exclusionNote} Return only the JSON object.`
      : `Write a ${kind} about the ${targetDescription} in about ${targetWords} words.${exclusionNote} Return only the JSON object.`;

  const { parsed, costUsd } = await callOpenRouterJson(
    {
      model,
      temperature,
      jsonSchema: ENTITY_STORY_JSON_SCHEMA,
      systemPrompt,
      userMessage,
    },
    signal
  );

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('OpenRouter returned an invalid response format.');
  }

  const record = parsed as Record<string, unknown>;
  const resolvedTitle = typeof record.title === 'string' ? record.title.trim() : '';
  const resolvedArtist = typeof record.artist === 'string' ? record.artist.trim() : '';
  const content = typeof record.content === 'string' ? record.content.trim() : '';

  if (!content) {
    throw new Error('OpenRouter response is missing story content.');
  }

  return {
    title: resolvedTitle || trimmedTitle,
    artist: resolvedArtist || trimmedArtist,
    content,
    costUsd,
  };
}

export async function generateRandomStory(
  options: GenerateRandomStoryOptions = {},
  signal?: AbortSignal
): Promise<GeneratedRandomStoryResponse> {
  const { wordCount, model, temperature, excludeEntities } = options;
  const { targetWords, minWords, maxWords } = resolveWordCountRange(wordCount);

  const systemPrompt = `You are a passionate music curator and storyteller creating viral social-media music cards.
Return ONLY valid JSON matching the requested schema.
Rules:
- Randomly pick one real, well-known or critically acclaimed song OR album that is available on Apple Music.
- Vary genres (rock, hip-hop, jazz, R&B, soul, pop, indie, electronic, folk, funk, classical, etc.) and eras naturally.
- Randomly choose between "song" or "album" for "entityType", and between "fact" or "story" for "contentType".
- Target approximately ${targetWords} words (strictly between ${minWords} and ${maxWords} words).
- Plain prose only — no markdown, no bullets, no headings, no emojis, no quotes wrapping the whole paragraph.
- Return canonical "title" and primary "artist" names matching Apple Music, plus the numeric original "releaseYear".`;

  const exclusions = (excludeEntities ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(-15);
  const exclusionNote =
    exclusions.length > 0
      ? ` Do NOT pick any of these recent items: ${exclusions.map((item) => `"${item}"`).join(', ')}.`
      : '';

  const userMessage = `Pick a random song or album and write an interesting fact or story about it in about ${targetWords} words.${exclusionNote} Return only the JSON object.`;

  const { parsed, costUsd } = await callOpenRouterJson(
    {
      model,
      temperature,
      jsonSchema: RANDOM_STORY_JSON_SCHEMA,
      systemPrompt,
      userMessage,
    },
    signal
  );

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('OpenRouter returned an invalid response format.');
  }

  const record = parsed as Record<string, unknown>;
  const entityType: MusicEntityType = record.entityType === 'song' ? 'song' : 'album';
  const contentType: 'fact' | 'story' = record.contentType === 'fact' ? 'fact' : 'story';
  const title = typeof record.title === 'string' ? record.title.trim() : '';
  const artist = typeof record.artist === 'string' ? record.artist.trim() : '';
  const content = typeof record.content === 'string' ? record.content.trim() : '';
  const parsedYear = Number(record.releaseYear);

  if (!title || !artist || !content) {
    throw new Error('OpenRouter JSON is missing required story fields.');
  }

  return {
    entityType,
    title,
    artist,
    releaseYear: Number.isFinite(parsedYear) ? Math.trunc(parsedYear) : undefined,
    contentType,
    content,
    costUsd,
  };
}
