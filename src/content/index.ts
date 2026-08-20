import {
  getRecordingSession,
  subscribeSessionChanges,
  getAppSettings,
  subscribeSettingsChanges,
  AppSettings,
} from '../lib/storage';
import { FloatingToolbar } from './floating-toolbar';
import { LiveInspector } from './inspector';
import { RecordingSession, RecordedActionPayload } from '../lib/types';

const toolbar = new FloatingToolbar();
const inspector = new LiveInspector();

let currentSessionCache: RecordingSession = {
  status: 'idle',
  guideId: null,
  guideTitle: '',
  startedAt: 0,
  stepCount: 0,
  isInspectMode: false,
};

let currentSettingsCache: AppSettings = {
  showFloatingButtonWhenIdle: true,
  autoZoomLoupe: true,
};

// Toolbar action hooks
toolbar.onStart = async () => {
  const title = `Guide - ${document.title || window.location.hostname} (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
  await chrome.runtime.sendMessage({ type: 'START_RECORDING', title });
};

toolbar.onPause = async () => {
  await chrome.runtime.sendMessage({ type: 'PAUSE_RECORDING' });
};

toolbar.onResume = async () => {
  await chrome.runtime.sendMessage({ type: 'RESUME_RECORDING' });
};

toolbar.onManualCapture = async () => {
  // Hide UI elements to ensure clean screenshot
  toolbar.hide();
  inspector.hideOverlays();

  // Give browser a frame to paint the page cleanly without toolbar
  await new Promise((r) => setTimeout(r, 60));

  try {
    const res = await chrome.runtime.sendMessage({
      type: 'MANUAL_CAPTURE_STEP',
      title: `Snapshot: ${document.title || window.location.hostname}`,
      description: `View on ${window.location.href}`,
    });

    toolbar.show();
    inspector.showOverlays();

    if (res?.success) {
      toolbar.flashStepToast('Manual Snapshot');
    }
  } catch (e) {
    toolbar.show();
    inspector.showOverlays();
  }
};

toolbar.onToggleInspect = async (enabled: boolean) => {
  await chrome.runtime.sendMessage({ type: 'TOGGLE_INSPECT_MODE', enabled });
};

toolbar.onFinish = async () => {
  await chrome.runtime.sendMessage({ type: 'STOP_RECORDING', openSidePanel: true });
};

toolbar.onCancel = async () => {
  await chrome.runtime.sendMessage({ type: 'STOP_RECORDING', openSidePanel: false });
};

// Auto-capture handler for DOM actions
const handleAutoAction = async (payload: RecordedActionPayload) => {
  // Temporarily hide toolbar & overlays so they are NEVER captured in the screenshot
  toolbar.hide();
  inspector.hideOverlays();

  // Allow DOM to render cleanly
  await new Promise((r) => setTimeout(r, 60));

  try {
    const res = await chrome.runtime.sendMessage({
      type: 'CAPTURE_ACTION_STEP',
      payload,
    });

    toolbar.show();
    inspector.showOverlays();

    if (res?.success) {
      toolbar.flashStepToast(payload.suggestedTitle);
    }
  } catch (e) {
    toolbar.show();
    inspector.showOverlays();
    console.warn('Action send error:', e);
  }
};

// Sync UI state based on session & settings
function syncUI() {
  const isRecording = currentSessionCache.status === 'recording' || currentSessionCache.status === 'paused';

  if (isRecording) {
    toolbar.mount(currentSessionCache);
    if (currentSessionCache.status === 'recording') {
      inspector.enable(currentSessionCache.isInspectMode, handleAutoAction);
    } else {
      inspector.disable();
    }
  } else {
    // When idle: check user setting
    if (currentSettingsCache.showFloatingButtonWhenIdle) {
      toolbar.mount(currentSessionCache);
    } else {
      toolbar.unmount();
    }
    inspector.disable();
  }
}

// Initial fetch on page load
Promise.all([getRecordingSession(), getAppSettings()]).then(([session, settings]) => {
  currentSessionCache = session;
  currentSettingsCache = settings;
  syncUI();
});

// Listen for storage changes
subscribeSessionChanges((session) => {
  currentSessionCache = session;
  syncUI();
});

subscribeSettingsChanges((settings) => {
  currentSettingsCache = settings;
  syncUI();
});

// Listen for background messages
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'SESSION_UPDATED') {
    currentSessionCache = message.session;
    syncUI();
  }
});
