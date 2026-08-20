import React, { useState } from 'react';
import { Guide, Step } from '../../lib/types';
import { generateStandaloneHTML } from '../../lib/exporters/html-exporter';
import { generateMarkdown } from '../../lib/exporters/markdown-exporter';
import { exportGuideToJSON } from '../../lib/exporters/json-exporter';
import { generateZipArchive } from '../../lib/exporters/zip-exporter';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import {
  Download,
  FileCode,
  FileText,
  Printer,
  Archive,
  Code2,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';

interface ExportModalProps {
  guide: Guide;
  steps: Step[];
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ guide, steps, onClose }) => {
  const [activeTab, setActiveTab] = useState<string>('html');
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [markdownPreview, setMarkdownPreview] = useState<string>('');

  React.useEffect(() => {
    if (activeTab === 'markdown') {
      generateMarkdown(guide, steps, true).then(setMarkdownPreview);
    }
  }, [activeTab, guide, steps]);

  const downloadFile = (content: string | Blob, filename: string, mimeType: string) => {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportHTML = async () => {
    setIsExporting(true);
    try {
      const html = await generateStandaloneHTML(guide, steps);
      const safeName = (guide.title || 'guide').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadFile(html, `${safeName}.html`, 'text/html');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMarkdown = async () => {
    setIsExporting(true);
    try {
      const md = await generateMarkdown(guide, steps, true);
      const safeName = (guide.title || 'guide').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadFile(md, `${safeName}.md`, 'text/markdown');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyMarkdown = async () => {
    const md = await generateMarkdown(guide, steps, true);
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportJSON = async () => {
    setIsExporting(true);
    try {
      const json = await exportGuideToJSON(guide, steps);
      const safeName = (guide.title || 'guide').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadFile(json, `${safeName}.json`, 'application/json');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportZIP = async () => {
    setIsExporting(true);
    try {
      const zipBlob = await generateZipArchive(guide, steps);
      const safeName = (guide.title || 'guide').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadFile(zipBlob, `${safeName}.zip`, 'application/zip');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintPDF = () => {
    window.location.hash = `#/player/${guide.id}?print=true`;
    onClose();
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="p-5 pb-3 border-b border-slate-800">
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-4 w-4 text-teal-400" />
            Export Guide
          </DialogTitle>
          <DialogDescription>
            Choose a format to export "{guide.title}" for sharing, documentation, or offline backups.
          </DialogDescription>
        </DialogHeader>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid grid-cols-5 w-full">
              <TabsTrigger value="html" className="text-xs">
                <FileCode className="h-3.5 w-3.5 mr-1" /> HTML
              </TabsTrigger>
              <TabsTrigger value="markdown" className="text-xs">
                <FileText className="h-3.5 w-3.5 mr-1" /> MD
              </TabsTrigger>
              <TabsTrigger value="pdf" className="text-xs">
                <Printer className="h-3.5 w-3.5 mr-1" /> PDF
              </TabsTrigger>
              <TabsTrigger value="zip" className="text-xs">
                <Archive className="h-3.5 w-3.5 mr-1" /> ZIP
              </TabsTrigger>
              <TabsTrigger value="json" className="text-xs">
                <Code2 className="h-3.5 w-3.5 mr-1" /> JSON
              </TabsTrigger>
            </TabsList>

            {/* Standalone HTML Tab */}
            <TabsContent value="html" className="space-y-4 pt-3">
              <Card className="border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="default" className="text-[10px]">
                    Recommended
                  </Badge>
                  <span className="text-[11px] text-slate-500">100% Offline Single File</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-200">
                  Interactive Standalone Web Guide (.html)
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Generates a single self-contained `.html` file with embedded images, interactive presentation stepper, zoom magnifier loupes, and dark mode. Opens in any browser with zero dependencies.
                </p>
              </Card>

              <Button
                variant="brand"
                className="w-full"
                onClick={handleExportHTML}
                disabled={isExporting}
              >
                <Download className="h-4 w-4 mr-1.5" />
                {isExporting ? 'Generating HTML...' : 'Download Interactive HTML'}
              </Button>
            </TabsContent>

            {/* Markdown Tab */}
            <TabsContent value="markdown" className="space-y-4 pt-3">
              <Card className="border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <h4 className="text-sm font-semibold text-slate-200">
                  GitHub & Notion Markdown (.md)
                </h4>
                <p className="text-xs text-slate-400">
                  Clean GitHub-flavored markdown with embedded screenshots, step numbers, and callouts.
                </p>
                {markdownPreview && (
                  <pre className="max-h-40 overflow-auto text-[10px] font-mono bg-slate-900/90 p-3 rounded border border-slate-800 text-slate-300">
                    {markdownPreview.slice(0, 300)}...
                  </pre>
                )}
              </Card>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleCopyMarkdown}
                >
                  {copied ? <Check className="h-4 w-4 mr-1.5 text-emerald-400" /> : <Copy className="h-4 w-4 mr-1.5" />}
                  {copied ? 'Copied to Clipboard!' : 'Copy to Clipboard'}
                </Button>
                <Button
                  variant="brand"
                  className="flex-1"
                  onClick={handleExportMarkdown}
                  disabled={isExporting}
                >
                  <Download className="h-4 w-4 mr-1.5" /> Download .md
                </Button>
              </div>
            </TabsContent>

            {/* PDF / Print Tab */}
            <TabsContent value="pdf" className="space-y-4 pt-3">
              <Card className="border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <h4 className="text-sm font-semibold text-slate-200">
                  Print & PDF Document
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Opens the clean print-ready layout and triggers the browser print dialog to save as PDF or print high-resolution step sheets.
                </p>
              </Card>

              <Button
                variant="brand"
                className="w-full"
                onClick={handlePrintPDF}
              >
                <Printer className="h-4 w-4 mr-1.5" /> Print / Save as PDF
              </Button>
            </TabsContent>

            {/* ZIP Archive Tab */}
            <TabsContent value="zip" className="space-y-4 pt-3">
              <Card className="border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <h4 className="text-sm font-semibold text-slate-200">
                  Full ZIP Bundle (.zip)
                </h4>
                <p className="text-xs text-slate-400">
                  Packs all original PNG screenshots, annotated images, markdown tutorial, and JSON metadata into a single zip archive.
                </p>
              </Card>

              <Button
                variant="brand"
                className="w-full"
                onClick={handleExportZIP}
                disabled={isExporting}
              >
                <Archive className="h-4 w-4 mr-1.5" /> Download ZIP Archive
              </Button>
            </TabsContent>

            {/* JSON Backup Tab */}
            <TabsContent value="json" className="space-y-4 pt-3">
              <Card className="border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <h4 className="text-sm font-semibold text-slate-200">
                  Raw JSON Backup (.json)
                </h4>
                <p className="text-xs text-slate-400">
                  Complete guide schema backup that can be imported back into ScreenGuide on another browser.
                </p>
              </Card>

              <Button
                variant="brand"
                className="w-full"
                onClick={handleExportJSON}
                disabled={isExporting}
              >
                <Code2 className="h-4 w-4 mr-1.5" /> Download JSON Backup
              </Button>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
};
