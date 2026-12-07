# File Tools

Personal set of everyday file and text tools that run entirely in the browser. Nothing is uploaded: the page's Content-Security-Policy blocks all network requests (`connect-src 'none'`), and there is no analytics.

Live: https://timwjt.github.io/file-tools/

## Tools

- **Files:** compress images (MozJPEG/WebP/OxiPNG), edit images, merge/split/rotate PDFs, images to PDF, zip/unzip, video to GIF, trim audio to WAV
- **Data:** format JSON, CSV ↔ JSON, URL encode/decode, Base64, timestamps, word counter
- **Design:** colour converter + contrast, CSS gradient, CSS box shadow
- **Security & codes:** password generator, SHA hashes, QR codes (incl. Wi-Fi)
- **Numbers:** unit converter, percentage calculator

## Run locally

Plain static files, no build step. ES modules need http://, not file://:

```powershell
python -m http.server 4180 --directory .
```

## Layout

- `index.html`, `style.css` — page shell and styles (light/dark follow the system)
- `js/app.js` — home grid, search and `#/tool-id` routing
- `js/ui.js` — shared helpers (element builder, drop zone, download, copy)
- `js/tools/*.js` — one file per group; each tool is `{ id, group, name, desc, render(el) }`. Add a tool by exporting a new object; `js/tools/index.js` picks it up.
- `vendor/` — pdf-lib, fflate, qrcode-generator (MIT, see `vendor/LICENSES.md`)

Hosted on GitHub Pages from `main` (root).
