// Makes a new video file with the captions drawn on it, inside the browser.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs';
const LONGEST_SIDE = 1920;

export class SaveError extends Error {}

// drawOn(ctx, width, height, seconds) draws the captions for one moment.
export async function saveVideo(file, drawOn, { onProgress, signal }) {
  if (!('VideoEncoder' in window)) throw new SaveError('This browser cannot save videos. Try the newest Chrome, Edge or Safari.');
  const M = await import(LIBRARY).catch(() => {
    throw new SaveError('The video tool could not load. Check your internet connection and try again.');
  });
  const input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack().catch(() => null);
    if (!track) throw new SaveError('That file has no picture to put captions on. Choose a video.');
    if (!(await track.canDecode())) throw new SaveError('This browser cannot open that kind of video. Try another browser, or an MP4 file.');

    const fullWidth = await track.getDisplayWidth();
    const fullHeight = await track.getDisplayHeight();
    const shrink = Math.min(1, LONGEST_SIDE / Math.max(fullWidth, fullHeight));
    const width = 2 * Math.round((fullWidth * shrink) / 2); // encoders need even sizes
    const height = 2 * Math.round((fullHeight * shrink) / 2);
    const quality = M.QUALITY_HIGH;
    const codec = await M.getFirstEncodableVideoCodec(['avc', 'vp9', 'vp8'], { width, height, quality });
    if (!codec) throw new SaveError('This browser cannot save videos. Try the newest Chrome, Edge or Safari.');
    const mp4 = codec === 'avc';
    // AAC sound plays everywhere. Sound that is already AAC is copied without any change.
    const aac = mp4 && (await M.canEncodeAudio('aac'));
    const sound = await input.getPrimaryAudioTrack().catch(() => null);

    const output = new M.Output({ format: mp4 ? new M.Mp4OutputFormat() : new M.WebMOutputFormat(), target: new M.BufferTarget() });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    const conversion = await M.Conversion.init({
      input,
      output,
      tracks: 'primary',
      trim: { start: 0 },
      showWarnings: false,
      audio: aac ? { codec: 'aac' } : {},
      video: {
        codec,
        quality,
        forceTranscode: true,
        allowTransformationMetadata: false,
        processedWidth: width,
        processedHeight: height,
        process: (sample) => {
          sample.draw(ctx, 0, 0, width, height);
          drawOn(ctx, width, height, sample.timestamp);
          return canvas;
        },
      },
    });
    if (!conversion.isValid) throw new SaveError('This browser could not save that video. Try another browser, or an MP4 file.');
    const silent = !!sound && !conversion.utilizedTracks.some((used) => used.type === 'audio');
    const stop = () => conversion.cancel();
    signal.addEventListener('abort', stop);
    try {
      signal.throwIfAborted();
      conversion.onProgress = onProgress;
      await conversion.execute();
    } finally {
      signal.removeEventListener('abort', stop);
    }
    return { blob: new Blob([output.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' }), extension: mp4 ? 'mp4' : 'webm', silent };
  } finally {
    input.dispose();
  }
}

// Seconds between the start of the video and the start of its sound. Very small gaps are normal and count as 0.
export async function soundStartsAt(file) {
  const M = await import(LIBRARY);
  const input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    const start = track ? await track.getFirstTimestamp() : 0;
    return start > 0.06 && start < 30 ? start : 0;
  } finally {
    input.dispose();
  }
}
