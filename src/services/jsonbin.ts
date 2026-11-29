import type { AppSettings } from '@/types/settings';

const JSONBIN_API = 'https://api.jsonbin.io/v3';

export type JsonBinKeyType = 'master' | 'access';

export interface JsonBinCredentials {
  apiKey: string;
  keyType: JsonBinKeyType;
  binId: string;
}

export interface SettingsSyncPayload {
  app: 'album-slides';
  version: 1;
  updatedAt: string;
  settings: AppSettings;
}

export function packSettings(settings: AppSettings): SettingsSyncPayload {
  return {
    app: 'album-slides',
    version: 1,
    updatedAt: new Date().toISOString(),
    settings,
  };
}

function buildHeaders(credentials: JsonBinCredentials, extra?: Record<string, string>) {
  return {
    [credentials.keyType === 'master' ? 'X-Master-Key' : 'X-Access-Key']: credentials.apiKey.trim(),
    ...extra,
  };
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string };
    if (data?.message) {
      return `JSONBin ${response.status}: ${data.message}`;
    }
  } catch {
    // Fall through to the generic message.
  }
  return `JSONBin request failed (${response.status}).`;
}

/**
 * Uploads settings. Creates a new private bin when `binId` is empty, otherwise
 * updates the existing one. Returns the bin id and the upload timestamp.
 */
export async function pushSettingsToJsonBin(
  credentials: JsonBinCredentials,
  settings: AppSettings
): Promise<{ binId: string; updatedAt: string }> {
  if (!credentials.apiKey.trim()) {
    throw new Error('Enter your JSONBin API key first.');
  }

  const payload = packSettings(settings);
  const binId = credentials.binId.trim();

  const response = await fetch(binId ? `${JSONBIN_API}/b/${binId}` : `${JSONBIN_API}/b`, {
    method: binId ? 'PUT' : 'POST',
    headers: buildHeaders(credentials, {
      'Content-Type': 'application/json',
      ...(binId ? {} : { 'X-Bin-Private': 'true', 'X-Bin-Name': 'album-slides-settings' }),
    }),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const data = (await response.json()) as { metadata?: { id?: string } };
  const resolvedId = binId || data.metadata?.id;
  if (!resolvedId) {
    throw new Error('JSONBin did not return a bin id.');
  }

  return { binId: resolvedId, updatedAt: payload.updatedAt };
}

/** Downloads the latest settings payload from the bin. */
export async function pullSettingsFromJsonBin(
  credentials: JsonBinCredentials
): Promise<{ settings: Partial<AppSettings>; updatedAt?: string }> {
  if (!credentials.apiKey.trim()) {
    throw new Error('Enter your JSONBin API key first.');
  }
  const binId = credentials.binId.trim();
  if (!binId) {
    throw new Error('Enter a Bin ID to pull from (or push once to create one).');
  }

  const response = await fetch(`${JSONBIN_API}/b/${binId}/latest`, {
    method: 'GET',
    headers: buildHeaders(credentials, { 'X-Bin-Meta': 'false' }),
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const data = (await response.json()) as Partial<SettingsSyncPayload> | null;
  if (!data || data.app !== 'album-slides' || typeof data.settings !== 'object' || !data.settings) {
    throw new Error('This bin does not contain Album Slides settings.');
  }

  return { settings: data.settings, updatedAt: data.updatedAt };
}
