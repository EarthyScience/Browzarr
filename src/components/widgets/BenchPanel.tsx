"use client";
// Results panel for ?bench. Mounted only when benchEnabled (see ClientRoot).
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { BenchRun, BenchSpan, CacheLabel, clearHistory, forceCold, useBenchStore } from '@/lib/bench';
import { useZarrStore } from '@/stores/ZarrStore';
import { useCacheStore } from '@/stores/CacheStore';

const LABEL_CLASS: Record<CacheLabel, string> = {
    'COLD': 'bg-sky-600',
    'HTTP-CACHED': 'bg-amber-600',
    'HOT': 'bg-rose-600',
    'MIXED': 'bg-violet-600',
    'UNKNOWN': 'bg-zinc-500',
};

const fmt = (ms?: number) => ms === undefined ? '—' : ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${ms.toFixed(1)}ms`;
const mb = (bytes = 0) => `${(bytes / 1048576).toFixed(1)}MB`;

interface Row { name: string; start: number; end: number; sum: number; n: number }

// Repeated spans (one per chunk, worker task, frame) collapse into one row: extent + summed time
function aggregate(spans: BenchSpan[]): Row[] {
    const rows = new Map<string, Row>();
    for (const s of spans) {
        const r = rows.get(s.name);
        const end = s.start + s.duration;
        if (r) {
            r.start = Math.min(r.start, s.start);
            r.end = Math.max(r.end, end);
            r.sum += s.duration;
            r.n++;
        } else {
            rows.set(s.name, { name: s.name, start: s.start, end, sum: s.duration, n: 1 });
        }
    }
    return [...rows.values()].sort((a, b) => a.start - b.start || b.end - a.end);
}

function Waterfall({ run }: { run: BenchRun }) {
    const rows = useMemo(() => aggregate(run.spans), [run]);
    const t0 = Math.min(0, ...rows.map(r => r.start));
    const t1 = Math.max(run.settled ?? 0, ...rows.map(r => r.end));
    const range = Math.max(t1 - t0, 1);
    return (
        <div className="space-y-px">
            {rows.map(r => (
                <div key={r.name} className="grid grid-cols-[9.5rem_1fr_4.5rem] items-center gap-2" title={
                    `${r.name}\nstart ${fmt(r.start)}  end ${fmt(r.end)}\nsum ${fmt(r.sum)} over ${r.n} call(s)`
                }>
                    <span className="truncate" style={{ paddingLeft: `${(r.name.split('.').length - 1) * 6}px` }}>
                        {r.name}{r.n > 1 && <span className="opacity-60"> ×{r.n}</span>}
                    </span>
                    <div className="relative h-2.5 rounded-sm bg-muted">
                        <div className="absolute inset-y-0 rounded-sm bg-primary/70" style={{
                            left: `${((r.start - t0) / range) * 100}%`,
                            width: `max(2px, ${((r.end - r.start) / range) * 100}%)`,
                        }} />
                    </div>
                    <span className="text-right tabular-nums">{fmt(r.n > 1 ? r.sum : r.end - r.start)}</span>
                </div>
            ))}
        </div>
    );
}

function Stat({ k, v }: { k: string; v: string | number }) {
    return <div><span className="opacity-60">{k} </span><span className="tabular-nums">{v}</span></div>;
}

export default function BenchPanel() {
    const { runs, running } = useBenchStore();
    const [open, setOpen] = useState(true);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const run = runs.find(r => r.id === selectedId) ?? runs.at(-1);

    const rerun = (clearLRU: boolean) => {
        if (clearLRU) useCacheStore.getState().clearCache();
        setSelectedId(null);
        useZarrStore.getState().ReFetch();
    };
    const copy = () => run && navigator.clipboard?.writeText(JSON.stringify(run, null, 2));

    return (
        <div className="fixed bottom-14 right-4 z-50 w-[420px] max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto
            rounded-lg border bg-background/95 p-3 font-mono text-[11px] leading-tight text-foreground shadow-lg backdrop-blur">
            <div className="mb-2 flex items-center gap-2">
                <button className="font-semibold text-xs cursor-pointer" onClick={() => setOpen(o => !o)}>
                    {open ? '▾' : '▸'} Bench
                </button>
                {run && (
                    <span className={`rounded px-1.5 py-0.5 text-white ${LABEL_CLASS[run.label]}`}>
                        {run.label}{run.forcedCold && ' (forced)'}
                    </span>
                )}
                {run?.incomplete && <span className="text-destructive">incomplete</span>}
                {running && <span className="animate-pulse opacity-70">measuring…</span>}
                {forceCold && !run && <span className="opacity-70">HTTP cache bypassed</span>}
                <span className="ml-auto opacity-60">{run ? `#${run.id}` : ''}</span>
            </div>
            {open && (
                <>
                    {!run && <div className="mb-2 opacity-70">Plot a variable to record a run.</div>}
                    {run && (
                        <>
                            <div className="mb-2 grid grid-cols-3 gap-2 text-xs">
                                <div><div className="opacity-60">→ first frame</div><div className="font-semibold">{fmt(run.firstFrame)}</div></div>
                                <div><div className="opacity-60">→ settled (GPU)</div><div className="font-semibold">{fmt(run.settled)}</div></div>
                                <div><div className="opacity-60">page → first frame</div><div className="font-semibold">{fmt(run.navToFirstFrame)}</div></div>
                            </div>
                            <div className="mb-2 truncate opacity-60" title={`${run.store} :: ${run.variable}`}>
                                {run.variable} · {run.store}
                            </div>
                            <Waterfall run={run} />
                            <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-0.5">
                                <Stat k="chunks" v={(run.counts['chunks.lruHit'] ?? 0) + (run.counts['chunks.fetched'] ?? 0)} />
                                <Stat k="LRU hits" v={run.counts['chunks.lruHit'] ?? 0} />
                                <Stat k="fetched" v={run.counts['chunks.fetched'] ?? 0} />
                                <Stat k="req net" v={run.requests.network} />
                                <Stat k="req cache" v={run.requests.httpCache} />
                                <Stat k="req ?" v={run.requests.unknown} />
                                <Stat k="wire" v={mb(run.requests.bytes)} />
                                <Stat k="decoded" v={mb(run.counts['chunks.decodedBytes'])} />
                                <Stat k="GPU upload" v={mb(run.counts['gpu.uploadBytes'])} />
                                <Stat k="pipelines" v={run.counts['gpu.pipelines'] ?? 0} />
                                <Stat k="shaders" v={run.counts['gpu.shaders'] ?? 0} />
                            </div>
                            {run.requests.unknown > 0 && (
                                <div className="mt-1 opacity-60">req ?: server sent no Timing-Allow-Origin, cache state unknown</div>
                            )}
                        </>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1">
                        <Button size="xs" variant="outline" onClick={() => rerun(false)}>Re-run (hot)</Button>
                        <Button size="xs" variant="outline" onClick={() => rerun(true)}>Clear LRU + re-run</Button>
                        <Button size="xs" variant="outline" onClick={copy} disabled={!run}>Copy JSON</Button>
                        <Button size="xs" variant="outline" onClick={clearHistory} disabled={!runs.length}>Clear history</Button>
                    </div>
                    {runs.length > 1 && (
                        <table className="mt-2 w-full text-left">
                            <thead className="opacity-60">
                                <tr><th>#</th><th>cache</th><th>first</th><th>settled</th><th>fetched</th><th>wire</th></tr>
                            </thead>
                            <tbody>
                                {[...runs].reverse().slice(0, 10).map(r => (
                                    <tr key={r.id} onClick={() => setSelectedId(r.id)}
                                        className={`cursor-pointer hover:bg-accent ${r.id === run?.id ? 'bg-accent' : ''}`}>
                                        <td>{r.id}</td>
                                        <td>{r.label}</td>
                                        <td className="tabular-nums">{fmt(r.firstFrame)}</td>
                                        <td className="tabular-nums">{fmt(r.settled)}</td>
                                        <td className="tabular-nums">{r.counts['chunks.fetched'] ?? 0}</td>
                                        <td className="tabular-nums">{mb(r.requests.bytes)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </>
            )}
        </div>
    );
}
