import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getRecordingSession, subscribeSessionChanges } from '../lib/storage';
import { getAllGuides } from '../lib/db';
import { Guide, RecordingSession } from '../lib/types';
import { Play, Pause, Square, ExternalLink, Library, Camera, Plus } from 'lucide-react';

export const PopupApp: React.FC = () => {
  const [session, setSession] = useState<RecordingSession | null>(null);
  const [recentGuides, setRecentGuides] = useState<Guide[]>([]);
  const [guideTitle, setGuideTitle] = useState('');
  const [timerStr, setTimerStr] = useState('00:00');

  useEffect(() => {
    getRecordingSession().then(setSession);
    getAllGuides().then(guides => setRecentGuides(guides.slice(0, 4)));

    const unsub = subscribeSessionChanges((updated) => {
      setSession(updated);
      getAllGuides().then(guides => setRecentGuides(guides.slice(0, 4)));
    });

    return () => unsub();
  }, []);

  // Timer effect when recording
  useEffect(() => {
    if (!session || session.status === 'idle') return;
    const update = () => {
      const elapsed = Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000));
      const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
      const secs = String(elapsed % 60).padStart(2, '0');
      setTimerStr(`${mins}:${secs}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [session]);

  const handleStartRecording = async () => {
    const title = guideTitle.trim() || `Guide - ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    await chrome.runtime.sendMessage({ type: 'START_RECORDING', title });
    window.close();
  };

  const handlePause = async () => {
    await chrome.runtime.sendMessage({ type: 'PAUSE_RECORDING' });
  };

  const handleResume = async () => {
    await chrome.runtime.sendMessage({ type: 'RESUME_RECORDING' });
  };

  const handleSnap = async () => {
    await chrome.runtime.sendMessage({
      type: 'MANUAL_CAPTURE_STEP',
      title: 'Manual Snapshot',
      description: 'Captured screenshot of current page',
    });
  };

  const handleFinish = async () => {
    await chrome.runtime.sendMessage({ type: 'STOP_RECORDING', openEditor: true });
    window.close();
  };

  const openApp = (path: string = '') => {
    chrome.tabs.create({ url: chrome.runtime.getURL(`app/index.html${path}`) });
    window.close();
  };

  const isRecording = session?.status === 'recording';
  const isPaused = session?.status === 'paused';
  const isActive = isRecording || isPaused;

  return (
    <div>
      <div className="header">
        <div className="logo-area">
          <div className="logo-icon">SG</div>
          <span className="logo-text">ScreenGuide</span>
        </div>
        <button className="btn-icon" title="Open Library" onClick={() => openApp('#/dashboard')}>
          <Library size={16} />
        </button>
      </div>

      {isActive ? (
        <div className="card">
          <div className="active-status-box">
            <div className="status-badge">
              <span className={`dot ${isPaused ? 'pause' : 'rec'}`} />
              <span style={{ color: isPaused ? 'var(--amber)' : 'var(--rose)' }}>
                {isPaused ? 'Recording Paused' : 'Recording Live'}
              </span>
            </div>
            <span style={{ fontSize: '13px', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
              {timerStr}
            </span>
          </div>

          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-val">{session?.stepCount || 0}</div>
              <div className="stat-lbl">Steps Captured</div>
            </div>
            <div className="stat-item">
              <div className="stat-val" style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {session?.guideTitle || 'Untitled'}
              </div>
              <div className="stat-lbl">Target Guide</div>
            </div>
          </div>

          <div className="action-row" style={{ marginBottom: '8px' }}>
            {isPaused ? (
              <button className="btn-sec" onClick={handleResume} style={{ background: 'var(--amber)', color: '#0F172A' }}>
                <Play size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> Resume
              </button>
            ) : (
              <button className="btn-sec" onClick={handlePause}>
                <Pause size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> Pause
              </button>
            )}
            <button className="btn-sec" onClick={handleSnap}>
              <Camera size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> Snap
            </button>
            <button className="btn-finish" onClick={handleFinish}>
              <Square size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> Finish
            </button>
          </div>
        </div>
      ) : (
        <div className="card">
          <label className="input-label">New Guide Title</label>
          <input
            type="text"
            className="input-field"
            placeholder="e.g. How to invite team members"
            value={guideTitle}
            onChange={(e) => setGuideTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleStartRecording()}
          />
          <button className="btn-primary" onClick={handleStartRecording}>
            <Play size={16} fill="white" /> Start Recording Guide
          </button>
        </div>
      )}

      <div>
        <div className="section-title">
          <span>Recent Guides</span>
          <span
            style={{ cursor: 'pointer', color: 'var(--primary)' }}
            onClick={() => openApp('#/dashboard')}
          >
            View all →
          </span>
        </div>

        {recentGuides.length === 0 ? (
          <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
            No guides created yet. Hit start to record your first!
          </div>
        ) : (
          recentGuides.map((g) => (
            <div
              key={g.id}
              className="guide-item"
              onClick={() => openApp(`#/editor/${g.id}`)}
              title={`Open ${g.title}`}
            >
              <div>
                <div className="guide-item-title">{g.title}</div>
                <div className="guide-item-steps">{g.stepCount} steps • {new Date(g.updatedAt).toLocaleDateString()}</div>
              </div>
              <ExternalLink size={14} color="var(--text-muted)" />
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<PopupApp />);
