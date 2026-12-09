import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ApiRequestError } from '../api/authApi';
import {
  AlertPreferencesUnavailableError,
  createNotificationApi,
  notificationRequest,
} from '../api/notificationApi';
import type { AlertPreferences, AlertPreferencesPatch } from '../types/notification';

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
  const api = useMemo(() => createNotificationApi(notificationRequest), []);
  const [preferences, setPreferences] = useState<AlertPreferences | null>(null);
  const [status, setStatus] = useState<AlertPreferencesStatus>(enabled ? 'loading' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const savingRef = useRef(false);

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
    if (!enabled || savingRef.current) return null;

    savingRef.current = true;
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
      savingRef.current = false;
      setSaving(false);
    }
  }, [api, enabled]);

  return {
    preferences,
    status,
    error,
    saving,
    reload,
    save,
  };
}
