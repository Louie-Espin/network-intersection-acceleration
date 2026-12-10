"use client";

import { useImperativeHandle, useState, type Ref } from "react";
import { line, max, scaleLinear } from "d3";

import type { QueryTimingSample } from "@/library/profiler";

export type PerformanceGraphHandle = {
    record: (sample: QueryTimingSample) => void;
};

const SAMPLE_LIMIT = 180;
const WINDOW_MS = 8000;
const PLOT = { left: 43, right: 296, top: 8, bottom: 86 };
const SERIES = [
    { key: "bvhDurationMs", label: "BVH", color: "#67e8f9", dash: undefined },
    { key: "bruteForceDurationMs", label: "Brute force", color: "#fcd34d", dash: "4 3" },
] as const;

export default function PerformanceGraph({ ref }: { ref: Ref<PerformanceGraphHandle> }) {
    const [samples, setSamples] = useState<QueryTimingSample[]>([]);
    useImperativeHandle(ref, () => ({
        record(sample) {
            setSamples(previous => [
                ...previous.slice(1 - SAMPLE_LIMIT).filter(point => sample.timestamp - point.timestamp <= WINDOW_MS),
                sample,
            ]);
        },
    }), []);

    const latest = samples.at(-1);
    const end = latest?.timestamp ?? 0;
    const span = Math.max(1000, end - (samples[0]?.timestamp ?? end));
    const time = scaleLinear([end - span, end], [PLOT.left, PLOT.right]);
    const peakDuration = max(samples, sample => Math.max(sample.bvhDurationMs, sample.bruteForceDurationMs));
    const duration = scaleLinear([0, Math.max(0.01, peakDuration ?? 0.1)], [PLOT.bottom, PLOT.top]).nice(3);
    const formatTick = duration.tickFormat(3);
    const queryLine = line<QueryTimingSample>().x(sample => time(sample.timestamp));

    return (
        <section
            aria-label="Query time comparison"
            className="pointer-events-none absolute right-4 bottom-4 z-10 w-84 max-w-[calc(100%-2rem)] rounded-3xl bg-black/70 text-white px-4 pt-3 pb-2 shadow-lg"
        >
            <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold">Average query time</h2>
                <p className="text-xs text-slate-300">
                    {latest
                        ? `${latest.intersectionCount} ${latest.intersectionCount === 1 ? "intersection" : "intersections"}`
                        : "Waiting for network"}
                </p>
            </div>
            <div className="mt-1 mb-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs">
                {SERIES.map(({ key, label, color, dash }) => (
                    <div key={key} className="flex items-center gap-1.5" style={{ color }}>
                        <svg aria-hidden="true" width="16" height="8">
                            <line x1="0" y1="4" x2="16" y2="4" stroke="currentColor" strokeWidth="2" strokeDasharray={dash} />
                        </svg>
                        <span>{label}</span>
                        <span className="font-mono tabular-nums">{latest ? `${latest[key].toFixed(3)} ms` : "— ms"}</span>
                    </div>
                ))}
            </div>
            <svg role="img" viewBox="0 0 304 108" className="block h-auto w-full overflow-visible font-mono text-[10px]"
                aria-label="Average query time for BVH & brute-force (ms)"
            >
                {duration.ticks(3).map(tick => (
                    <g key={tick}>
                        <line x1={PLOT.left} y1={duration(tick)} x2={PLOT.right} y2={duration(tick)} stroke="#334155" />
                        <text x={PLOT.left - 7} y={duration(tick)} textAnchor="end" dominantBaseline="middle" fill="#cbd5e1">
                            {formatTick(tick)}
                        </text>
                    </g>
                ))}
                <text x={PLOT.left} y={103} fill="#cbd5e1">−{(span / 1000).toFixed(1)} s</text>
                <text x={PLOT.right} y={103} textAnchor="end" fill="#cbd5e1">Latest query</text>
                {latest && SERIES.map(({ key, color, dash }) => (
                    <g key={key} stroke={color}>
                        <path
                            d={queryLine.y(sample => duration(sample[key]))(samples) ?? undefined}
                            fill="none" strokeWidth="1.75" strokeLinejoin="round" strokeDasharray={dash}
                        />
                        <circle cx={time(latest.timestamp)} cy={duration(latest[key])} r={dash ? 4 : 2} fill={dash ? "none" : color} />
                    </g>
                ))}
            </svg>
        </section>
    );
}
