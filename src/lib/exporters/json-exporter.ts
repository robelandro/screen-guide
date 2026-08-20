import { Guide, Step } from '../types';
import { createGuide, addStep, getGuide } from '../db';

export interface GuideExportBundle {
  version: '1.0';
  exportedAt: number;
  guide: Guide;
  steps: Step[];
}

export function exportGuideToJSON(guide: Guide, steps: Step[]): string {
  const bundle: GuideExportBundle = {
    version: '1.0',
    exportedAt: Date.now(),
    guide,
    steps,
  };
  return JSON.stringify(bundle, null, 2);
}

export async function importGuideFromJSON(jsonString: string): Promise<Guide> {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid JSON format');
  }

  if (!parsed || !parsed.guide || !Array.isArray(parsed.steps)) {
    throw new Error('Invalid ScreenGuide bundle structure');
  }

  const rawGuide = parsed.guide;
  const rawSteps = parsed.steps as Step[];

  // Create new guide entry with fresh IDs to avoid collisions
  const newGuide = await createGuide(rawGuide.title || 'Imported Guide', rawGuide.description || '');
  newGuide.tags = Array.isArray(rawGuide.tags) ? rawGuide.tags : [];

  for (const s of rawSteps) {
    await addStep({
      guideId: newGuide.id,
      order: s.order || 1,
      title: s.title || 'Step',
      description: s.description || '',
      notes: s.notes || '',
      actionType: s.actionType || 'click',
      url: s.url || '',
      pageTitle: s.pageTitle || '',
      elementSelector: s.elementSelector,
      elementTag: s.elementTag,
      elementText: s.elementText,
      targetBox: s.targetBox,
      rawScreenshot: s.rawScreenshot || '',
      annotatedScreenshot: s.annotatedScreenshot,
      annotations: Array.isArray(s.annotations) ? s.annotations : [],
    });
  }

  const finalized = await getGuide(newGuide.id);
  return finalized || newGuide;
}
