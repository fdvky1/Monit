<script setup lang="ts">
const props = defineProps<{ points: { t: number, latency: number | null, status: number }[], bucketMs: number, from: number, to: number }>()

const W = 800
const H = 200
const PAD = { l: 44, r: 8, t: 10, b: 22 }
const hover = ref<number | null>(null)
const svg = ref<SVGSVGElement>()

const maxY = computed(() => {
  const m = Math.max(0, ...props.points.map(p => p.latency ?? 0))
  const step = m > 1000 ? 500 : m > 200 ? 100 : 50
  return Math.max(step, Math.ceil((m * 1.1) / step) * step)
})
const x = (t: number) => PAD.l + ((t - props.from) / (props.to - props.from)) * (W - PAD.l - PAD.r)
const y = (v: number) => PAD.t + (1 - v / maxY.value) * (H - PAD.t - PAD.b)

// split the line where data is missing so gaps are visible
const segments = computed(() => {
  const out: string[] = []
  let cur: string[] = []
  let prev: number | null = null
  for (const p of props.points) {
    if (p.latency == null || (prev !== null && p.t - prev > props.bucketMs * 2.5)) {
      if (cur.length) out.push(cur.join(' '))
      cur = []
    }
    if (p.latency != null) cur.push(`${cur.length ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.latency).toFixed(1)}`)
    prev = p.t
  }
  if (cur.length) out.push(cur.join(' '))
  return out
})
const downs = computed(() => props.points.filter(p => p.status === 0))
const ticksY = computed(() => [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(maxY.value * f)))
const ticksX = computed(() => Array.from({ length: 5 }, (_, i) => props.from + ((props.to - props.from) * i) / 4))
const fmtTick = (t: number) => fmtDate(t, props.to - props.from > 86_400_000 * 1.5 ? { month: 'short', day: 'numeric' } : { hour: '2-digit', minute: '2-digit' })

function onMove(e: MouseEvent) {
  if (!svg.value || !props.points.length) return
  const r = svg.value.getBoundingClientRect()
  const t = props.from + (((e.clientX - r.left) / r.width) * W - PAD.l) / (W - PAD.l - PAD.r) * (props.to - props.from)
  let best = 0
  props.points.forEach((p, i) => (Math.abs(p.t - t) < Math.abs(props.points[best]!.t - t) ? (best = i) : 0))
  hover.value = best
}
const summary = computed(() => {
  const v = props.points.map(p => p.latency).filter((x): x is number => x != null)
  if (!v.length) return 'Response time chart: no data in this range'
  return `Response time chart: average ${Math.round(v.reduce((a, b) => a + b, 0) / v.length)} ms, highest ${Math.round(Math.max(...v))} ms, ${downs.value.length} interval(s) with failures`
})
const hp = computed(() => (hover.value == null ? null : props.points[hover.value]))
</script>

<template>
  <div class="relative">
    <svg ref="svg" role="img" :aria-label="summary" :viewBox="`0 0 ${W} ${H}`" class="h-52 w-full" preserveAspectRatio="none" @mousemove="onMove" @mouseleave="hover = null">
      <g class="text-zinc-200 dark:text-zinc-800">
        <line v-for="v in ticksY" :key="v" :x1="PAD.l" :x2="W - PAD.r" :y1="y(v)" :y2="y(v)" stroke="currentColor" />
      </g>
      <g class="fill-[var(--muted)] text-[10px]">
        <text v-for="v in ticksY" :key="v" :x="PAD.l - 6" :y="y(v) + 3" text-anchor="end">{{ v }}</text>
        <text v-for="(t, i) in ticksX" :key="t" :x="x(t)" :y="H - 6" :text-anchor="i === 0 ? 'start' : i === ticksX.length - 1 ? 'end' : 'middle'">{{ fmtTick(t) }}</text>
      </g>
      <rect v-for="p in downs" :key="p.t" :x="x(p.t)" :y="PAD.t" :width="Math.max(2, x(p.t + bucketMs) - x(p.t))" :height="H - PAD.t - PAD.b" class="fill-red-500/15" />
      <path v-for="(d, i) in segments" :key="i" :d="d" fill="none" stroke="var(--up)" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
      <line v-if="hp" :x1="x(hp.t)" :x2="x(hp.t)" :y1="PAD.t" :y2="H - PAD.b" class="stroke-zinc-400" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" />
    </svg>
    <div v-if="!points.length" class="absolute inset-0 flex items-center justify-center text-sm text-muted">No data in this range yet</div>
    <div v-if="hp" class="pointer-events-none absolute top-2 right-2 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs shadow dark:border-zinc-700 dark:bg-zinc-900">
      <div class="font-medium">{{ fmtMs(hp.latency) }}</div>
      <div class="text-muted">{{ fmtDate(hp.t) }} · {{ STATUS_LABEL[hp.status] }}</div>
    </div>
  </div>
</template>
