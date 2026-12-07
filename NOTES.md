# File Tools — project notes (for review)

Written 2026-12-07 so another person or AI can check the whole project. Covers why it exists, how every part works, what was tested, and the known weak spots.

## 0. Update — round 2 (2026-12-07, after the AI-BOARD.md consensus)

Sections 1–10 below describe version 1. All 8 agreed steps are now built and tested in a Chromium browser (not yet in Firefox):

1. `parseColor` uses two different starting colours instead of one sentinel, so `rgb(1,2,3)` works. Percent tool shows `—` for division by zero.
2. PDFs load without `ignoreEncryption`; password-protected or unreadable PDFs show a clear message (`loadPdf()` in `files.js`).
3. `vendor/LICENSES.md` has full license texts, and `vendor/squoosh/` has the codec licenses.
4. pdf-lib and qrcode load only when a tool that needs them opens (`vendor: [...]` on the tool + `loadVendor()` in `ui.js`, awaited in `app.js`).
5. ZIP, unzip and WAV encoding run in `js/worker.js` (classic worker with fflate). The page stayed responsive while zipping 30 MB.
6. Offline support: `sw.js` (network-first, precaches every file) + `manifest.webmanifest`. `node tools/check-offline.mjs` checks that the `FILES` list matches the folder. Tested by stopping the server and reloading: tools, including the WASM compressor, still worked.
7. New tools: **Edit image** (crop by dragging, rotate, flip, resize, save as PNG/JPEG/WebP, SVG input), **Rotate & reorder PDF pages**, **Images to PDF** (fit/A4/Letter, margins, phone photos redrawn so they're the right way up). There are no PDF page thumbnails, since that needs pdf.js.
8. **Compress images** now uses Squoosh's MozJPEG, WebP and OxiPNG (WASM, `@jsquash/*`) in `js/codec-worker.js`, plus PNG output. Test photo: 306 KB JPEG → 142 KB with MozJPEG (the old canvas method gave 158 KB), 89 KB with WebP. A 2.0 MB PNG → 932 KB.

**CSP note (differs slightly from the board plan):** the page CSP is unchanged (`connect-src 'none'`). WASM runs only inside the workers, and on GitHub Pages workers get no CSP of their own (Pages sends no headers), so they could load their `.wasm` files without loosening the page rule. So the page itself still cannot connect anywhere. The worker files (`worker.js`, `codec-worker.js`, `sw.js`) are not covered by any CSP, so they must stay small and only fetch this site's own files.

**Final check (same day):** an independent read-only code review found no serious bugs, and confirmed that the image/PDF rotation maths, worker buffer handling, CSP and Firefox support are correct. It found 10 smaller issues, all fixed and retested: the service worker now only deletes its own old caches and precaches with `cache: 'reload'` (cache bumped to v2); a second drop on Compress Images cancels the first run; the crop drag can't get stuck; SVGs work in Compress Images and open at their real size (no 2× scaling); resizing uses high-quality smoothing; the AudioContext is closed on bad files; PDF split and page saves snapshot the file first, so dropping a new file mid-save can't mix them; repeated split ranges get unique names. Someone outside this session (probably Gemini) also edited `files.js` (freeing preview URLs and bitmaps, a separate open-error message in Edit image, a null check in Images to PDF). Those changes were reviewed and kept.
Checked on a phone-size screen (375 px) in light mode: no sideways scrolling on any tool. Still **not tested in real Firefox**: the testing browser is Chromium-based, and the review confirmed Firefox support by reading the code only. Items 1, 2, 3, 5, 6, 12 and 13 in section 8 are fixed; the rest still stand.

## 1. What and why

- A personal website with 19 everyday tools (images, PDFs, ZIP, audio, JSON/CSV, colours, passwords, QR and more) that all run **inside the browser**. Files never leave the device.
- Owner: Tim. Repo: `TimWJT/file-tools` (public, formerly `pocket-tools`). Live: https://timwjt.github.io/file-tools/
- **Origin:** Tim liked https://jellykit.org/ (a similar browser-only toolkit) and wanted his own copy for privacy. Jellykit has no license and no public source code, so **nothing was copied from it**. Pocket Tools has its own code, design and name and only offers the same kinds of tools. Unlike Jellykit, it has no analytics or visit counting.
- Public hosting is fine with Tim; the site is not promoted anywhere.

## 2. Hosting and deploy

- GitHub Pages, source = `main` branch, root folder. Turned on with `gh api -X POST repos/TimWJT/file-tools/pages`.
- `.nojekyll` is present so Pages serves files as they are.
- Deploy = push to `main`. Pages rebuilds in about a minute.
- No build step, no npm dependencies at runtime, no backend.

## 3. Privacy model

- `index.html` has a Content-Security-Policy meta tag:
  `default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'`
  - `connect-src 'none'` stops the page from making any fetch/XHR/WebSocket request, so code cannot upload files even by mistake. This was confirmed during testing: a test script's own `fetch()` of a blob URL was blocked.
  - Scripts may only come from the site itself (no CDNs). All libraries are vendored in `vendor/`.
  - `'unsafe-inline'` for styles is needed because tools set `element.style` from JS (gradients, previews). No inline scripts are used.
- `<meta name="referrer" content="no-referrer">`.
- Downloads are made locally with `URL.createObjectURL` and a temporary `<a download>` click (`js/ui.js` → `download()`).
- Image compression re-draws through a canvas, so EXIF metadata (GPS and so on) is stripped from output images.

## 4. File layout

```
index.html          page shell, CSP, loads vendor scripts + js/app.js (ES module)
style.css           all styles; light/dark via prefers-color-scheme
icon.svg            favicon/logo (original)
js/app.js           home grid + search + hash routing (#/tool-id)
js/ui.js            helpers: h() element builder, field(), msg(), dropzone(), download(), copyButton(), fmtBytes(), baseName()
js/tools/index.js   collects every exported tool object from the group files
js/tools/files.js   image-compress, pdf-merge, pdf-split, zip, audio-trim
js/tools/data.js    json-format, csv-json, url-encode, base64, timestamp, word-count
js/tools/design.js  color, gradient, box-shadow
js/tools/security.js password, hash, qr
js/tools/math.js    units, percent
vendor/             pdf-lib.min.js, fflate.min.js, qrcode.js + LICENSES.md
README.md           short overview + how to run
NOTES.md            this file
```

About 1,300 lines of own code in total (excluding vendor).

**Tool contract:** each tool is an exported object `{ id, group, name, desc, keywords?, render(panelEl) }`. `js/tools/index.js` picks up any exported object that has `id` and `render`. Group order on the home page = order of first appearance (Files, Data, Design, Security & codes, Numbers).

**Routing:** `location.hash` `#/<id>` shows that tool, anything else shows the home grid. Changing to the same hash does not re-render, so a tool keeps its state until you leave it.

## 5. Third-party code

| File | Package | License | Used by |
|---|---|---|---|
| `vendor/pdf-lib.min.js` | pdf-lib 1.17.1 | MIT | PDF merge/split (global `PDFLib`) |
| `vendor/fflate.min.js` | fflate 0.8.2 (UMD build) | MIT | ZIP tool, "download all" ZIPs (global `fflate`) |
| `vendor/qrcode.js` | qrcode-generator 1.4.4 | MIT | QR tool (global `qrcode`) |

Downloaded with `npm pack` from the npm registry and copied unchanged. No integrity hashes are recorded beyond that. The packages' LICENSE files were not copied into `vendor/`; only `LICENSES.md` names them. A reviewer may want to add the full MIT texts.

## 6. How each tool works

### Files
- **Compress images** (`files.js` → `imageCompress`, `compress()`): `createImageBitmap(file)` → optional downscale to max width → draw on `<canvas>` (white fill first for JPEG so transparency doesn't go black) → `canvas.toBlob(type, quality)`. Output JPEG or WebP, quality 10–100%. Shows before/after size per image. Several results can be downloaded as one ZIP (fflate, `level: 0`, since images are already compressed). Duplicate output names get `-1` added.
- **Merge PDFs** (`pdfMerge`): files are listed and can be reordered or removed → `PDFDocument.create()` → for each file `PDFDocument.load(..., { ignoreEncryption: true })` + `copyPages` → `save()`.
- **Split PDF** (`pdfSplit`, `parseRanges()`): load one PDF, then the user types ranges like `1-3, 5`. Three modes: one PDF with those pages; each range as its own PDF (ZIP); every page as its own PDF (ZIP). `parseRanges` rejects bad input or out-of-range pages.
- **Zip and unzip** (`zip`): make a ZIP with `fflate.zipSync(..., { level: 6 })` (duplicate names get `-1`, `-2`), or open a ZIP with `fflate.unzipSync` and save single entries. Everything is in memory and synchronous, so big archives can freeze the tab.
- **Trim audio** (`audioTrim`, `encodeWav()`): `AudioContext.decodeAudioData` turns the file into raw samples. Start/end can be typed or taken from the player's current time. Optional 0.5 s fade in/out. Writes a 16-bit PCM WAV by hand (44-byte RIFF header plus interleaved samples). Note: `decodeAudioData` resamples to the AudioContext's rate (usually 48 kHz), so output is at that rate, not the source rate.

### Data
- **Format JSON** (`jsonFormat`): `JSON.parse` / `JSON.stringify` with 2, 4 or tab indent, optional recursive key sort, minify. Checks validity live while typing.
- **CSV ↔ JSON** (`csvJson`, `parseCsv()`, `toCsv()`): hand-written CSV parser (handles quoted fields, `""` escapes, CRLF). Picks the delimiter `, ; tab |` by count in the first line. Options: first row is header; turn numbers/booleans/empty into real values. JSON → CSV joins all keys across rows into columns, turns nested objects into JSON strings, and always uses commas. Can open a file.
- **URL encode/decode** (`urlCode`): `encodeURIComponent` / `decodeURIComponent` (`+` treated as space when decoding). "Split into parts" uses `new URL()` and lists protocol, host, path, hash and query params.
- **Base64** (`base64`): UTF-8 safe through TextEncoder/TextDecoder. Decoding accepts URL-safe `-_` and strips a `data:...,` prefix. A file can also be turned into a data URL (FileReader).
- **Timestamps** (`timestamp`, `relative()`): a number below 1e11 is read as seconds, otherwise milliseconds. Other text goes through `new Date(text)`. Shows Unix s/ms, local, UTC, ISO and relative time (`Intl.RelativeTimeFormat`). Also has a datetime picker and a Now button.
- **Word counter** (`wordCount`): words = Unicode letter/number runs, characters with and without spaces, sentences (rough regex), paragraphs (blank-line separated), reading time at 238 words per minute.

### Design
- **Colour converter** (`color`, `parseColor()`): uses a 2D canvas `fillStyle` to parse any CSS colour, then reads the pixel back to get RGBA. Shows HEX, RGB and HSL, plus WCAG contrast ratio against white and black text with an AA/AAA grade. Synced with a native colour picker.
- **CSS gradient** (`gradient`): linear (with angle) or radial. Colour stops can be added or removed, each with a position slider. Live preview and copyable CSS.
- **CSS box shadow** (`boxShadow`): sliders for x, y, blur, spread and opacity, plus colour and inset. Live preview and copyable CSS.

### Security & codes
- **Password generator** (`password`, `randInt()`): `crypto.getRandomValues` with rejection sampling, so there is no modulo bias. Character sets can be toggled, with an option to skip look-alikes (I l 1 O 0 o). Length 8–64. Shows estimated entropy bits.
- **Hash** (`hash`): `crypto.subtle.digest` for SHA-256, SHA-1, SHA-384 and SHA-512 of text or a file. Optional "compare" box that says which algorithm matches. (No MD5: Web Crypto doesn't offer it.)
- **QR code** (`qr`): qrcode-generator with type 0 (auto size), UTF-8 mode set on render, error correction L/M/Q/H. Text/link mode or Wi-Fi mode (`WIFI:T:..;S:..;P:..;;` with `\ ; , " :` escaped). Drawn on a canvas, downloadable as PNG.

### Numbers
- **Unit converter** (`units`): factor-to-base tables for length, weight, volume, area, speed, time and data (decimal and binary). Temperature has its own formula. Shows the amount in every other unit of that kind.
- **Percentage calculator** (`percent`): X% of Y, X is what % of Y, % change, add X%, take X% off.

## 7. Testing done (2026-12-07)

All done by driving the real page in a browser (local `python -m http.server 4180`; workspace launch config name `file-tools` in `Coding/.claude/launch.json`). There are **no automated tests in the repo**. The checks were one-off scripts run in the page.

- Every tool opened with no load errors.
- PDF merge: 2-page + 3-page generated PDFs → correct page count. Split: `1-3, 7` from 10 pages → 4-page PDF. "Each range" mode → ZIP with `p10-p1-3.pdf`, `p10-p7.pdf`.
- ZIP: two files both called `a.txt` → `a.txt`, `a-1.txt`; then unzipping that ZIP listed both.
- Image: 1200×800 PNG with max width 600 → JPEG, smaller file, preview shown.
- Audio: generated 3 s WAV, trimmed 1–2 s → 1 s WAV (at 48 kHz).
- JSON format/error message, CSV → JSON → CSV round trip with a quoted comma, URL split, Base64 round trip with `é` and `✓`, timestamp 1700000000, word count, colour `rgb(255 136 0)` → `#ff8800` + contrast, SHA-256 of `abc` matches the known value, password entropy text, QR for a link and for Wi-Fi, 100 °C → 212 °F / 373.15 K, 20% of 50 = 10. All gave correct results.
- Visual check of the home page and a tool page in dark mode. Light mode was not screenshotted.
- Bug found and fixed: `.row { display:flex }` overrode the `hidden` attribute, so the Wi-Fi fields showed in text mode. Fixed with `[hidden] { display: none !important; }`, and an empty QR canvas is now hidden too. Confirmed locally and that the live CSS has the fix; the live QR page itself was not re-screenshotted.
- Not tested: mobile layout, Firefox and Safari (testing was in a Chromium-based pane; Tim uses Firefox), real-world big files, encrypted PDFs, animated GIFs, keyboard-only use, screen readers.

## 8. Known limits and possible bugs (for the reviewer)

1. **Big files:** everything is in memory; ZIP and WAV encoding are synchronous on the main thread. Big inputs can freeze or crash the tab. No Web Workers.
2. **Image compression quality:** the browser's built-in encoder is worse than mozjpeg/oxipng (what TinyPNG/Squoosh-class tools use). Output can be *larger* than the input; the UI shows "+x%" but still offers it. Animated GIFs become a single frame. PNG output isn't offered.
3. **Encrypted PDFs:** loaded with `ignoreEncryption: true`; the output may be broken or blank instead of showing a clear error.
4. **Audio trim:** decodes the whole file (a long file uses a lot of memory); output is always WAV (large), at the context's sample rate.
5. **`parseColor` edge case:** the "did it parse" check compares against the sentinel `#010203`, so an input that *means* `#010203` but is written differently (like `rgb(1,2,3)`) is wrongly rejected.
6. **Percent tool:** a change from 0 gives `—%` (Infinity is formatted as a dash with `%` added).
7. **CSV parser:** a quote is only treated as a quote at the start of a cell (fine for normal CSV). Delimiter detection only looks at the first line. JSON → CSV always writes commas.
8. **Word counter:** the sentence count is a rough regex (abbreviations like "e.g." add sentences).
9. **Timestamps:** values from 1e11 to 1e12 (ms timestamps before March 1973) are read as milliseconds; seconds above 1e11 (year 5138+) are read as ms. Fine in practice.
10. **`h()` helper:** decides property vs attribute by `k in el && typeof v !== 'string'`. Works for current uses, but is easy to trip with new props (`readonly` only works because it falls back to setAttribute).
11. **Accessibility:** controls have labels and visible focus, and messages use `role="status"`, but no full a11y pass was done. Drop zones are `<label>`s wrapping a hidden file input (works with keyboard via the label? not verified).
12. **No offline support** (no service worker), so the site needs to load once per visit even though no data is sent.
13. **Vendor licenses:** full MIT license texts are not included (see section 5).
14. **CSP is a `<meta>` tag**, because GitHub Pages can't set headers. That covers fetch/connect blocking, but `frame-ancestors` cannot be set this way.

## 9. Ideas discussed, not done

- **Upgrade the site with WebAssembly builds of pro tools** (recommended next step): mozjpeg/oxipng/libwebp/AVIF for TinyPNG-level images (like Squoosh), ffmpeg.wasm for audio/video conversion, a PDF shrinker (for example Ghostscript-wasm or qpdf-wasm). Keeps privacy and works on phones. Watch the license of each (ffmpeg and Ghostscript builds can be GPL/AGPL) and the file sizes (ffmpeg.wasm is about 30 MB, so load it only when that tool opens). ffmpeg.wasm multithreading needs cross-origin isolation headers, which GitHub Pages can't set, so use the single-thread build.
- **Desktop app** (only if Tim handles big files or video often): native ffmpeg/mozjpeg/Ghostscript/LibreOffice, Explorer right-click actions ("Compress", "Merge PDFs"). Faster for huge files, but Windows-only and more upkeep.
- Move heavy work into Web Workers; add a service worker for offline use; add automated tests (for example Playwright driving each tool).

## 10. Suggested review checklist

- [ ] Confirm nothing in the code can send data out (search for `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, external URLs; check the CSP).
- [ ] Read each tool in `js/tools/*.js` against section 6 and look for wrong results or crashes on odd input.
- [ ] Try each tool in Firefox and on a phone-sized screen.
- [ ] Try large files (100 MB+ PDF/ZIP, a 1-hour MP3) and see what happens.
- [ ] Check the items in section 8 and decide which are worth fixing.
- [ ] Check that vendor files match the official npm releases and add full license texts.
