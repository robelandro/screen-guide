export type RecordingStatus = 'idle' | 'recording' | 'paused';

export interface BoundingBox {
  x: number;      // Viewport relative X (or percentage / absolute px)
  y: number;      // Viewport relative Y
  width: number;
  height: number;
}

export type AnnotationType = 
  | 'zoom_loupe' 
  | 'spotlight' 
  | 'highlight_box' 
  | 'blur_redact' 
  | 'arrow' 
  | 'step_badge' 
  | 'text_note';

export interface BaseAnnotation {
  id: string;
  type: AnnotationType;
  visible: boolean;
}

export interface ZoomLoupeAnnotation extends BaseAnnotation {
  type: 'zoom_loupe';
  sourceBox: BoundingBox;   // Region on original image to zoom
  targetX: number;          // Position of the loupe circle/box
  targetY: number;
  radius: number;           // Radius or half-width of loupe
  shape: 'circle' | 'rounded_rect';
  zoomLevel: number;        // e.g. 1.5, 2.0, 2.5
  borderColor: string;
  borderWidth: number;
  showConnectingLine: boolean;
}

export interface SpotlightAnnotation extends BaseAnnotation {
  type: 'spotlight';
  box: BoundingBox;
  overlayOpacity: number;   // 0.2 - 0.8
  borderRadius: number;
  padding: number;
}

export interface HighlightBoxAnnotation extends BaseAnnotation {
  type: 'highlight_box';
  box: BoundingBox;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  padding: number;
  fillColor?: string;
  fillOpacity?: number;
  style: 'solid' | 'dashed' | 'glow';
}

export interface BlurRedactAnnotation extends BaseAnnotation {
  type: 'blur_redact';
  box: BoundingBox;
  blurAmount: number;       // Blur radius in px
  mode: 'blur' | 'pixelate' | 'blackout';
}

export interface ArrowAnnotation extends BaseAnnotation {
  type: 'arrow';
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
  width: number;
  headSize: number;
}

export interface StepBadgeAnnotation extends BaseAnnotation {
  type: 'step_badge';
  x: number;
  y: number;
  number: number;
  color: string;
  textColor: string;
  size: number;
}

export interface TextNoteAnnotation extends BaseAnnotation {
  type: 'text_note';
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontColor: string;
  bgColor: string;
  borderRadius: number;
  padding: number;
}

export type Annotation = 
  | ZoomLoupeAnnotation
  | SpotlightAnnotation
  | HighlightBoxAnnotation
  | BlurRedactAnnotation
  | ArrowAnnotation
  | StepBadgeAnnotation
  | TextNoteAnnotation;

export interface Step {
  id: string;
  guideId: string;
  order: number;
  title: string;
  description: string;
  notes?: string;
  actionType: 'click' | 'input' | 'navigate' | 'select' | 'custom';
  url: string;
  pageTitle: string;
  elementSelector?: string;
  elementTag?: string;
  elementText?: string;
  targetBox?: BoundingBox;
  rawScreenshot: string;      // Base64 data URL
  annotatedScreenshot?: string; // Cache of annotated output
  annotations: Annotation[];
  createdAt: number;
  updatedAt: number;
}

export interface Guide {
  id: string;
  title: string;
  description: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  stepCount: number;
  author?: string;
  coverImage?: string;
}

export interface RecordingSession {
  status: RecordingStatus;
  guideId: string | null;
  guideTitle: string;
  startedAt: number;
  stepCount: number;
  isInspectMode: boolean;
}

export type ExportFormat = 'html' | 'markdown' | 'pdf' | 'json' | 'zip';

export interface RecordedActionPayload {
  actionType: 'click' | 'input' | 'navigate' | 'select' | 'manual';
  url: string;
  pageTitle: string;
  elementSelector?: string;
  elementTag?: string;
  elementText?: string;
  suggestedTitle: string;
  suggestedDescription: string;
  targetBox?: BoundingBox;
}
