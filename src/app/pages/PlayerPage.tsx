import React, { useEffect, useState } from 'react';
import { Guide, Step } from '../../lib/types';
import { getGuide, getStepsForGuide } from '../../lib/db';
import { exportAnnotatedImage } from '../../lib/annotator';
import { ExportModal } from '../components/ExportModal';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Maximize2,
  Download,
  Edit3,
  ExternalLink,
  Sparkles,
  Check,
} from 'lucide-react';

interface PlayerPageProps {
  guideId: string;
}

export const PlayerPage: React.FC<PlayerPageProps> = ({ guideId }) => {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [steps, setSteps] = useState<(Step & { displayImage?: string })[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [completedStepIds, setCompletedStepIds] = useState<Set<string>>(new Set());
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    (async () => {
      const g = await getGuide(guideId);
      if (!g) {
        window.location.hash = '#/dashboard';
        return;
      }
      setGuide(g);

      const rawSteps = await getStepsForGuide(guideId);
      const rendered = await Promise.all(
        rawSteps.map(async (s) => {
          let displayImage = s.annotatedScreenshot;
          if (!displayImage && s.rawScreenshot) {
            if (s.annotations && s.annotations.length > 0) {
              displayImage = await exportAnnotatedImage(s.rawScreenshot, s.annotations);
            } else {
              displayImage = s.rawScreenshot;
            }
          }
          return { ...s, displayImage: displayImage || s.rawScreenshot };
        })
      );
      setSteps(rendered);
    })();
  }, [guideId]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'f') {
        setIsZoomed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIdx, steps.length]);

  const currentStep = steps[currentIdx];

  const handleNext = () => {
    if (currentStep) {
      setCompletedStepIds((prev) => new Set([...prev, currentStep.id]));
    }
    if (currentIdx < steps.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  const toggleComplete = (stepId: string) => {
    setCompletedStepIds((prev) => {
      const next = new Set(prev);
      if (next.has(stepId)) next.delete(stepId);
      else next.add(stepId);
      return next;
    });
  };

  if (!guide || steps.length === 0) {
    return (
      <div className="h-[calc(100vh-3.5rem)] flex items-center justify-center text-slate-500 text-sm">
        Loading walkthrough presentation...
      </div>
    );
  }

  const progress = Math.round(((currentIdx + 1) / steps.length) * 100);

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col bg-slate-950 text-slate-100 overflow-hidden select-none">
      {/* Top Header Bar */}
      <div className="h-14 px-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { window.location.hash = '#/dashboard'; }}
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Library
          </Button>

          <div className="h-4 w-[1px] bg-slate-800" />

          <h2 className="text-sm font-bold truncate text-slate-100 max-w-md">
            {guide.title}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {/* Progress bar */}
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-xs font-mono text-slate-400">
              {currentIdx + 1} / {steps.length}
            </span>
            <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => { window.location.hash = `#/editor/${guide.id}`; }}
          >
            <Edit3 className="h-3.5 w-3.5 mr-1 text-teal-400" /> Edit in Studio
          </Button>

          <Button
            variant="brand"
            size="sm"
            onClick={() => setIsExportOpen(true)}
          >
            <Download className="h-3.5 w-3.5 mr-1" /> Export
          </Button>
        </div>
      </div>

      {/* Main Presentation Viewport */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* Left Side: Step Card Info */}
        <div className="w-full md:w-96 bg-slate-900/60 border-r border-slate-800 p-6 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge variant="default" className="text-[11px] font-mono px-2.5">
                STEP {currentIdx + 1} OF {steps.length}
              </Badge>

              <button
                onClick={() => toggleComplete(currentStep.id)}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-400 cursor-pointer"
              >
                {completedStepIds.has(currentStep.id) ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="text-emerald-400 font-semibold">Completed</span>
                  </>
                ) : (
                  <>
                    <Circle className="h-4 w-4" />
                    <span>Mark Done</span>
                  </>
                )}
              </button>
            </div>

            <h3 className="text-lg font-bold text-slate-100 leading-snug">
              {currentStep.title || `Step ${currentIdx + 1}`}
            </h3>

            {currentStep.description && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {currentStep.description}
              </p>
            )}

            {currentStep.notes && (
              <Card className="border-teal-500/30 bg-teal-950/20 p-3 text-xs text-teal-200">
                <strong className="block mb-0.5 text-teal-400">💡 Pro Tip:</strong>
                {currentStep.notes}
              </Card>
            )}

            {currentStep.url && (
              <div className="pt-2">
                <a
                  href={currentStep.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-teal-400 hover:underline font-mono bg-slate-950/60 px-2.5 py-1 rounded border border-slate-800"
                >
                  <ExternalLink className="h-3 w-3" />
                  {currentStep.pageTitle || 'Visit Webpage'}
                </a>
              </div>
            )}
          </div>

          {/* Stepper Navigation Buttons */}
          <div className="pt-6 border-t border-slate-800 flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="default"
              className="flex-1"
              onClick={handlePrev}
              disabled={currentIdx === 0}
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>

            <Button
              variant="brand"
              size="default"
              className="flex-1"
              onClick={handleNext}
              disabled={currentIdx === steps.length - 1}
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>

        {/* Right Side: High-Res Annotated Screenshot Viewport */}
        <div className="flex-1 bg-slate-950 flex items-center justify-center p-4 sm:p-8 overflow-auto relative">
          {currentStep.displayImage ? (
            <img
              src={currentStep.displayImage}
              alt={currentStep.title}
              className="max-w-full max-h-full rounded-xl shadow-2xl border border-slate-800 object-contain"
            />
          ) : (
            <div className="text-slate-600 text-xs">No screenshot available</div>
          )}
        </div>
      </div>

      {/* Export Dialog */}
      {isExportOpen && (
        <ExportModal
          guide={guide}
          steps={steps}
          onClose={() => setIsExportOpen(false)}
        />
      )}
    </div>
  );
};
