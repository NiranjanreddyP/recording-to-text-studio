# Recording to Text Studio

Choose an English-language audio or video file between **2 minutes and 2 hours**. Transcribe, review the preview, then download a UTF-8 `.txt`. On a browser with the save picker, choose a local destination such as `transcripts/`. No recording is sent to a server. Model and engine downloads come from this site.

Use desktop Chrome or Edge and keep the tab open. Recognition time depends on your device. Stop preserves completed text; refreshing clears it. The optional noise filter reduces steady noise but cannot separate overlapping speakers. Review names and numbers. Files must have a readable duration and an audio track supported by the bundled FFmpeg. Duration support is not a guarantee for every codec or file size.

## Local preview

With Node 22 and Python 3, run from this folder:

```sh
npm ci --ignore-scripts
npm run build
python3 stage-model.py
python3 -m http.server --directory dist 8080
```

Open `http://localhost:8080`. The staging script fetches the English model from the [Vosk browser project](https://ccoreilly.github.io/vosk-browser/) and verifies its SHA-256. It also accepts a local copy of the same `.tar.gz` as its argument. No model service, account, or API key is used at runtime.

## How it works

[FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) reads the recording through WORKERFS, extracts the first audio track in 60-second sections, optionally reduces steady background noise, and resamples to 16 kHz mono. Noise reduction is off by default; enable it for noisy recordings. While Vosk recognizes one section, FFmpeg can prepare one more. The decoder restarts every ten minutes to release memory. One [Vosk](https://github.com/ccoreilly/vosk-browser) recognizer consumes the samples throughout the recording so words can cross section boundaries. Audio submissions to that recognizer stay ordered. The transcript formatter joins recognized words across worker replies, estimates sentence and paragraph boundaries from pauses, and accounts for skipped silence. It does not summarize or correct the words. After processing, the preview is editable; both save buttons export the visible text. The [small US English model](https://alphacephei.com/vosk/models) is distributed under Apache-2.0. FFmpeg and its bundled codecs retain their upstream licenses: [core source and build configuration](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/main/packages/core).

GitHub Actions builds and publishes only `dist/` to Pages on pushes to `main`. Keep media, transcripts, local test files and credentials out of Git.
