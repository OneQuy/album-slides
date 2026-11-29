import type { GeneratedAlbum, GeneratedTopicResponse } from '@/types/album-slides';
import {
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_SETTINGS,
  DEFAULT_TOPIC_PROMPT,
  MAX_ALBUM_COUNT,
  MIN_ALBUM_COUNT,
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
