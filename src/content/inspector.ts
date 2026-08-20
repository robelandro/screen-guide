import { generateSmartActionPayload, getElementBoundingBox } from '../lib/dom-utils';
import { RecordedActionPayload } from '../lib/types';

export class LiveInspector {
  private overlayEl: HTMLDivElement | null = null;
  private tooltipEl: HTMLDivElement | null = null;
  private isActive: boolean = false;
  private isInspectModeOnly: boolean = false;
  private onActionCaptured?: (payload: RecordedActionPayload) => void;
  private lastCapturedTime: number = 0;
  private activeInputEl: HTMLInputElement | HTMLTextAreaElement | null = null;
  private activeInputValue: string = '';

  constructor() {
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleClick = this.handleClick.bind(this);
    this.handleFocusIn = this.handleFocusIn.bind(this);
    this.handleFocusOut = this.handleFocusOut.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleChange = this.handleChange.bind(this);
  }

  public enable(inspectModeOnly: boolean = false, onCaptured?: (payload: RecordedActionPayload) => void) {
    this.isActive = true;
    this.isInspectModeOnly = inspectModeOnly;
    this.onActionCaptured = onCaptured;

    this.createOverlay();
    window.addEventListener('mousemove', this.handleMouseMove, true);
    window.addEventListener('click', this.handleClick, true);
    window.addEventListener('focusin', this.handleFocusIn, true);
    window.addEventListener('focusout', this.handleFocusOut, true);
    window.addEventListener('keydown', this.handleKeyDown, true);
    window.addEventListener('change', this.handleChange, true);
  }

  public disable() {
    this.isActive = false;
    this.removeOverlay();
    window.removeEventListener('mousemove', this.handleMouseMove, true);
    window.removeEventListener('click', this.handleClick, true);
    window.removeEventListener('focusin', this.handleFocusIn, true);
    window.removeEventListener('focusout', this.handleFocusOut, true);
    window.removeEventListener('keydown', this.handleKeyDown, true);
    window.removeEventListener('change', this.handleChange, true);
  }

  public hideOverlays() {
    if (this.overlayEl) this.overlayEl.style.display = 'none';
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
  }

  public showOverlays() {
    if (this.isInspectModeOnly && this.overlayEl) this.overlayEl.style.display = 'block';
  }

  public setInspectMode(enabled: boolean) {
    this.isInspectModeOnly = enabled;
    if (!enabled && this.overlayEl) {
      this.overlayEl.style.display = 'none';
      if (this.tooltipEl) this.tooltipEl.style.display = 'none';
    }
  }

  private createOverlay() {
    if (this.overlayEl) return;

    this.overlayEl = document.createElement('div');
    this.overlayEl.id = 'sg-inspector-overlay';
    Object.assign(this.overlayEl.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '2147483646',
      border: '2px solid #0D9488',
      backgroundColor: 'rgba(13, 148, 136, 0.15)',
      borderRadius: '6px',
      transition: 'all 0.08s ease-out',
      display: 'none',
      boxShadow: '0 0 16px rgba(13, 148, 136, 0.5), inset 0 0 8px rgba(6, 182, 212, 0.25)',
    });

    this.tooltipEl = document.createElement('div');
    this.tooltipEl.id = 'sg-inspector-tooltip';
    Object.assign(this.tooltipEl.style, {
      position: 'fixed',
      zIndex: '2147483647',
      pointerEvents: 'none',
      backgroundColor: '#0F172A',
      color: '#2DD4BF',
      padding: '4px 10px',
      borderRadius: '6px',
      fontSize: '11px',
      fontFamily: 'system-ui, sans-serif',
      fontWeight: '700',
      display: 'none',
      boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
      border: '1px solid rgba(13, 148, 136, 0.4)',
      whiteSpace: 'nowrap',
    });

    document.documentElement.appendChild(this.overlayEl);
    document.documentElement.appendChild(this.tooltipEl);
  }

  private removeOverlay() {
    if (this.overlayEl) {
      this.overlayEl.remove();
      this.overlayEl = null;
    }
    if (this.tooltipEl) {
      this.tooltipEl.remove();
      this.tooltipEl = null;
    }
  }

  private isExtensionElement(el: HTMLElement | null): boolean {
    while (el) {
      if (el.id === 'sg-floating-toolbar-root' || el.id === 'sg-inspector-overlay' || el.id === 'sg-inspector-tooltip') {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  private getInteractiveElement(el: HTMLElement): HTMLElement {
    const parentInteractive = el.closest(
      'button, a, input, textarea, select, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="option"], [tabindex], form, summary, label'
    ) as HTMLElement | null;

    return parentInteractive || el;
  }

  private handleMouseMove(e: MouseEvent) {
    if (!this.isActive || !this.isInspectModeOnly) return;
    const target = e.target as HTMLElement | null;
    if (!target || this.isExtensionElement(target)) {
      if (this.overlayEl) this.overlayEl.style.display = 'none';
      if (this.tooltipEl) this.tooltipEl.style.display = 'none';
      return;
    }

    const interactive = this.getInteractiveElement(target);
    const rect = interactive.getBoundingClientRect();

    if (this.overlayEl && this.tooltipEl) {
      this.overlayEl.style.display = 'block';
      this.overlayEl.style.top = `${rect.top}px`;
      this.overlayEl.style.left = `${rect.left}px`;
      this.overlayEl.style.width = `${rect.width}px`;
      this.overlayEl.style.height = `${rect.height}px`;

      this.tooltipEl.style.display = 'block';
      this.tooltipEl.style.top = `${Math.max(4, rect.top - 26)}px`;
      this.tooltipEl.style.left = `${Math.max(4, rect.left)}px`;
      const tagName = interactive.tagName.toLowerCase();
      this.tooltipEl.textContent = `🎯 <${tagName}> Click to highlight step`;
    }
  }

  private handleClick(e: MouseEvent) {
    if (!this.isActive) return;
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget || this.isExtensionElement(rawTarget)) return;

    // Debounce fast double clicks within 350ms
    const now = Date.now();
    if (now - this.lastCapturedTime < 350) return;
    this.lastCapturedTime = now;

    const target = this.getInteractiveElement(rawTarget);

    // Flash Green-Blue Ripple Feedback
    this.flashGreenBlueFeedback(target);

    // Generate smart action description
    const payload = generateSmartActionPayload(target, 'click');

    if (this.onActionCaptured) {
      this.onActionCaptured(payload);
    }

    if (this.isInspectModeOnly) {
      e.preventDefault();
      e.stopPropagation();
      this.setInspectMode(false);
    }
  }

  private handleFocusIn(e: FocusEvent) {
    const target = e.target as HTMLElement | null;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      this.activeInputEl = target;
      this.activeInputValue = target.value;
    }
  }

  private handleFocusOut(e: FocusEvent) {
    if (!this.isActive || !this.activeInputEl) return;
    const input = this.activeInputEl;
    const newValue = input.value;

    if (newValue && newValue !== this.activeInputValue) {
      this.captureInputStep(input, newValue);
    }
    this.activeInputEl = null;
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (!this.isActive) return;
    if (e.key === 'Enter') {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        if (target.value && target.value !== this.activeInputValue) {
          this.captureInputStep(target, target.value);
          this.activeInputValue = target.value;
        }
      }
    }
  }

  private handleChange(e: Event) {
    if (!this.isActive) return;
    const target = e.target as HTMLElement | null;
    if (target instanceof HTMLSelectElement) {
      const selectedOption = target.options[target.selectedIndex]?.text || target.value;
      this.flashGreenBlueFeedback(target);

      const payload = generateSmartActionPayload(target, 'select');
      payload.suggestedTitle = `Select "${selectedOption}"`;
      payload.suggestedDescription = `Choose "${selectedOption}" from the dropdown.`;

      if (this.onActionCaptured) {
        this.onActionCaptured(payload);
      }
    }
  }

  private captureInputStep(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
    const now = Date.now();
    if (now - this.lastCapturedTime < 400) return;
    this.lastCapturedTime = now;

    this.flashGreenBlueFeedback(input);

    const payload = generateSmartActionPayload(input, 'input');
    const label = payload.elementText || input.name || input.placeholder || 'field';
    const isPassword = input instanceof HTMLInputElement && input.type === 'password';
    const maskedVal = isPassword ? '••••••••' : `"${value.slice(0, 30)}"`;

    payload.suggestedTitle = `Type ${maskedVal} in ${label}`;
    payload.suggestedDescription = `Enter ${maskedVal} into the ${label} field.`;

    if (this.onActionCaptured) {
      this.onActionCaptured(payload);
    }
  }

  // Vibrant Green-Blue Feedback Flash & Ripple
  private flashGreenBlueFeedback(el: HTMLElement) {
    const rect = el.getBoundingClientRect();
    const flash = document.createElement('div');
    Object.assign(flash.style, {
      position: 'fixed',
      top: `${rect.top - 3}px`,
      left: `${rect.left - 3}px`,
      width: `${rect.width + 6}px`,
      height: `${rect.height + 6}px`,
      border: '3px solid #0D9488', // Green-Blue Teal
      backgroundColor: 'rgba(13, 148, 136, 0.28)',
      borderRadius: '8px',
      boxShadow: '0 0 20px rgba(13, 148, 136, 0.7), inset 0 0 12px rgba(6, 182, 212, 0.4)',
      zIndex: '2147483647',
      pointerEvents: 'none',
      transition: 'opacity 0.45s cubic-bezier(0.16, 1, 0.3, 1), transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
      transform: 'scale(1)',
      opacity: '1',
    });

    const badge = document.createElement('div');
    badge.textContent = '📸 Captured Step';
    Object.assign(badge.style, {
      position: 'fixed',
      top: `${Math.max(8, rect.top - 28)}px`,
      left: `${Math.max(8, rect.left + rect.width / 2 - 50)}px`,
      background: 'linear-gradient(135deg, #0D9488, #06B6D4)',
      color: '#FFFFFF',
      padding: '3px 10px',
      borderRadius: '9999px',
      fontSize: '11px',
      fontFamily: 'system-ui, sans-serif',
      fontWeight: '700',
      zIndex: '2147483647',
      pointerEvents: 'none',
      boxShadow: '0 4px 12px rgba(13, 148, 136, 0.5)',
      transition: 'opacity 0.45s ease-out, transform 0.45s ease-out',
      transform: 'translateY(0)',
      opacity: '1',
    });

    document.documentElement.appendChild(flash);
    document.documentElement.appendChild(badge);

    requestAnimationFrame(() => {
      flash.style.transform = 'scale(1.06)';
      flash.style.opacity = '0';
      badge.style.transform = 'translateY(-10px)';
      badge.style.opacity = '0';
    });

    setTimeout(() => {
      flash.remove();
      badge.remove();
    }, 500);
  }
}
