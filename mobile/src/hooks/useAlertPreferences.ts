import { useCallback, useEffect, useMemo, useState } from 'react';

import { ApiRequestError, authRequest } from '../api/authApi';
import {
  AlertPreferencesUnavailableError,
  createNotificationApi,
  type AuthenticatedRequest,
} from '../api/notificationApi';
import type { AlertPreferences, AlertPreferencesPatch } from '../types/notification';

const request: AuthenticatedRequest = <T,>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
) => authRequest<T>(path, {
  method: options?.method,
  body: options?.body === undefined ? undefined : JSON.stringify(options.body),
});

export type AlertPreferencesStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'unavailable'
  | 'error';

function messageFor(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Unable to update alert settings.';
}

/**
 * Loads and saves the caller's alert location and toggles
 * (`GET/PATCH /alerts/preferences/`, CONTRACT.md section 6.6).
 */
export function useAlertPreferences(enabled: boolean) {
  const api = useMemo(() => createNotificationApi(request), []);
  const [preferences, setPreferences] = useState<AlertPreferences | null>(null);
  const [status, setStatus] = useState<AlertPreferencesStatus>(enabled ? 'loading' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    void (async () => {
      await Promise.resolve();
      if (!active) return;

      if (!enabled) {
        setPreferences(null);
        setStatus('idle');
        setError(null);
        return;
      }

      try {
        const loaded = await api.getAlertPreferences();
        if (!active) return;
        setPreferences(loaded);
        setStatus('ready');
      } catch (requestError) {
        if (!active) return;
        if (requestError instanceof AlertPreferencesUnavailableError) {
          setPreferences(null);
          setError(null);
          setStatus('unavailable');
        } else {
          setPreferences(null);
          setError(messageFor(requestError));
          setStatus('error');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [api, enabled, reloadKey]);

  const reload = useCallback(() => {
    setStatus('loading');
    setError(null);
    setReloadKey((key) => key + 1);
  }, []);

  const save = useCallback(async (patch: AlertPreferencesPatch) => {
    if (!enabled || saving) return null;

    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateAlertPreferences(patch);
      setPreferences(updated);
      setStatus('ready');
      return updated;
    } catch (requestError) {
      if (requestError instanceof AlertPreferencesUnavailableError) {
        setPreferences(null);
        setError(null);
        setStatus('unavailable');
      } else {
        setError(messageFor(requestError));
      }
      throw requestError;
    } finally {
      setSaving(false);
    }
  }, [api, enabled, saving]);

  return {
    preferences,
    status,
    error,
    saving,
    reload,
    save,
  };
}
