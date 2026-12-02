import { pipeline } from '@xenova/transformers';
import decode from 'audio-decode';
import fs from 'node:fs';
import { logger } from '@utils/logger';

let transcriber: any = null;
let loadedModelName = '';

function getWhisperModelName(): string {
  return (process.env.WHISPER_MODEL || 'Xenova/whisper-base.en').trim();
}

export interface VoiceTranscriptionOptions {
  language?: string | null; // e.g. "english", "hindi", "marathi", or null for auto-detect
  task?: 'transcribe' | 'translate';
}

export interface VoiceTranscriptionResult {
  success: boolean;
  text: string;
  detectedLanguage?: string;
  durationSeconds: number;
}

/**
 * Fast, exact parser for 16-bit/32-bit PCM WAV files (avoids WebM/Opus decoding issues).
 */
function tryDecodeWav(buffer: Buffer): { samples: Float32Array; sampleRate: number } | null {
  if (buffer.length < 44) return null;
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }

  let offset = 12;
  let channels = 1;
  let sampleRate = 16000;
  let bitsPerSample = 16;
  let audioFormat = 1; // 1 = PCM, 3 = IEEE float
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;

    if (chunkId === 'fmt ' && chunkSize >= 16 && chunkStart + 16 <= buffer.length) {
      audioFormat = buffer.readUInt16LE(chunkStart);
      channels = buffer.readUInt16LE(chunkStart + 2);
      sampleRate = buffer.readUInt32LE(chunkStart + 4);
      bitsPerSample = buffer.readUInt16LE(chunkStart + 14);
    } else if (chunkId === 'data') {
      dataOffset = chunkStart;
      dataSize = Math.min(chunkSize, buffer.length - chunkStart);
      break;
    }

    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (dataOffset === -1 || dataSize <= 0) return null;

  const bytesPerSample = bitsPerSample / 8;
  const totalFrames = Math.floor(dataSize / (bytesPerSample * channels));
  const mono = new Float32Array(totalFrames);

  for (let i = 0; i < totalFrames; i++) {
    let sum = 0;
    for (let ch = 0; ch < channels; ch++) {
      const samplePos = dataOffset + (i * channels + ch) * bytesPerSample;
      if (audioFormat === 3 && bitsPerSample === 32) {
        sum += buffer.readFloatLE(samplePos);
      } else if (bitsPerSample === 16) {
        sum += buffer.readInt16LE(samplePos) / 32768;
      } else if (bitsPerSample === 8) {
        sum += (buffer.readUInt8(samplePos) - 128) / 128;
      }
    }
    mono[i] = sum / channels;
  }

  return { samples: mono, sampleRate };
}

/**
 * Resamples a Float32Array to 16000 Hz using linear interpolation
 */
function resampleTo16kHz(audioData: Float32Array, origSampleRate: number): Float32Array {
  if (origSampleRate === 16000) return audioData;

  const targetSampleRate = 16000;
  const ratio = origSampleRate / targetSampleRate;
  const newLength = Math.round(audioData.length / ratio);
  const result = new Float32Array(newLength);

  for (let i = 0; i < newLength; i++) {
    const originIndex = i * ratio;
    const indexPrev = Math.floor(originIndex);
    const indexNext = Math.min(indexPrev + 1, audioData.length - 1);
    const fraction = originIndex - indexPrev;
    result[i] = audioData[indexPrev] * (1 - fraction) + audioData[indexNext] * fraction;
  }

  return result;
}

/**
 * Computes peak/RMS amplitude and normalizes quiet recordings for clearer Whisper recognition.
 */
function analyzeAndNormalize(samples: Float32Array): {
  normalized: Float32Array;
  peak: number;
  rms: number;
} {
  let peak = 0;
  let sumSq = 0;

  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    const abs = v < 0 ? -v : v;
    if (abs > peak) peak = abs;
    sumSq += v * v;
  }

  const rms = samples.length > 0 ? Math.sqrt(sumSq / samples.length) : 0;
  if (peak < 0.002 || peak >= 0.25) {
    return { normalized: samples, peak, rms };
  }

  const gain = Math.min(0.6 / peak, 4);
  const normalized = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    normalized[i] = Math.max(-1, Math.min(1, samples[i] * gain));
  }
  return { normalized, peak, rms };
}

/**
 * Loads and caches the local Whisper speech-to-text pipeline (runs 100% locally on CPU)
 */
export async function getTranscriber() {
  const modelName = getWhisperModelName();
  if (!transcriber || loadedModelName !== modelName) {
    console.log(`Loading Whisper Voice-to-Text model (${modelName})...`);
    transcriber = await pipeline('automatic-speech-recognition', modelName);
    loadedModelName = modelName;
    console.log(`Whisper Voice-to-Text model (${modelName}) is ready.`);
  }
  return transcriber;
}

/**
 * Transcribes WAV (native PCM) or MP3/OGG/M4A/WEBM (via audio-decode) into text
 */
export async function transcribeAudio(audioBuffer: Buffer, options: VoiceTranscriptionOptions = {}): Promise<VoiceTranscriptionResult> {
  const asr = await getTranscriber();

  let monoSamples: Float32Array;
  let sampleRate: number;

  const wavDecoded = tryDecodeWav(audioBuffer);
  if (wavDecoded) {
    monoSamples = wavDecoded.samples;
    sampleRate = wavDecoded.sampleRate;
  } else {
    const decoded = await decode(audioBuffer);
    sampleRate = decoded.sampleRate || 44100;

    if (decoded.channelData.length > 1) {
      const left = decoded.channelData[0];
      const right = decoded.channelData[1];
      monoSamples = new Float32Array(left.length);
      for (let i = 0; i < left.length; i++) {
        monoSamples[i] = (left[i] + right[i]) / 2;
      }
    } else {
      monoSamples = decoded.channelData[0] || new Float32Array(0);
    }
  }

  const durationSeconds = sampleRate > 0 ? Math.round((monoSamples.length / sampleRate) * 10) / 10 : 0;
  const resampled = resampleTo16kHz(monoSamples, sampleRate);
  const { normalized, peak, rms } = analyzeAndNormalize(resampled);

  logger.info(
    `[Whisper Audio] bytes=${audioBuffer.length} rate=${sampleRate}Hz duration=${durationSeconds}s peak=${peak.toFixed(4)} rms=${rms.toFixed(4)}`,
  );

  // Skip Whisper on dead-silent mic buffers so it doesn't hallucinate "you" or "one, one, one"
  if (normalized.length < 3200 || peak < 0.003) {
    return {
      success: true,
      text: '',
      durationSeconds,
    };
  }

  const isEnglishOnlyModel = getWhisperModelName().endsWith('.en');
  const generationConfig: Record<string, unknown> = {
    no_repeat_ngram_size: 4,
  };

  if (!isEnglishOnlyModel) {
    generationConfig.language = options.language || 'english';
    generationConfig.task = options.task || 'transcribe';
  }

  const output = await asr(normalized, generationConfig);
  const cleanedText = (output.text || '')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    success: true,
    text: cleanedText,
    durationSeconds,
  };
}

// -------------------------------------------------------------
// CLI Mode: node voiceToText.ts <path-to-audio-file>
// -------------------------------------------------------------
const cliAudioPath = process.argv[2];
if (cliAudioPath) {
  (async () => {
    if (fs.existsSync(cliAudioPath)) {
      console.log(`\nTranscribing audio file: ${cliAudioPath}...`);
      const fileBuffer = fs.readFileSync(cliAudioPath);
      const result = await transcribeAudio(fileBuffer);

      console.log('\n================ VOICE TRANSCRIPTION REPORT ================');
      console.log(`Duration         : ${result.durationSeconds}s`);
      console.log(`Transcribed Text :\n${result.text || '(No speech detected)'}`);
      console.log('============================================================\n');

      process.exit(0);
    } else {
      console.error(`File not found: ${cliAudioPath}`);
      process.exit(1);
    }
  })();
}
