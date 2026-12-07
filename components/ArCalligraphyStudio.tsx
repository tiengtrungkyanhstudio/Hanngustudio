'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type HanziWriter from 'hanzi-writer';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Eraser,
  Flashlight,
  FlashlightOff,
  Grid,
  HelpCircle,
  Lock,
  Move,
  Palette,
  PenTool,
  Play,
  RotateCcw,
  Search,
  Square,
  StepForward,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import type { HanziDictEntry } from '@/lib/hanziDictionary';
import { warmUpMandarinVoices } from '@/lib/vocabAudio';

type GridType = 'mi' | 'tian' | 'none';
type PracticeMode = 'ar-trace' | 'stroke-order';

interface InkStroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

const SUGGESTED_CHARACTERS = [
  '永',
  '好',
  '学',
  '爱',
  '福',
  '安',
  '心',
  '道',
  '书',
  '和',
  '春',
  '茶',
] as const;

const SIZE_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  size: number;
  note: string;
}> = [
  { id: 'small', label: 'Ô ly nhỏ', size: 90, note: '1.5cm' },
  { id: 'standard', label: 'Ô ly chuẩn', size: 140, note: '2cm' },
  { id: 'large', label: 'Ô ly lớn', size: 210, note: '3cm' },
  { id: 'grand', label: 'Đại tự', size: 320, note: 'Bút lông' },
];

const STROKE_COLOR_OPTIONS: ReadonlyArray<{
  id: string;
  label: string;
  hex: string;
  outlineHex: string;
  paperInkHex: string;
}> = [
  {
    id: 'navy',
    label: 'Xanh lam đậm',
    hex: '#0F294A',
    outlineHex: 'rgba(15, 41, 74, 0.28)',
    paperInkHex: '#0F294A',
  },
  {
    id: 'ink',
    label: 'Đen mực tàu',
    hex: '#1E293B',
    outlineHex: 'rgba(30, 41, 59, 0.28)',
    paperInkHex: '#1E293B',
  },
  {
    id: 'gold',
    label: 'Vàng kim',
    hex: '#D4AF37',
    outlineHex: 'rgba(212, 175, 55, 0.35)',
    paperInkHex: '#9A7B16',
  },
  {
    id: 'white',
    label: 'Trắng sáng',
    hex: '#FFFFFF',
    outlineHex: 'rgba(255, 255, 255, 0.36)',
    paperInkHex: '#1E293B',
  },
];

function extractHanziList(raw: string): string[] {
  const matches = raw.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
  if (!matches) return [];
  const list: string[] = [];
  for (const ch of matches) {
    if (!list.includes(ch)) {
      list.push(ch);
    }
    if (list.length >= 24) break;
  }
  return list;
}

interface ArCalligraphyStudioProps {
  initialChar?: string;
}

export function ArCalligraphyStudio({ initialChar }: ArCalligraphyStudioProps) {
  const initialExtracted = extractHanziList(initialChar || '');
  const defaultChar = initialExtracted[0] || '永';

  const [searchQuery, setSearchQuery] = useState<string>(defaultChar);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [activeChar, setActiveChar] = useState<string>(defaultChar);

  const [practiceMode, setPracticeMode] = useState<PracticeMode>('ar-trace');
  const [gridType, setGridType] = useState<GridType>('mi');
  const [templateOpacity, setTemplateOpacity] = useState<number>(45);
  const [charSize, setCharSize] = useState<number>(140);
  const [strokeColorId, setStrokeColorId] = useState<string>('navy');
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [dictExpanded, setDictExpanded] = useState<boolean>(true);
  const {
    playbackSpeed,
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    isActive: ttsActive,
    activeTag: speakingTag,
    speak,
    stop: stopSpeech,
  } = useBeijingTTS();

  // Drag offset for character grid positioning
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  // Two-finger pinch-to-zoom state
  const pinchStateRef = useRef<{
    active: boolean;
    startDist: number;
    startSize: number;
  }>({
    active: false,
    startDist: 0,
    startSize: 140,
  });

  // Camera & Torch states
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [surfaceMode, setSurfaceMode] = useState<'camera' | 'paper'>('camera');
  const [cameraStatus, setCameraStatus] = useState<
    'starting' | 'active' | 'fallback-paper'
  >('starting');
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [torchMessage, setTorchMessage] = useState<string | null>(null);

  // Stage size measurement for responsive clamping
  const [maxStageSquare, setMaxStageSquare] = useState<number>(420);

  // HanziWriter state
  const writerContainerRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriter | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [totalStrokes, setTotalStrokes] = useState<number>(0);
  const [currentStrokeStep, setCurrentStrokeStep] = useState<number>(0);
  const [writerStatus, setWriterStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  // Simulated Paper Mode canvas drawing state
  const paperCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [inkStrokes, setInkStrokes] = useState<InkStroke[]>([]);
  const activeDrawRef = useRef<{
    drawing: boolean;
    pointerId: number | null;
    points: Array<{ x: number; y: number }>;
  }>({
    drawing: false,
    pointerId: null,
    points: [],
  });

  const [dictApi, setDictApi] = useState<typeof import('@/lib/hanziDictionary') | null>(null);

  useEffect(() => {
    let active = true;
    void import('@/lib/hanziDictionary').then((mod) => {
      if (active) setDictApi(mod);
    });
    return () => {
      active = false;
    };
  }, []);

  const parsedInputChars = useMemo(() => extractHanziList(searchQuery), [searchQuery]);
  const searchResults = useMemo(
    () => (dictApi ? dictApi.searchHanziDictionary(searchQuery, 10) : []),
    [dictApi, searchQuery]
  );
  const dictEntry: HanziDictEntry | null = useMemo(
    () => (dictApi ? dictApi.getHanziEntry(activeChar) : null),
    [dictApi, activeChar]
  );

  const selectedColor = useMemo(
    () =>
      STROKE_COLOR_OPTIONS.find((opt) => opt.id === strokeColorId) ??
      STROKE_COLOR_OPTIONS[0],
    [strokeColorId]
  );

  const effectiveCharSize = Math.max(60, Math.min(charSize, maxStageSquare));
  const effectiveCharSizeRef = useRef<number>(effectiveCharSize);
  const selectedColorRef = useRef(selectedColor);
  const isLockedRef = useRef<boolean>(isLocked);
  const charSizeRef = useRef<number>(charSize);

  effectiveCharSizeRef.current = effectiveCharSize;
  selectedColorRef.current = selectedColor;
  isLockedRef.current = isLocked;
  charSizeRef.current = charSize;

  useEffect(() => {
    warmUpMandarinVoices();
  }, []);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Measure stage dimensions so large presets (210/320/420px) stay unclipped on compact phones
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const measure = () => {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const usable = Math.floor(Math.min(rect.width - 20, rect.height - 20));
        setMaxStageSquare(Math.max(120, Math.min(420, usable)));
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(stageEl);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Native two-finger pinch-to-zoom handler on the AR/Paper stage
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2 && !isLockedRef.current) {
        e.preventDefault();
        dragStateRef.current.active = false;
        dragStateRef.current.pointerId = null;
        activeDrawRef.current.drawing = false;
        activeDrawRef.current.pointerId = null;
        activeDrawRef.current.points = [];

        pinchStateRef.current = {
          active: true,
          startDist: Math.max(10, getTouchDist(e.touches[0], e.touches[1])),
          startSize: charSizeRef.current,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinchStateRef.current.active) return;
      if (isLockedRef.current || e.touches.length < 2) {
        pinchStateRef.current.active = false;
        return;
      }
      e.preventDefault();
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const scale = dist / pinchStateRef.current.startDist;
      const nextSize = Math.round(
        Math.max(60, Math.min(420, pinchStateRef.current.startSize * scale))
      );
      setCharSize(nextSize);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStateRef.current.active = false;
      }
    };

    stageEl.addEventListener('touchstart', onTouchStart, { passive: false });
    stageEl.addEventListener('touchmove', onTouchMove, { passive: false });
    stageEl.addEventListener('touchend', onTouchEnd);
    stageEl.addEventListener('touchcancel', onTouchEnd);

    return () => {
      stageEl.removeEventListener('touchstart', onTouchStart);
      stageEl.removeEventListener('touchmove', onTouchMove);
      stageEl.removeEventListener('touchend', onTouchEnd);
      stageEl.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const stopCameraStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraNotice(null);
    setTorchMessage(null);
    setCameraStatus('starting');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      stopCameraStream();
      setSurfaceMode('paper');
      setCameraStatus('fallback-paper');
      setCameraNotice(
        'Trình duyệt không hỗ trợ Camera AR. Đã chuyển sang Chế độ Bảng Giấy Mô Phỏng để bạn tô trực tiếp.'
      );
      return;
    }

    stopCameraStream();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });

      streamRef.current = stream;
      setSurfaceMode('camera');
      setCameraStatus('active');

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
          torch?: boolean;
        };
        setTorchSupported(Boolean(caps?.torch));
      } else {
        setTorchSupported(false);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {
          // Autoplay may settle on loadedmetadata
        });
      }
    } catch {
      stopCameraStream();
      setSurfaceMode('paper');
      setCameraStatus('fallback-paper');
      setCameraNotice(
        'Không tìm thấy Camera sau hoặc quyền truy cập chưa được cấp. Đã tự động chuyển sang Chế độ Bảng Giấy Mô Phỏng.'
      );
    }
  }, [stopCameraStream]);

  useEffect(() => {
    void startCamera();
    return () => {
      stopCameraStream();
    };
  }, [startCamera, stopCameraStream]);

  useEffect(() => {
    if (surfaceMode === 'camera' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Ignore play errors
      });
    }
  }, [surfaceMode]);

  const handleToggleTorch = async () => {
    setTorchMessage(null);
    if (surfaceMode !== 'camera' || !streamRef.current) {
      setTorchMessage('Đèn Flash chỉ khả dụng khi đang bật Camera sau.');
      return;
    }

    const [videoTrack] = streamRef.current.getVideoTracks();
    if (!videoTrack || !torchSupported) {
      setTorchMessage('Thiết bị hoặc trình duyệt này chưa hỗ trợ điều khiển Đèn Flash.');
      return;
    }

    const nextState = !torchOn;
    try {
      await videoTrack.applyConstraints({
        advanced: [{ torch: nextState } as MediaTrackConstraintSet],
      });
      setTorchOn(nextState);
    } catch {
      setTorchMessage('Không thể bật Đèn Flash trên trình duyệt này.');
    }
  };

  // Initialize HanziWriter when activeChar, practiceMode, or surfaceMode changes
  useEffect(() => {
    const container = writerContainerRef.current;
    if (!container) return;

    let cancelled = false;
    container.innerHTML = '';
    writerRef.current = null;
    setWriterStatus('loading');
    setCurrentStrokeStep(0);
    setTotalStrokes(0);

    const initSize = effectiveCharSizeRef.current;
    const initColor = selectedColorRef.current;
    const padding = Math.max(6, Math.round(initSize * 0.08));
    const effectiveStrokeColor =
      surfaceMode === 'paper' && initColor.id === 'white'
        ? '#0F294A'
        : initColor.hex;
    const effectiveOutlineColor =
      surfaceMode === 'paper' && initColor.id === 'white'
        ? 'rgba(15, 41, 74, 0.22)'
        : initColor.outlineHex;

    void (async () => {
      try {
        const { default: HanziWriterLib } = await import('hanzi-writer');
        if (cancelled || !writerContainerRef.current) return;

        const writer = HanziWriterLib.create(container, activeChar, {
          width: initSize,
          height: initSize,
          padding,
          showOutline: true,
          showCharacter: practiceMode === 'ar-trace',
          strokeColor: effectiveStrokeColor,
          outlineColor: effectiveOutlineColor,
          radicalColor: effectiveStrokeColor,
          highlightColor: '#D4AF37',
          strokeAnimationSpeed: 1.15,
          delayBetweenStrokes: 260,
          onLoadCharDataSuccess: (data) => {
            if (cancelled) return;
            const strokeCount = Array.isArray(data?.strokes) ? data.strokes.length : 0;
            setTotalStrokes(strokeCount);
            setWriterStatus('ready');
            if (practiceMode === 'stroke-order' && strokeCount > 0) {
              setCurrentStrokeStep(strokeCount);
              void writer.animateCharacter({
                onComplete: () => {
                  if (!cancelled) {
                    setCurrentStrokeStep(strokeCount);
                  }
                },
              });
            }
          },
          onLoadCharDataError: () => {
            if (cancelled) return;
            setWriterStatus('error');
          },
        });

        if (cancelled) {
          container.innerHTML = '';
          return;
        }
        writerRef.current = writer;
      } catch {
        if (!cancelled) {
          setWriterStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      writerRef.current = null;
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [activeChar, practiceMode, surfaceMode]);

  useEffect(() => {
    const writer = writerRef.current;
    if (!writer || writerStatus !== 'ready') return;
    writer.updateDimensions({
      width: effectiveCharSize,
      height: effectiveCharSize,
      padding: Math.max(6, Math.round(effectiveCharSize * 0.08)),
    });
  }, [effectiveCharSize, writerStatus]);

  useEffect(() => {
    const writer = writerRef.current;
    if (!writer || writerStatus !== 'ready') return;
    const effectiveStrokeColor =
      surfaceMode === 'paper' && selectedColor.id === 'white'
        ? '#0F294A'
        : selectedColor.hex;
    const effectiveOutlineColor =
      surfaceMode === 'paper' && selectedColor.id === 'white'
        ? 'rgba(15, 41, 74, 0.22)'
        : selectedColor.outlineHex;

    void writer.updateColor('strokeColor', effectiveStrokeColor, { duration: 0 });
    void writer.updateColor('radicalColor', effectiveStrokeColor, { duration: 0 });
    void writer.updateColor('outlineColor', effectiveOutlineColor, { duration: 0 });
  }, [selectedColor, surfaceMode, writerStatus]);

  const handleReplayStrokes = () => {
    const writer = writerRef.current;
    if (!writer || writerStatus !== 'ready') return;
    setCurrentStrokeStep(0);
    void writer.hideCharacter({ duration: 0 }).then(() => {
      return writer.animateCharacter({
        onComplete: () => {
          setCurrentStrokeStep(totalStrokes);
        },
      });
    });
  };

  const handleStepNextStroke = async () => {
    const writer = writerRef.current;
    if (!writer || writerStatus !== 'ready' || totalStrokes <= 0) return;

    if (currentStrokeStep >= totalStrokes) {
      await writer.hideCharacter({ duration: 0 });
      setCurrentStrokeStep(1);
      await writer.animateStroke(0);
      return;
    }

    if (currentStrokeStep === 0) {
      await writer.hideCharacter({ duration: 0 });
    }
    const strokeIdx = currentStrokeStep;
    setCurrentStrokeStep(strokeIdx + 1);
    await writer.animateStroke(strokeIdx);
  };

  const handleSpeak = (text: string, rate: number, tag: string) => {
    speak(text, {
      rate,
      tag: `ar-${tag}`,
    });
  };

  // Drag-to-reposition handlers for the centered character frame
  const handleFramePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isLocked || pinchStateRef.current.active) return;
    if (surfaceMode === 'paper') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handleMoveHandlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isLocked || pinchStateRef.current.active) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handleFramePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (pinchStateRef.current.active) return;
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId || isLocked) return;

    const stageRect = stageRef.current?.getBoundingClientRect();
    const maxOffsetX = stageRect ? Math.max(80, stageRect.width * 0.36) : 140;
    const maxOffsetY = stageRect ? Math.max(80, stageRect.height * 0.32) : 140;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const nextX = Math.max(-maxOffsetX, Math.min(maxOffsetX, st.originX + dx));
    const nextY = Math.max(-maxOffsetY, Math.min(maxOffsetY, st.originY + dy));
    setOffset({ x: Math.round(nextX), y: Math.round(nextY) });
  };

  const handleFramePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStateRef.current.pointerId === e.pointerId) {
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
    }
  };

  // Simulated Paper Mode drawing canvas rendering
  const redrawPaperCanvas = useCallback(
    (strokesToDraw: InkStroke[], activePoints?: Array<{ x: number; y: number }>) => {
      const canvas = paperCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      if (cssW <= 0 || cssH <= 0) return;

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawPath = (pts: Array<{ x: number; y: number }>, color: string, width: number) => {
        if (pts.length === 0) return;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = width;
        if (pts.length === 1) {
          ctx.beginPath();
          ctx.arc(pts[0].x, pts[0].y, width / 2, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i += 1) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      };

      for (const stroke of strokesToDraw) {
        drawPath(stroke.points, stroke.color, stroke.width);
      }

      if (activePoints && activePoints.length > 0) {
        drawPath(activePoints, selectedColor.paperInkHex, 7);
      }

      ctx.restore();
    },
    [selectedColor.paperInkHex]
  );

  useEffect(() => {
    if (surfaceMode !== 'paper') return;
    redrawPaperCanvas(inkStrokes);
  }, [surfaceMode, inkStrokes, redrawPaperCanvas, effectiveCharSize]);

  useEffect(() => {
    if (surfaceMode !== 'paper') return;
    const handleResize = () => redrawPaperCanvas(inkStrokes);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [surfaceMode, inkStrokes, redrawPaperCanvas]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (surfaceMode !== 'paper' || pinchStateRef.current.active) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    activeDrawRef.current = {
      drawing: true,
      pointerId: e.pointerId,
      points: [pt],
    };
    redrawPaperCanvas(inkStrokes, activeDrawRef.current.points);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pinchStateRef.current.active) return;
    const draw = activeDrawRef.current;
    if (!draw.drawing || draw.pointerId !== e.pointerId) return;
    const pt = getCanvasPoint(e);
    draw.points.push(pt);
    redrawPaperCanvas(inkStrokes, draw.points);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const draw = activeDrawRef.current;
    if (!draw.drawing || draw.pointerId !== e.pointerId) return;
    const finishedPoints = [...draw.points];
    activeDrawRef.current = { drawing: false, pointerId: null, points: [] };

    if (finishedPoints.length > 0) {
      setInkStrokes((prev) => [
        ...prev,
        {
          color: selectedColor.paperInkHex,
          width: 7,
          points: finishedPoints,
        },
      ]);
    }
  };

  const handleSelectCharacter = (ch: string, updateInput = false) => {
    setActiveChar(ch);
    setInkStrokes([]);
    if (updateInput) {
      setSearchQuery(ch);
    }
    setSearchOpen(false);
  };

  const handleSearchInputChange = (val: string) => {
    setSearchQuery(val);
    setSearchOpen(true);
    const extracted = extractHanziList(val);
    if (extracted.length > 0 && !extracted.includes(activeChar)) {
      setActiveChar(extracted[0]);
      setInkStrokes([]);
    }
  };

  const gridStrokeColor =
    surfaceMode === 'camera' ? 'rgba(212, 175, 55, 0.72)' : 'rgba(212, 175, 55, 0.68)';

  return (
    <div
      className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-7xl flex-col gap-4 px-3 pb-24 pt-3 sm:px-6 sm:pb-10 sm:pt-5 lg:px-8"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      {/* Top Action Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] px-3.5 py-2.5 sm:px-5 sm:py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap shrink-0 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
            <span>Quay lại trang chủ</span>
          </Link>

          <div className="min-w-0">
            <h1 className="font-display truncate text-base font-bold text-[var(--text-ink)] sm:text-lg">
              AR Luyện Viết Chữ Hán
            </h1>
            <p className="hidden text-xs text-[var(--text-muted)] sm:block">
              {surfaceMode === 'camera'
                ? 'Chế độ Camera AR trực tiếp · Đặt điện thoại phía trên trang giấy'
                : 'Chế độ Bảng Giấy Mô Phỏng · Dùng tay hoặc bút cảm ứng tô trực tiếp'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSpeak(activeChar, playbackSpeed, 'header')}
            aria-label={`Nghe phát âm chữ ${activeChar}`}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              ttsActive && speakingTag === 'ar-header'
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <SpeakerWaveIcon
              active={ttsPlaying && speakingTag === 'ar-header'}
              loading={ttsLoading && speakingTag === 'ar-header'}
              className="h-4 w-4 text-[#D4AF37]"
            />
            <span className="font-hanzi text-sm font-bold">{activeChar}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsLocked((prev) => !prev)}
            aria-pressed={isLocked}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              isLocked
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[#D4AF37]/50 bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {isLocked ? (
              <>
                <Lock className="h-4 w-4 text-[#D4AF37]" />
                <span>Đã khóa khung</span>
              </>
            ) : (
              <>
                <Unlock className="h-4 w-4 text-[#D4AF37]" />
                <span>Khóa khung hình</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Hướng dẫn cách đặt máy luyện viết AR"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <HelpCircle className="h-4 w-4 text-[#D4AF37]" />
            <span className="hidden sm:inline">Hướng dẫn</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Left/Top AR Stage + Right/Bottom Control Deck */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* Interactive AR Camera / Paper Stage + Integrated Dictionary */}
        <section
          aria-label="Không gian luyện viết chữ Hán AR"
          className="flex flex-col gap-3 lg:col-span-7 xl:col-span-8"
        >
          {/* Surface & Camera Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (surfaceMode === 'paper') {
                    void startCamera();
                  } else {
                    stopCameraStream();
                    setSurfaceMode('paper');
                    setCameraStatus('fallback-paper');
                  }
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-45 cursor-pointer"
              >
                {surfaceMode === 'camera' ? (
                  <>
                    <PenTool className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Chuyển Bảng Giấy</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>
                      {cameraStatus === 'starting' ? 'Đang bật Camera...' : 'Thử bật lại Camera'}
                    </span>
                  </>
                )}
              </button>

              {surfaceMode === 'camera' && (
                <button
                  type="button"
                  onClick={() => void handleToggleTorch()}
                  aria-pressed={torchOn}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    torchOn
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {torchOn ? (
                    <Flashlight className="h-3.5 w-3.5" />
                  ) : (
                    <FlashlightOff className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  )}
                  <span>{torchOn ? 'Đèn Flash: BẬT' : 'Đèn Flash'}</span>
                </button>
              )}

              {surfaceMode === 'paper' && (
                <>
                  <button
                    type="button"
                    disabled={inkStrokes.length === 0}
                    onClick={() => setInkStrokes((prev) => prev.slice(0, -1))}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Hoàn tác</span>
                  </button>
                  <button
                    type="button"
                    disabled={inkStrokes.length === 0}
                    onClick={() => setInkStrokes([])}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-[var(--bg-subtle)] disabled:opacity-40 dark:text-[#FAF8F5] cursor-pointer"
                  >
                    <Eraser className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Xóa nét</span>
                  </button>
                </>
              )}
            </div>

            {offset.x !== 0 || offset.y !== 0 ? (
              <button
                type="button"
                disabled={isLocked}
                onClick={() => setOffset({ x: 0, y: 0 })}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Căn giữa lại</span>
              </button>
            ) : null}
          </div>

          {(cameraNotice || torchMessage) && (
            <div
              role="status"
              className="rounded-xl border border-[#D4AF37]/55 bg-[#FFFDF7] px-3.5 py-2.5 text-xs font-medium text-[#0F294A] dark:bg-[#1E293B] dark:text-[#FAF8F5]"
            >
              {torchMessage || cameraNotice}
            </div>
          )}

          {/* Main 100dvh-aware AR Camera / Ivory Paper Viewport */}
          <div
            ref={stageRef}
            className={`relative flex h-[54dvh] min-h-[340px] max-h-[640px] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-[#D4AF37] shadow-sm select-none sm:h-[60dvh] lg:h-[64dvh] ${
              surfaceMode === 'camera' ? 'bg-[#091526]' : 'bg-[#FAF8F5]'
            }`}
          >
            {/* Camera Video Background */}
            {surfaceMode === 'camera' && (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            )}

            {/* Simulated Paper Subtle Texture Header Hint */}
            {surfaceMode === 'paper' && (
              <span className="pointer-events-none absolute left-3 top-3 rounded-md border border-[#D4AF37]/45 bg-[#FAF8F5]/90 px-2.5 py-1 text-[11px] font-semibold text-[#0F294A]">
                Bảng Giấy Mô Phỏng · Tô trực tiếp lên khung chữ
              </span>
            )}

            {/* Centered Repositionable Square Character Grid + HanziWriter */}
            <div
              onPointerDown={handleFramePointerDown}
              onPointerMove={handleFramePointerMove}
              onPointerUp={handleFramePointerUp}
              onPointerCancel={handleFramePointerUp}
              style={{
                width: `${effectiveCharSize}px`,
                height: `${effectiveCharSize}px`,
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
                touchAction: isLocked ? 'auto' : 'none',
              }}
              className={`relative flex items-center justify-center rounded-xl border-2 border-[#D4AF37] shadow-[0_0_0_1px_rgba(15,41,74,0.2)] transition-shadow ${
                surfaceMode === 'camera' ? 'bg-transparent' : 'bg-[#FAF8F5]/65'
              } ${
                !isLocked && surfaceMode === 'camera' ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              {/* Grid Overlay SVG: 米字格 / 田字格 / Không lưới */}
              {gridType !== 'none' && (
                <svg
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <line
                    x1="50"
                    y1="0"
                    x2="50"
                    y2="100"
                    stroke={gridStrokeColor}
                    strokeWidth="0.9"
                    strokeDasharray="3 2.5"
                  />
                  <line
                    x1="0"
                    y1="50"
                    x2="100"
                    y2="50"
                    stroke={gridStrokeColor}
                    strokeWidth="0.9"
                    strokeDasharray="3 2.5"
                  />
                  {gridType === 'mi' && (
                    <>
                      <line
                        x1="0"
                        y1="0"
                        x2="100"
                        y2="100"
                        stroke={gridStrokeColor}
                        strokeWidth="0.75"
                        strokeDasharray="3 3"
                      />
                      <line
                        x1="100"
                        y1="0"
                        x2="0"
                        y2="100"
                        stroke={gridStrokeColor}
                        strokeWidth="0.75"
                        strokeDasharray="3 3"
                      />
                    </>
                  )}
                </svg>
              )}

              {/* HanziWriter Container */}
              <div
                ref={writerContainerRef}
                style={{
                  opacity:
                    practiceMode === 'ar-trace'
                      ? templateOpacity / 100
                      : Math.max(0.75, templateOpacity / 100),
                }}
                className="pointer-events-none relative z-10 flex items-center justify-center"
              />

              {/* Paper Mode Interactive Ink Canvas Overlay */}
              {surfaceMode === 'paper' && (
                <canvas
                  ref={paperCanvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  style={{ touchAction: 'none' }}
                  aria-label="Bảng tô nét chữ Hán trực tiếp"
                  className="absolute inset-0 z-20 h-full w-full cursor-crosshair rounded-xl"
                />
              )}

              {/* Status Loading / Missing Character Fallback */}
              {writerStatus === 'loading' && (
                <span className="pointer-events-none absolute bottom-2 rounded bg-[#0F294A]/85 px-2 py-0.5 text-[11px] font-medium text-[#FAF8F5]">
                  Đang tải dữ liệu nét chữ {activeChar}...
                </span>
              )}
              {writerStatus === 'error' && (
                <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center p-4 text-center">
                  <span className="font-hanzi text-6xl font-semibold text-[#D4AF37]">
                    {activeChar}
                  </span>
                  <span className="mt-2 rounded bg-[#0F294A]/85 px-2.5 py-1 text-[11px] text-[#FAF8F5]">
                    Chưa có dữ liệu nét động cho chữ này
                  </span>
                </div>
              )}

              {!isLocked && surfaceMode === 'paper' && (
                <button
                  type="button"
                  onPointerDown={handleMoveHandlePointerDown}
                  onPointerMove={handleFramePointerMove}
                  onPointerUp={handleFramePointerUp}
                  onPointerCancel={handleFramePointerUp}
                  style={{ touchAction: 'none' }}
                  aria-label="Kéo để di chuyển vị trí khung chữ"
                  title="Kéo để di chuyển vị trí khung chữ"
                  className="absolute -top-4 right-2 z-30 inline-flex h-8 items-center gap-1 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-2.5 text-[11px] font-semibold text-white shadow cursor-move"
                >
                  <Move className="h-3 w-3 text-[#D4AF37]" />
                  <span>Di chuyển</span>
                </button>
              )}

              {!isLocked && surfaceMode === 'camera' && (
                <span className="pointer-events-none absolute -bottom-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#D4AF37]/80 bg-[#0F294A]/90 px-2.5 py-0.5 text-[10px] font-semibold text-[#FAF8F5]">
                  Kéo khung để căn · Chụm 2 ngón thu phóng
                </span>
              )}
            </div>

            {/* Live Size Badge */}
            <span className="pointer-events-none absolute right-3 top-3 rounded-md border border-[#D4AF37]/60 bg-[#0F294A]/85 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#FAF8F5]">
              {effectiveCharSize}px
            </span>

            {/* Locked Status Indicator + Quick Unlock inside Stage */}
            {isLocked && (
              <button
                type="button"
                onClick={() => setIsLocked(false)}
                className="absolute bottom-3 left-3 z-30 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A]/95 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Đang khóa · Chạm để mở</span>
              </button>
            )}
          </div>

          {/* Stroke-Order Playback Controls */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 transition-opacity duration-200 ${
              isLocked ? 'opacity-45 hover:opacity-100' : 'opacity-100'
            }`}
          >
            <div
              role="group"
              aria-label="Chế độ hiển thị chữ mẫu"
              className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
            >
              <button
                type="button"
                onClick={() => setPracticeMode('ar-trace')}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  practiceMode === 'ar-trace'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                Tô chữ AR
              </button>
              <button
                type="button"
                onClick={() => setPracticeMode('stroke-order')}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  practiceMode === 'stroke-order'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                Xem thứ tự nét
              </button>
            </div>

            {practiceMode === 'stroke-order' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                  Nét {currentStrokeStep}/{totalStrokes || '—'}
                </span>
                <button
                  type="button"
                  disabled={writerStatus !== 'ready'}
                  onClick={handleReplayStrokes}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-45 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>Chạy lại</span>
                </button>
                <button
                  type="button"
                  disabled={writerStatus !== 'ready'}
                  onClick={() => void handleStepNextStroke()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-45 cursor-pointer"
                >
                  <StepForward className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>Bước từng nét</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. Integrated Collapsible Hanzi Dictionary & Beijing Pronunciation Card */}
          <section
            aria-label="Từ điển Hán tự và Phát âm chuẩn Bắc Kinh"
            className="rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <h2 className="font-display text-sm font-bold text-[var(--text-ink)] sm:text-base">
                  Từ điển Hán tự &amp; Phát âm
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setDictExpanded((prev) => !prev)}
                aria-expanded={dictExpanded}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <span>{dictExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
                {dictExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[#D4AF37]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[#D4AF37]" />
                )}
              </button>
            </div>

            {dictExpanded && (
              <div className="mt-3.5 space-y-4 border-t border-[var(--border-hairline)] pt-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#D4AF37]/70 bg-[#FAF8F5] font-hanzi text-4xl font-bold text-[#0F294A] dark:bg-[#0F294A] dark:text-[#FAF8F5]">
                      {activeChar}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <span className="text-base font-bold text-[#0F294A] dark:text-[#D4AF37]">
                          {dictEntry ? dictEntry.pinyin : 'Chữ Hán mở rộng'}
                        </span>
                        {dictEntry && (
                          <span className="text-xs font-semibold text-[#B45309] dark:text-[#FCD34D]">
                            Hán Việt: {dictEntry.hanViet}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                        <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-mono-tabular font-medium text-[var(--text-ink)]">
                          Số nét: {totalStrokes > 0 ? `${totalStrokes} nét` : 'Đang tải'}
                        </span>
                        <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-medium text-[var(--text-ink)]">
                          Bộ thủ: {dictEntry ? dictEntry.radical : 'Tra cứu mở rộng'}
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-[var(--text-ink)]">
                        {dictEntry
                          ? dictEntry.meaning
                          : 'Chữ này nằm ngoài bộ từ điển rút gọn 800 chữ cốt lõi, nhưng vẫn hỗ trợ đầy đủ thứ tự nét và phát âm Bắc Kinh.'}
                      </p>
                    </div>
                  </div>

                  {/* Two Beijing Mandarin Pronunciation Buttons */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSpeak(activeChar, playbackSpeed, 'normal')}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        ttsActive && speakingTag === 'ar-normal'
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                          : 'border-[#D4AF37]/70 bg-[#0F294A] text-white hover:bg-[#0A1D36]'
                      }`}
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && speakingTag === 'ar-normal'}
                        loading={ttsLoading && speakingTag === 'ar-normal'}
                        className={`h-4 w-4 ${
                          ttsActive && speakingTag === 'ar-normal'
                            ? 'text-[#0F294A]'
                            : 'text-[#D4AF37]'
                        }`}
                      />
                      <span>Nghe chuẩn ({playbackSpeed}x)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeak(activeChar, 0.5, 'slow')}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        ttsActive && speakingTag === 'ar-slow'
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                          : 'border-[#D4AF37]/50 bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && speakingTag === 'ar-slow'}
                        loading={ttsLoading && speakingTag === 'ar-slow'}
                        className="h-4 w-4 text-[#D4AF37]"
                      />
                      <span>Đọc chậm (0.5x)</span>
                    </button>

                    {ttsActive && (
                      <button
                        type="button"
                        onClick={stopSpeech}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#D4AF37] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Dừng</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Voice & Speed Control */}
                <div className="pt-1">
                  <PlaybackSpeedControl compact />
                </div>

                {/* Compound Word Examples (clickable to hear full word) */}
                {dictEntry && dictEntry.examples.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[var(--text-muted)]">
                      Từ ghép ví dụ (chạm để nghe cả từ):
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {dictEntry.examples.map((ex) => {
                        const tag = `ex-${ex.word}`;
                        const activeSpeak = ttsActive && speakingTag === `ar-${tag}`;
                        return (
                          <button
                            key={ex.word}
                            type="button"
                            onClick={() => handleSpeak(ex.word, playbackSpeed, tag)}
                            className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                              activeSpeak
                                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-1.5">
                                <span className="font-hanzi text-base font-bold">{ex.word}</span>
                                <span
                                  className={`text-xs font-medium ${
                                    activeSpeak ? 'text-[#FCD34D]' : 'text-[var(--text-muted)]'
                                  }`}
                                >
                                  {ex.pinyin}
                                </span>
                              </div>
                              <p
                                className={`truncate text-xs ${
                                  activeSpeak ? 'text-[#FAF8F5]/90' : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {ex.meaning}
                              </p>
                            </div>
                            <SpeakerWaveIcon
                              active={ttsPlaying && speakingTag === `ar-${tag}`}
                              loading={ttsLoading && speakingTag === `ar-${tag}`}
                              className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </section>

        {/* Right / Bottom Control Deck */}
        <aside
          aria-label="Thanh công cụ điều khiển AR"
          className={`space-y-4 rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4 transition-opacity duration-200 sm:p-5 lg:col-span-5 xl:col-span-4 ${
            isLocked ? 'opacity-40 pointer-events-none select-none' : 'opacity-100'
          }`}
        >
          {/* 1. Smart Pinyin / Hanzi Search & Suggestions */}
          <div ref={searchBoxRef} className="relative space-y-2.5">
            <label
              htmlFor="ar-hanzi-search"
              className="block text-xs font-semibold text-[var(--text-ink)]"
            >
              Tìm chữ theo Pinyin hoặc nhập Chữ Hán
            </label>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]" />
              <input
                id="ar-hanzi-search"
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder="Gõ xue, xué, xue2, hao hoặc dán chữ Hán..."
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-9 pr-10 text-base text-[var(--text-ink)] placeholder:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(true);
                  }}
                  aria-label="Xóa ô tìm kiếm"
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Smart Pinyin / Hanzi Suggestion Dropdown */}
            {searchOpen && searchQuery.trim().length > 0 && (
              <div
                role="listbox"
                aria-label="Gợi ý chữ Hán theo Pinyin"
                className="absolute left-0 right-0 z-40 mt-1 max-h-64 overflow-y-auto rounded-xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] shadow-xl"
              >
                {searchResults.length > 0 ? (
                  searchResults.map((item) => {
                    const isSelected = activeChar === item.char;
                    return (
                      <button
                        key={item.char}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectCharacter(item.char, true)}
                        className={`flex min-h-[46px] w-full items-center gap-3 border-b border-[var(--border-hairline)] px-3 py-2 text-left last:border-b-0 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0F294A] text-white'
                            : 'hover:bg-[var(--bg-subtle)] text-[var(--text-ink)]'
                        }`}
                      >
                        <span className="font-hanzi text-2xl font-bold leading-none text-[#D4AF37]">
                          {item.char}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs sm:text-sm">
                          <strong className="font-semibold">{item.pinyin}</strong>
                          <span
                            className={
                              isSelected ? 'text-[#FAF8F5]/85' : 'text-[var(--text-muted)]'
                            }
                          >
                            {' '}
                            — {item.hanViet} · {item.meaning}
                          </span>
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div className="px-3.5 py-3 text-xs text-[var(--text-muted)]">
                    Không tìm thấy từ khớp &ldquo;{searchQuery}&rdquo;. Bạn vẫn có thể dán trực tiếp chữ Hán vào ô trên để luyện viết.
                  </div>
                )}
              </div>
            )}

            {/* Multi-character string quick switcher */}
            {parsedInputChars.length > 1 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Bấm để chuyển từng chữ trong chuỗi vừa nhập:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {parsedInputChars.map((ch, idx) => {
                    const selected = activeChar === ch;
                    return (
                      <button
                        key={`${ch}-${idx}`}
                        type="button"
                        onClick={() => handleSelectCharacter(ch, false)}
                        className={`flex h-11 min-w-[44px] items-center justify-center rounded-xl border font-hanzi text-lg font-bold transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                        }`}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Signature Hanzi Samples */}
            <div className="pt-1">
              <p className="mb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                Chữ mẫu luyện nét đẹp gợi ý:
              </p>
              <div className="grid grid-cols-6 gap-1.5">
                {SUGGESTED_CHARACTERS.map((ch) => {
                  const selected = activeChar === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => handleSelectCharacter(ch, true)}
                      className={`flex min-h-[44px] items-center justify-center rounded-xl border font-hanzi text-lg font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Notebook Grid Size Presets (Ô ly) + Free Slider (60px - 420px) */}
          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-3.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="ar-size-slider"
                className="font-semibold text-[var(--text-ink)]"
              >
                Kích cỡ chữ theo vở ô ly
              </label>
              <span className="font-mono-tabular font-bold text-[#B45309] dark:text-[#D4AF37]">
                {charSize}px
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
              {SIZE_PRESETS.map((preset) => {
                const active = charSize === preset.size;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCharSize(preset.size)}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-1 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                    }`}
                  >
                    <span className="text-xs font-semibold leading-tight whitespace-nowrap">
                      {preset.label}
                    </span>
                    <span
                      className={`font-mono-tabular text-[10px] ${
                        active ? 'text-[#D4AF37]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {preset.size}px · {preset.note}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <input
                id="ar-size-slider"
                type="range"
                min={60}
                max={420}
                step={2}
                value={charSize}
                disabled={isLocked}
                onChange={(e) => setCharSize(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-[#0F294A]"
              />
              <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-[var(--text-muted)]">
                <span>60px</span>
                <span>Chụm 2 ngón trên khung để thu phóng</span>
                <span>420px</span>
              </div>
            </div>
          </div>

          {/* 3. Grid Selector (Ô Mễ Tự / Ô Điền Tự / Không lưới) */}
          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-ink)]">
              <Grid className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Kiểu khung lưới luyện chữ</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'mi', label: 'Mễ Tự (米)' },
                  { id: 'tian', label: 'Điền Tự (田)' },
                  { id: 'none', label: 'Không lưới' },
                ] as ReadonlyArray<{ id: GridType; label: string }>
              ).map((item) => {
                const active = gridType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGridType(item.id)}
                    className={`min-h-[44px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Opacity Slider */}
          <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="ar-opacity-slider"
                className="font-semibold text-[var(--text-ink)]"
              >
                Độ mờ chữ mẫu
              </label>
              <span className="font-mono-tabular font-bold text-[#B45309] dark:text-[#D4AF37]">
                {templateOpacity}%
              </span>
            </div>
            <input
              id="ar-opacity-slider"
              type="range"
              min={10}
              max={100}
              step={5}
              value={templateOpacity}
              disabled={isLocked}
              onChange={(e) => setTemplateOpacity(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-[#0F294A]"
            />
          </div>

          {/* 5. Stroke Color Swatches (Brand-aligned, zero bright red) */}
          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-ink)]">
                <Palette className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Đổi màu nét</span>
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {selectedColor.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {STROKE_COLOR_OPTIONS.map((opt) => {
                const active = strokeColorId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStrokeColorId(opt.id)}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: opt.hex }}
                      className="h-4 w-4 rounded-full border border-[#D4AF37]/70 shrink-0"
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Quick AR Setup Help Modal */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ar-help-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
              <div>
                <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  Hướng dẫn nhanh AR Draw
                </p>
                <h2
                  id="ar-help-title"
                  className="font-display mt-0.5 text-lg font-bold text-[var(--text-ink)]"
                >
                  Cách đặt máy để đồ chữ lên giấy thật
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Đóng hướng dẫn"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-sm leading-relaxed text-[var(--text-ink)]">
              <li>
                <strong>1. Kê điện thoại hoặc iPad:</strong> Đặt máy lên một chiếc cốc thủy tinh,
                chồng sách hoặc giá đỡ sao cho camera sau hướng thẳng xuống mặt giấy ở độ cao khoảng{' '}
                <strong>15–20cm</strong>.
              </li>
              <li>
                <strong>2. Chọn cỡ ô ly &amp; độ mờ:</strong> Bấm nhanh <em>Ô ly chuẩn (140px)</em>{' '}
                hoặc chụm 2 ngón tay trên khung để căn khớp đúng vở tập viết, đặt <em>Độ mờ</em>{' '}
                khoảng 35–50% để nhìn rõ đầu bút bên dưới.
              </li>
              <li>
                <strong>3. Khóa khung hình:</strong> Bấm nút <strong>Khóa khung hình</strong> để
                tránh trượt tay khi tì bút, bật <strong>Đèn Flash</strong> nếu bàn học thiếu sáng
                và bắt đầu viết theo thứ tự nét chuẩn.
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/70 bg-[#0F294A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] cursor-pointer"
            >
              Đã hiểu, bắt đầu luyện viết
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
