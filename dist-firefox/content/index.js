var g="sg_recording_session",m="sg_app_settings",f={showFloatingButtonWhenIdle:!0,autoZoomLoupe:!0},l={status:"idle",guideId:null,guideTitle:"",startedAt:0,stepCount:0,isInspectMode:!1};async function M(){if(typeof chrome!=="undefined"&&chrome.storage&&chrome.storage.local)return(await chrome.storage.local.get(g))[g]||{...l};try{let t=localStorage.getItem(g);return t?JSON.parse(t):{...l}}catch{return{...l}}}function D(t){if(typeof chrome!=="undefined"&&chrome.storage&&chrome.storage.onChanged){let o=(s,n)=>{if(n==="local"&&s[g])t(s[g].newValue||{...l})};return chrome.storage.onChanged.addListener(o),()=>chrome.storage.onChanged.removeListener(o)}let i=(o)=>{if(o.key===g)try{t(o.newValue?JSON.parse(o.newValue):{...l})}catch{}};return window.addEventListener("storage",i),()=>window.removeEventListener("storage",i)}async function y(){if(typeof chrome!=="undefined"&&chrome.storage&&chrome.storage.local){let t=await chrome.storage.local.get(m);return{...f,...t[m]||{}}}try{let t=localStorage.getItem(m);return t?{...f,...JSON.parse(t)}:{...f}}catch{return{...f}}}function E(t){if(typeof chrome!=="undefined"&&chrome.storage&&chrome.storage.onChanged){let o=(s,n)=>{if(n==="local"&&s[m])t({...f,...s[m].newValue||{}})};return chrome.storage.onChanged.addListener(o),()=>chrome.storage.onChanged.removeListener(o)}let i=(o)=>{if(o.key===m)try{t(o.newValue?{...f,...JSON.parse(o.newValue)}:{...f})}catch{}};return window.addEventListener("storage",i),()=>window.removeEventListener("storage",i)}class R{hostEl=null;shadowRoot=null;timerInterval=null;isDragging=!1;dragStartX=0;dragStartY=0;currentSession=null;onStart;onPause;onResume;onManualCapture;onToggleInspect;onFinish;onCancel;mount(t){if(this.currentSession=t,!this.hostEl)this.hostEl=document.createElement("div"),this.hostEl.id="sg-floating-toolbar-root",Object.assign(this.hostEl.style,{position:"fixed",bottom:"24px",right:"24px",zIndex:"2147483647",userSelect:"none",display:"block"}),this.shadowRoot=this.hostEl.attachShadow({mode:"open"}),this.renderStyles(),document.documentElement.appendChild(this.hostEl),this.setupGlobalDrag();if(this.renderContent(t),this.setupEvents(t),t.status==="recording"||t.status==="paused")this.startTimer(t.startedAt||Date.now());else if(this.timerInterval)clearInterval(this.timerInterval),this.timerInterval=null}hide(){if(this.hostEl)this.hostEl.style.display="none"}show(){if(this.hostEl)this.hostEl.style.display="block"}unmount(){if(this.timerInterval)clearInterval(this.timerInterval),this.timerInterval=null;if(this.hostEl)this.hostEl.remove(),this.hostEl=null,this.shadowRoot=null}update(t){this.mount(t)}flashStepToast(t){if(!this.shadowRoot)return;let i=this.shadowRoot.getElementById("sg-live-toast");if(i)i.textContent=`✓ Captured: ${t.slice(0,28)}`,i.classList.add("visible"),setTimeout(()=>{i.classList.remove("visible")},2500)}startTimer(t){if(this.timerInterval)clearInterval(this.timerInterval);let i=()=>{if(!this.shadowRoot)return;let o=Math.max(0,Math.floor((Date.now()-t)/1000)),s=String(Math.floor(o/60)).padStart(2,"0"),n=String(o%60).padStart(2,"0"),d=this.shadowRoot.getElementById("sg-timer");if(d)d.textContent=`${s}:${n}`};i(),this.timerInterval=setInterval(i,1000)}renderStyles(){if(!this.shadowRoot)return;let t=document.createElement("style");t.textContent=`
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
    `,this.shadowRoot.appendChild(t)}renderContent(t){if(!this.shadowRoot)return;let i=this.shadowRoot.getElementById("sg-wrapper");if(!i)i=document.createElement("div"),i.id="sg-wrapper",i.className="toolbar-wrapper",this.shadowRoot.appendChild(i);if(!(t.status==="recording"||t.status==="paused"))i.innerHTML=`
        <button class="quick-launch-btn" id="sg-btn-quick-start" title="Start auto-recording user guidelines on this page">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
          <span>Auto-Snap Guide</span>
        </button>
      `;else{let s=t.status==="paused";i.innerHTML=`
        <div class="live-toast" id="sg-live-toast">Auto-Capture Active</div>

        <div class="toolbar-card" id="sg-toolbar-container">
          <div class="drag-handle" id="sg-drag-handle" title="Drag toolbar">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/></svg>
          </div>

          <div class="status-pill">
            <span class="status-dot ${s?"paused":"recording"}" id="sg-status-dot"></span>
            <span id="sg-status-text">${s?"Paused":"Auto-Snap ON"}</span>
          </div>

          <span class="timer" id="sg-timer">00:00</span>

          <span class="badge" id="sg-steps-count">${t.stepCount} ${t.stepCount===1?"step":"steps"}</span>

          <div class="divider"></div>

          <div class="btn-group">
            <button class="btn ${s?"btn-resume":"btn-pause"}" id="sg-btn-pause-resume">
              ${s?"▶ Resume":"⏸ Pause"}
            </button>

            <button class="btn btn-tool" id="sg-btn-manual-capture" title="Force snap screenshot">
              \uD83D\uDCF7 Snap
            </button>

            <button class="btn btn-tool ${t.isInspectMode?"active":""}" id="sg-btn-inspect" title="Live Spotlight Focus">
              \uD83C\uDFAF Highlight
            </button>

            <button class="btn btn-finish" id="sg-btn-finish">
              ✓ Finish
            </button>

            <button class="btn-close" id="sg-btn-cancel" title="Cancel recording">
              ✕
            </button>
          </div>
        </div>
      `}}setupGlobalDrag(){if(!this.shadowRoot)return;this.shadowRoot.addEventListener("mousedown",(t)=>{if(!t.target?.closest("#sg-drag-handle"))return;this.isDragging=!0,this.dragStartX=t.clientX,this.dragStartY=t.clientY;let s=(d)=>{if(!this.isDragging||!this.hostEl)return;let r=d.clientX-this.dragStartX,p=d.clientY-this.dragStartY;this.dragStartX=d.clientX,this.dragStartY=d.clientY;let u=this.hostEl.getBoundingClientRect();this.hostEl.style.bottom="auto",this.hostEl.style.right="auto",this.hostEl.style.left=`${Math.max(10,Math.min(window.innerWidth-u.width-10,u.left+r))}px`,this.hostEl.style.top=`${Math.max(10,Math.min(window.innerHeight-u.height-10,u.top+p))}px`},n=()=>{this.isDragging=!1,window.removeEventListener("mousemove",s),window.removeEventListener("mouseup",n)};window.addEventListener("mousemove",s),window.addEventListener("mouseup",n)})}setupEvents(t){if(!this.shadowRoot)return;this.shadowRoot.getElementById("sg-btn-quick-start")?.addEventListener("click",()=>{if(this.onStart)this.onStart()});let o=this.shadowRoot.getElementById("sg-btn-pause-resume");o?.addEventListener("click",()=>{if(o.textContent?.includes("Resume")){if(this.onResume)this.onResume()}else if(this.onPause)this.onPause()}),this.shadowRoot.getElementById("sg-btn-manual-capture")?.addEventListener("click",()=>{if(this.onManualCapture)this.onManualCapture()});let n=this.shadowRoot.getElementById("sg-btn-inspect");n?.addEventListener("click",()=>{let p=n.classList.contains("active");if(this.onToggleInspect)this.onToggleInspect(!p)}),this.shadowRoot.getElementById("sg-btn-finish")?.addEventListener("click",()=>{if(this.onFinish)this.onFinish()}),this.shadowRoot.getElementById("sg-btn-cancel")?.addEventListener("click",()=>{if(confirm("Are you sure you want to stop and discard this recording session?")){if(this.onCancel)this.onCancel()}})}}function X(t){let i=t.getBoundingClientRect();return{x:Math.round(i.left),y:Math.round(i.top),width:Math.round(i.width),height:Math.round(i.height)}}function I(t,i=40){let o=(t.innerText||t.textContent||"").trim().replace(/\s+/g," ");if(o.length>i)return o.substring(0,i)+"...";return o}function P(t){let i=t.getAttribute("aria-label");if(i?.trim())return i.trim();let o=t.getAttribute("aria-labelledby");if(o){let p=document.getElementById(o);if(p?.textContent?.trim())return p.textContent.trim()}let s=t.getAttribute("title")||t.getAttribute("alt");if(s?.trim())return s.trim();let n=t.getAttribute("placeholder");if(n?.trim())return n.trim();if(t.id){let p=document.querySelector(`label[for="${t.id}"]`);if(p?.textContent?.trim())return p.textContent.trim()}let d=I(t,35);if(d)return d;let r=t.getAttribute("name");if(r?.trim())return r.trim();return""}function w(t,i="click"){let o=t.tagName.toLowerCase(),s=t.getAttribute("role")?.toLowerCase(),n=P(t),d=X(t),r=document.title||window.location.hostname,p=window.location.href,u="click",v="Click element",b=`Click on the element on ${r}.`,z=o==="button"||s==="button"||o==="input"&&["button","submit","reset"].includes(t.type),L=o==="a"||s==="link",$=o==="input"&&!["button","submit","reset","checkbox","radio"].includes(t.type),C=o==="textarea",A=o==="select",H=o==="input"&&["checkbox","radio"].includes(t.type);if(z){u="click";let a=n?`"${n}"`:"button";v=`Click on ${a}`,b=`Click on the ${a} button to proceed.`}else if(L){u="navigate";let a=n?`"${n}"`:"link";v=`Navigate to ${a}`,b=`Click on the ${a} link to open the page.`}else if($||C){u="input";let a=n?`"${n}"`:"field";v=`Fill in ${a}`,b=`Enter the required details into the ${a} field.`}else if(A){u="select";let a=n?`"${n}"`:"dropdown";v=`Select from ${a}`,b=`Choose an option from the ${a} dropdown.`}else if(H){u="click";let a=n?`"${n}"`:"option";v=`Toggle ${a}`,b=`Select or toggle the ${a} checkbox/option.`}else if(n)u="click",v=`Click on "${n}"`,b=`Click on "${n}" to interact with the section.`;let q=W(t);return{actionType:u,url:p,pageTitle:r,elementSelector:q,elementTag:o,elementText:n||void 0,suggestedTitle:v,suggestedDescription:b,targetBox:d}}function W(t){if(t.id)return`#${CSS.escape(t.id)}`;let i=[],o=t;while(o&&o!==document.body&&o!==document.documentElement){let s=o.tagName.toLowerCase();if(o.className&&typeof o.className==="string"){let d=o.className.trim().split(/\s+/).filter((r)=>!r.includes(":")&&!r.includes("/")&&!r.includes("[")&&r.length<30).slice(0,2);if(d.length>0)s+="."+d.map((r)=>CSS.escape(r)).join(".")}let n=o.parentElement;if(n){let d=Array.from(n.children).filter((r)=>r.tagName===o.tagName);if(d.length>1){let r=d.indexOf(o)+1;s+=`:nth-of-type(${r})`}}if(i.unshift(s),i.length>=3)break;o=n}return i.join(" > ")}class B{overlayEl=null;tooltipEl=null;isActive=!1;isInspectModeOnly=!1;onActionCaptured;lastCapturedTime=0;activeInputEl=null;activeInputValue="";constructor(){this.handleMouseMove=this.handleMouseMove.bind(this),this.handleClick=this.handleClick.bind(this),this.handleFocusIn=this.handleFocusIn.bind(this),this.handleFocusOut=this.handleFocusOut.bind(this),this.handleKeyDown=this.handleKeyDown.bind(this),this.handleChange=this.handleChange.bind(this)}enable(t=!1,i){this.isActive=!0,this.isInspectModeOnly=t,this.onActionCaptured=i,this.createOverlay(),window.addEventListener("mousemove",this.handleMouseMove,!0),window.addEventListener("click",this.handleClick,!0),window.addEventListener("focusin",this.handleFocusIn,!0),window.addEventListener("focusout",this.handleFocusOut,!0),window.addEventListener("keydown",this.handleKeyDown,!0),window.addEventListener("change",this.handleChange,!0)}disable(){this.isActive=!1,this.removeOverlay(),window.removeEventListener("mousemove",this.handleMouseMove,!0),window.removeEventListener("click",this.handleClick,!0),window.removeEventListener("focusin",this.handleFocusIn,!0),window.removeEventListener("focusout",this.handleFocusOut,!0),window.removeEventListener("keydown",this.handleKeyDown,!0),window.removeEventListener("change",this.handleChange,!0)}hideOverlays(){if(this.overlayEl)this.overlayEl.style.display="none";if(this.tooltipEl)this.tooltipEl.style.display="none"}showOverlays(){if(this.isInspectModeOnly&&this.overlayEl)this.overlayEl.style.display="block"}setInspectMode(t){if(this.isInspectModeOnly=t,!t&&this.overlayEl){if(this.overlayEl.style.display="none",this.tooltipEl)this.tooltipEl.style.display="none"}}createOverlay(){if(this.overlayEl)return;this.overlayEl=document.createElement("div"),this.overlayEl.id="sg-inspector-overlay",Object.assign(this.overlayEl.style,{position:"fixed",pointerEvents:"none",zIndex:"2147483646",border:"2px solid #0D9488",backgroundColor:"rgba(13, 148, 136, 0.15)",borderRadius:"6px",transition:"all 0.08s ease-out",display:"none",boxShadow:"0 0 16px rgba(13, 148, 136, 0.5), inset 0 0 8px rgba(6, 182, 212, 0.25)"}),this.tooltipEl=document.createElement("div"),this.tooltipEl.id="sg-inspector-tooltip",Object.assign(this.tooltipEl.style,{position:"fixed",zIndex:"2147483647",pointerEvents:"none",backgroundColor:"#0F172A",color:"#2DD4BF",padding:"4px 10px",borderRadius:"6px",fontSize:"11px",fontFamily:"system-ui, sans-serif",fontWeight:"700",display:"none",boxShadow:"0 4px 14px rgba(0,0,0,0.5)",border:"1px solid rgba(13, 148, 136, 0.4)",whiteSpace:"nowrap"}),document.documentElement.appendChild(this.overlayEl),document.documentElement.appendChild(this.tooltipEl)}removeOverlay(){if(this.overlayEl)this.overlayEl.remove(),this.overlayEl=null;if(this.tooltipEl)this.tooltipEl.remove(),this.tooltipEl=null}isExtensionElement(t){while(t){if(t.id==="sg-floating-toolbar-root"||t.id==="sg-inspector-overlay"||t.id==="sg-inspector-tooltip")return!0;t=t.parentElement}return!1}getInteractiveElement(t){return t.closest('button, a, input, textarea, select, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="option"], [tabindex], form, summary, label')||t}handleMouseMove(t){if(!this.isActive||!this.isInspectModeOnly)return;let i=t.target;if(!i||this.isExtensionElement(i)){if(this.overlayEl)this.overlayEl.style.display="none";if(this.tooltipEl)this.tooltipEl.style.display="none";return}let o=this.getInteractiveElement(i),s=o.getBoundingClientRect();if(this.overlayEl&&this.tooltipEl){this.overlayEl.style.display="block",this.overlayEl.style.top=`${s.top}px`,this.overlayEl.style.left=`${s.left}px`,this.overlayEl.style.width=`${s.width}px`,this.overlayEl.style.height=`${s.height}px`,this.tooltipEl.style.display="block",this.tooltipEl.style.top=`${Math.max(4,s.top-26)}px`,this.tooltipEl.style.left=`${Math.max(4,s.left)}px`;let n=o.tagName.toLowerCase();this.tooltipEl.textContent=`\uD83C\uDFAF <${n}> Click to highlight step`}}handleClick(t){if(!this.isActive)return;let i=t.target;if(!i||this.isExtensionElement(i))return;let o=Date.now();if(o-this.lastCapturedTime<350)return;this.lastCapturedTime=o;let s=this.getInteractiveElement(i);this.flashGreenBlueFeedback(s);let n=w(s,"click");if(this.onActionCaptured)this.onActionCaptured(n);if(this.isInspectModeOnly)t.preventDefault(),t.stopPropagation(),this.setInspectMode(!1)}handleFocusIn(t){let i=t.target;if(i instanceof HTMLInputElement||i instanceof HTMLTextAreaElement)this.activeInputEl=i,this.activeInputValue=i.value}handleFocusOut(t){if(!this.isActive||!this.activeInputEl)return;let i=this.activeInputEl,o=i.value;if(o&&o!==this.activeInputValue)this.captureInputStep(i,o);this.activeInputEl=null}handleKeyDown(t){if(!this.isActive)return;if(t.key==="Enter"){let i=t.target;if(i instanceof HTMLInputElement||i instanceof HTMLTextAreaElement){if(i.value&&i.value!==this.activeInputValue)this.captureInputStep(i,i.value),this.activeInputValue=i.value}}}handleChange(t){if(!this.isActive)return;let i=t.target;if(i instanceof HTMLSelectElement){let o=i.options[i.selectedIndex]?.text||i.value;this.flashGreenBlueFeedback(i);let s=w(i,"select");if(s.suggestedTitle=`Select "${o}"`,s.suggestedDescription=`Choose "${o}" from the dropdown.`,this.onActionCaptured)this.onActionCaptured(s)}}captureInputStep(t,i){let o=Date.now();if(o-this.lastCapturedTime<400)return;this.lastCapturedTime=o,this.flashGreenBlueFeedback(t);let s=w(t,"input"),n=s.elementText||t.name||t.placeholder||"field",r=t instanceof HTMLInputElement&&t.type==="password"?"••••••••":`"${i.slice(0,30)}"`;if(s.suggestedTitle=`Type ${r} in ${n}`,s.suggestedDescription=`Enter ${r} into the ${n} field.`,this.onActionCaptured)this.onActionCaptured(s)}flashGreenBlueFeedback(t){let i=t.getBoundingClientRect(),o=document.createElement("div");Object.assign(o.style,{position:"fixed",top:`${i.top-3}px`,left:`${i.left-3}px`,width:`${i.width+6}px`,height:`${i.height+6}px`,border:"3px solid #0D9488",backgroundColor:"rgba(13, 148, 136, 0.28)",borderRadius:"8px",boxShadow:"0 0 20px rgba(13, 148, 136, 0.7), inset 0 0 12px rgba(6, 182, 212, 0.4)",zIndex:"2147483647",pointerEvents:"none",transition:"opacity 0.45s cubic-bezier(0.16, 1, 0.3, 1), transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)",transform:"scale(1)",opacity:"1"});let s=document.createElement("div");s.textContent="\uD83D\uDCF8 Captured Step",Object.assign(s.style,{position:"fixed",top:`${Math.max(8,i.top-28)}px`,left:`${Math.max(8,i.left+i.width/2-50)}px`,background:"linear-gradient(135deg, #0D9488, #06B6D4)",color:"#FFFFFF",padding:"3px 10px",borderRadius:"9999px",fontSize:"11px",fontFamily:"system-ui, sans-serif",fontWeight:"700",zIndex:"2147483647",pointerEvents:"none",boxShadow:"0 4px 12px rgba(13, 148, 136, 0.5)",transition:"opacity 0.45s ease-out, transform 0.45s ease-out",transform:"translateY(0)",opacity:"1"}),document.documentElement.appendChild(o),document.documentElement.appendChild(s),requestAnimationFrame(()=>{o.style.transform="scale(1.06)",o.style.opacity="0",s.style.transform="translateY(-10px)",s.style.opacity="0"}),setTimeout(()=>{o.remove(),s.remove()},500)}}var h=new R,x=new B,c={status:"idle",guideId:null,guideTitle:"",startedAt:0,stepCount:0,isInspectMode:!1},k={showFloatingButtonWhenIdle:!0,autoZoomLoupe:!0};h.onStart=async()=>{let t=`Guide - ${document.title||window.location.hostname} (${new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})})`;await chrome.runtime.sendMessage({type:"START_RECORDING",title:t})};h.onPause=async()=>{await chrome.runtime.sendMessage({type:"PAUSE_RECORDING"})};h.onResume=async()=>{await chrome.runtime.sendMessage({type:"RESUME_RECORDING"})};h.onManualCapture=async()=>{h.hide(),x.hideOverlays(),await new Promise((t)=>setTimeout(t,60));try{let t=await chrome.runtime.sendMessage({type:"MANUAL_CAPTURE_STEP",title:`Snapshot: ${document.title||window.location.hostname}`,description:`View on ${window.location.href}`});if(h.show(),x.showOverlays(),t?.success)h.flashStepToast("Manual Snapshot")}catch(t){h.show(),x.showOverlays()}};h.onToggleInspect=async(t)=>{await chrome.runtime.sendMessage({type:"TOGGLE_INSPECT_MODE",enabled:t})};h.onFinish=async()=>{await chrome.runtime.sendMessage({type:"STOP_RECORDING",openSidePanel:!0})};h.onCancel=async()=>{await chrome.runtime.sendMessage({type:"STOP_RECORDING",openSidePanel:!1})};var j=async(t)=>{h.hide(),x.hideOverlays(),await new Promise((i)=>setTimeout(i,60));try{let i=await chrome.runtime.sendMessage({type:"CAPTURE_ACTION_STEP",payload:t});if(h.show(),x.showOverlays(),i?.success)h.flashStepToast(t.suggestedTitle)}catch(i){h.show(),x.showOverlays(),console.warn("Action send error:",i)}};function F(){if(c.status==="recording"||c.status==="paused")if(h.mount(c),c.status==="recording")x.enable(c.isInspectMode,j);else x.disable();else{if(k.showFloatingButtonWhenIdle)h.mount(c);else h.unmount();x.disable()}}Promise.all([M(),y()]).then(([t,i])=>{c=t,k=i,F()});D((t)=>{c=t,F()});E((t)=>{k=t,F()});chrome.runtime.onMessage.addListener((t)=>{if(t.type==="SESSION_UPDATED")c=t.session,F()});
