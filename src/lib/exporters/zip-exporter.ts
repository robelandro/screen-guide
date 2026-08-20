import JSZip from 'jszip';
import { Guide, Step } from '../types';
import { generateStandaloneHTML } from './html-exporter';
import { generateMarkdown } from './markdown-exporter';
import { exportGuideToJSON } from './json-exporter';
import { exportAnnotatedImage } from '../annotator';

export async function generateZipArchive(guide: Guide, steps: Step[]): Promise<Blob> {
  const zip = new JSZip();

  // 1. Generate self-contained HTML
  const htmlContent = await generateStandaloneHTML(guide, steps);
  zip.file('index.html', htmlContent);

  // 2. Generate Markdown (referencing images folder)
  const mdContent = await generateMarkdown(guide, steps, false);
  zip.file('README.md', mdContent);

  // 3. Raw JSON backup
  const jsonContent = exportGuideToJSON(guide, steps);
  zip.file('guide.json', jsonContent);

  // 4. Save individual step images in images/
  const imgFolder = zip.folder('images');
  if (imgFolder) {
    for (const step of steps) {
      let finalImg = step.annotatedScreenshot;
      if (!finalImg && step.rawScreenshot) {
        if (step.annotations && step.annotations.length > 0) {
          finalImg = await exportAnnotatedImage(step.rawScreenshot, step.annotations);
        } else {
          finalImg = step.rawScreenshot;
        }
      }

      if (finalImg) {
        // Strip base64 prefix
        const base64Data = finalImg.replace(/^data:image\/(png|jpeg|webp);base64,/, '');
        imgFolder.file(`step-${step.order}.png`, base64Data, { base64: true });
      }
    }
  }

  return zip.generateAsync({ type: 'blob' });
}
