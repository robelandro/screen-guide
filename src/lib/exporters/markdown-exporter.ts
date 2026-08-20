import { Guide, Step } from '../types';
import { exportAnnotatedImage } from '../annotator';

export async function generateMarkdown(guide: Guide, steps: Step[], embedImagesAsBase64: boolean = true): Promise<string> {
  let md = `# ${guide.title}\n\n`;

  if (guide.description) {
    md += `${guide.description}\n\n`;
  }

  md += `*Generated on ${new Date(guide.createdAt).toLocaleDateString()} with ScreenGuide*\n\n`;
  md += `---\n\n`;
  md += `## Table of Contents\n\n`;

  steps.forEach((step, idx) => {
    const anchor = step.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    md += `${idx + 1}. [${step.title}](#step-${step.order}-${anchor})\n`;
  });

  md += `\n---\n\n`;

  for (const step of steps) {
    const anchor = step.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    md += `### Step ${step.order}: ${step.title} <a id="step-${step.order}-${anchor}"></a>\n\n`;
    
    if (step.description) {
      md += `${step.description}\n\n`;
    }

    if (step.url) {
      md += `**URL:** [\`${step.url}\`](${step.url})\n\n`;
    }

    let finalImg = step.annotatedScreenshot;
    if (!finalImg && step.rawScreenshot) {
      if (step.annotations && step.annotations.length > 0) {
        finalImg = await exportAnnotatedImage(step.rawScreenshot, step.annotations);
      } else {
        finalImg = step.rawScreenshot;
      }
    }

    if (finalImg) {
      if (embedImagesAsBase64) {
        md += `![Step ${step.order}](${finalImg})\n\n`;
      } else {
        md += `![Step ${step.order}](images/step-${step.order}.png)\n\n`;
      }
    }

    if (step.notes) {
      md += `> 💡 **Tip / Note:** ${step.notes}\n\n`;
    }

    md += `---\n\n`;
  }

  return md;
}
