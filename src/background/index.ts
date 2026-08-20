import { getRecordingSession, setRecordingSession, clearRecordingSession } from '../lib/storage';
import { createGuide, addStep, getGuide } from '../lib/db';
import { Annotation, RecordedActionPayload, HighlightBoxAnnotation, ZoomLoupeAnnotation } from '../lib/types';
import { captureTabScreenshot, generateFallbackBrowserMockup } from '../lib/capture';

// Sequential capture execution queue to prevent race conditions & drops
let captureQueue: Promise<any> = Promise.resolve();

// Handle installation & initial setup
chrome.runtime.onInstalled.addListener(async () => {
  console.log('ScreenGuide extension installed successfully.');
  await updateBadge();
});

// Update extension icon badge depending on session state
async function updateBadge() {
  const session = await getRecordingSession();
  if (session.status === 'recording') {
    await chrome.action.setBadgeText({ text: session.stepCount > 0 ? String(session.stepCount) : 'REC' });
    await chrome.action.setBadgeBackgroundColor({ color: '#0D9488' });
  } else if (session.status === 'paused') {
    await chrome.action.setBadgeText({ text: 'PAUSE' });
    await chrome.action.setBadgeBackgroundColor({ color: '#F59E0B' });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

// Helper to open side panel or tab
async function openSidePanelOrTab(guideId?: string | null, windowId?: number) {
  const hash = guideId ? `#/editor/${guideId}` : '#/dashboard';
  
  if (chrome.sidePanel && chrome.sidePanel.open && windowId) {
    try {
      await chrome.sidePanel.setOptions({
        path: `app/index.html${hash}`,
        enabled: true,
      });
      await chrome.sidePanel.open({ windowId });
      return;
    } catch (e) {
      console.warn('Could not open sidePanel directly, falling back to tab:', e);
    }
  }

  // Fallback to opening tab
  const url = chrome.runtime.getURL(`app/index.html${hash}`);
  await chrome.tabs.create({ url });
}

// Listen for messages from content scripts, popup, and app
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      switch (message.type) {
        case 'START_RECORDING': {
          let guideId = message.guideId;
          const title = message.title || 'Guide - ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          if (!guideId) {
            const guide = await createGuide(title);
            guideId = guide.id;
          }

          const session = await setRecordingSession({
            status: 'recording',
            guideId,
            guideTitle: title,
            startedAt: Date.now(),
            stepCount: 0,
            isInspectMode: false,
          });

          await updateBadge();

          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab?.id && activeTab.url && !activeTab.url.startsWith('chrome://') && !activeTab.url.startsWith('about:')) {
            try {
              await chrome.scripting.executeScript({
                target: { tabId: activeTab.id },
                files: ['content/index.js'],
              });
            } catch (e) {}
            chrome.tabs.sendMessage(activeTab.id, { type: 'SESSION_UPDATED', session }).catch(() => {});
          }

          sendResponse({ success: true, session });
          break;
        }

        case 'PAUSE_RECORDING': {
          const session = await setRecordingSession({ status: 'paused' });
          await updateBadge();
          sendResponse({ success: true, session });
          break;
        }

        case 'RESUME_RECORDING': {
          const session = await setRecordingSession({ status: 'recording' });
          await updateBadge();
          sendResponse({ success: true, session });
          break;
        }

        case 'STOP_RECORDING': {
          const session = await getRecordingSession();
          const guideId = session.guideId;

          await clearRecordingSession();
          await updateBadge();

          if (message.openSidePanel !== false && guideId) {
            const url = chrome.runtime.getURL(`app/index.html#/editor/${guideId}`);
            await chrome.tabs.create({ url });
          }

          sendResponse({ success: true, guideId });
          break;
        }

        case 'TOGGLE_INSPECT_MODE': {
          const current = await getRecordingSession();
          const nextInspect = message.enabled !== undefined ? message.enabled : !current.isInspectMode;
          const session = await setRecordingSession({ isInspectMode: nextInspect });
          sendResponse({ success: true, session });
          break;
        }

        case 'CAPTURE_ACTION_STEP': {
          // Enqueue sequential processing so rapid interactions are never dropped
          captureQueue = captureQueue.then(async () => {
            try {
              let session = await getRecordingSession();
              const payload: RecordedActionPayload = message.payload;

              // Auto-initialize guide if not started yet
              if (session.status !== 'recording' || !session.guideId) {
                const guideTitle = `Guide - ${payload.pageTitle || 'Untitled'}`;
                const newGuide = await createGuide(guideTitle);
                session = await setRecordingSession({
                  status: 'recording',
                  guideId: newGuide.id,
                  guideTitle,
                  startedAt: Date.now(),
                  stepCount: 0,
                  isInspectMode: false,
                });
                await updateBadge();
              }

              const windowId = sender.tab?.windowId;

              // Small delay for DOM to paint cleanly
              await new Promise((r) => setTimeout(r, 40));

              // Capture tab screenshot with retry & fallback mockup
              let screenshotDataUrl = await captureTabScreenshot(windowId);
              if (!screenshotDataUrl) {
                screenshotDataUrl = generateFallbackBrowserMockup(
                  payload.pageTitle,
                  payload.url,
                  payload.suggestedTitle,
                  payload.targetBox
                );
              }

              // Initial Green-Blue annotations on clicked/entered element
              const annotations: Annotation[] = [];
              if (payload.targetBox && payload.targetBox.width > 0 && payload.targetBox.height > 0) {
                const box = payload.targetBox;

                const highlightBox: HighlightBoxAnnotation = {
                  id: 'ann_hl_' + Date.now(),
                  type: 'highlight_box',
                  visible: true,
                  box: { ...box },
                  borderColor: '#0D9488',
                  borderWidth: 3,
                  borderRadius: 8,
                  padding: 6,
                  style: 'solid',
                };
                annotations.push(highlightBox);

                if (box.width < 160 || box.height < 70) {
                  const targetX = Math.min(box.x + box.width + 100, (sender.tab?.width || 1200) - 90);
                  const targetY = Math.max(box.y - 40, 90);
                  const zoomLoupe: ZoomLoupeAnnotation = {
                    id: 'ann_zoom_' + Date.now(),
                    type: 'zoom_loupe',
                    visible: true,
                    sourceBox: { ...box },
                    targetX,
                    targetY,
                    radius: 65,
                    shape: 'circle',
                    zoomLevel: 1.8,
                    borderColor: '#0D9488',
                    borderWidth: 3,
                    showConnectingLine: true,
                  };
                  annotations.push(zoomLoupe);
                }
              }

              // Save step in IndexedDB
              const newStep = await addStep({
                guideId: session.guideId,
                order: (session.stepCount || 0) + 1,
                title: payload.suggestedTitle || 'Interacted with element',
                description: payload.suggestedDescription || '',
                actionType: payload.actionType || 'click',
                url: payload.url || '',
                pageTitle: payload.pageTitle || '',
                elementSelector: payload.elementSelector,
                elementTag: payload.elementTag,
                elementText: payload.elementText,
                targetBox: payload.targetBox,
                rawScreenshot: screenshotDataUrl,
                annotations,
              });

              // Update session step count
              const updatedSession = await setRecordingSession({
                stepCount: (session.stepCount || 0) + 1,
              });

              await updateBadge();

              // Broadcast updated session to tabs
              const tabs = await chrome.tabs.query({});
              for (const t of tabs) {
                if (t.id) {
                  chrome.tabs.sendMessage(t.id, { type: 'SESSION_UPDATED', session: updatedSession }).catch(() => {});
                }
              }

              sendResponse({ success: true, step: newStep, session: updatedSession });
            } catch (stepErr: any) {
              console.error('Error saving step to IndexedDB:', stepErr);
              sendResponse({ success: false, error: stepErr?.message || String(stepErr) });
            }
          });
          break;
        }

        case 'MANUAL_CAPTURE_STEP': {
          captureQueue = captureQueue.then(async () => {
            try {
              let session = await getRecordingSession();
              const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
              if (!tab?.id) {
                sendResponse({ success: false, error: 'No active tab found' });
                return;
              }

              if (!session.guideId) {
                const guideTitle = `Guide - ${tab.title || 'Untitled'}`;
                const newGuide = await createGuide(guideTitle);
                session = await setRecordingSession({
                  status: 'recording',
                  guideId: newGuide.id,
                  guideTitle,
                  startedAt: Date.now(),
                  stepCount: 0,
                  isInspectMode: false,
                });
              }

              let screenshotDataUrl = await captureTabScreenshot(tab.windowId);
              if (!screenshotDataUrl) {
                screenshotDataUrl = generateFallbackBrowserMockup(tab.title, tab.url, message.title || 'Snapshot');
              }

              const newStep = await addStep({
                guideId: session.guideId,
                order: (session.stepCount || 0) + 1,
                title: message.title || `Snapshot: ${tab.title || 'Page'}`,
                description: message.description || `View on ${tab.title || tab.url}.`,
                actionType: 'custom',
                url: tab.url || '',
                pageTitle: tab.title || '',
                rawScreenshot: screenshotDataUrl,
                annotations: [],
              });

              const updatedSession = await setRecordingSession({
                stepCount: (session.stepCount || 0) + 1,
              });

              await updateBadge();

              const tabs = await chrome.tabs.query({});
              for (const t of tabs) {
                if (t.id) {
                  chrome.tabs.sendMessage(t.id, { type: 'SESSION_UPDATED', session: updatedSession }).catch(() => {});
                }
              }

              sendResponse({ success: true, step: newStep, session: updatedSession });
            } catch (manualErr: any) {
              console.error('Error in manual capture:', manualErr);
              sendResponse({ success: false, error: manualErr?.message || String(manualErr) });
            }
          });
          break;
        }

        case 'OPEN_APP': {
          const guideId = message.guideId;
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          await openSidePanelOrTab(guideId, tab?.windowId);
          sendResponse({ success: true });
          break;
        }

        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (err: any) {
      console.error('Service worker error:', err);
      sendResponse({ success: false, error: err?.message || String(err) });
    }
  })();

  return true;
});
