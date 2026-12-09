"use client";

import { useState } from "react";
import type { PriceBand } from "@/lib/api";
import { percent } from "@/lib/format";

const WIDTH = 1100;
const HEIGHT = 300;
const PAD = { top: 24, right: 12, bottom: 44, left: 48 };
const GAP = 16;

export function WinRateByBandChart({ bands }: { bands: PriceBand[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotW / bands.length;
  const barW = slot - GAP;
  const sy = (y: number) => PAD.top + plotH - y * plotH;
  const active = hover === null ? null : bands[hover];
  const tooltipStyle = (i: number) => {
    const centre = ((PAD.left + (i + 0.5) * slot) / WIDTH) * 100;
    return i < bands.length / 2 ? { left: `${centre + 4}%` } : { right: `${100 - centre + 4}%` };
  };

  return (
    <figure className="viz-root">
      <figcaption className="mb-2 text-sm font-medium text-slate-700">
        Win rate by how the fee compared with the typical fee
      </figcaption>
      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full select-none"
          role="img"
          aria-label="Win rate by price band. Values are listed in the table below."
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={WIDTH - PAD.right} y1={sy(t)} y2={sy(t)} stroke="var(--viz-grid)" />
              <text x={PAD.left - 8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize="12" fill="var(--viz-muted)">
                {percent(t)}
              </text>
            </g>
          ))}
          {bands.map((band, i) => {
            const x = PAD.left + i * slot + GAP / 2;
            const rate = band.win_rate ?? 0;
            const h = Math.max(0, sy(0) - sy(rate));
            const r = Math.min(4, h / 2, barW / 2);
            const top = sy(rate);
            const path = `M${x},${sy(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${sy(0)} Z`;
            return (
              <g
                key={band.label}
                tabIndex={0}
                role="presentation"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="outline-none"
              >
                <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={plotH} fill="transparent" />
                {band.win_rate !== null && (
                  <path d={path} fill="var(--series-1)" opacity={hover === null || hover === i ? 1 : 0.55} />
                )}
                {band.win_rate !== null && (
                  <text x={x + barW / 2} y={top - 6} textAnchor="middle" fontSize="13" fontWeight={600} fill="var(--viz-text)">
                    {percent(rate)}
                  </text>
                )}
                <text x={x + barW / 2} y={HEIGHT - PAD.bottom + 16} textAnchor="middle" fontSize="12" fill="var(--viz-muted)">
                  {band.label}
                </text>
              </g>
            );
          })}
          <text x={PAD.left + plotW / 2} y={HEIGHT - 6} textAnchor="middle" fontSize="12" fill="var(--viz-muted)">
            Fee quoted compared with the typical fee for the segment
          </text>
        </svg>
        {active && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
            style={tooltipStyle(hover!)}
          >
            <div className="text-sm font-semibold text-slate-900">
              {active.win_rate === null ? "No quotes" : `${percent(active.win_rate)} won`}
            </div>
            <div className="text-slate-500">
              {active.label} · {active.quotes.toLocaleString("en-AU")} quotes
            </div>
          </div>
        )}
      </div>
      <details className="mt-2 text-xs text-slate-600">
        <summary className="cursor-pointer select-none">Show as a table</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="py-1 font-medium">Fee vs typical</th>
              <th className="py-1 text-right font-medium">Quotes</th>
              <th className="py-1 text-right font-medium">Won</th>
            </tr>
          </thead>
          <tbody>
            {bands.map((b) => (
              <tr key={b.label} className="border-b border-slate-100">
                <td className="py-1">{b.label}</td>
                <td className="py-1 text-right">{b.quotes.toLocaleString("en-AU")}</td>
                <td className="py-1 text-right">{b.win_rate === null ? "–" : percent(b.win_rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
