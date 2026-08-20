import { RecordingSession, RecordingStatus } from './types';

const SESSION_KEY = 'sg_recording_session';
const SETTINGS_KEY = 'sg_app_settings';

export interface AppSettings {
  showFloatingButtonWhenIdle: boolean;
  autoZoomLoupe: boolean;
}

const defaultSettings: AppSettings = {
  showFloatingButtonWhenIdle: true,
  autoZoomLoupe: true,
};

const defaultSession: RecordingSession = {
  status: 'idle',
  guideId: null,
  guideTitle: '',
  startedAt: 0,
  stepCount: 0,
  isInspectMode: false,
};

export async function getRecordingSession(): Promise<RecordingSession> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const result = await chrome.storage.local.get(SESSION_KEY);
    return result[SESSION_KEY] || { ...defaultSession };
  }
  
  // Fallback for dev / standard environment
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : { ...defaultSession };
  } catch {
    return { ...defaultSession };
  }
}

export async function setRecordingSession(session: Partial<RecordingSession>): Promise<RecordingSession> {
  const current = await getRecordingSession();
  const updated: RecordingSession = {
    ...current,
    ...session,
  };

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ [SESSION_KEY]: updated });
  } else {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Storage set failed', e);
    }
  }

  return updated;
}

export async function clearRecordingSession(): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.remove(SESSION_KEY);
  } else {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  }
}

export function subscribeSessionChanges(callback: (session: RecordingSession) => void): () => void {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    const listener = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
      if (areaName === 'local' && changes[SESSION_KEY]) {
        callback(changes[SESSION_KEY].newValue || { ...defaultSession });
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  // Fallback storage event
  const listener = (event: StorageEvent) => {
    if (event.key === SESSION_KEY) {
      try {
        callback(event.newValue ? JSON.parse(event.newValue) : { ...defaultSession });
      } catch {}
    }
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}

// ----------------------------------------------------
// App Settings Storage
// ----------------------------------------------------

export async function getAppSettings(): Promise<AppSettings> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const result = await chrome.storage.local.get(SETTINGS_KEY);
    return { ...defaultSettings, ...(result[SETTINGS_KEY] || {}) };
  }
  
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...defaultSettings, ...JSON.parse(raw) } : { ...defaultSettings };
  } catch {
    return { ...defaultSettings };
  }
}

export async function setAppSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const updated: AppSettings = {
    ...current,
    ...settings,
  };

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: updated });
  } else {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Settings storage set failed', e);
    }
  }

  return updated;
}

export function subscribeSettingsChanges(callback: (settings: AppSettings) => void): () => void {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    const listener = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
      if (areaName === 'local' && changes[SETTINGS_KEY]) {
        callback({ ...defaultSettings, ...(changes[SETTINGS_KEY].newValue || {}) });
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  const listener = (event: StorageEvent) => {
    if (event.key === SETTINGS_KEY) {
      try {
        callback(event.newValue ? { ...defaultSettings, ...JSON.parse(event.newValue) } : { ...defaultSettings });
      } catch {}
    }
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
