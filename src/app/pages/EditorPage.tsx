import React, { useEffect, useState } from 'react';
import { Guide, Step, Annotation } from '../../lib/types';
import {
  getGuide,
  getStepsForGuide,
  updateGuide,
  updateStep,
  addStep,
  deleteStep,
  reorderSteps,
} from '../../lib/db';
import { StepListSidebar } from '../components/StepListSidebar';
import { CanvasAnnotator } from '../components/CanvasAnnotator';
import { StepEditorPanel } from '../components/StepEditorPanel';
import { ExportModal } from '../components/ExportModal';
import { exportAnnotatedImage } from '../../lib/annotator';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { BookOpen, Download, Check, Save, Sparkles, ArrowLeft, Layers, Edit } from 'lucide-react';

interface EditorPageProps {
  guideId: string;
}

export const EditorPage: React.FC<EditorPageProps> = ({ guideId }) => {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  const loadData = async () => {
    const g = await getGuide(guideId);
    if (!g) {
      window.location.hash = '#/dashboard';
      return;
    }
    setGuide(g);

    const s = await getStepsForGuide(guideId);
    setSteps(s);
    if (s.length > 0 && !selectedStepId) {
      setSelectedStepId(s[0].id);
    }
  };

  useEffect(() => {
    loadData();
  }, [guideId]);

  const selectedStep = steps.find((s) => s.id === selectedStepId) || steps[0] || null;

  const handleUpdateStep = async (partial: Partial<Step>) => {
    if (!selectedStep) return;
    setSaveStatus('saving');

    const updated = await updateStep({ id: selectedStep.id, ...partial });

    if (partial.annotations && selectedStep.rawScreenshot) {
      exportAnnotatedImage(selectedStep.rawScreenshot, partial.annotations).then((cached) => {
        updateStep({ id: selectedStep.id, annotatedScreenshot: cached });
      });
    }

    setSteps(steps.map((s) => (s.id === updated.id ? updated : s)));
    setTimeout(() => setSaveStatus('saved'), 300);
  };

  const handleAnnotationsChange = (annotations: Annotation[]) => {
    handleUpdateStep({ annotations });
  };

  const handleMoveStep = async (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= steps.length) return;

    const reordered = [...steps];
    const temp = reordered[index];
    reordered[index] = reordered[targetIdx];
    reordered[targetIdx] = temp;

    const orderedIds = reordered.map((s) => s.id);
    await reorderSteps(guideId, orderedIds);
    await loadData();
  };

  const handleDeleteStep = async (stepId: string) => {
    await deleteStep(stepId, guideId);
    const remaining = steps.filter((s) => s.id !== stepId);
    setSteps(remaining);
    if (selectedStepId === stepId) {
      setSelectedStepId(remaining.length > 0 ? remaining[0].id : null);
    }
    await loadData();
  };

  const handleDuplicateStep = async (step: Step) => {
    const newStep = await addStep({
      guideId: step.guideId,
      order: steps.length + 1,
      title: `${step.title} (Copy)`,
      description: step.description,
      notes: step.notes,
      actionType: step.actionType,
      url: step.url,
      pageTitle: step.pageTitle,
      elementSelector: step.elementSelector,
      elementTag: step.elementTag,
      elementText: step.elementText,
      targetBox: step.targetBox ? { ...step.targetBox } : undefined,
      rawScreenshot: step.rawScreenshot,
      annotatedScreenshot: step.annotatedScreenshot,
      annotations: JSON.parse(JSON.stringify(step.annotations || [])),
    });
    await loadData();
    setSelectedStepId(newStep.id);
  };

  const handleAddStepFromTab = async () => {
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'MANUAL_CAPTURE_STEP',
        title: 'New Snapshot Step',
        description: 'Captured step from browser tab',
      });
      if (res?.success && res.step) {
        await loadData();
        setSelectedStepId(res.step.id);
      }
    } catch (e) {
      alert('Failed to capture active tab: ' + String(e));
    }
  };

  const handleAddStepFromImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const newStep = await addStep({
        guideId,
        order: steps.length + 1,
        title: file.name.replace(/\.[^/.]+$/, ''),
        description: 'Uploaded step image.',
        actionType: 'custom',
        url: '',
        pageTitle: '',
        rawScreenshot: dataUrl,
        annotations: [],
      });
      await loadData();
      setSelectedStepId(newStep.id);
    };
    reader.readAsDataURL(file);
  };

  if (!guide) {
    return (
      <div className="h-[calc(100vh-3.5rem)] flex items-center justify-center text-slate-500 text-sm">
        Loading editor studio...
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-3.5rem)] overflow-hidden bg-slate-950">
      {/* Left Sidebar: Step Thumbnails List */}
      <StepListSidebar
        steps={steps}
        selectedStepId={selectedStep?.id || null}
        onSelectStep={setSelectedStepId}
        onMoveUp={(idx) => handleMoveStep(idx, 'up')}
        onMoveDown={(idx) => handleMoveStep(idx, 'down')}
        onDuplicate={handleDuplicateStep}
        onDelete={handleDeleteStep}
        onAddStepFromTab={handleAddStepFromTab}
        onAddStepFromImage={handleAddStepFromImage}
      />

      {/* Center: Canvas Annotator Workspace */}
      <main className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Editor Top Sub-Header */}
        <div className="h-12 bg-slate-900/80 border-b border-slate-800 px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <input
              type="text"
              value={guide.title}
              onChange={(e) => {
                const title = e.target.value;
                setGuide({ ...guide, title });
                updateGuide({ id: guide.id, title });
              }}
              className="bg-transparent border border-transparent hover:border-slate-700 focus:border-teal-500 focus:bg-slate-950/80 rounded px-2 py-1 text-sm font-bold text-slate-100 outline-none truncate max-w-sm transition-colors"
            />

            <Badge variant="outline" className="text-[10px] hidden sm:flex items-center gap-1 text-emerald-400 border-emerald-500/30">
              <Check className="h-3 w-3" /> {saveStatus === 'saving' ? 'Saving...' : 'Saved offline'}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.location.hash = `#/player/${guide.id}`;
              }}
            >
              <BookOpen className="h-3.5 w-3.5 mr-1 text-emerald-400" />
              <span className="hidden sm:inline">Walkthrough Player</span>
            </Button>

            <Button
              variant="brand"
              size="sm"
              onClick={() => setIsExportOpen(true)}
            >
              <Download className="h-3.5 w-3.5 mr-1" />
              <span>Export</span>
            </Button>
          </div>
        </div>

        {/* Canvas or Empty State */}
        {selectedStep ? (
          <CanvasAnnotator
            screenshotUrl={selectedStep.rawScreenshot}
            annotations={selectedStep.annotations || []}
            stepOrder={selectedStep.order}
            targetBox={selectedStep.targetBox}
            onChange={handleAnnotationsChange}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-3">
            <Layers className="h-12 w-12 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-300">No Step Selected</h3>
            <p className="text-xs text-slate-500 max-w-sm text-center">
              Click <strong>Snap</strong> in the left sidebar or upload an image to begin editing.
            </p>
          </div>
        )}
      </main>

      {/* Right Sidebar: Step Property Editor */}
      {selectedStep && (
        <StepEditorPanel
          step={selectedStep}
          onUpdateStep={handleUpdateStep}
          onDeleteStep={handleDeleteStep}
        />
      )}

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
