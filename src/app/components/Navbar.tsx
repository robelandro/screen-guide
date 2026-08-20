import React, { useEffect, useState } from 'react';
import {
  getRecordingSession,
  subscribeSessionChanges,
  getAppSettings,
  setAppSettings,
  subscribeSettingsChanges,
  AppSettings,
} from '../../lib/storage';
import { RecordingSession } from '../../lib/types';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Play, Pause, Square, ExternalLink, Settings, Check } from 'lucide-react';

interface NavbarProps {
  currentPath: string;
  guideTitle?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPath,
  guideTitle,
}) => {
  const [session, setSession] = useState<RecordingSession | null>(null);
  const [settings, setSettingsState] = useState<AppSettings>({
    showFloatingButtonWhenIdle: true,
    autoZoomLoupe: true,
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    getRecordingSession().then(setSession);
    const unsubSession = subscribeSessionChanges(setSession);

    getAppSettings().then(setSettingsState);
    const unsubSettings = subscribeSettingsChanges(setSettingsState);

    return () => {
      unsubSession();
      unsubSettings();
    };
  }, []);

  const handlePause = async () => {
    await chrome.runtime.sendMessage({ type: 'PAUSE_RECORDING' });
  };

  const handleResume = async () => {
    await chrome.runtime.sendMessage({ type: 'RESUME_RECORDING' });
  };

  const handleFinish = async () => {
    await chrome.runtime.sendMessage({ type: 'STOP_RECORDING', openSidePanel: true });
  };

  const handleOpenFullTab = () => {
    const url = chrome?.runtime?.getURL ? chrome.runtime.getURL(`app/index.html${currentPath}`) : `app/index.html${currentPath}`;
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url });
    } else {
      window.open(url, '_blank');
    }
  };

  const handleToggleFloatingButton = async (enabled: boolean) => {
    const updated = await setAppSettings({ showFloatingButtonWhenIdle: enabled });
    setSettingsState(updated);
  };

  const handleToggleAutoZoom = async (enabled: boolean) => {
    const updated = await setAppSettings({ autoZoomLoupe: enabled });
    setSettingsState(updated);
  };

  const isRecording = session?.status === 'recording';
  const isPaused = session?.status === 'paused';
  const isSessionActive = isRecording || isPaused;

  const isEditor = currentPath.startsWith('#/editor/');
  const isPlayer = currentPath.startsWith('#/player/');

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/90 backdrop-blur-md px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Brand & Breadcrumb */}
        <div className="flex items-center gap-3">
          <a href="#/dashboard" className="flex items-center gap-2.5 group">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center text-white font-bold text-xs shadow-sm shadow-teal-500/20 group-hover:scale-105 transition-transform">
              SG
            </div>
            <span className="font-bold text-sm tracking-tight text-slate-100 hidden sm:inline-block">
              ScreenGuide
            </span>
          </a>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="text-slate-600">/</span>
            {isEditor ? (
              <>
                <a href="#/dashboard" className="hover:text-teal-400 transition-colors">Library</a>
                <span className="text-slate-600">/</span>
                <span className="font-medium text-slate-200 truncate max-w-[200px]">{guideTitle || 'Editor Studio'}</span>
              </>
            ) : isPlayer ? (
              <>
                <a href="#/dashboard" className="hover:text-teal-400 transition-colors">Library</a>
                <span className="text-slate-600">/</span>
                <span className="font-medium text-slate-200">Interactive Player</span>
              </>
            ) : (
              <span className="font-medium text-slate-300">Guide Hub</span>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Live Recording Session Pill */}
          {isSessionActive && (
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/70 rounded-full px-3 py-1 text-xs mr-1">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPaused ? 'bg-amber-400' : 'bg-teal-400 animate-pulse shadow-sm shadow-teal-400'
                }`}
              />
              <span className="font-semibold text-slate-200">
                {session?.stepCount} {session?.stepCount === 1 ? 'step' : 'steps'}
              </span>

              {isPaused ? (
                <Button size="iconSm" variant="ghost" onClick={handleResume} title="Resume recording">
                  <Play className="h-3 w-3 fill-current text-slate-300" />
                </Button>
              ) : (
                <Button size="iconSm" variant="ghost" onClick={handlePause} title="Pause recording">
                  <Pause className="h-3 w-3 fill-current text-slate-300" />
                </Button>
              )}

              <Button size="sm" variant="brand" className="h-6 px-2.5 text-[11px]" onClick={handleFinish}>
                <Square className="h-2.5 w-2.5 fill-current mr-1" /> Finish
              </Button>
            </div>
          )}

          {/* Settings Button */}
          <Button
            variant="ghost"
            size="iconSm"
            onClick={() => setIsSettingsOpen(true)}
            title="ScreenGuide Settings"
          >
            <Settings className="h-4 w-4 text-slate-400" />
          </Button>

          {/* Expand to Tab button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenFullTab}
            title="Open in full browser tab"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Full Tab</span>
          </Button>
        </div>
      </header>

      {/* Extension Settings Dialog */}
      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-teal-400" />
              ScreenGuide Settings
            </DialogTitle>
            <DialogDescription>
              Configure in-page floating button visibility and automated recording preferences.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            {/* Setting 1: Floating button when idle */}
            <div className="flex items-start justify-between gap-4 p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-200">
                  Floating button on web pages
                </div>
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  Show the compact <code className="text-teal-400 bg-slate-950 px-1 py-0.5 rounded">📸 Auto-Snap</code> button on web pages when not actively recording.
                </div>
              </div>

              <input
                type="checkbox"
                checked={settings.showFloatingButtonWhenIdle}
                onChange={(e) => handleToggleFloatingButton(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-700 bg-slate-950 text-teal-500 focus:ring-teal-500 cursor-pointer"
              />
            </div>

            {/* Setting 2: Auto zoom loupe */}
            <div className="flex items-start justify-between gap-4 p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-200">
                  Auto-generate zoom loupes
                </div>
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  Automatically add high-precision magnifier loupes when clicking small icons or narrow buttons.
                </div>
              </div>

              <input
                type="checkbox"
                checked={settings.autoZoomLoupe}
                onChange={(e) => handleToggleAutoZoom(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-700 bg-slate-950 text-teal-500 focus:ring-teal-500 cursor-pointer"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="brand" onClick={() => setIsSettingsOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
