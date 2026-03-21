# NullViewer Remake

`NullViewer` inspired ultra-minimal image viewer.

## Current Features

- Frameless window
- Image-only window (no top bar, no visible buttons)
- Drag and drop to load image
- Multi-file open (additional files open in separate windows)
- Wheel zoom (`+` / `-` / `0` keyboard shortcuts also supported)
- Left drag anywhere to move the window
- Right drag to move image inside the window
- Right click context menu: zoom reset, center image in window, fullscreen toggle, zoom panel toggle, open image, quit
- Zoom panel (1-800%) with slider, direct `%` input, and an upward preset list (10,25,50,75,100,200..800)
- `ESC` to quit
- Supported formats: `png`, `jpg`, `jpeg`, `bmp`, `gif`, `tif`, `tiff`, `ico`, `webp`

## Local Development (macOS)

```bash
npm install --cache .npm-cache
npm start
```

## Build Windows .exe

### Option A: Build on Windows machine (recommended)

```bash
npm install
npm run dist:win
```

Output is generated under `dist/` as a Windows installer `.exe`.

### Option B: Build from macOS

Cross-building Windows installer on macOS may require additional tooling (Wine/Mono) and can be unstable depending on environment.
For reliable release artifacts, use GitHub Actions workflow included in this repository.

## File Association (Default Open App on Windows)

This project configures file associations in `package.json` under `build.fileAssociations`.
After installing via the generated installer:

1. Right-click an image file (`.png` etc.)
2. Choose "Open with" -> "Choose another app"
3. Select `NullViewer`
4. Enable "Always use this app"

Windows may still ask once depending on system policy/UAC settings, but installer registration is included.

## Notes

- If `npm install` fails due to global cache permission issues, use:

```bash
npm install --cache .npm-cache
```
