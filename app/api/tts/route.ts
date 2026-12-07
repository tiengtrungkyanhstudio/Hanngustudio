import { NextRequest, NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { normalizeVoiceGender, type VoiceGender } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TTS_TEXT_LENGTH = 800;

const NEURAL_VOICE_BY_GENDER: Record<VoiceGender, string> = {
  female: 'zh-CN-XiaoxiaoNeural',
  male: 'zh-CN-YunxiNeural',
};

function sanitizeTtsInput(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[*_`~#<>[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeXmlForSsml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatSsmlRate(rawRate: number): string {
  const safeRate = Number.isFinite(rawRate) ? Math.max(0.5, Math.min(1.5, rawRate)) : 1.0;
  const pct = Math.round((safeRate - 1.0) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

async function synthesizeEdgeNeuralMp3(
  cleanText: string,
  voiceGender: VoiceGender,
  rawRate: number
): Promise<Buffer> {
  const voiceName = NEURAL_VOICE_BY_GENDER[voiceGender];
  const rateStr = formatSsmlRate(rawRate);
  const safeXmlText = escapeXmlForSsml(cleanText);

  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 7000,
    synthesisTimeoutMs: 12000,
  });

  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(safeXmlText, {
      rate: rateStr,
      pitch: '+0Hz',
    });

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      audioStream.on('data', (chunk: Buffer) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      audioStream.on('end', () => resolve());
      audioStream.on('close', () => resolve());
      audioStream.on('error', (err: Error) => reject(err));
    });

    const buffer = Buffer.concat(chunks);
    if (buffer.byteLength === 0) {
      throw new Error('Empty audio stream received.');
    }
    return buffer;
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore close cleanup errors
    }
  }
}

async function handleTtsRequest(rawText: string, rawVoice: unknown, rawRateInput: unknown) {
  const cleanText = sanitizeTtsInput(rawText);
  if (!cleanText) {
    return NextResponse.json(
      { error: 'Missing required "text" parameter.' },
      { status: 400 }
    );
  }

  if (cleanText.length > MAX_TTS_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `Text exceeds maximum length of ${MAX_TTS_TEXT_LENGTH} characters.` },
      { status: 400 }
    );
  }

  const voiceGender = normalizeVoiceGender(rawVoice);
  const parsedRate = Number(rawRateInput);
  const safeRate = Number.isFinite(parsedRate) ? Math.max(0.5, Math.min(1.5, parsedRate)) : 1.0;

  try {
    const mp3Buffer = await synthesizeEdgeNeuralMp3(cleanText, voiceGender, safeRate);
    return new NextResponse(new Uint8Array(mp3Buffer), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(mp3Buffer.byteLength),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff',
        'X-TTS-Voice': NEURAL_VOICE_BY_GENDER[voiceGender],
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Neural TTS upstream temporarily unavailable.', fallback: true },
      { status: 502 }
    );
  }
}

export async function GET(request: NextRequest) {
  const rawText = request.nextUrl.searchParams.get('text') ?? '';
  const rawVoice = request.nextUrl.searchParams.get('voice') ?? 'female';
  const rawRate = request.nextUrl.searchParams.get('rate') ?? '1';
  return handleTtsRequest(rawText, rawVoice, rawRate);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawText = typeof body.text === 'string' ? body.text : '';
    return handleTtsRequest(rawText, body.voice, body.rate);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
}
