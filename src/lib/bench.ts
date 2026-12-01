// Load -> first frame benchmarking, enabled with ?bench (or ?bench=cold to bypass the HTTP cache).
// Every export is a no-op when ?bench is absent. Spans are stored as User Timing measures
// ("bench:<name>"), so they also appear in the DevTools Performance panel.
import { create } from 'zustand';
import { invalidate } from '@react-three/fiber';
import { useGlobalStore } from '@/stores/GlobalStore';

const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
export const benchEnabled = params?.has('bench') ?? false;
export const forceCold = benchEnabled && params?.get('bench') === 'cold';
export const noBricks = params?.has('noBricks') ?? false;	// ?noBricks skips coarse volume generation

const PREFIX = 'bench:';
const RUN_TIMEOUT_MS = 120_000;
const STORAGE_KEY = 'bench:runs';
const MAX_RUNS = 50;
const SETUP_SPANS = ['store.', 'renderer.'];   // recorded before a run starts, attached to the next run

export type CacheLabel = 'COLD' | 'HTTP-CACHED' | 'HOT' | 'MIXED' | 'UNKNOWN';

export interface BenchSpan {
    name: string;
    start: number;      // ms relative to run start (negative = before the run, e.g. store open)
    duration: number;
}

export interface BenchRun {
    id: number;
    date: string;
    store: string;
    variable: string;
    label: CacheLabel;
    forcedCold: boolean;
    incomplete: boolean;
    firstFrame?: number;     // run start -> first volume frame submitted
    settled?: number;        // run start -> GPU finished the first frame with bricks/status cleared
    navToFirstFrame?: number;// page navigation -> first volume frame
    spans: BenchSpan[];
    counts: Record<string, number>;
    requests: { total: number; network: number; httpCache: number; unknown: number; bytes: number };
}

interface ActiveRun {
    id: number;
    t0: number;
    counts: Record<string, number>;
    firstFrame?: number;
    shown: boolean;     // frames before the new data is shown belong to the previous plot
    settling: boolean;
    timer: ReturnType<typeof setTimeout>;
    unsub: () => void;
}

const loadRuns = (): BenchRun[] => {
    if (!benchEnabled) return [];
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'); } catch { return []; }
};

export const useBenchStore = create<{ runs: BenchRun[]; running: boolean }>(() => ({
    runs: loadRuns(),
    running: false,
}));

let run: ActiveRun | null = null;
let nextId = (useBenchStore.getState().runs.at(-1)?.id ?? 0) + 1;

if (benchEnabled) {
    // Large volumes issue hundreds of chunk requests; the default buffer (250) would drop them
    performance.setResourceTimingBufferSize(100_000);
    (window as any).__bench = { runs: useBenchStore.getState().runs, last: useBenchStore.getState().runs.at(-1) };
}

// --- RECORDING --- //
export function measure(name: string, start: number, end = performance.now()) {
    if (!benchEnabled) return;
    performance.measure(PREFIX + name, { start, end });
}

// Times fn (sync or async) as a span. Returns fn's result untouched.
export function span<T>(name: string, fn: () => T): T {
    if (!benchEnabled) return fn();
    const start = performance.now();
    let result: T;
    try {
        result = fn();
    } catch (e) {
        measure(name, start);
        throw e;
    }
    if (result instanceof Promise) {
        return result.then(
            v => { measure(name, start); return v; },
            e => { measure(name, start); throw e; },
        ) as T;
    }
    measure(name, start);
    return result;
}

export function count(key: string, n = 1) {
    if (!run) return;
    run.counts[key] = (run.counts[key] ?? 0) + n;
}

// --- RUN LIFECYCLE --- //
export function startRun() {
    if (!benchEnabled) return;
    if (run) endRun(true);
    // Drop spans recorded between runs (e.g. settings changes), keeping one-off setup like store open
    const stale = performance.getEntriesByType('measure')
        .filter(e => e.name.startsWith(PREFIX) && !SETUP_SPANS.some(p => e.name.startsWith(PREFIX + p)));
    new Set(stale.map(e => e.name)).forEach(n => performance.clearMeasures(n));
    const id = nextId++;
    const unsub = useGlobalStore.subscribe((s, prev) => {
        // Coarse bricks finishing (or failing) may not change the material, so make sure a frame follows
        if (prev.status !== null && s.status === null) invalidate();
    });
    run = {
        id,
        t0: performance.now(),
        counts: {},
        shown: false,
        settling: false,
        timer: setTimeout(() => endRun(true), RUN_TIMEOUT_MS),
        unsub,
    };
    useBenchStore.setState({ running: true });
}

// Called when useDataFetcher shows the freshly built plot
export function markShown() {
    if (!run) return;
    run.shown = true;
    const now = performance.now();
    measure('show', now, now);
}

let drawStart = 0;
// Called from the volume mesh's onBeforeRender
export function frameStarting() {
    if (run) drawStart = performance.now();
}

// Called from the volume mesh's onAfterRender. The draw span covers node build, WGSL codegen,
// pipeline creation and lazy texture uploads for this mesh (CPU side; GPU completion is awaited below).
export function frameRendered(renderer: any) {
    if (!run?.shown) return;
    const r = run;
    const now = performance.now();
    measure('frame.draw', drawStart, now);
    if (r.firstFrame === undefined) {
        r.firstFrame = now;
        gpuDone(renderer).then(() => measure('frame.first.gpu', now));
    }
    if (!r.settling && useGlobalStore.getState().status === null) {
        r.settling = true;
        gpuDone(renderer).then(() => {
            if (run !== r) return;
            measure('frame.settled.gpu', now);
            endRun(false);
        });
    }
}

const gpuDone = (renderer: any): Promise<unknown> =>
    renderer?.backend?.device?.queue?.onSubmittedWorkDone?.() ?? Promise.resolve();

function collectSpans(t0: number): BenchSpan[] {
    const entries = performance.getEntriesByType('measure').filter(e => e.name.startsWith(PREFIX));
    const names = new Set(entries.map(e => e.name));
    names.forEach(n => performance.clearMeasures(n));
    return entries.map(e => ({
        name: e.name.slice(PREFIX.length),
        start: e.startTime - t0,
        duration: e.duration,
    }));
}

function collectRequests(): BenchRun['requests'] {
    const req = { total: 0, network: 0, httpCache: 0, unknown: 0, bytes: 0 };
    const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    performance.clearResourceTimings();
    for (const e of entries) {
        if (e.initiatorType !== 'fetch' && e.initiatorType !== 'xmlhttprequest') continue;
        if (e.name.includes('/_next/')) continue;
        req.total++;
        req.bytes += e.transferSize;
        // Cross-origin servers without Timing-Allow-Origin report all sizes as 0
        if (e.transferSize === 0 && e.decodedBodySize === 0) req.unknown++;
        // 0 bytes over the wire, or only headers (304 revalidation), means the HTTP cache served the body
        else if (e.transferSize === 0 || e.transferSize < e.encodedBodySize) req.httpCache++;
        else req.network++;
    }
    return req;
}

function classify(counts: Record<string, number>, req: BenchRun['requests']): CacheLabel {
    const hits = counts['chunks.lruHit'] ?? 0;
    const fetched = counts['chunks.fetched'] ?? 0;
    if (hits > 0 && fetched === 0) return 'HOT';
    if (hits > 0) return 'MIXED';
    if (req.network > 0 && req.httpCache > 0) return 'MIXED';
    if (req.network > 0) return 'COLD';
    if (req.httpCache > 0) return 'HTTP-CACHED';
    return 'UNKNOWN';
}

function endRun(incomplete: boolean) {
    if (!run) return;
    const r = run;
    run = null;
    clearTimeout(r.timer);
    r.unsub();
    const end = performance.now();
    const spans = collectSpans(r.t0);
    const settled = spans.find(s => s.name === 'frame.settled.gpu');
    const requests = collectRequests();
    const { initStore, variable } = useGlobalStore.getState();
    const result: BenchRun = {
        id: r.id,
        date: new Date().toISOString(),
        store: initStore,
        variable: variable ?? "",
        label: classify(r.counts, requests),
        forcedCold: forceCold,
        incomplete,
        firstFrame: r.firstFrame !== undefined ? r.firstFrame - r.t0 : undefined,
        settled: settled ? settled.start + settled.duration : incomplete ? undefined : end - r.t0,
        navToFirstFrame: r.firstFrame,
        spans,
        counts: r.counts,
        requests,
    };
    const runs = [...useBenchStore.getState().runs, result].slice(-MAX_RUNS);
    useBenchStore.setState({ runs, running: false });
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(runs)); } catch { /* quota / private mode */ }
    (window as any).__bench = { runs, last: result };
    window.dispatchEvent(new CustomEvent('bench:run', { detail: result }));
}

export function clearHistory() {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    useBenchStore.setState({ runs: [] });
    (window as any).__bench = { runs: [], last: undefined };
}

// --- RENDERER PROBE --- //
// Splits first-frame cost into shader/pipeline compile and texture upload
export function instrumentRenderer(renderer: any) {
    if (!benchEnabled) return;
    const backend = renderer?.backend;
    if (!backend) return;
    const wrap = (method: string, name: string, onCall?: (args: any[]) => void) => {
        const orig = backend[method];
        if (typeof orig !== 'function') return;
        backend[method] = function (...args: any[]) {
            onCall?.(args);
            return span(name, () => orig.apply(this, args));
        };
    };
    wrap('createProgram', 'gpu.compile.shader', () => count('gpu.shaders'));
    wrap('createRenderPipeline', 'gpu.compile.pipeline', () => count('gpu.pipelines'));
    wrap('updateTexture', 'gpu.upload', ([texture]) => {
        const data = texture?.image?.data;
        if (data?.byteLength) count('gpu.uploadBytes', data.byteLength);
    });
}
