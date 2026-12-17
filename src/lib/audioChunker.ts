/**
 * Encodes mono Float32 PCM samples at `sampleRate` Hz into a standard 16-bit PCM WAV byte buffer.
 */
export function encodeWavMono16(samples: Float32Array, sampleRate = 16000): Uint8Array {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataByteLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Downsamples a decoded AudioBuffer slice to 16kHz mono Float32Array via linear interpolation.
 */
function extractDownsampledMonoSlice(
  audioBuffer: AudioBuffer,
  startSec: number,
  endSec: number,
  targetRate = 16000
): Float32Array {
  const srcRate = audioBuffer.sampleRate;
  const startSample = Math.max(0, Math.floor(startSec * srcRate));
  const endSample = Math.min(audioBuffer.length, Math.ceil(endSec * srcRate));
  const srcCount = Math.max(0, endSample - startSample);
  if (srcCount === 0) return new Float32Array(0);

  const numChannels = audioBuffer.numberOfChannels;
  const channelArrays: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channelArrays.push(audioBuffer.getChannelData(ch));
  }

  const outLength = Math.max(1, Math.floor((srcCount * targetRate) / srcRate));
  const out = new Float32Array(outLength);
  const ratio = srcRate / targetRate;

  for (let i = 0; i < outLength; i++) {
    const srcIdx = Math.min(srcCount - 1, Math.floor(i * ratio)) + startSample;
    let sum = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      sum += channelArrays[ch][srcIdx];
    }
    out[i] = sum / numChannels;
  }

  return out;
}

/**
 * Computes voiced speech intervals (in seconds, relative to the slice start) using a 20ms RMS
 * energy envelope with adaptive noise-floor thresholding and micro-pause bridging.
 */
export function detectSpeechIntervals(
  monoSamples: Float32Array,
  sampleRate = 16000
): Array<{ start: number; end: number }> {
  const frameLen = Math.max(1, Math.round(sampleRate * 0.02)); // 20ms frames
  const totalFrames = Math.floor(monoSamples.length / frameLen);
  if (totalFrames === 0) return [];

  const rms = new Float32Array(totalFrames);
  for (let f = 0; f < totalFrames; f++) {
    let sumSq = 0;
    const base = f * frameLen;
    for (let j = 0; j < frameLen; j++) {
      const s = monoSamples[base + j];
      sumSq += s * s;
    }
    rms[f] = Math.sqrt(sumSq / frameLen);
  }

  const sorted = Float32Array.from(rms).sort();
  const p05 = sorted[Math.floor(totalFrames * 0.05)] || 0;
  const p95 = sorted[Math.min(totalFrames - 1, Math.floor(totalFrames * 0.95))] || 0;
  if (p95 < 0.004) return [];

  const threshold = Math.min(p95 * 0.45, Math.max(0.004, p05 * 1.8, p95 * 0.12));
  const active = new Uint8Array(totalFrames);
  for (let f = 0; f < totalFrames; f++) {
    active[f] = rms[f] >= threshold ? 1 : 0;
  }

  // Bridge brief intra-word/clause silences up to 160ms (8 frames)
  let silentRun = 0;
  for (let f = 0; f < totalFrames; f++) {
    if (active[f] === 0) {
      silentRun++;
    } else {
      if (silentRun > 0 && silentRun <= 8 && f - silentRun > 0) {
        for (let k = f - silentRun; k < f; k++) active[k] = 1;
      }
      silentRun = 0;
    }
  }

  const intervals: Array<{ start: number; end: number }> = [];
  let segStartFrame = -1;
  for (let f = 0; f < totalFrames; f++) {
    if (active[f] === 1 && segStartFrame === -1) {
      segStartFrame = f;
    } else if (active[f] === 0 && segStartFrame !== -1) {
      if (f - segStartFrame >= 4) {
        intervals.push({
          start: Number((segStartFrame * 0.02).toFixed(2)),
          end: Number((f * 0.02).toFixed(2)),
        });
      }
      segStartFrame = -1;
    }
  }
  if (segStartFrame !== -1 && totalFrames - segStartFrame >= 4) {
    intervals.push({
      start: Number((segStartFrame * 0.02).toFixed(2)),
      end: Number((totalFrames * 0.02).toFixed(2)),
    });
  }

  return intervals;
}

export interface AudioSegmentSlice {
  segmentIndex: number;
  totalSegments: number;
  offsetSeconds: number;
  durationSeconds: number;
  mimeType: string;
  base64: string;
}

/**
 * Decodes an audio or video file up to 2+ hours (7,200+ seconds) in the browser
 * and yields tight 45-second 16kHz mono WAV slices (~1.4MB each) plus PCM voice-activity intervals.
 */
export async function sliceMediaFileToWavSegments(
  file: File,
  segmentSeconds = 45,
  maxTotalSeconds = 7200
): Promise<{
  totalDurationSeconds: number;
  segments: Array<{
    segmentIndex: number;
    totalSegments: number;
    offsetSeconds: number;
    endSeconds: number;
    preparePayload: () => {
      base64: string;
      speechIntervals: Array<{ start: number; end: number }>;
    };
  }>;
}> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const totalDuration = Math.min(audioBuffer.duration, maxTotalSeconds);
    const totalSegments = Math.max(1, Math.ceil(totalDuration / segmentSeconds));

    const segments = Array.from({ length: totalSegments }, (_, idx) => {
      const offsetSeconds = idx * segmentSeconds;
      const endSeconds = Math.min(totalDuration, (idx + 1) * segmentSeconds);
      return {
        segmentIndex: idx,
        totalSegments,
        offsetSeconds,
        endSeconds,
        preparePayload: () => {
          const mono = extractDownsampledMonoSlice(audioBuffer, offsetSeconds, endSeconds, 16000);
          const speechIntervals = detectSpeechIntervals(mono, 16000);
          const wav = encodeWavMono16(mono, 16000);
          return {
            base64: uint8ArrayToBase64(wav),
            speechIntervals,
          };
        },
      };
    });

    return {
      totalDurationSeconds: Math.ceil(totalDuration),
      segments,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
