import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const rawText = request.nextUrl.searchParams.get('text') ?? '';
  const text = rawText.trim();

  if (!text) {
    return NextResponse.json(
      { error: 'Missing required "text" query parameter.' },
      { status: 400 }
    );
  }

  if (text.length > 200) {
    return NextResponse.json(
      { error: 'Text exceeds maximum length of 200 characters.' },
      { status: 400 }
    );
  }

  // Strictly request Mainland China Putonghua (zh-CN) audio stream
  const ttsUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=zh-CN&hl=zh-CN&q=${encodeURIComponent(
    text
  )}`;

  try {
    const upstream = await fetch(ttsUrl, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      },
      cache: 'force-cache',
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: 'Upstream TTS service unavailable.' },
        { status: 502 }
      );
    }

    const audioBuffer = await upstream.arrayBuffer();

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(audioBuffer.byteLength),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch TTS audio stream.' },
      { status: 502 }
    );
  }
}
