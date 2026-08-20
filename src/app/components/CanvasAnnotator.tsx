import React, { useEffect, useRef, useState } from 'react';
import {
  Annotation,
  BoundingBox,
  ZoomLoupeAnnotation,
  SpotlightAnnotation,
  HighlightBoxAnnotation,
  BlurRedactAnnotation,
  ArrowAnnotation,
  StepBadgeAnnotation,
  TextNoteAnnotation,
} from '../../lib/types';
import { renderAnnotationsToCanvas } from '../../lib/annotator';
import { Button } from '../../components/ui/button';
import { Slider } from '../../components/ui/slider';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import {
  ZoomIn,
  Sun,
  Square,
  EyeOff,
  MoveRight,
  HelpCircle,
  Type,
  Trash2,
  Undo,
  MousePointer,
  Sparkles,
} from 'lucide-react';

interface CanvasAnnotatorProps {
  screenshotUrl: string;
  annotations: Annotation[];
  stepOrder: number;
  targetBox?: BoundingBox;
  onChange: (updatedAnnotations: Annotation[]) => void;
}

type ActiveTool =
  | 'select'
  | 'zoom_loupe'
  | 'spotlight'
  | 'highlight_box'
  | 'blur_redact'
  | 'arrow'
  | 'step_badge'
  | 'text_note';

export const CanvasAnnotator: React.FC<CanvasAnnotatorProps> = ({
  screenshotUrl,
  annotations,
  stepOrder,
  targetBox,
  onChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>('select');
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);

  // Render canvas whenever screenshot or annotations change
  useEffect(() => {
    if (!canvasRef.current || !screenshotUrl) return;
    renderAnnotationsToCanvas(screenshotUrl, annotations, canvasRef.current).catch((err) => {
      console.error('Failed to render annotations to canvas:', err);
    });
  }, [screenshotUrl, annotations]);

  const selectedAnnotation = annotations.find((a) => a.id === selectedAnnId);

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY),
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    setStartPos(coords);
    setIsDrawing(true);

    if (activeTool === 'select') {
      const clicked = [...annotations].reverse().find((ann) => {
        if (ann.type === 'zoom_loupe') {
          const z = ann as ZoomLoupeAnnotation;
          const dist = Math.hypot(coords.x - z.targetX, coords.y - z.targetY);
          return dist <= z.radius;
        }
        if (ann.type === 'highlight_box' || ann.type === 'spotlight' || ann.type === 'blur_redact') {
          const box = (ann as any).box as BoundingBox;
          return (
            coords.x >= box.x &&
            coords.x <= box.x + box.width &&
            coords.y >= box.y &&
            coords.y <= box.y + box.height
          );
        }
        if (ann.type === 'step_badge') {
          const b = ann as StepBadgeAnnotation;
          return Math.hypot(coords.x - b.x, coords.y - b.y) <= (b.radius || 16);
        }
        return false;
      });

      if (clicked) {
        setSelectedAnnId(clicked.id);
        if (clicked.type === 'zoom_loupe') {
          const z = clicked as ZoomLoupeAnnotation;
          setDragOffset({ x: coords.x - z.targetX, y: coords.y - z.targetY });
        }
      } else {
        setSelectedAnnId(null);
      }
      return;
    }

    // Creating new annotation on click/drag
    const newId = 'ann_' + Date.now();

    if (activeTool === 'zoom_loupe') {
      const sourceBox = targetBox || { x: coords.x - 30, y: coords.y - 20, width: 60, height: 40 };
      const newAnn: ZoomLoupeAnnotation = {
        id: newId,
        type: 'zoom_loupe',
        visible: true,
        sourceBox,
        targetX: coords.x,
        targetY: coords.y,
        radius: 70,
        shape: 'circle',
        zoomLevel: 2.0,
        borderColor: '#0D9488',
        borderWidth: 3,
        showConnectingLine: true,
      };
      onChange([...annotations, newAnn]);
      setSelectedAnnId(newId);
      setActiveTool('select');
      setIsDrawing(false);
    } else if (activeTool === 'step_badge') {
      const newAnn: StepBadgeAnnotation = {
        id: newId,
        type: 'step_badge',
        visible: true,
        x: coords.x,
        y: coords.y,
        number: stepOrder,
        backgroundColor: '#0D9488',
        textColor: '#FFFFFF',
        radius: 16,
      };
      onChange([...annotations, newAnn]);
      setSelectedAnnId(newId);
      setActiveTool('select');
      setIsDrawing(false);
    } else if (activeTool === 'text_note') {
      const newAnn: TextNoteAnnotation = {
        id: newId,
        type: 'text_note',
        visible: true,
        x: coords.x,
        y: coords.y,
        text: 'Note: Follow this instruction',
        fontSize: 14,
        textColor: '#FFFFFF',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
      };
      onChange([...annotations, newAnn]);
      setSelectedAnnId(newId);
      setActiveTool('select');
      setIsDrawing(false);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !startPos) return;
    const coords = getCanvasCoords(e);

    if (activeTool === 'select' && selectedAnnId) {
      const current = annotations.find((a) => a.id === selectedAnnId);
      if (!current) return;

      if (current.type === 'zoom_loupe') {
        const offset = dragOffset || { x: 0, y: 0 };
        const updated = annotations.map((a) =>
          a.id === selectedAnnId
            ? { ...a, targetX: coords.x - offset.x, targetY: coords.y - offset.y }
            : a
        );
        onChange(updated);
      }
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !startPos) {
      setIsDrawing(false);
      return;
    }
    const coords = getCanvasCoords(e);
    const width = Math.abs(coords.x - startPos.x);
    const height = Math.abs(coords.y - startPos.y);

    if (width > 10 && height > 10) {
      const box: BoundingBox = {
        x: Math.min(startPos.x, coords.x),
        y: Math.min(startPos.y, coords.y),
        width,
        height,
      };

      const newId = 'ann_' + Date.now();

      if (activeTool === 'highlight_box') {
        const newAnn: HighlightBoxAnnotation = {
          id: newId,
          type: 'highlight_box',
          visible: true,
          box,
          borderColor: '#0D9488',
          borderWidth: 3,
          borderRadius: 8,
          style: 'solid',
        };
        onChange([...annotations, newAnn]);
        setSelectedAnnId(newId);
        setActiveTool('select');
      } else if (activeTool === 'spotlight') {
        const newAnn: SpotlightAnnotation = {
          id: newId,
          type: 'spotlight',
          visible: true,
          box,
          shape: 'rect',
          overlayOpacity: 0.65,
          borderRadius: 8,
        };
        onChange([...annotations, newAnn]);
        setSelectedAnnId(newId);
        setActiveTool('select');
      } else if (activeTool === 'blur_redact') {
        const newAnn: BlurRedactAnnotation = {
          id: newId,
          type: 'blur_redact',
          visible: true,
          box,
          mode: 'blur',
        };
        onChange([...annotations, newAnn]);
        setSelectedAnnId(newId);
        setActiveTool('select');
      } else if (activeTool === 'arrow') {
        const newAnn: ArrowAnnotation = {
          id: newId,
          type: 'arrow',
          visible: true,
          fromX: startPos.x,
          fromY: startPos.y,
          toX: coords.x,
          toY: coords.y,
          color: '#0D9488',
          lineWidth: 3,
        };
        onChange([...annotations, newAnn]);
        setSelectedAnnId(newId);
        setActiveTool('select');
      }
    }

    setIsDrawing(false);
    setStartPos(null);
    setDragOffset(null);
  };

  const updateSelectedAnnotation = (partial: any) => {
    if (!selectedAnnId) return;
    const updated = annotations.map((a) =>
      a.id === selectedAnnId ? { ...a, ...partial } : a
    );
    onChange(updated);
  };

  const deleteSelected = () => {
    if (!selectedAnnId) return;
    onChange(annotations.filter((a) => a.id !== selectedAnnId));
    setSelectedAnnId(null);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden relative select-none">
      {/* Top Annotation Toolbar */}
      <div className="h-12 bg-slate-900/90 border-b border-slate-800 px-3 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            variant={activeTool === 'select' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('select')}
          >
            <MousePointer className="h-3 w-3" /> Select
          </Button>

          <Button
            variant={activeTool === 'zoom_loupe' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('zoom_loupe')}
            title="Zoom Loupe Magnifier"
          >
            <ZoomIn className="h-3 w-3 text-teal-400" /> Zoom Loupe
          </Button>

          <Button
            variant={activeTool === 'highlight_box' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('highlight_box')}
            title="Highlight Box"
          >
            <Square className="h-3 w-3 text-cyan-400" /> Highlight
          </Button>

          <Button
            variant={activeTool === 'spotlight' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('spotlight')}
            title="Spotlight Focus"
          >
            <Sun className="h-3 w-3 text-amber-400" /> Spotlight
          </Button>

          <Button
            variant={activeTool === 'blur_redact' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('blur_redact')}
            title="Blur / Redact Sensitive Data"
          >
            <EyeOff className="h-3 w-3 text-rose-400" /> Blur
          </Button>

          <Button
            variant={activeTool === 'arrow' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('arrow')}
            title="Directional Arrow"
          >
            <MoveRight className="h-3 w-3" /> Arrow
          </Button>

          <Button
            variant={activeTool === 'step_badge' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('step_badge')}
            title="Numbered Step Pin"
          >
            <HelpCircle className="h-3 w-3" /> Badge
          </Button>

          <Button
            variant={activeTool === 'text_note' ? 'brand' : 'outline'}
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={() => setActiveTool('text_note')}
            title="Text Note Callout"
          >
            <Type className="h-3 w-3" /> Text
          </Button>
        </div>

        <div className="flex items-center gap-1">
          {selectedAnnId && (
            <Button
              variant="destructive"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={deleteSelected}
            >
              <Trash2 className="h-3 w-3 mr-1" /> Delete
            </Button>
          )}

          {annotations.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => onChange([])}
            >
              <Undo className="h-3 w-3 mr-1" /> Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-950 relative">
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-full rounded-lg shadow-2xl border border-slate-800 bg-slate-900 cursor-crosshair"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        />
      </div>

      {/* Floating Property Bar for Selected Annotation */}
      {selectedAnnotation && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900/95 border border-slate-700/80 backdrop-blur-md rounded-xl p-3 px-4 flex items-center gap-4 shadow-2xl z-30 text-xs">
          <Badge variant="default" className="capitalize text-[11px]">
            {selectedAnnotation.type.replace('_', ' ')}
          </Badge>

          {/* Zoom Loupe Controls */}
          {selectedAnnotation.type === 'zoom_loupe' && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Zoom:</span>
                <div className="w-20">
                  <Slider
                    min={1.2}
                    max={3.5}
                    step={0.1}
                    value={[(selectedAnnotation as ZoomLoupeAnnotation).zoomLevel || 2.0]}
                    onValueChange={([val]) => updateSelectedAnnotation({ zoomLevel: val })}
                  />
                </div>
                <span className="font-mono text-teal-400">
                  {((selectedAnnotation as ZoomLoupeAnnotation).zoomLevel || 2.0).toFixed(1)}x
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-400">Size:</span>
                <div className="w-16">
                  <Slider
                    min={40}
                    max={120}
                    step={5}
                    value={[(selectedAnnotation as ZoomLoupeAnnotation).radius || 70]}
                    onValueChange={([val]) => updateSelectedAnnotation({ radius: val })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Highlight Box Controls */}
          {selectedAnnotation.type === 'highlight_box' && (
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={(selectedAnnotation as HighlightBoxAnnotation).borderColor || '#0D9488'}
                onChange={(e) => updateSelectedAnnotation({ borderColor: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer border border-slate-700 bg-transparent"
              />
              <select
                className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-xs text-slate-200"
                value={(selectedAnnotation as HighlightBoxAnnotation).style || 'solid'}
                onChange={(e) => updateSelectedAnnotation({ style: e.target.value as any })}
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="glow">Glow</option>
              </select>
            </div>
          )}

          {/* Text Note Controls */}
          {selectedAnnotation.type === 'text_note' && (
            <Input
              value={(selectedAnnotation as TextNoteAnnotation).text}
              onChange={(e) => updateSelectedAnnotation({ text: e.target.value })}
              className="h-7 w-48 text-xs"
            />
          )}

          <Button
            size="iconSm"
            variant="ghost"
            className="hover:text-red-400"
            onClick={deleteSelected}
            title="Delete annotation"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
};
