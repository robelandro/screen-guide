import React from 'react';
import { Step } from '../../lib/types';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Plus, ArrowUp, ArrowDown, Copy, Trash2, Camera, Upload, Layers } from 'lucide-react';

interface StepListSidebarProps {
  steps: Step[];
  selectedStepId: string | null;
  onSelectStep: (stepId: string) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onDuplicate: (step: Step) => void;
  onDelete: (stepId: string) => void;
  onAddStepFromTab: () => void;
  onAddStepFromImage: (file: File) => void;
}

export const StepListSidebar: React.FC<StepListSidebarProps> = ({
  steps,
  selectedStepId,
  onSelectStep,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onDelete,
  onAddStepFromTab,
  onAddStepFromImage,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAddStepFromImage(file);
      e.target.value = '';
    }
  };

  return (
    <aside className="w-full md:w-72 bg-slate-950/70 border-r border-slate-800 flex flex-col flex-shrink-0 select-none">
      {/* Header */}
      <div className="h-12 px-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tracking-wider uppercase text-slate-400">
            Steps
          </span>
          <Badge variant="secondary" className="px-1.5 py-0 text-[10px] h-4">
            {steps.length}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={onAddStepFromTab}
            title="Snap active browser tab as new step"
          >
            <Camera className="h-3 w-3 mr-1 text-teal-400" /> Snap
          </Button>

          <Button
            variant="outline"
            size="iconSm"
            className="h-7 w-7"
            onClick={() => fileInputRef.current?.click()}
            title="Upload image"
          >
            <Upload className="h-3 w-3 text-slate-300" />
          </Button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            className="hidden"
          />
        </div>
      </div>

      {/* Steps List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {steps.length === 0 ? (
          <div className="py-12 text-center text-slate-500 text-xs px-4">
            <Layers className="h-6 w-6 mx-auto mb-2 opacity-50" />
            No steps yet. Click <strong>Snap</strong> to capture a screenshot from your current tab.
          </div>
        ) : (
          steps.map((step, index) => {
            const isSelected = step.id === selectedStepId;
            return (
              <div
                key={step.id}
                onClick={() => onSelectStep(step.id)}
                className={`group relative flex items-center gap-2.5 p-2 rounded-lg cursor-pointer border transition-all ${
                  isSelected
                    ? 'bg-teal-950/40 border-teal-500/50 shadow-sm shadow-teal-950/20'
                    : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
                }`}
              >
                {/* Step Order Number */}
                <div
                  className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${
                    isSelected
                      ? 'bg-teal-500 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {index + 1}
                </div>

                {/* Step Thumbnail */}
                <div className="h-9 w-14 rounded bg-slate-950 overflow-hidden flex-shrink-0 border border-slate-800">
                  {step.annotatedScreenshot || step.rawScreenshot ? (
                    <img
                      src={step.annotatedScreenshot || step.rawScreenshot}
                      alt={step.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-700 text-[10px]">
                      IMG
                    </div>
                  )}
                </div>

                {/* Step Title & Action */}
                <div className="flex-1 min-w-0 pr-1">
                  <div className="text-xs font-semibold text-slate-200 truncate leading-tight">
                    {step.title || `Step ${index + 1}`}
                  </div>
                  <div className="text-[10px] text-teal-400/80 truncate capitalize">
                    {step.actionType || 'interaction'}
                  </div>
                </div>

                {/* Hover Actions */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                  {index > 0 && (
                    <button
                      onClick={() => onMoveUp(index)}
                      className="p-1 hover:text-slate-100 text-slate-400 rounded hover:bg-slate-800"
                      title="Move Up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                  )}
                  {index < steps.length - 1 && (
                    <button
                      onClick={() => onMoveDown(index)}
                      className="p-1 hover:text-slate-100 text-slate-400 rounded hover:bg-slate-800"
                      title="Move Down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    onClick={() => onDuplicate(step)}
                    className="p-1 hover:text-slate-100 text-slate-400 rounded hover:bg-slate-800"
                    title="Duplicate"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => onDelete(step.id)}
                    className="p-1 hover:text-red-400 text-slate-400 rounded hover:bg-slate-800"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
