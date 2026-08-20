import React, { useEffect, useState } from 'react';
import { Guide, Step, RecordingSession } from '../../lib/types';
import {
  getAllGuides,
  createGuide,
  deleteGuide,
  duplicateGuide,
  getStepsForGuide,
  mergeGuides,
} from '../../lib/db';
import { getRecordingSession, subscribeSessionChanges } from '../../lib/storage';
import { importGuideFromJSON } from '../../lib/exporters/json-exporter';
import { ExportModal } from '../components/ExportModal';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import {
  Plus,
  Search,
  BookOpen,
  Edit3,
  Download,
  Copy,
  Trash2,
  Upload,
  Calendar,
  Layers,
  Sparkles,
  ExternalLink,
  Play,
  Pause,
  Square,
  Radio,
  Merge,
  ArrowUp,
  ArrowDown,
  CheckSquare,
  Square as SquareIcon,
  X,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [exportGuideData, setExportGuideData] = useState<{ guide: Guide; steps: Step[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<RecordingSession | null>(null);

  // Multi-select & Merge states
  const [selectedGuideIds, setSelectedGuideIds] = useState<string[]>([]);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergeTitle, setMergeTitle] = useState('');
  const [mergeDesc, setMergeDesc] = useState('');
  const [orderedMergeIds, setOrderedMergeIds] = useState<string[]>([]);
  const [keepOriginals, setKeepOriginals] = useState(true);
  const [isMerging, setIsMerging] = useState(false);

  const loadGuides = async () => {
    setLoading(true);
    try {
      const list = await getAllGuides();
      setGuides(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGuides();
    getRecordingSession().then(setSession);
    const unsub = subscribeSessionChanges(setSession);
    return () => unsub();
  }, []);

  const openGuideInFullStudio = (guideId: string) => {
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create && chrome.runtime?.getURL) {
      chrome.tabs.create({ url: chrome.runtime.getURL(`app/index.html#/editor/${guideId}`) });
    } else {
      window.open(`#/editor/${guideId}`, '_blank');
    }
  };

  const openPlayerInTab = (guideId: string) => {
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create && chrome.runtime?.getURL) {
      chrome.tabs.create({ url: chrome.runtime.getURL(`app/index.html#/player/${guideId}`) });
    } else {
      window.open(`#/player/${guideId}`, '_blank');
    }
  };

  const handleStartRecording = async () => {
    const title = `Guide - ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    await chrome.runtime.sendMessage({ type: 'START_RECORDING', title });
  };

  const handlePause = async () => {
    await chrome.runtime.sendMessage({ type: 'PAUSE_RECORDING' });
  };

  const handleResume = async () => {
    await chrome.runtime.sendMessage({ type: 'RESUME_RECORDING' });
  };

  const handleFinish = async () => {
    await chrome.runtime.sendMessage({ type: 'STOP_RECORDING', openSidePanel: true });
  };

  const handleCreateGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const guide = await createGuide(newTitle, newDesc);
    setIsNewModalOpen(false);
    setNewTitle('');
    setNewDesc('');
    openGuideInFullStudio(guide.id);
  };

  const handleDeleteGuide = async (id: string, title: string) => {
    if (confirm(`Are you sure you want to delete "${title}" and all its steps?`)) {
      await deleteGuide(id);
      setSelectedGuideIds((prev) => prev.filter((gid) => gid !== id));
      await loadGuides();
    }
  };

  const handleDuplicateGuide = async (id: string) => {
    await duplicateGuide(id);
    await loadGuides();
  };

  const handleOpenExport = async (guide: Guide) => {
    const steps = await getStepsForGuide(guide.id);
    setExportGuideData({ guide, steps });
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = await importGuideFromJSON(text);
      await loadGuides();
      openGuideInFullStudio(imported.id);
    } catch (err: any) {
      alert(`Import failed: ${err?.message || 'Invalid format'}`);
    }
    e.target.value = '';
  };

  // Toggle selection of a single guide
  const toggleSelectGuide = (id: string) => {
    setSelectedGuideIds((prev) =>
      prev.includes(id) ? prev.filter((gid) => gid !== id) : [...prev, id]
    );
  };

  // Toggle select all
  const toggleSelectAll = () => {
    if (selectedGuideIds.length === filteredGuides.length) {
      setSelectedGuideIds([]);
    } else {
      setSelectedGuideIds(filteredGuides.map((g) => g.id));
    }
  };

  // Open Merge Dialog
  const handleOpenMergeDialog = () => {
    if (selectedGuideIds.length < 2) return;
    const selectedG = guides.filter((g) => selectedGuideIds.includes(g.id));
    const defaultTitle = `Merged: ${selectedG.map((g) => g.title).join(' + ')}`;
    setMergeTitle(defaultTitle);
    setMergeDesc(`Combined guide containing ${selectedG.reduce((acc, g) => acc + g.stepCount, 0)} steps.`);
    setOrderedMergeIds([...selectedGuideIds]);
    setIsMergeModalOpen(true);
  };

  const handleMoveMergeGuide = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= orderedMergeIds.length) return;
    const next = [...orderedMergeIds];
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;
    setOrderedMergeIds(next);
  };

  const handleConfirmMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeTitle.trim() || orderedMergeIds.length < 2) return;
    setIsMerging(true);
    try {
      const merged = await mergeGuides(orderedMergeIds, mergeTitle, mergeDesc, keepOriginals);
      setIsMergeModalOpen(false);
      setSelectedGuideIds([]);
      await loadGuides();
      openGuideInFullStudio(merged.id);
    } catch (err: any) {
      alert(`Merge failed: ${err?.message || String(err)}`);
    } finally {
      setIsMerging(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (
      confirm(
        `Are you sure you want to delete all ${selectedGuideIds.length} selected guides?`
      )
    ) {
      for (const id of selectedGuideIds) {
        await deleteGuide(id);
      }
      setSelectedGuideIds([]);
      await loadGuides();
    }
  };

  const filteredGuides = guides.filter(
    (g) =>
      g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isRecording = session?.status === 'recording';
  const isPaused = session?.status === 'paused';
  const isSessionActive = isRecording || isPaused;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8 pb-24">
      {/* Live Recording Companion Card */}
      {isSessionActive && (
        <Card className="border-teal-500/40 bg-gradient-to-r from-teal-950/40 via-slate-900/90 to-cyan-950/30 shadow-lg shadow-teal-950/30">
          <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative">
                <span
                  className={`flex h-3.5 w-3.5 rounded-full ${
                    isPaused ? 'bg-amber-400' : 'bg-teal-400'
                  }`}
                />
                {!isPaused && (
                  <span className="absolute -inset-1 rounded-full bg-teal-400 opacity-40 animate-ping" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-100">
                    {isPaused ? 'Recording Paused' : 'Live Auto-Capture Recording'}
                  </h3>
                  <Badge variant={isPaused ? 'amber' : 'default'} className="text-[10px]">
                    {session?.stepCount} {session?.stepCount === 1 ? 'step' : 'steps'}
                  </Badge>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Clicks and input changes on your active tab are being automatically snapped.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              {isPaused ? (
                <Button size="sm" variant="secondary" onClick={handleResume}>
                  <Play className="h-3.5 w-3.5 fill-current" /> Resume
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={handlePause}>
                  <Pause className="h-3.5 w-3.5 fill-current" /> Pause
                </Button>
              )}
              <Button size="sm" variant="brand" onClick={handleFinish}>
                <Square className="h-3.5 w-3.5 fill-current" /> Finish & Edit in Studio ↗
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-teal-400" />
            Step-by-Step Guidelines & Tutorials
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Capture, annotate, merge, and export interactive offline user guides with zoom loupes & spotlights.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <label>
            <Button variant="secondary" size="sm" asChild>
              <span className="cursor-pointer">
                <Upload className="h-3.5 w-3.5 mr-1.5" /> Import JSON
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportJSON}
                  className="hidden"
                />
              </span>
            </Button>
          </label>

          <Button variant="secondary" size="sm" onClick={handleStartRecording}>
            <Radio className="h-3.5 w-3.5 text-teal-400 mr-1.5" /> Start Recording
          </Button>

          <Button variant="brand" size="sm" onClick={() => setIsNewModalOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> New Guide
          </Button>
        </div>
      </div>

      {/* Search & Selection Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <Input
              type="text"
              placeholder="Search guides by title or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-900/60"
            />
          </div>

          {filteredGuides.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="text-xs text-slate-300"
              onClick={toggleSelectAll}
            >
              {selectedGuideIds.length === filteredGuides.length && filteredGuides.length > 0 ? (
                <>
                  <CheckSquare className="h-3.5 w-3.5 mr-1.5 text-teal-400" /> Deselect All
                </>
              ) : (
                <>
                  <SquareIcon className="h-3.5 w-3.5 mr-1.5 text-slate-400" /> Select All ({filteredGuides.length})
                </>
              )}
            </Button>
          )}
        </div>

        <div className="text-xs text-slate-400 font-medium">
          {filteredGuides.length} {filteredGuides.length === 1 ? 'guide' : 'guides'} available
        </div>
      </div>

      {/* Guides Grid */}
      {loading ? (
        <div className="py-20 text-center text-slate-500 text-sm">
          Loading offline guides...
        </div>
      ) : filteredGuides.length === 0 ? (
        <Card className="border-dashed border-slate-800 bg-slate-900/30 p-12 text-center">
          <div className="text-4xl mb-3">📖</div>
          <h3 className="text-base font-semibold text-slate-200 mb-1">
            No Guidelines Found
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto mb-5">
            {searchQuery
              ? 'No guides match your search criteria.'
              : 'Click "Start Recording" to auto-capture clicks on your active page, or create a blank guide.'}
          </p>
          <Button variant="brand" size="sm" onClick={() => setIsNewModalOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> Create First Guide
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGuides.map((guide) => {
            const isSelected = selectedGuideIds.includes(guide.id);
            return (
              <Card
                key={guide.id}
                className={`group overflow-hidden border transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-teal-500 bg-teal-950/20 shadow-lg shadow-teal-950/30 ring-1 ring-teal-500'
                    : 'border-slate-800/80 bg-slate-900/70 hover:border-teal-500/40 hover:shadow-lg hover:shadow-teal-950/20'
                }`}
              >
                <div>
                  {/* Thumbnail & Select Checkbox */}
                  <div className="relative aspect-video w-full bg-slate-950 overflow-hidden border-b border-slate-800/80">
                    {/* Selection Checkbox */}
                    <div
                      className="absolute top-2.5 left-2.5 z-20 cursor-pointer p-1 bg-slate-950/80 backdrop-blur-md rounded-md border border-slate-700 hover:border-teal-400 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectGuide(guide.id);
                      }}
                      title={isSelected ? 'Deselect guide' : 'Select guide for merging or batch actions'}
                    >
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 text-teal-400" />
                      ) : (
                        <SquareIcon className="h-4 w-4 text-slate-400" />
                      )}
                    </div>

                    <div
                      className="w-full h-full cursor-pointer"
                      onClick={() => openGuideInFullStudio(guide.id)}
                      title="Click to open in Full Studio editor"
                    >
                      {guide.coverImage ? (
                        <img
                          src={guide.coverImage}
                          alt={guide.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 gap-2">
                          <Layers className="h-8 w-8 text-slate-700" />
                          <span className="text-[11px]">No screenshot</span>
                        </div>
                      )}
                    </div>

                    <Badge
                      variant="default"
                      className="absolute bottom-2.5 right-2.5 bg-slate-950/80 backdrop-blur-sm border-slate-700/80 text-[10px]"
                    >
                      {guide.stepCount} {guide.stepCount === 1 ? 'step' : 'steps'}
                    </Badge>
                  </div>

                  {/* Content */}
                  <CardHeader className="p-4 pb-2">
                    <CardTitle
                      className="text-sm line-clamp-1 cursor-pointer hover:text-teal-400 transition-colors"
                      onClick={() => openGuideInFullStudio(guide.id)}
                      title={guide.title}
                    >
                      {guide.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-2 text-xs text-slate-400 min-h-[32px]">
                      {guide.description || 'Interactive step-by-step tutorial.'}
                    </CardDescription>
                  </CardHeader>
                </div>

                {/* Footer Actions */}
                <CardFooter className="p-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <Calendar className="h-3 w-3" />
                    {new Date(guide.updatedAt).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => openPlayerInTab(guide.id)}
                      title="Interactive Walkthrough Player"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => openGuideInFullStudio(guide.id)}
                      title="Edit in Full Studio"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-teal-400" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => handleOpenExport(guide)}
                      title="Export (HTML, PDF, Markdown, ZIP)"
                    >
                      <Download className="h-3.5 w-3.5 text-slate-300" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => handleDuplicateGuide(guide.id)}
                      title="Duplicate Guide"
                    >
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => handleDeleteGuide(guide.id, guide.title)}
                      title="Delete Guide"
                      className="hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Multi-Selection Sticky Bottom Action Floating Bar */}
      {selectedGuideIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 border border-teal-500/50 shadow-2xl backdrop-blur-md rounded-full px-5 py-2.5 flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center gap-2">
            <Badge variant="default" className="text-xs px-2 py-0.5 font-bold">
              {selectedGuideIds.length} selected
            </Badge>
            <span className="text-xs text-slate-300 hidden sm:inline">
              guides chosen
            </span>
          </div>

          <div className="h-4 w-[1px] bg-slate-800" />

          <div className="flex items-center gap-2">
            <Button
              variant="brand"
              size="sm"
              onClick={handleOpenMergeDialog}
              disabled={selectedGuideIds.length < 2}
              title={
                selectedGuideIds.length < 2
                  ? 'Select at least 2 guides to merge'
                  : 'Combine selected guides into one comprehensive guide'
              }
            >
              <Merge className="h-3.5 w-3.5 mr-1" />
              <span>Merge Guides</span>
            </Button>

            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
              title="Delete all selected guides"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
            </Button>

            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => setSelectedGuideIds([])}
              title="Cancel selection"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Merge Guides Dialog */}
      <Dialog open={isMergeModalOpen} onOpenChange={setIsMergeModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Merge className="h-4 w-4 text-teal-400" />
              Merge Selected Guides
            </DialogTitle>
            <DialogDescription>
              Combine {orderedMergeIds.length} guides into a single continuous step-by-step tutorial.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmMerge} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Merged Guide Title
              </label>
              <Input
                required
                autoFocus
                value={mergeTitle}
                onChange={(e) => setMergeTitle(e.target.value)}
                placeholder="e.g. Complete User Onboarding Guide"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Description (Optional)
              </label>
              <Textarea
                rows={2}
                value={mergeDesc}
                onChange={(e) => setMergeDesc(e.target.value)}
                placeholder="Overview of the combined guideline..."
              />
            </div>

            {/* Sequence Reordering List */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span>Step Sequence Order</span>
                <span className="text-[11px] font-normal text-slate-400">
                  Use arrows to order which guide's steps appear first
                </span>
              </label>

              <div className="space-y-1.5 max-h-48 overflow-y-auto p-1 bg-slate-950/60 rounded-lg border border-slate-800">
                {orderedMergeIds.map((gId, index) => {
                  const g = guides.find((item) => item.id === gId);
                  if (!g) return null;
                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between p-2 rounded bg-slate-900 border border-slate-800 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <Badge variant="outline" className="font-mono text-[10px] h-5 w-5 p-0 justify-center">
                          {index + 1}
                        </Badge>
                        <div className="truncate font-medium text-slate-200">
                          {g.title}
                        </div>
                        <Badge variant="secondary" className="text-[10px] shrink-0">
                          {g.stepCount} steps
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveMergeGuide(index, 'up')}
                          disabled={index === 0}
                          className="p-1 hover:text-slate-100 disabled:opacity-30 text-slate-400 rounded hover:bg-slate-800 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveMergeGuide(index, 'down')}
                          disabled={index === orderedMergeIds.length - 1}
                          className="p-1 hover:text-slate-100 disabled:opacity-30 text-slate-400 rounded hover:bg-slate-800 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Keep original guides checkbox */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="keep-originals-check"
                checked={keepOriginals}
                onChange={(e) => setKeepOriginals(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-teal-500 focus:ring-teal-500 cursor-pointer"
              />
              <label
                htmlFor="keep-originals-check"
                className="text-xs text-slate-300 cursor-pointer select-none"
              >
                Keep individual original guides after merging
              </label>
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsMergeModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="brand" disabled={isMerging}>
                <Merge className="h-3.5 w-3.5 mr-1" />
                {isMerging ? 'Merging Guides...' : 'Merge into New Guide ↗'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Guide Dialog */}
      <Dialog open={isNewModalOpen} onOpenChange={setIsNewModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Guide</DialogTitle>
            <DialogDescription>
              Provide a name and description to create a guideline tutorial.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateGuide} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Guide Title
              </label>
              <Input
                required
                autoFocus
                placeholder="e.g. How to Invite Team Members"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Description (Optional)
              </label>
              <Textarea
                placeholder="Brief summary of what this guide covers..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                rows={3}
              />
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsNewModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="brand">
                Create & Open Studio ↗
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Export Dialog */}
      {exportGuideData && (
        <ExportModal
          guide={exportGuideData.guide}
          steps={exportGuideData.steps}
          onClose={() => setExportGuideData(null)}
        />
      )}
    </div>
  );
};
