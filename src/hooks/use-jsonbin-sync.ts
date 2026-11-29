import { useCallback, useRef, useState } from 'react';

import { useSettings } from '@/context/settings-context';
import {
  pullSettingsFromJsonBin,
  pushSettingsToJsonBin,
  type JsonBinCredentials,
} from '@/services/jsonbin';

// Credentials come from env only (EXPO_PUBLIC_JSONBIN_*) and are never part of the synced settings.
const ENV_API_KEY = process.env.EXPO_PUBLIC_JSONBIN_API_KEY?.trim() ?? '';
const ENV_BIN_ID = process.env.EXPO_PUBLIC_JSONBIN_BIN_ID?.trim() ?? '';
const ENV_KEY_TYPE: JsonBinCredentials['keyType'] =
  process.env.EXPO_PUBLIC_JSONBIN_KEY_TYPE?.trim().toLowerCase() === 'access'
    ? 'access'
    : 'master';

export type SyncStatus = 'idle' | 'pushing' | 'pulling';

export interface SyncMessage {
  kind: 'success' | 'error';
  text: string;
}

export function useJsonBinSync() {
  const { settings, updateSettings } = useSettings();
  const [status, setStatus] = useState<SyncStatus>('idle');
  const [message, setMessage] = useState<SyncMessage | null>(null);
  // Bin created during this session when EXPO_PUBLIC_JSONBIN_BIN_ID is empty.
  const createdBinIdRef = useRef('');

  const isConfigured = ENV_API_KEY.length > 0;

  const getCredentials = useCallback(
    (): JsonBinCredentials => ({
      apiKey: ENV_API_KEY,
      keyType: ENV_KEY_TYPE,
      binId: ENV_BIN_ID || createdBinIdRef.current,
    }),
    []
  );

  const push = useCallback(async () => {
    setStatus('pushing');
    setMessage(null);
    try {
      const credentials = getCredentials();
      const result = await pushSettingsToJsonBin(credentials, settings);
      if (!credentials.binId) {
        createdBinIdRef.current = result.binId;
        setMessage({
          kind: 'success',
          text: `Created bin ${result.binId} and pushed settings. Add EXPO_PUBLIC_JSONBIN_BIN_ID=${result.binId} to your .env and restart the dev server.`,
        });
      } else {
        setMessage({ kind: 'success', text: 'Settings pushed to JSONBin.' });
      }
    } catch (error) {
      setMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Failed to push settings.',
      });
    } finally {
      setStatus('idle');
    }
  }, [getCredentials, settings]);

  const pull = useCallback(async () => {
    setStatus('pulling');
    setMessage(null);
    try {
      const result = await pullSettingsFromJsonBin(getCredentials());
      updateSettings(result.settings);
      setMessage({
        kind: 'success',
        text: result.updatedAt
          ? `Settings pulled (saved ${new Date(result.updatedAt).toLocaleString()}).`
          : 'Settings pulled from JSONBin.',
      });
    } catch (error) {
      setMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Failed to pull settings.',
      });
    } finally {
      setStatus('idle');
    }
  }, [getCredentials, updateSettings]);

  return { isConfigured, status, message, push, pull };
}
