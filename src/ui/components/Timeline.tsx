import { useEffect, useRef } from 'react';
import type { Annotation, EthogramEntry, ImportWarning } from '@/core/types';

export interface TimelineProps {
  durationSeconds: number;
  fps: number;
  currentTime: number;
  selection: { start: number; end: number } | null;
  animals: string[];
  annotations: Annotation[];
  warnings: ImportWarning[];
  /** Set of body part frames where mean conf < threshold — rendered as a hatched overlay. */
  lowConfidenceSpans: Array<{
    animal_id: string;
    start_time_seconds: number;
    end_time_seconds: number;
  }>;
  ethogramByLabel: Record<string, EthogramEntry>;
  onSeek: (t: number) => void;
  onSelectionChange: (sel: { start: number; end: number } | null) => void;
}

/**
 * Canvas-based timeline. Each animal gets a row. Annotations are coloured
 * bars; low-confidence spans are hatched and rendered *on top* so they
 * remain visible behind annotations — uncertainty must never be hidden by
 * a clean rendering.
 */
export function Timeline(props: TimelineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ active: boolean; startX: number } | null>(null);

  const ROW_H = 36;
  const HEADER_H = 22;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = c.getBoundingClientRect();
    c.width = Math.floor(rect.width * dpr);
    c.height = Math.floor((HEADER_H + props.animals.length * ROW_H + 8) * dpr);
    c.style.height = `${HEADER_H + props.animals.length * ROW_H + 8}px`;
    const ctx = c.getContext('2d')!;
    ctx.scale(dpr, dpr);
    draw(ctx, rect.width);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.durationSeconds, props.animals.join(','), props.annotations, props.lowConfidenceSpans, props.currentTime, props.selection]);

  const xForTime = (t: number, width: number) => (t / Math.max(0.001, props.durationSeconds)) * width;
  const timeForX = (x: number, width: number) =>
    Math.max(0, Math.min(props.durationSeconds, (x / width) * props.durationSeconds));

  function draw(ctx: CanvasRenderingContext2D, width: number) {
    ctx.clearRect(0, 0, width, ctx.canvas.height);
    // Header — time ruler
    ctx.fillStyle = '#9aa3c7';
    ctx.font = '10px ui-sans-serif, system-ui';
    const stepCandidates = [1, 2, 5, 10, 30, 60, 120, 300];
    const targetTicks = 10;
    const step =
      stepCandidates.find((s) => props.durationSeconds / s <= targetTicks) ??
      Math.ceil(props.durationSeconds / targetTicks);
    for (let t = 0; t <= props.durationSeconds; t += step) {
      const x = xForTime(t, width);
      ctx.strokeStyle = '#ffffff10';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ctx.canvas.height);
      ctx.stroke();
      ctx.fillText(`${t.toFixed(0)}s`, x + 2, 12);
    }

    // Rows
    props.animals.forEach((animal, ri) => {
      const y = HEADER_H + ri * ROW_H;
      // Row background
      ctx.fillStyle = ri % 2 === 0 ? '#11172e' : '#0e1429';
      ctx.fillRect(0, y, width, ROW_H);

      // Animal label
      ctx.fillStyle = '#9aa3c7';
      ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(animal, 6, y + 13);

      // Low-confidence hatched overlay (drawn before annotations so annotations
      // sit *behind*; we want uncertainty to stay visible, so we re-draw
      // hatching above with reduced alpha after annotations).
      const lcForAnimal = props.lowConfidenceSpans.filter((s) => s.animal_id === animal);
      for (const s of lcForAnimal) {
        const x1 = xForTime(s.start_time_seconds, width);
        const x2 = xForTime(s.end_time_seconds, width);
        drawHatch(ctx, x1, y + 16, x2 - x1, ROW_H - 18, 'rgba(245,165,36,0.35)');
      }

      // Annotations
      const annForAnimal = props.annotations.filter((a) => a.animal_id === animal);
      for (const a of annForAnimal) {
        const x1 = xForTime(a.start_time_seconds, width);
        const x2 = xForTime(a.end_time_seconds, width);
        const color = props.ethogramByLabel[a.behavior_label]?.color ?? '#7aa2ff';
        ctx.fillStyle = color + 'cc';
        const barY = y + 16;
        const barH = ROW_H - 18;
        ctx.fillRect(x1, barY, Math.max(2, x2 - x1), barH);
        ctx.fillStyle = '#0b1020';
        ctx.font = '10px ui-sans-serif, system-ui';
        const text = a.behavior_label;
        if (x2 - x1 > 30) {
          ctx.fillText(text, x1 + 4, barY + barH / 2 + 3);
        }
      }

      // Re-overlay hatched LC at lower alpha so they remain visible above annotations.
      for (const s of lcForAnimal) {
        const x1 = xForTime(s.start_time_seconds, width);
        const x2 = xForTime(s.end_time_seconds, width);
        drawHatch(ctx, x1, y + 16, x2 - x1, ROW_H - 18, 'rgba(245,165,36,0.55)');
      }
    });

    // Selection
    if (props.selection) {
      const x1 = xForTime(props.selection.start, width);
      const x2 = xForTime(props.selection.end, width);
      ctx.fillStyle = 'rgba(122,162,255,0.18)';
      ctx.fillRect(x1, HEADER_H, x2 - x1, ctx.canvas.height - HEADER_H);
      ctx.strokeStyle = '#7aa2ff';
      ctx.strokeRect(x1, HEADER_H, x2 - x1, ctx.canvas.height - HEADER_H);
    }

    // Playhead
    const px = xForTime(props.currentTime, width);
    ctx.strokeStyle = '#f25f5c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, ctx.canvas.height);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  function drawHatch(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
  ) {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (let xx = x - h; xx < x + w + h; xx += 6) {
      ctx.beginPath();
      ctx.moveTo(xx, y);
      ctx.lineTo(xx + h, y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = timeForX(x, rect.width);
    if (e.shiftKey) {
      props.onSelectionChange({ start: t, end: t });
      dragRef.current = { active: true, startX: x };
    } else {
      props.onSeek(t);
    }
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current?.active) return;
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t1 = timeForX(dragRef.current.startX, rect.width);
    const t2 = timeForX(x, rect.width);
    props.onSelectionChange({ start: Math.min(t1, t2), end: Math.max(t1, t2) });
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="panel">
      <canvas
        ref={canvasRef}
        className="block w-full"
        style={{ width: '100%' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      />
      <div className="border-t border-white/5 px-3 py-1.5 text-[11px] text-ink-muted">
        Click to seek · Shift-drag to select a range · Hatched amber = low-confidence tracking
        (always visible behind annotations)
      </div>
    </div>
  );
}
