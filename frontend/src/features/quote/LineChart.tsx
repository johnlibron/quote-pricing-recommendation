"use client";

import { useId, useRef, useState, type PointerEvent } from "react";

export type Marker = { x: number; label: string; style?: "solid" | "dashed" | "dotted" };

const DASH = { solid: undefined, dashed: "6 4", dotted: "2 3" } as const;

type Props = {
  title: string;
  points: { x: number; y: number }[];
  formatX: (x: number) => string;
  formatY: (y: number) => string;
  yLabel: string;
  yMax?: number;
  markers?: Marker[];
  reference?: { y: number; label: string };
  height?: number;
};

const WIDTH = 640;
const PAD = { top: 16, right: 20, bottom: 36, left: 56 };
const TICKS = 5;

function niceMax(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

function niceTicks(min: number, max: number, target = 6) {
  const raw = (max - min) / target;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const ticks = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);
  return ticks;
}

export function LineChart({ title, points, formatX, formatY, yLabel, yMax, markers = [], reference, height = 260 }: Props) {
  const tableId = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  if (points.length < 2) return null;

  const xMin = points[0].x;
  const xMax = points[points.length - 1].x;
  const top = yMax ?? niceMax(Math.max(...points.map((p) => p.y)));
  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const sx = (x: number) => PAD.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const sy = (y: number) => PAD.top + plotH - (y / top) * plotH;

  const path = points.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
  const yTicks = Array.from({ length: TICKS + 1 }, (_, i) => (top / TICKS) * i);
  const xTicks = niceTicks(xMin, xMax);

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    const value = xMin + ((x - PAD.left) / plotW) * (xMax - xMin);
    let nearest = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].x - value) < Math.abs(points[nearest].x - value)) nearest = i;
    }
    setHover(nearest);
  }

  const active = hover === null ? null : points[hover];
  const tableRows = points.filter((_, i) => i % Math.max(1, Math.round(points.length / 15)) === 0);

  return (
    <figure className="viz-root relative">
      <figcaption className="mb-2 text-sm font-medium text-slate-700">{title}</figcaption>
      {markers.length > 0 && (
        <ul className="mb-1 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-700">
          {markers.map((m) => (
            <li key={m.label} className="flex items-center gap-1.5">
              <svg width="18" height="10" aria-hidden>
                <line x1="1" x2="17" y1="5" y2="5" stroke="#191919" strokeWidth={1.5} strokeDasharray={DASH[m.style ?? "solid"]} />
              </svg>
              {m.label}
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${WIDTH} ${height}`}
          className="w-full touch-none select-none"
          role="img"
          aria-label={`${title}. Values are listed in the table below.`}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHover(null)}
        >
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={WIDTH - PAD.right} y1={sy(t)} y2={sy(t)} stroke="var(--viz-grid)" />
              <text x={PAD.left - 8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--viz-muted)">
                {formatY(t)}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t} x={sx(t)} y={height - PAD.bottom + 18} textAnchor="middle" fontSize="11" fill="var(--viz-muted)">
              {formatX(t)}
            </text>
          ))}
          <text
            transform={`translate(14 ${PAD.top + plotH / 2}) rotate(-90)`}
            textAnchor="middle"
            fontSize="11"
            fill="var(--viz-muted)"
          >
            {yLabel}
          </text>

          {reference && (
            <g>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={sy(reference.y)}
                y2={sy(reference.y)}
                stroke="var(--viz-muted)"
                strokeDasharray="4 4"
              />
              <text x={WIDTH - PAD.right} y={sy(reference.y) - 6} textAnchor="end" fontSize="11" fill="var(--viz-text)">
                {reference.label}
              </text>
            </g>
          )}

          <path d={path} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />

          {markers.map((m) => {
            const point = points.reduce((a, b) => (Math.abs(b.x - m.x) < Math.abs(a.x - m.x) ? b : a));
            return (
              <g key={m.label}>
                <line
                  x1={sx(m.x)}
                  x2={sx(m.x)}
                  y1={PAD.top}
                  y2={PAD.top + plotH}
                  stroke="var(--marker)"
                  strokeDasharray={DASH[m.style ?? "solid"]}
                  strokeOpacity={m.style && m.style !== "solid" ? 0.55 : 0.85}
                />
                <circle cx={sx(point.x)} cy={sy(point.y)} r={5} fill="var(--series-1)" stroke="var(--viz-surface)" strokeWidth={2} />
              </g>
            );
          })}

          {active && (
            <g pointerEvents="none">
              <line x1={sx(active.x)} x2={sx(active.x)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--viz-muted)" />
              <circle cx={sx(active.x)} cy={sy(active.y)} r={4} fill="var(--series-1)" stroke="var(--viz-surface)" strokeWidth={2} />
            </g>
          )}
        </svg>

        {active && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
            style={
              sx(active.x) > WIDTH / 2
                ? { right: `${((WIDTH - sx(active.x)) / WIDTH) * 100 + 2}%` }
                : { left: `${(sx(active.x) / WIDTH) * 100 + 2}%` }
            }
          >
            <div className="text-sm font-semibold text-slate-900">{formatY(active.y)}</div>
            <div className="text-slate-500">at {formatX(active.x)}</div>
          </div>
        )}
      </div>

      <details className="mt-2 text-xs text-slate-600">
        <summary className="cursor-pointer select-none">Show as a table</summary>
        <table id={tableId} className="mt-2 w-full max-w-sm text-left">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="py-1 font-medium">Price</th>
              <th className="py-1 font-medium">{yLabel}</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((p) => (
              <tr key={p.x} className="border-b border-slate-100">
                <td className="py-1">{formatX(p.x)}</td>
                <td className="py-1">{formatY(p.y)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
