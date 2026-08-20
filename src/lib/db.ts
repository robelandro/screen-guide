import { Guide, Step } from './types';

const DB_NAME = 'ScreenGuideDB';
const DB_VERSION = 1;

let dbInstance: IDBDatabase | null = null;

export async function getDB(): Promise<IDBDatabase> {
  if (dbInstance) return dbInstance;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Guides table
      if (!db.objectStoreNames.contains('guides')) {
        const guideStore = db.createObjectStore('guides', { keyPath: 'id' });
        guideStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        guideStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // Steps table
      if (!db.objectStoreNames.contains('steps')) {
        const stepStore = db.createObjectStore('steps', { keyPath: 'id' });
        stepStore.createIndex('guideId', 'guideId', { unique: false });
        stepStore.createIndex('guideId_order', ['guideId', 'order'], { unique: false });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = (event.target as IDBOpenDBRequest).result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error);
    };
  });
}

// ----------------------------------------------------
// Guide Operations
// ----------------------------------------------------

export async function createGuide(title: string, description: string = ''): Promise<Guide> {
  const db = await getDB();
  const id = 'guide_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
  const now = Date.now();

  const guide: Guide = {
    id,
    title: (title || 'Untitled Guide').trim(),
    description: (description || '').trim(),
    tags: [],
    createdAt: now,
    updatedAt: now,
    stepCount: 0,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction('guides', 'readwrite');
    const store = tx.objectStore('guides');
    const req = store.add(guide);
    req.onsuccess = () => resolve(guide);
    req.onerror = () => reject(req.error);
  });
}

export async function getGuide(id: string): Promise<Guide | null> {
  if (!id) return null;
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('guides', 'readonly');
    const store = tx.objectStore('guides');
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllGuides(): Promise<Guide[]> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('guides', 'readonly');
    const store = tx.objectStore('guides');
    const index = store.index('updatedAt');
    const req = index.getAll();
    req.onsuccess = () => {
      const guides = (req.result as Guide[]) || [];
      guides.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(guides);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function updateGuide(guide: Partial<Guide> & { id: string }): Promise<Guide> {
  const db = await getDB();
  const existing = await getGuide(guide.id);
  if (!existing) throw new Error(`Guide ${guide.id} not found`);

  const updated: Guide = {
    ...existing,
    ...guide,
    updatedAt: Date.now(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction('guides', 'readwrite');
    const store = tx.objectStore('guides');
    const req = store.put(updated);
    req.onsuccess = () => resolve(updated);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteGuide(id: string): Promise<void> {
  const db = await getDB();
  const steps = await getStepsForGuide(id);
  
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['guides', 'steps'], 'readwrite');
    const guideStore = tx.objectStore('guides');
    const stepStore = tx.objectStore('steps');

    guideStore.delete(id);
    for (const step of steps) {
      stepStore.delete(step.id);
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ----------------------------------------------------
// Step Operations
// ----------------------------------------------------

export async function addStep(stepData: Omit<Step, 'id' | 'createdAt' | 'updatedAt'>): Promise<Step> {
  const db = await getDB();
  const id = 'step_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
  const now = Date.now();

  const step: Step = {
    id,
    guideId: String(stepData.guideId || ''),
    order: Number(stepData.order) || 1,
    title: String(stepData.title || 'Step'),
    description: String(stepData.description || ''),
    notes: stepData.notes ? String(stepData.notes) : undefined,
    actionType: stepData.actionType || 'click',
    url: String(stepData.url || ''),
    pageTitle: String(stepData.pageTitle || ''),
    elementSelector: stepData.elementSelector ? String(stepData.elementSelector) : undefined,
    elementTag: stepData.elementTag ? String(stepData.elementTag) : undefined,
    elementText: stepData.elementText ? String(stepData.elementText) : undefined,
    targetBox: stepData.targetBox ? {
      x: Number(stepData.targetBox.x) || 0,
      y: Number(stepData.targetBox.y) || 0,
      width: Number(stepData.targetBox.width) || 0,
      height: Number(stepData.targetBox.height) || 0,
    } : undefined,
    rawScreenshot: String(stepData.rawScreenshot || ''),
    annotatedScreenshot: stepData.annotatedScreenshot ? String(stepData.annotatedScreenshot) : undefined,
    annotations: Array.isArray(stepData.annotations) ? stepData.annotations : [],
    createdAt: now,
    updatedAt: now,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('steps', 'readwrite');
    const store = tx.objectStore('steps');
    const req = store.add(step);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });

  // Update guide step count & cover image if not set
  try {
    const guide = await getGuide(step.guideId);
    if (guide) {
      await updateGuide({
        id: guide.id,
        stepCount: (guide.stepCount || 0) + 1,
        coverImage: guide.coverImage || step.annotatedScreenshot || step.rawScreenshot,
      });
    }
  } catch (e) {
    console.warn('Could not update guide metadata:', e);
  }

  return step;
}

export async function getStepsForGuide(guideId: string): Promise<Step[]> {
  if (!guideId) return [];
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('steps', 'readonly');
    const store = tx.objectStore('steps');
    const index = store.index('guideId');
    const req = index.getAll(guideId);
    req.onsuccess = () => {
      const steps = (req.result as Step[]) || [];
      steps.sort((a, b) => a.order - b.order);
      resolve(steps);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function updateStep(step: Partial<Step> & { id: string }): Promise<Step> {
  const db = await getDB();
  
  return new Promise((resolve, reject) => {
    const tx = db.transaction('steps', 'readwrite');
    const store = tx.objectStore('steps');
    const getReq = store.get(step.id);
    
    getReq.onsuccess = () => {
      const existing = getReq.result as Step | undefined;
      if (!existing) {
        reject(new Error(`Step ${step.id} not found`));
        return;
      }
      const updated: Step = {
        ...existing,
        ...step,
        updatedAt: Date.now(),
      };
      const putReq = store.put(updated);
      putReq.onsuccess = () => resolve(updated);
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

export async function deleteStep(id: string, guideId: string): Promise<void> {
  const db = await getDB();
  
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('steps', 'readwrite');
    const store = tx.objectStore('steps');
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });

  const remaining = await getStepsForGuide(guideId);
  for (let i = 0; i < remaining.length; i++) {
    if (remaining[i].order !== i + 1) {
      await updateStep({ id: remaining[i].id, order: i + 1 });
    }
  }

  const guide = await getGuide(guideId);
  if (guide) {
    await updateGuide({
      id: guide.id,
      stepCount: remaining.length,
      coverImage: remaining.length > 0 ? (remaining[0].annotatedScreenshot || remaining[0].rawScreenshot) : undefined,
    });
  }
}

export async function reorderSteps(guideId: string, orderedStepIds: string[]): Promise<void> {
  for (let i = 0; i < orderedStepIds.length; i++) {
    await updateStep({ id: orderedStepIds[i], order: i + 1 });
  }
}

export async function duplicateGuide(guideId: string): Promise<Guide> {
  const original = await getGuide(guideId);
  if (!original) throw new Error('Guide not found');
  const originalSteps = await getStepsForGuide(guideId);

  const newGuide = await createGuide(`${original.title} (Copy)`, original.description);
  newGuide.tags = [...original.tags];
  await updateGuide(newGuide);

  for (const s of originalSteps) {
    await addStep({
      guideId: newGuide.id,
      order: s.order,
      title: s.title,
      description: s.description,
      notes: s.notes,
      actionType: s.actionType,
      url: s.url,
      pageTitle: s.pageTitle,
      elementSelector: s.elementSelector,
      elementTag: s.elementTag,
      elementText: s.elementText,
      targetBox: s.targetBox ? { ...s.targetBox } : undefined,
      rawScreenshot: s.rawScreenshot,
      annotatedScreenshot: s.annotatedScreenshot,
      annotations: JSON.parse(JSON.stringify(s.annotations || [])),
    });
  }

  return newGuide;
}

// ----------------------------------------------------
// Merge Multiple Guides
// ----------------------------------------------------

export async function mergeGuides(
  guideIds: string[],
  newTitle: string,
  newDescription: string = '',
  keepOriginals: boolean = true
): Promise<Guide> {
  if (guideIds.length === 0) throw new Error('No guides selected for merging');

  const newGuide = await createGuide(newTitle, newDescription);
  let orderCounter = 1;
  let firstCover: string | undefined;

  for (const gId of guideIds) {
    const steps = await getStepsForGuide(gId);
    for (const s of steps) {
      if (!firstCover && (s.annotatedScreenshot || s.rawScreenshot)) {
        firstCover = s.annotatedScreenshot || s.rawScreenshot;
      }
      await addStep({
        guideId: newGuide.id,
        order: orderCounter++,
        title: s.title,
        description: s.description,
        notes: s.notes,
        actionType: s.actionType,
        url: s.url,
        pageTitle: s.pageTitle,
        elementSelector: s.elementSelector,
        elementTag: s.elementTag,
        elementText: s.elementText,
        targetBox: s.targetBox ? { ...s.targetBox } : undefined,
        rawScreenshot: s.rawScreenshot,
        annotatedScreenshot: s.annotatedScreenshot,
        annotations: JSON.parse(JSON.stringify(s.annotations || [])),
      });
    }
  }

  if (firstCover) {
    await updateGuide({ id: newGuide.id, coverImage: firstCover });
  }

  if (!keepOriginals) {
    for (const gId of guideIds) {
      await deleteGuide(gId);
    }
  }

  return (await getGuide(newGuide.id)) || newGuide;
}
