import { Guide, Step } from '../types';
import { exportAnnotatedImage } from '../annotator';

export async function generateStandaloneHTML(guide: Guide, steps: Step[]): Promise<string> {
  // Ensure all steps have rendered screenshots
  const preparedSteps = await Promise.all(
    steps.map(async (step) => {
      let finalImg = step.annotatedScreenshot;
      if (!finalImg && step.rawScreenshot) {
        if (step.annotations && step.annotations.length > 0) {
          finalImg = await exportAnnotatedImage(step.rawScreenshot, step.annotations);
        } else {
          finalImg = step.rawScreenshot;
        }
      }
      return {
        ...step,
        displayImage: finalImg || step.rawScreenshot,
      };
    })
  );

  const stepsJSON = JSON.stringify(
    preparedSteps.map(s => ({
      id: s.id,
      order: s.order,
      title: s.title,
      description: s.description,
      notes: s.notes || '',
      url: s.url || '',
      pageTitle: s.pageTitle || '',
      actionType: s.actionType,
      image: s.displayImage,
    }))
  );

  const createdDate = new Date(guide.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHTML(guide.title)} - ScreenGuide Tutorial</title>
  <style>
    :root {
      --bg: #0B0F19;
      --card-bg: #131B2E;
      --card-border: #1E293B;
      --primary: #6366F1;
      --primary-hover: #4F46E5;
      --text: #F8FAFC;
      --text-muted: #94A3B8;
      --accent: #10B981;
      --font: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--bg);
      color: var(--text);
      font-family: var(--font);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
      padding-bottom: 80px;
    }

    .container {
      max-width: 900px;
      margin: 0 auto;
      padding: 40px 24px;
    }

    /* Header */
    .guide-header {
      border-bottom: 1px solid var(--card-border);
      padding-bottom: 32px;
      margin-bottom: 40px;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 600;
      background: rgba(99, 102, 241, 0.15);
      color: #818CF8;
      border: 1px solid rgba(99, 102, 241, 0.3);
      margin-bottom: 16px;
    }
    .guide-title {
      font-size: 32px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 12px;
      color: #FFFFFF;
    }
    .guide-desc {
      font-size: 16px;
      color: var(--text-muted);
      margin-bottom: 20px;
    }
    .guide-meta {
      display: flex;
      gap: 20px;
      font-size: 13px;
      color: var(--text-muted);
    }

    /* Top Controls Bar */
    .controls-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      padding: 12px 20px;
      border-radius: 12px;
      margin-bottom: 32px;
      position: sticky;
      top: 16px;
      z-index: 100;
      backdrop-filter: blur(12px);
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all 0.2s;
    }
    .btn-primary {
      background: var(--primary);
      color: white;
    }
    .btn-primary:hover {
      background: var(--primary-hover);
    }
    .btn-secondary {
      background: #1E293B;
      color: var(--text);
      border: 1px solid #334155;
    }
    .btn-secondary:hover {
      background: #334155;
    }

    /* Step Card */
    .step-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 16px;
      overflow: hidden;
      margin-bottom: 32px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.2);
    }
    .step-header {
      padding: 20px 24px;
      display: flex;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 1px solid var(--card-border);
    }
    .step-num {
      background: var(--primary);
      color: white;
      font-size: 14px;
      font-weight: 700;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .step-title-area {
      flex: 1;
    }
    .step-title {
      font-size: 18px;
      font-weight: 700;
      color: #FFFFFF;
      margin-bottom: 6px;
    }
    .step-desc {
      font-size: 14px;
      color: var(--text-muted);
    }
    .step-url {
      display: inline-block;
      margin-top: 8px;
      font-size: 12px;
      color: #818CF8;
      text-decoration: none;
      word-break: break-all;
    }
    .step-url:hover {
      text-decoration: underline;
    }
    .step-img-container {
      background: #090D16;
      padding: 16px;
      text-align: center;
      position: relative;
    }
    .step-img {
      max-width: 100%;
      height: auto;
      border-radius: 8px;
      border: 1px solid rgba(255,255,255,0.1);
      cursor: zoom-in;
      transition: transform 0.2s;
    }
    .step-img:hover {
      transform: scale(1.005);
    }
    .step-notes {
      padding: 16px 24px;
      background: rgba(99, 102, 241, 0.05);
      border-top: 1px solid var(--card-border);
      font-size: 13px;
      color: #C7D2FE;
    }

    /* Modal / Lightbox */
    .modal {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.9);
      z-index: 1000;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .modal.active {
      display: flex;
    }
    .modal-content {
      max-width: 95vw;
      max-height: 95vh;
      object-fit: contain;
      border-radius: 8px;
    }
    .modal-close {
      position: absolute;
      top: 20px;
      right: 20px;
      color: white;
      font-size: 32px;
      cursor: pointer;
      line-height: 1;
    }

    /* Interactive Presentation Mode */
    .player-overlay {
      display: none;
      position: fixed;
      inset: 0;
      background: #090D16;
      z-index: 2000;
      flex-direction: column;
    }
    .player-overlay.active {
      display: flex;
    }
    .player-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 24px;
      border-bottom: 1px solid var(--card-border);
      background: var(--card-bg);
    }
    .player-body {
      flex: 1;
      display: flex;
      overflow: hidden;
    }
    .player-sidebar {
      width: 320px;
      background: var(--card-bg);
      border-right: 1px solid var(--card-border);
      overflow-y: auto;
      padding: 16px;
    }
    .player-step-item {
      padding: 12px 16px;
      border-radius: 8px;
      cursor: pointer;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 13px;
      color: var(--text-muted);
      border: 1px solid transparent;
      transition: all 0.15s;
    }
    .player-step-item.active {
      background: rgba(99, 102, 241, 0.15);
      border-color: var(--primary);
      color: #FFFFFF;
      font-weight: 600;
    }
    .player-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      position: relative;
    }
    .player-img {
      max-width: 100%;
      max-height: calc(100vh - 220px);
      object-fit: contain;
      border-radius: 8px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    .player-footer {
      padding: 16px 24px;
      background: var(--card-bg);
      border-top: 1px solid var(--card-border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    @media (max-width: 768px) {
      .player-sidebar { display: none; }
    }
  </style>
</head>
<body>

  <div class="container">
    <header class="guide-header">
      <div class="badge">Offline User Guide</div>
      <h1 class="guide-title">${escapeHTML(guide.title)}</h1>
      ${guide.description ? `<p class="guide-desc">${escapeHTML(guide.description)}</p>` : ''}
      <div class="guide-meta">
        <span>📅 ${createdDate}</span>
        <span>📌 ${preparedSteps.length} Steps</span>
      </div>
    </header>

    <div class="controls-bar">
      <div style="font-size: 14px; font-weight: 600;">Walkthrough Steps (${preparedSteps.length})</div>
      <button class="btn btn-primary" onclick="openPresentationMode()">
        ▶ Start Interactive Walkthrough
      </button>
    </div>

    <main class="steps-list">
      ${preparedSteps.map((s, idx) => `
        <article class="step-card" id="step-${s.id}">
          <div class="step-header">
            <div class="step-num">${s.order}</div>
            <div class="step-title-area">
              <h2 class="step-title">${escapeHTML(s.title)}</h2>
              <p class="step-desc">${escapeHTML(s.description)}</p>
              ${s.url ? `<a href="${escapeHTML(s.url)}" target="_blank" rel="noreferrer" class="step-url">🔗 ${escapeHTML(s.url)}</a>` : ''}
            </div>
          </div>
          <div class="step-img-container">
            <img src="${s.displayImage}" alt="Step ${s.order} Screenshot" class="step-img" onclick="openLightbox('${s.displayImage}')" />
          </div>
          ${s.notes ? `<div class="step-notes">💡 <strong>Note:</strong> ${escapeHTML(s.notes)}</div>` : ''}
        </article>
      `).join('')}
    </main>
  </div>

  <!-- Image Lightbox Modal -->
  <div id="lightbox" class="modal" onclick="closeLightbox()">
    <span class="modal-close">&times;</span>
    <img id="lightbox-img" class="modal-content" src="" alt="Enlarged Step" />
  </div>

  <!-- Interactive Presentation Mode -->
  <div id="presentation-overlay" class="player-overlay">
    <div class="player-top">
      <div>
        <strong id="player-guide-title">${escapeHTML(guide.title)}</strong>
        <span style="color: var(--text-muted); margin-left: 12px;" id="player-step-indicator">Step 1 of ${preparedSteps.length}</span>
      </div>
      <button class="btn btn-secondary" onclick="closePresentationMode()">✕ Close</button>
    </div>

    <div class="player-body">
      <div class="player-sidebar" id="player-sidebar-list"></div>
      <div class="player-main">
        <img id="player-current-img" class="player-img" src="" alt="Active Step" />
      </div>
    </div>

    <div class="player-footer">
      <button class="btn btn-secondary" id="player-prev-btn" onclick="prevStep()">← Previous</button>
      <div style="text-align: center;">
        <h3 id="player-step-title" style="font-size: 16px; margin-bottom: 2px;"></h3>
        <p id="player-step-desc" style="font-size: 13px; color: var(--text-muted);"></p>
      </div>
      <button class="btn btn-primary" id="player-next-btn" onclick="nextStep()">Next Step →</button>
    </div>
  </div>

  <script>
    const steps = ${stepsJSON};
    let currentStepIdx = 0;

    function openLightbox(src) {
      document.getElementById('lightbox-img').src = src;
      document.getElementById('lightbox').classList.add('active');
    }
    function closeLightbox() {
      document.getElementById('lightbox').classList.remove('active');
    }

    function openPresentationMode() {
      currentStepIdx = 0;
      renderPresentationStep();
      document.getElementById('presentation-overlay').classList.add('active');
    }
    function closePresentationMode() {
      document.getElementById('presentation-overlay').classList.remove('active');
    }

    function renderPresentationStep() {
      if (!steps || steps.length === 0) return;
      const s = steps[currentStepIdx];
      document.getElementById('player-step-indicator').textContent = 'Step ' + (currentStepIdx + 1) + ' of ' + steps.length;
      document.getElementById('player-current-img').src = s.image;
      document.getElementById('player-step-title').textContent = s.title;
      document.getElementById('player-step-desc').textContent = s.description;

      document.getElementById('player-prev-btn').disabled = currentStepIdx === 0;
      document.getElementById('player-next-btn').textContent = currentStepIdx === steps.length - 1 ? 'Finish ✓' : 'Next Step →';

      // Update sidebar
      const listEl = document.getElementById('player-sidebar-list');
      listEl.innerHTML = steps.map((item, idx) => \`
        <div class="player-step-item \${idx === currentStepIdx ? 'active' : ''}" onclick="goToStep(\${idx})">
          <span style="font-weight: 700;">\${item.order}.</span>
          <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">\${item.title}</span>
        </div>
      \`).join('');
    }

    function nextStep() {
      if (currentStepIdx < steps.length - 1) {
        currentStepIdx++;
        renderPresentationStep();
      } else {
        closePresentationMode();
      }
    }
    function prevStep() {
      if (currentStepIdx > 0) {
        currentStepIdx--;
        renderPresentationStep();
      }
    }
    function goToStep(idx) {
      currentStepIdx = idx;
      renderPresentationStep();
    }

    // Keyboard navigation
    window.addEventListener('keydown', (e) => {
      const overlay = document.getElementById('presentation-overlay');
      if (overlay.classList.contains('active')) {
        if (e.key === 'ArrowRight' || e.key === 'Space') { nextStep(); }
        else if (e.key === 'ArrowLeft') { prevStep(); }
        else if (e.key === 'Escape') { closePresentationMode(); }
      }
    });
  </script>
</body>
</html>`;
}

function escapeHTML(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
