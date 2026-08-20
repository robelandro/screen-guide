import React from 'react';
import { Step } from '../../lib/types';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Badge } from '../../components/ui/badge';
import { Separator } from '../../components/ui/separator';
import { ExternalLink, Trash2, Eye, EyeOff, Tag, Compass, Sparkles, AlertCircle } from 'lucide-react';

interface StepEditorPanelProps {
  step: Step;
  onUpdateStep: (updated: Partial<Step>) => void;
  onDeleteStep: (stepId: string) => void;
}

export const StepEditorPanel: React.FC<StepEditorPanelProps> = ({
  step,
  onUpdateStep,
  onDeleteStep,
}) => {
  const toggleAnnotationVisibility = (id: string) => {
    const updated = (step.annotations || []).map(a =>
      a.id === id ? { ...a, visible: !a.visible } : a
    );
    onUpdateStep({ annotations: updated });
  };

  const deleteAnnotation = (id: string) => {
    const updated = (step.annotations || []).filter(a => a.id !== id);
    onUpdateStep({ annotations: updated });
  };

  return (
    <aside className="w-full md:w-80 bg-slate-950/70 border-l border-slate-800 flex flex-col flex-shrink-0 overflow-y-auto p-4 space-y-6">
      {/* Step Info Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Step Details
          </h4>
          <Badge variant="outline" className="text-[10px] uppercase font-mono">
            Order #{step.order}
          </Badge>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">
            Step Title
          </label>
          <Input
            value={step.title}
            onChange={(e) => onUpdateStep({ title: e.target.value })}
            placeholder="e.g. Click the 'Sign Up' button"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">
            Description / Instructions
          </label>
          <Textarea
            rows={3}
            value={step.description}
            onChange={(e) => onUpdateStep({ description: e.target.value })}
            placeholder="Detailed explanation of what the user should do..."
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">
            Action Type
          </label>
          <select
            className="flex h-9 w-full rounded-md border border-slate-700/70 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50 transition-colors"
            value={step.actionType}
            onChange={(e) => onUpdateStep({ actionType: e.target.value as any })}
          >
            <option value="click">Click Element</option>
            <option value="input">Type in Field</option>
            <option value="select">Select Option</option>
            <option value="hover">Hover Over Element</option>
            <option value="scroll">Scroll Viewport</option>
            <option value="custom">General Snapshot</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">
            Pro Tip / Note (Optional)
          </label>
          <Input
            value={step.notes || ''}
            onChange={(e) => onUpdateStep({ notes: e.target.value })}
            placeholder="e.g. Tip: You can also use keyboard shortcut Cmd+K"
          />
        </div>
      </div>

      <Separator />

      {/* Target Element & URL Context */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Compass className="h-3.5 w-3.5 text-teal-400" />
          Element Context
        </h4>

        {step.url && (
          <div className="space-y-1">
            <div className="text-[11px] text-slate-400">Page URL:</div>
            <a
              href={step.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-teal-400 hover:underline truncate block font-mono bg-slate-900/80 p-1.5 rounded border border-slate-800"
            >
              {step.url}
            </a>
          </div>
        )}

        {step.elementSelector && (
          <div className="space-y-1">
            <div className="text-[11px] text-slate-400">CSS Selector:</div>
            <div className="text-[11px] text-slate-300 font-mono bg-slate-900/80 p-1.5 rounded border border-slate-800 truncate">
              {step.elementSelector}
            </div>
          </div>
        )}
      </div>

      <Separator />

      {/* Layer Annotations List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Annotations ({(step.annotations || []).length})
          </h4>
        </div>

        {(step.annotations || []).length === 0 ? (
          <div className="text-[11px] text-slate-500 italic py-2">
            No annotations added yet. Use the top toolbar above the canvas to add Zoom Loupes, Spotlights, or Highlight boxes.
          </div>
        ) : (
          <div className="space-y-1.5">
            {step.annotations?.map((ann) => (
              <div
                key={ann.id}
                className="flex items-center justify-between p-2 rounded-md bg-slate-900/70 border border-slate-800 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-teal-400" />
                  <span className="font-medium text-slate-200 capitalize">
                    {ann.type.replace('_', ' ')}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleAnnotationVisibility(ann.id)}
                    className="p-1 text-slate-400 hover:text-slate-200 rounded hover:bg-slate-800"
                    title={ann.visible ? 'Hide' : 'Show'}
                  >
                    {ann.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-slate-600" />}
                  </button>
                  <button
                    onClick={() => deleteAnnotation(ann.id)}
                    className="p-1 text-slate-400 hover:text-red-400 rounded hover:bg-slate-800"
                    title="Delete Annotation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* Delete Step Button */}
      <div className="pt-2">
        <Button
          variant="destructive"
          size="sm"
          className="w-full justify-center"
          onClick={() => onDeleteStep(step.id)}
        >
          <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete Step
        </Button>
      </div>
    </aside>
  );
};
