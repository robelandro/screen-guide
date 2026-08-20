# Chrome Web Store Listing - ScreenGuide

## Extension Details
- **Name**: ScreenGuide - Step-by-Step Tutorial & Guide Creator
- **Short Name**: ScreenGuide
- **Version**: 1.0.0
- **Primary Category**: Productivity
- **Secondary Category**: Developer Tools

## Summary / Description
Create interactive step-by-step user guidelines and tutorials offline with screenshots, zoom loupes, highlights, and multi-format exports.

### Detailed Description
ScreenGuide empowers developers, product managers, technical writers, and support teams to automatically create polished, interactive step-by-step user guides and tutorials with screenshots and smart annotations directly from browser workflows.

✨ **Key Features:**
- 📸 **Automatic & Manual Action Capture**: Automatically captures clicks, inputs, links, and navigation events with smart action descriptions and target selectors.
- ⏸️ **Seamless Pause & Resume Across Any Page**: A persistent draggable floating toolbar follows your recording session across page navigations with instant pause, resume, and manual snapshot triggers.
- 🔍 **Dynamic Zoom Loupe (Magnifier Callout)**: Magnify small buttons, icons, and inputs with customizable zoom multipliers (1.5x - 3.5x), rounded or circular shapes, and directional guide pins.
- 💡 **Spotlight & Focus Highlighting**: Dim surrounding page distractions and illuminate target interface components.
- 🔒 **Sensitive Data Blur & Redaction**: Instantly blur, pixelate, or blackout passwords, emails, and private credentials before exporting.
- 🛡️ **100% Offline & Private**: All screenshots and guides are saved locally using IndexedDB. No external servers or cloud accounts required.
- 🚀 **Multi-Format Offline Export**:
  - Standalone Single-File Interactive HTML (with built-in slide player & responsive document layout)
  - PDF & Print-optimized documentation
  - Clean GitHub-flavored Markdown
  - Full JSON backup & restore
  - Complete ZIP bundles

## Permissions Justification

| Permission | Justification |
| :--- | :--- |
| `storage` | Required to persist user recording session state across browser tabs and domain navigations. |
| `unlimitedStorage` | Required to store high-resolution tutorial screenshots and guide records in local IndexedDB without browser quota restrictions. |
| `tabs` | Required to identify target tab metadata (URL and page title) and coordinate screenshot capture. |
| `scripting` | Required to inject the recording toolbar and element action inspector into web pages during active sessions. |
| `activeTab` | Required to capture visible screenshots of the currently active tab during step recording. |
| `host_permissions: ["<all_urls>"]` | Required to allow step-by-step guideline creation across any website or web application that the user navigates during their tutorial recording session. |

## Privacy & Data Use
- **Does the extension collect personal data?** No. All data is processed and stored locally on the user's device.
- **Does the extension send data to remote servers?** No. ScreenGuide operates 100% offline.
- **Single Purpose Policy**: The sole purpose of this extension is to generate step-by-step user tutorials and guidelines from browser interactions.

## Version History
- **1.0.0** (2026-08-20): Initial release featuring automatic capture, floating toolbar with pause/resume, zoom loupe annotation studio, spotlight focusing, blur redaction, interactive walkthrough player, and multi-format exports (HTML, PDF, Markdown, JSON, ZIP).
