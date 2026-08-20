import { RecordingSession } from '../lib/types';

export class FloatingToolbar {
  private hostEl: HTMLDivElement | null = null;
  private shadowRoot: ShadowRoot | null = null;
  private timerInterval: any = null;
  private isDragging: boolean = false;
  private dragStartX: number = 0;
  private dragStartY: number = 0;
  private currentSession: RecordingSession | null = null;

  public onStart?: () => void;
  public onPause?: () => void;
  public onResume?: () => void;
  public onManualCapture?: () => void;
  public onToggleInspect?: (enabled: boolean) => void;
  public onFinish?: () => void;
  public onCancel?: () => void;

  public mount(session: RecordingSession) {
    this.currentSession = session;

    if (!this.hostEl) {
      this.hostEl = document.createElement('div');
      this.hostEl.id = 'sg-floating-toolbar-root';
      Object.assign(this.hostEl.style, {
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: '2147483647',
        userSelect: 'none',
        display: 'block',
      });

      this.shadowRoot = this.hostEl.attachShadow({ mode: 'open' });
      this.renderStyles();
      document.documentElement.appendChild(this.hostEl);
      this.setupGlobalDrag();
    }

    this.renderContent(session);
    this.setupEvents(session);

    if (session.status === 'recording' || session.status === 'paused') {
      this.startTimer(session.startedAt || Date.now());
    } else {
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
    }
  }

  public hide() {
    if (this.hostEl) {
      this.hostEl.style.display = 'none';
    }
  }

  public show() {
    if (this.hostEl) {
      this.hostEl.style.display = 'block';
    }
  }

  public unmount() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this.hostEl) {
      this.hostEl.remove();
      this.hostEl = null;
      this.shadowRoot = null;
    }
  }

  public update(session: RecordingSession) {
    this.mount(session);
  }

  public flashStepToast(title: string) {
    if (!this.shadowRoot) return;
    const toast = this.shadowRoot.getElementById('sg-live-toast');
    if (toast) {
      toast.textContent = `✓ Captured: ${title.slice(0, 28)}`;
      toast.classList.add('visible');
      setTimeout(() => {
        toast.classList.remove('visible');
      }, 2500);
    }
  }

  private startTimer(startedAt: number) {
    if (this.timerInterval) clearInterval(this.timerInterval);
    const updateTime = () => {
      if (!this.shadowRoot) return;
      const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
      const secs = String(elapsed % 60).padStart(2, '0');
      const timerEl = this.shadowRoot.getElementById('sg-timer');
      if (timerEl) timerEl.textContent = `${mins}:${secs}`;
    };

    updateTime();
    this.timerInterval = setInterval(updateTime, 1000);
  }

  private renderStyles() {
    if (!this.shadowRoot) return;
    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
      
      .toolbar-wrapper {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 8px;
      }

      /* Compact Idle Quick-Launch Pill */
      .quick-launch-btn {
        display: flex;
        align-items: center;
        gap: 8px;
        background: linear-gradient(135deg, #0D9488, #06B6D4);
        color: #FFFFFF;
        padding: 9px 16px;
        border-radius: 9999px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        border: none;
        box-shadow: 0 4px 20px rgba(13, 148, 136, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.2);
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .quick-launch-btn:hover {
        transform: translateY(-2px) scale(1.02);
        filter: brightness(1.15);
        box-shadow: 0 8px 24px rgba(13, 148, 136, 0.6);
      }
      .quick-launch-btn:active {
        transform: scale(0.98);
      }

      .live-toast {
        background: linear-gradient(135deg, #0D9488, #06B6D4);
        color: #FFFFFF;
        padding: 6px 14px;
        border-radius: 9999px;
        font-size: 12px;
        font-weight: 700;
        box-shadow: 0 4px 14px rgba(13, 148, 136, 0.5);
        opacity: 0;
        transform: translateY(6px);
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        pointer-events: none;
        max-width: 280px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .live-toast.visible {
        opacity: 1;
        transform: translateY(0);
      }

      /* Active Recording Card */
      .toolbar-card {
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(11, 17, 26, 0.95);
        border: 1px solid rgba(20, 184, 166, 0.45);
        backdrop-filter: blur(16px);
        padding: 8px 14px;
        border-radius: 9999px;
        box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.7), 0 0 20px rgba(13, 148, 136, 0.3);
        color: #F8FAFC;
      }

      .drag-handle {
        cursor: grab;
        display: flex;
        align-items: center;
        color: #2DD4BF;
        padding: 2px;
      }
      .drag-handle:active { cursor: grabbing; }

      .status-pill {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 700;
        color: #E2E8F0;
      }

      .status-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
      }
      .status-dot.recording {
        background: #14B8A6;
        box-shadow: 0 0 10px #14B8A6, 0 0 20px #06B6D4;
        animation: pulse 1.5s infinite;
      }
      .status-dot.paused {
        background: #F59E0B;
        box-shadow: 0 0 8px #F59E0B;
      }

      @keyframes pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.4; transform: scale(0.85); }
      }

      .timer {
        font-size: 12px;
        font-family: monospace;
        color: #94A3B8;
        font-weight: 600;
      }

      .divider {
        width: 1px;
        height: 18px;
        background: rgba(255, 255, 255, 0.15);
      }

      .badge {
        background: rgba(13, 148, 136, 0.25);
        color: #2DD4BF;
        border: 1px solid rgba(20, 184, 166, 0.5);
        padding: 2px 8px;
        border-radius: 9999px;
        font-size: 11px;
        font-weight: 700;
      }

      .btn-group {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 6px 12px;
        border-radius: 9999px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        border: none;
        transition: all 0.15s ease;
      }

      .btn-pause {
        background: #1E293B;
        color: #F8FAFC;
        border: 1px solid #334155;
      }
      .btn-pause:hover { background: #334155; }

      .btn-resume {
        background: #F59E0B;
        color: #0F172A;
      }
      .btn-resume:hover { background: #D97706; }

      .btn-tool {
        background: transparent;
        color: #94A3B8;
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 6px 10px;
      }
      .btn-tool:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #FFFFFF;
      }
      .btn-tool.active {
        background: rgba(13, 148, 136, 0.35);
        border-color: #14B8A6;
        color: #2DD4BF;
      }

      .btn-finish {
        background: linear-gradient(135deg, #0D9488, #06B6D4);
        color: #FFFFFF;
        box-shadow: 0 0 14px rgba(13, 148, 136, 0.5);
      }
      .btn-finish:hover {
        filter: brightness(1.15);
      }

      .btn-close {
        background: transparent;
        color: #64748B;
        border: none;
        cursor: pointer;
        padding: 4px 6px;
        font-size: 14px;
        border-radius: 50%;
      }
      .btn-close:hover {
        color: #EF4444;
        background: rgba(239, 68, 68, 0.1);
      }
    `;
    this.shadowRoot.appendChild(style);
  }

  private renderContent(session: RecordingSession) {
    if (!this.shadowRoot) return;

    let existingWrapper = this.shadowRoot.getElementById('sg-wrapper');
    if (!existingWrapper) {
      existingWrapper = document.createElement('div');
      existingWrapper.id = 'sg-wrapper';
      existingWrapper.className = 'toolbar-wrapper';
      this.shadowRoot.appendChild(existingWrapper);
    }

    const isActive = session.status === 'recording' || session.status === 'paused';

    if (!isActive) {
      existingWrapper.innerHTML = `
        <button class="quick-launch-btn" id="sg-btn-quick-start" title="Start auto-recording user guidelines on this page">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
          <span>Auto-Snap Guide</span>
        </button>
      `;
    } else {
      const isPaused = session.status === 'paused';
      existingWrapper.innerHTML = `
        <div class="live-toast" id="sg-live-toast">Auto-Capture Active</div>

        <div class="toolbar-card" id="sg-toolbar-container">
          <div class="drag-handle" id="sg-drag-handle" title="Drag toolbar">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/></svg>
          </div>

          <div class="status-pill">
            <span class="status-dot ${isPaused ? 'paused' : 'recording'}" id="sg-status-dot"></span>
            <span id="sg-status-text">${isPaused ? 'Paused' : 'Auto-Snap ON'}</span>
          </div>

          <span class="timer" id="sg-timer">00:00</span>

          <span class="badge" id="sg-steps-count">${session.stepCount} ${session.stepCount === 1 ? 'step' : 'steps'}</span>

          <div class="divider"></div>

          <div class="btn-group">
            <button class="btn ${isPaused ? 'btn-resume' : 'btn-pause'}" id="sg-btn-pause-resume">
              ${isPaused ? '▶ Resume' : '⏸ Pause'}
            </button>

            <button class="btn btn-tool" id="sg-btn-manual-capture" title="Force snap screenshot">
              📷 Snap
            </button>

            <button class="btn btn-tool ${session.isInspectMode ? 'active' : ''}" id="sg-btn-inspect" title="Live Spotlight Focus">
              🎯 Highlight
            </button>

            <button class="btn btn-finish" id="sg-btn-finish">
              ✓ Finish
            </button>

            <button class="btn-close" id="sg-btn-cancel" title="Cancel recording">
              ✕
            </button>
          </div>
        </div>
      `;
    }
  }

  private setupGlobalDrag() {
    if (!this.shadowRoot) return;

    this.shadowRoot.addEventListener('mousedown', (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isHandle = target?.closest('#sg-drag-handle');
      if (!isHandle) return;

      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;

      const onMouseMove = (moveEv: MouseEvent) => {
        if (!this.isDragging || !this.hostEl) return;
        const dx = moveEv.clientX - this.dragStartX;
        const dy = moveEv.clientY - this.dragStartY;
        this.dragStartX = moveEv.clientX;
        this.dragStartY = moveEv.clientY;

        const rect = this.hostEl.getBoundingClientRect();
        this.hostEl.style.bottom = 'auto';
        this.hostEl.style.right = 'auto';
        this.hostEl.style.left = `${Math.max(10, Math.min(window.innerWidth - rect.width - 10, rect.left + dx))}px`;
        this.hostEl.style.top = `${Math.max(10, Math.min(window.innerHeight - rect.height - 10, rect.top + dy))}px`;
      };

      const onMouseUp = () => {
        this.isDragging = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });
  }

  private setupEvents(session: RecordingSession) {
    if (!this.shadowRoot) return;

    const quickStart = this.shadowRoot.getElementById('sg-btn-quick-start');
    quickStart?.addEventListener('click', () => {
      if (this.onStart) this.onStart();
    });

    const pauseResume = this.shadowRoot.getElementById('sg-btn-pause-resume');
    pauseResume?.addEventListener('click', () => {
      const isPaused = pauseResume.textContent?.includes('Resume');
      if (isPaused) {
        if (this.onResume) this.onResume();
      } else {
        if (this.onPause) this.onPause();
      }
    });

    const manualCapture = this.shadowRoot.getElementById('sg-btn-manual-capture');
    manualCapture?.addEventListener('click', () => {
      if (this.onManualCapture) this.onManualCapture();
    });

    const inspectBtn = this.shadowRoot.getElementById('sg-btn-inspect');
    inspectBtn?.addEventListener('click', () => {
      const isActive = inspectBtn.classList.contains('active');
      if (this.onToggleInspect) this.onToggleInspect(!isActive);
    });

    const finishBtn = this.shadowRoot.getElementById('sg-btn-finish');
    finishBtn?.addEventListener('click', () => {
      if (this.onFinish) this.onFinish();
    });

    const cancelBtn = this.shadowRoot.getElementById('sg-btn-cancel');
    cancelBtn?.addEventListener('click', () => {
      if (confirm('Are you sure you want to stop and discard this recording session?')) {
        if (this.onCancel) this.onCancel();
      }
    });
  }
}
