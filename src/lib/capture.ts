import { BoundingBox } from './types';

// Creates a high-res (1280x800) mockup image if browser screenshot is restricted
export function generateFallbackBrowserMockup(
  pageTitle: string = 'Web Page',
  pageUrl: string = '',
  actionTitle: string = 'Interacted Element',
  targetBox?: BoundingBox
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = '#0B111A';
  ctx.fillRect(0, 0, 1280, 800);

  // Browser Top Bar Mockup
  ctx.fillStyle = '#132238';
  ctx.fillRect(0, 0, 1280, 56);
  ctx.strokeStyle = '#1E3A5F';
  ctx.lineWidth = 1;
  ctx.strokeRect(0, 0, 1280, 56);

  // Window Dots (Red, Yellow, Green)
  const dots = ['#EF4444', '#F59E0B', '#10B981'];
  dots.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(24 + i * 18, 28, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // URL Address Bar
  ctx.fillStyle = '#070B12';
  ctx.beginPath();
  drawRoundedRect(ctx, 100, 12, 1080, 32, 8);
  ctx.fill();
  ctx.strokeStyle = '#1E3A5F';
  ctx.stroke();

  // URL Text
  ctx.fillStyle = '#14B8A6';
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const displayUrl = pageUrl ? `🔒 ${pageUrl.slice(0, 90)}` : '🔒 https://website.com';
  ctx.fillText(displayUrl, 116, 28);

  // Page Content Area Mockup (Wireframe Skeleton)
  ctx.fillStyle = '#111C2E';
  // Header block
  ctx.beginPath();
  drawRoundedRect(ctx, 60, 90, 1160, 80, 10);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(pageTitle || 'Application Page', 90, 132);

  // Content cards skeleton
  ctx.fillStyle = '#132238';
  drawRoundedRect(ctx, 60, 200, 360, 260, 12);
  ctx.fill();
  drawRoundedRect(ctx, 460, 200, 760, 260, 12);
  ctx.fill();
  drawRoundedRect(ctx, 60, 490, 1160, 240, 12);
  ctx.fill();

  // Target element highlight box if present
  if (targetBox && targetBox.width > 0 && targetBox.height > 0) {
    const scaleX = 1280 / (typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280);
    const scaleY = 800 / (typeof window !== 'undefined' ? window.innerHeight || 800 : 800);
    const bx = Math.min(1100, Math.max(80, targetBox.x * scaleX));
    const by = Math.min(680, Math.max(90, targetBox.y * scaleY));
    const bw = Math.min(600, Math.max(100, targetBox.width * scaleX));
    const bh = Math.min(300, Math.max(40, targetBox.height * scaleY));

    // Element Fill
    ctx.fillStyle = 'rgba(13, 148, 136, 0.35)';
    ctx.beginPath();
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();

    // Element Border
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Element Label
    ctx.fillStyle = '#06B6D4';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`🎯 ${actionTitle.slice(0, 35)}`, bx + 12, by + bh / 2);
  }

  return canvas.toDataURL('image/png', 0.95);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function singleCaptureAttempt(windowId?: number): Promise<string> {
  // 1. Try browser.tabs.captureVisibleTab (Firefox Promise API)
  if (typeof (globalThis as any).browser !== 'undefined' && (globalThis as any).browser?.tabs?.captureVisibleTab) {
    if (typeof windowId === 'number') {
      try {
        const res = await (globalThis as any).browser.tabs.captureVisibleTab(windowId, { format: 'png' });
        if (res && typeof res === 'string' && res.startsWith('data:image')) return res;
      } catch (e) {}
    }

    try {
      const res = await (globalThis as any).browser.tabs.captureVisibleTab({ format: 'png' });
      if (res && typeof res === 'string' && res.startsWith('data:image')) return res;
    } catch (e) {}
  }

  // 2. Try chrome.tabs.captureVisibleTab (Chrome & Firefox callback API)
  if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.captureVisibleTab) {
    if (typeof windowId === 'number') {
      try {
        const res = await new Promise<string>((resolve) => {
          chrome.tabs.captureVisibleTab(windowId, { format: 'png' }, (dataUrl) => {
            if (chrome.runtime.lastError || !dataUrl) resolve('');
            else resolve(dataUrl);
          });
        });
        if (res && res.startsWith('data:image')) return res;
      } catch (e) {}
    }

    // Try without windowId (options only)
    try {
      const res = await new Promise<string>((resolve) => {
        chrome.tabs.captureVisibleTab({ format: 'png' } as any, (dataUrl) => {
          if (chrome.runtime.lastError || !dataUrl) resolve('');
          else resolve(dataUrl);
        });
      });
      if (res && res.startsWith('data:image')) return res;
    } catch (e) {}

    // Try querying active tab's current window
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (activeTab?.windowId) {
        const res = await new Promise<string>((resolve) => {
          chrome.tabs.captureVisibleTab(activeTab.windowId, { format: 'png' }, (dataUrl) => {
            if (chrome.runtime.lastError || !dataUrl) resolve('');
            else resolve(dataUrl);
          });
        });
        if (res && res.startsWith('data:image')) return res;
      }
    } catch (e) {}
  }

  return '';
}

export async function captureTabScreenshot(windowId?: number): Promise<string> {
  // Try immediate capture
  let dataUrl = await singleCaptureAttempt(windowId);
  if (dataUrl) return dataUrl;

  // Retry attempt 1 (+40ms)
  await new Promise((r) => setTimeout(r, 40));
  dataUrl = await singleCaptureAttempt(windowId);
  if (dataUrl) return dataUrl;

  // Retry attempt 2 (+80ms)
  await new Promise((r) => setTimeout(r, 80));
  dataUrl = await singleCaptureAttempt(windowId);
  if (dataUrl) return dataUrl;

  return '';
}
