# Audio Visualizer

Real-time audio visualization with waveform, spectrum, and bar analyzers — browser-based and fully local.

## Features

- **3 Visualization Modes**: Waveform, Spectrum, Bars
- **Audio File Playback**: Upload and visualize MP3, WAV, etc.
- **Live Microphone Input**: Real-time mic visualization
- **Professional UI**: Minimal black/white design
- **Zero Server Required**: Pure client-side

## Prerequisites

- **Node.js (LTS recommended)** + **npm**

## Install

```bash
npm install
```

## Run

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## Usage

1. **File Mode**: Click "Select Audio File" → choose an audio file → click "Play"
2. **Microphone Mode**: Click "Use Microphone" → grant permission → visualizer starts live
3. **Switch Modes**: Click "Waveform", "Spectrum", or "Bars" to change visualization

## Tech Stack

- React 19
- Vite 7
- Web Audio API (native)
- Canvas API (native)

## License

MIT

