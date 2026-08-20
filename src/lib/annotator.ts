import { Annotation, BoundingBox, ZoomLoupeAnnotation, SpotlightAnnotation, HighlightBoxAnnotation, BlurRedactAnnotation, ArrowAnnotation, StepBadgeAnnotation, TextNoteAnnotation } from './types';
import { generateFallbackBrowserMockup } from './capture';

export async function renderAnnotationsToCanvas(
  imageSource: string,
  annotations: Annotation[],
  targetCanvas?: HTMLCanvasElement
): Promise<HTMLCanvasElement> {
  const canvas = targetCanvas || document.createElement('canvas');
  let effectiveSrc = imageSource;

  if (!effectiveSrc || effectiveSrc.length < 50) {
    effectiveSrc = generateFallbackBrowserMockup('Recorded Page', '', 'Interactive Step');
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';

  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => {
      // Fallback to generated mockup image on image load error
      img.onload = () => resolve();
      img.src = generateFallbackBrowserMockup('Recorded Page', '', 'Interactive Step');
    };
    img.src = effectiveSrc;
  });

  canvas.width = Math.max(img.naturalWidth || 1280, 800);
  canvas.height = Math.max(img.naturalHeight || 800, 600);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D canvas context');

  // Draw base screenshot
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Render annotations in ordered layers
  // Layer 1: Spotlight & Darkening
  for (const ann of annotations) {
    if (!ann.visible) continue;
    if (ann.type === 'spotlight') {
      renderSpotlight(ctx, ann as SpotlightAnnotation, canvas.width, canvas.height);
    }
  }

  // Layer 2: Blur / Redactions
  for (const ann of annotations) {
    if (!ann.visible) continue;
    if (ann.type === 'blur_redact') {
      renderBlurRedact(ctx, ann as BlurRedactAnnotation, canvas);
    }
  }

  // Layer 3: Highlight boxes
  for (const ann of annotations) {
    if (!ann.visible) continue;
    if (ann.type === 'highlight_box') {
      renderHighlightBox(ctx, ann as HighlightBoxAnnotation);
    }
  }

  // Layer 4: Arrows & Lines
  for (const ann of annotations) {
    if (!ann.visible) continue;
    if (ann.type === 'arrow') {
      renderArrow(ctx, ann as ArrowAnnotation);
    }
  }

  // Layer 5: Zoom Loupes (Magnifiers)
  for (const ann of annotations) {
    if (!ann.visible) continue;
    if (ann.type === 'zoom_loupe') {
      renderZoomLoupe(ctx, ann as ZoomLoupeAnnotation, img, canvas);
    }
  }

  // Layer 6: Step Number Badges
  for (const ann of annotations) {
    if (!ann.visible) continue;
    if (ann.type === 'step_badge') {
      renderStepBadge(ctx, ann as StepBadgeAnnotation);
    }
  }

  // Layer 7: Text Notes
  for (const ann of annotations) {
    if (!ann.visible) continue;
    if (ann.type === 'text_note') {
      renderTextNote(ctx, ann as TextNoteAnnotation);
    }
  }

  return canvas;
}

function renderSpotlight(
  ctx: CanvasRenderingContext2D,
  ann: SpotlightAnnotation,
  canvasWidth: number,
  canvasHeight: number
) {
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${ann.overlayOpacity ?? 0.6})`;

  if (ann.shape === 'circle') {
    const cx = ann.box.x + ann.box.width / 2;
    const cy = ann.box.y + ann.box.height / 2;
    const radius = Math.max(ann.box.width, ann.box.height) / 2 + 10;

    ctx.beginPath();
    ctx.rect(0, 0, canvasWidth, canvasHeight);
    ctx.arc(cx, cy, radius, 0, Math.PI * 2, true);
    ctx.fill();
  } else {
    // Rounded rect cutout
    const pad = 8;
    const x = ann.box.x - pad;
    const y = ann.box.y - pad;
    const w = ann.box.width + pad * 2;
    const h = ann.box.height + pad * 2;
    const r = ann.borderRadius || 8;

    ctx.beginPath();
    ctx.rect(0, 0, canvasWidth, canvasHeight);
    // Draw inverted cutout
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill('evenodd');
  }
  ctx.restore();
}

function renderHighlightBox(ctx: CanvasRenderingContext2D, ann: HighlightBoxAnnotation) {
  ctx.save();
  const pad = ann.padding || 4;
  const x = ann.box.x - pad;
  const y = ann.box.y - pad;
  const w = ann.box.width + pad * 2;
  const h = ann.box.height + pad * 2;
  const r = ann.borderRadius || 6;

  ctx.strokeStyle = ann.borderColor || '#0D9488';
  ctx.lineWidth = ann.borderWidth || 3;

  if (ann.style === 'dashed') {
    ctx.setLineDash([8, 6]);
  } else {
    ctx.setLineDash([]);
  }

  if (ann.style === 'glow') {
    ctx.shadowColor = ann.borderColor || '#0D9488';
    ctx.shadowBlur = 12;
  }

  // Soft fill
  ctx.fillStyle = hexToRgba(ann.borderColor || '#0D9488', 0.12);

  ctx.beginPath();
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function renderZoomLoupe(
  ctx: CanvasRenderingContext2D,
  ann: ZoomLoupeAnnotation,
  sourceImg: HTMLImageElement,
  canvas: HTMLCanvasElement
) {
  ctx.save();
  const sourceCx = ann.sourceBox.x + ann.sourceBox.width / 2;
  const sourceCy = ann.sourceBox.y + ann.sourceBox.height / 2;
  const zoom = ann.zoomLevel || 2.0;
  const radius = ann.radius || 70;

  // 1. Draw Connecting Guide Line with animated style
  if (ann.showConnectingLine !== false) {
    ctx.save();
    ctx.strokeStyle = ann.borderColor || '#0D9488';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);

    ctx.beginPath();
    ctx.moveTo(sourceCx, sourceCy);
    ctx.lineTo(ann.targetX, ann.targetY);
    ctx.stroke();

    // Small dot at origin
    ctx.setLineDash([]);
    ctx.fillStyle = ann.borderColor || '#0D9488';
    ctx.beginPath();
    ctx.arc(sourceCx, sourceCy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Draw Magnifier Loupe Circle / Rect
  ctx.save();
  ctx.beginPath();
  if (ann.shape === 'rect') {
    const size = radius * 2;
    drawRoundedRect(ctx, ann.targetX - radius, ann.targetY - radius, size, size, 12);
  } else {
    ctx.arc(ann.targetX, ann.targetY, radius, 0, Math.PI * 2);
  }
  ctx.clip();

  // White background under loupe
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  // Draw magnified portion of image
  const sWidth = (radius * 2) / zoom;
  const sHeight = (radius * 2) / zoom;
  const sx = sourceCx - sWidth / 2;
  const sy = sourceCy - sHeight / 2;

  ctx.drawImage(
    sourceImg,
    sx, sy, sWidth, sHeight,
    ann.targetX - radius, ann.targetY - radius, radius * 2, radius * 2
  );

  ctx.restore();

  // 3. Draw Loupe Border & Shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 6;

  ctx.strokeStyle = ann.borderColor || '#0D9488';
  ctx.lineWidth = ann.borderWidth || 3;

  ctx.beginPath();
  if (ann.shape === 'rect') {
    const size = radius * 2;
    drawRoundedRect(ctx, ann.targetX - radius, ann.targetY - radius, size, size, 12);
  } else {
    ctx.arc(ann.targetX, ann.targetY, radius, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Inner subtle border highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function renderBlurRedact(
  ctx: CanvasRenderingContext2D,
  ann: BlurRedactAnnotation,
  canvas: HTMLCanvasElement
) {
  ctx.save();
  const x = Math.max(0, ann.box.x);
  const y = Math.max(0, ann.box.y);
  const w = Math.min(canvas.width - x, ann.box.width);
  const h = Math.min(canvas.height - y, ann.box.height);

  if (w <= 0 || h <= 0) return;

  if (ann.mode === 'blackout') {
    ctx.fillStyle = '#0B0F19';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
    return;
  }

  // Pixelate effect
  const pixelSize = ann.mode === 'blur' ? 12 : 16;
  const tempCanvas = document.createElement('canvas');
  const tempW = Math.max(1, Math.floor(w / pixelSize));
  const tempH = Math.max(1, Math.floor(h / pixelSize));
  tempCanvas.width = tempW;
  tempCanvas.height = tempH;
  const tempCtx = tempCanvas.getContext('2d');

  if (tempCtx) {
    tempCtx.drawImage(canvas, x, y, w, h, 0, 0, tempW, tempH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tempCanvas, 0, 0, tempW, tempH, x, y, w, h);
    ctx.imageSmoothingEnabled = true;
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function renderArrow(ctx: CanvasRenderingContext2D, ann: ArrowAnnotation) {
  ctx.save();
  ctx.strokeStyle = ann.color || '#0D9488';
  ctx.fillStyle = ann.color || '#0D9488';
  ctx.lineWidth = ann.lineWidth || 3;

  const headlen = 16;
  const dx = ann.toX - ann.fromX;
  const dy = ann.toY - ann.fromY;
  const angle = Math.atan2(dy, dx);

  // Line
  ctx.beginPath();
  ctx.moveTo(ann.fromX, ann.fromY);
  ctx.lineTo(ann.toX, ann.toY);
  ctx.stroke();

  // Arrowhead
  ctx.beginPath();
  ctx.moveTo(ann.toX, ann.toY);
  ctx.lineTo(ann.toX - headlen * Math.cos(angle - Math.PI / 6), ann.toY - headlen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(ann.toX - headlen * Math.cos(angle + Math.PI / 6), ann.toY - headlen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function renderStepBadge(ctx: CanvasRenderingContext2D, ann: StepBadgeAnnotation) {
  ctx.save();
  const radius = ann.radius || 16;

  // Shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  // Outer circle
  ctx.fillStyle = ann.backgroundColor || '#0D9488';
  ctx.beginPath();
  ctx.arc(ann.x, ann.y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Border
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Number text
  ctx.fillStyle = ann.textColor || '#FFFFFF';
  ctx.font = `bold ${Math.round(radius * 0.95)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(ann.number), ann.x, ann.y);

  ctx.restore();
}

function renderTextNote(ctx: CanvasRenderingContext2D, ann: TextNoteAnnotation) {
  ctx.save();
  ctx.font = `${ann.fontSize || 14}px system-ui, sans-serif`;
  const padding = 8;
  const textMetrics = ctx.measureText(ann.text);
  const textWidth = textMetrics.width;
  const textHeight = (ann.fontSize || 14) * 1.2;

  // Background pill
  if (ann.backgroundColor) {
    ctx.fillStyle = ann.backgroundColor;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 8;
    drawRoundedRect(ctx, ann.x - padding, ann.y - padding, textWidth + padding * 2, textHeight + padding * 2, 6);
    ctx.fill();
  }

  // Text
  ctx.fillStyle = ann.textColor || '#FFFFFF';
  ctx.textBaseline = 'top';
  ctx.fillText(ann.text, ann.x, ann.y);

  ctx.restore();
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

function hexToRgba(hex: string, alpha: number): string {
  let c = hex.replace('#', '');
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  const num = parseInt(c, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export async function exportAnnotatedImage(imageSource: string, annotations: Annotation[]): Promise<string> {
  const canvas = await renderAnnotationsToCanvas(imageSource, annotations);
  return canvas.toDataURL('image/png', 0.95);
}
