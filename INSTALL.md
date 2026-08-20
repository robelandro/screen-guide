# 📦 ScreenGuide - Installation & Packaging Guide

This document outlines how to build, install, and package **ScreenGuide** permanently across Chromium and Firefox browsers.

---

## 🛠️ Prerequisites & Building

Ensure you have [Bun](https://bun.sh) installed.

```bash
# 1. Install dependencies
bun install

# 2. Build production bundles for Chrome and Firefox
bun run build
```

This generates two distribution directories:
- `dist/`: Ready for **Google Chrome**, **Brave**, **Microsoft Edge**, **Arc**, and Chromium browsers.
- `dist-firefox/`: Ready for **Mozilla Firefox**, **Firefox Developer Edition**, and **Firefox Nightly**.

---

## 🌐 1. Installing in Google Chrome / Brave / Edge / Arc

Chromium browsers allow permanent unpacked installation:

1. Open your browser extension manager:
   - **Chrome**: `chrome://extensions/`
   - **Brave**: `brave://extensions/`
   - **Edge**: `edge://extensions/`
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click the **"Load unpacked"** button.
4. Select the `dist/` directory inside this repository:
   ```text
   <path_to_project>/dist
   ```
5. ✅ **ScreenGuide** is now permanently installed.

---

## 🦊 2. Installing in Mozilla Firefox

### Method A: Permanent Unsigned Installation (Firefox Developer / Nightly / ESR)

1. Open Firefox and navigate to `about:config`.
2. Accept the warning prompt and search for:
   ```text
   xpinstall.signatures.required
   ```
3. Set the value to **`false`**.
4. Package `dist-firefox` into a `.xpi` file:
   ```bash
   cd dist-firefox && zip -r ../screenguide.xpi * && cd ..
   ```
5. In Firefox, open `about:addons`, click the **Gear ⚙️ icon**, and select **"Install Add-on From File..."** ➔ choose `screenguide.xpi` (or drag and drop it into Firefox).

---

### Method B: Temporary Add-on (Standard Release Firefox)

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **"Load Temporary Add-on..."**.
3. Select `dist-firefox/manifest.json`.

---

### Method C: Free Permanent Self-Signing (Standard Release Firefox)

To install permanently on normal release Firefox without changing `about:config`:

1. Build and package the Firefox version:
   ```bash
   bun run build
   cd dist-firefox && zip -r ../screenguide-firefox.zip * && cd ..
   ```
2. Go to the [Mozilla Add-on Developer Hub](https://addons.mozilla.org/developers/addon/submit/upload-unlisted).
3. Choose **"On your own (unlisted)"** distribution and upload `screenguide-firefox.zip`.
4. Mozilla will automatically sign the package within minutes.
5. Download your signed `.xpi` file and open it in standard Firefox to install permanently.

---

## 📦 3. Packaging Release Zips

To generate production-ready `.zip` archives for distribution:

```bash
bun run build
cd dist && zip -r ../screenguide-chrome.zip . && cd ..
cd dist-firefox && zip -r ../screenguide-firefox.xpi . && cd ..
```
