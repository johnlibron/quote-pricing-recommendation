"use client";

import { useState } from "react";
import type { CalibrationPoint } from "@/lib/api";
import { percent } from "@/lib/format";

const SIZE = 320;
const PAD = { top: 12, right: 12, bottom: 40, left: 44 };

export function CalibrationChart({ points }: { points: CalibrationPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const plot = SIZE - PAD.left - PAD.right;
  const height = PAD.top + plot + PAD.bottom;
  const sx = (v: number) => PAD.left + v * plot;
  const sy = (v: number) => PAD.top + plot - v * plot;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const path = points.map((p, i) => `${i ? "L" : "M"}${sx(p.predicted).toFixed(1)},${sy(p.actual).toFixed(1)}`).join("");
  const active = hover === null ? null : points[hover];

  return (
    <figure className="viz-root">
      <figcaption className="mb-1 text-sm font-medium text-slate-700">Predicted vs actual win rate</figcaption>
      <ul className="mb-1 flex flex-wrap gap-x-5 text-xs text-slate-700">
        <li className="flex items-center gap-1.5">
          <svg width="18" height="10" aria-hidden>
            <line x1="1" x2="17" y1="5" y2="5" stroke="#257de0" strokeWidth={2} />
            <circle cx="9" cy="5" r="3" fill="#257de0" />
          </svg>
          The model, on held-out quotes
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="18" height="10" aria-hidden>
            <line x1="1" x2="17" y1="5" y2="5" stroke="#666666" strokeWidth={1.5} strokeDasharray="4 3" />
          </svg>
          Perfect calibration
        </li>
      </ul>
      <div className="relative max-w-sm">
        <svg viewBox={`0 0 ${SIZE} ${height}`} className="w-full select-none" role="img" aria-label="Calibration chart. Values are listed in the table below.">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={PAD.left + plot} y1={sy(t)} y2={sy(t)} stroke="var(--viz-grid)" />
              <text x={PAD.left - 6} y={sy(t)} dy="0.32em" textAnchor="end" fontSize="10" fill="var(--viz-muted)">
                {percent(t)}
              </text>
              <text x={sx(t)} y={PAD.top + plot + 14} textAnchor="middle" fontSize="10" fill="var(--viz-muted)">
                {percent(t)}
              </text>
            </g>
          ))}
          <text x={PAD.left + plot / 2} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--viz-muted)">
            Predicted win chance
          </text>
          <text transform={`translate(11 ${PAD.top + plot / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="var(--viz-muted)">
            Actually won
          </text>
          <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke="var(--viz-muted)" strokeDasharray="4 3" />
          <path d={path} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />
          {points.map((p, i) => (
            <g
              key={p.predicted}
              tabIndex={0}
              role="presentation"
              className="outline-none"
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            >
              <circle cx={sx(p.predicted)} cy={sy(p.actual)} r={12} fill="transparent" />
              <circle
                cx={sx(p.predicted)}
                cy={sy(p.actual)}
                r={hover === i ? 6 : 4.5}
                fill="var(--series-1)"
                stroke="var(--viz-surface)"
                strokeWidth={2}
              />
            </g>
          ))}
        </svg>
        {active && (
          <div
            role="status"
            className="pointer-events-none absolute rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
            style={{ left: `${(sx(active.predicted) / SIZE) * 100}%`, top: `${(sy(active.actual) / height) * 100}%`, transform: active.predicted > 0.5 ? "translate(calc(-100% - 10px), 8px)" : "translate(10px, 8px)" }}
          >
            <div className="text-sm font-semibold text-slate-900">{percent(active.actual)} won</div>
            <div className="text-slate-500">
              predicted {percent(active.predicted)} · {active.quotes.toLocaleString("en-AU")} quotes
            </div>
          </div>
        )}
      </div>
      <details className="mt-2 text-xs text-slate-600">
        <summary className="cursor-pointer select-none">Show as a table</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="py-1 font-medium">Predicted</th>
              <th className="py-1 text-right font-medium">Actually won</th>
              <th className="py-1 text-right font-medium">Quotes</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.predicted} className="border-b border-slate-100">
                <td className="py-1">{percent(p.predicted)}</td>
                <td className="py-1 text-right">{percent(p.actual)}</td>
                <td className="py-1 text-right">{p.quotes.toLocaleString("en-AU")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
