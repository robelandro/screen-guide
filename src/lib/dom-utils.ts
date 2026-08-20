import { BoundingBox, RecordedActionPayload } from './types';

export function getElementBoundingBox(el: HTMLElement): BoundingBox {
  const rect = el.getBoundingClientRect();
  return {
    x: Math.round(rect.left),
    y: Math.round(rect.top),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

export function getCleanText(el: HTMLElement, maxLen: number = 40): string {
  const text = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  if (text.length > maxLen) {
    return text.substring(0, maxLen) + '...';
  }
  return text;
}

export function getElementAccessibleName(el: HTMLElement): string {
  // 1. aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel?.trim()) return ariaLabel.trim();

  // 2. aria-labelledby
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const labelEl = document.getElementById(labelledBy);
    if (labelEl?.textContent?.trim()) return labelEl.textContent.trim();
  }

  // 3. title or alt
  const title = el.getAttribute('title') || el.getAttribute('alt');
  if (title?.trim()) return title.trim();

  // 4. placeholder
  const placeholder = el.getAttribute('placeholder');
  if (placeholder?.trim()) return placeholder.trim();

  // 5. associated <label for="...">
  if (el.id) {
    const label = document.querySelector(`label[for="${el.id}"]`);
    if (label?.textContent?.trim()) return label.textContent.trim();
  }

  // 6. Direct button / anchor text
  const directText = getCleanText(el, 35);
  if (directText) return directText;

  // 7. name or value
  const name = el.getAttribute('name');
  if (name?.trim()) return name.trim();

  return '';
}

export function generateSmartActionPayload(el: HTMLElement, eventType: string = 'click'): RecordedActionPayload {
  const tagName = el.tagName.toLowerCase();
  const role = el.getAttribute('role')?.toLowerCase();
  const label = getElementAccessibleName(el);
  const targetBox = getElementBoundingBox(el);
  const pageTitle = document.title || window.location.hostname;
  const url = window.location.href;

  let actionType: RecordedActionPayload['actionType'] = 'click';
  let suggestedTitle = 'Click element';
  let suggestedDescription = `Click on the element on ${pageTitle}.`;

  const isButton = tagName === 'button' || role === 'button' || (tagName === 'input' && ['button', 'submit', 'reset'].includes((el as HTMLInputElement).type));
  const isLink = tagName === 'a' || role === 'link';
  const isInput = tagName === 'input' && !['button', 'submit', 'reset', 'checkbox', 'radio'].includes((el as HTMLInputElement).type);
  const isTextarea = tagName === 'textarea';
  const isSelect = tagName === 'select';
  const isCheckOrRadio = tagName === 'input' && ['checkbox', 'radio'].includes((el as HTMLInputElement).type);

  if (isButton) {
    actionType = 'click';
    const buttonName = label ? `"${label}"` : 'button';
    suggestedTitle = `Click on ${buttonName}`;
    suggestedDescription = `Click on the ${buttonName} button to proceed.`;
  } else if (isLink) {
    actionType = 'navigate';
    const linkName = label ? `"${label}"` : 'link';
    suggestedTitle = `Navigate to ${linkName}`;
    suggestedDescription = `Click on the ${linkName} link to open the page.`;
  } else if (isInput || isTextarea) {
    actionType = 'input';
    const fieldName = label ? `"${label}"` : 'field';
    suggestedTitle = `Fill in ${fieldName}`;
    suggestedDescription = `Enter the required details into the ${fieldName} field.`;
  } else if (isSelect) {
    actionType = 'select';
    const selectName = label ? `"${label}"` : 'dropdown';
    suggestedTitle = `Select from ${selectName}`;
    suggestedDescription = `Choose an option from the ${selectName} dropdown.`;
  } else if (isCheckOrRadio) {
    actionType = 'click';
    const optName = label ? `"${label}"` : 'option';
    suggestedTitle = `Toggle ${optName}`;
    suggestedDescription = `Select or toggle the ${optName} checkbox/option.`;
  } else if (label) {
    actionType = 'click';
    suggestedTitle = `Click on "${label}"`;
    suggestedDescription = `Click on "${label}" to interact with the section.`;
  }

  const selector = getUniqueSelector(el);

  return {
    actionType,
    url,
    pageTitle,
    elementSelector: selector,
    elementTag: tagName,
    elementText: label || undefined,
    suggestedTitle,
    suggestedDescription,
    targetBox,
  };
}

export function getUniqueSelector(el: HTMLElement): string {
  if (el.id) {
    return `#${CSS.escape(el.id)}`;
  }

  const path: string[] = [];
  let current: HTMLElement | null = el;

  while (current && current !== document.body && current !== document.documentElement) {
    let selector = current.tagName.toLowerCase();
    
    // Class name check (avoid dynamic/random utility classes if possible)
    if (current.className && typeof current.className === 'string') {
      const classes = current.className
        .trim()
        .split(/\s+/)
        .filter(c => !c.includes(':') && !c.includes('/') && !c.includes('[') && c.length < 30)
        .slice(0, 2);
      if (classes.length > 0) {
        selector += '.' + classes.map(c => CSS.escape(c)).join('.');
      }
    }

    // Add nth-of-type if there are siblings
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(c => c.tagName === current!.tagName);
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }

    path.unshift(selector);
    if (path.length >= 3) break; // Keep selectors concise
    current = parent;
  }

  return path.join(' > ');
}
