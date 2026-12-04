<script setup lang="ts">
/**
 * A linear progress indicator — determinate, indeterminate, or the M3 Expressive wavy variant. The wavy one
 * switches smoothly from indeterminate to a value: the moving lines run off the track, then the bar grows into it.
 */
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from "vue";

const props = withDefaults(
  defineProps<{
    /** Progress 0–100 (omit for indeterminate) */
    value?: number;
    /** Indeterminate animation — also implied by omitting value */
    indeterminate?: boolean;
    /** Bar color: an M3 role or any CSS color (`#fff` over a photo, say) */
    color?: "primary" | "secondary" | "tertiary" | "error" | (string & {});
    /** Track color: an M3 role or any CSS color. Default the role's container, or the bar color at 24% for a CSS color */
    trackColor?: string;
    /** Bar style */
    variant?: "linear" | "wavy";
    /** Label text above the bar */
    label?: string;
    /** Stroke width in px. Defaults to 4dp, matching the real M3 token for both variants. */
    thickness?: number;
  }>(),
  { color: "primary", variant: "linear" },
);

const isIndeterminate = computed(() => props.indeterminate || props.value === undefined);
const clampedValue    = computed(() => Math.min(100, Math.max(0, props.value ?? 0)));

const ROLES = ["primary", "secondary", "tertiary", "error"];
const roleOr = (c: string) => (ROLES.includes(c) || c.endsWith("-container") ? `var(--color-${c})` : c);
// Both colors go through custom properties on the root, read by the bar/track/wave below.
const colorVars = computed(() => {
  const bar = roleOr(props.color);
  const track = props.trackColor
    ? roleOr(props.trackColor)
    : ROLES.includes(props.color)
      ? `var(--color-${props.color}-container)`
      : `color-mix(in srgb, ${props.color} 24%, transparent)`;
  return { "--m3-progress-bar": bar, "--m3-progress-track": track };
});

// ── Wave geometry ─────────────────────────────────────────────────────────
const PERIOD     = 20;
const AMP        = 2.5;
const PERIODS    = 80;
const STEP       = 2;
const MARGIN_PX  = 4;   // gap between wave right-end and track start
const WAVE_START = 10;  // threshold % below which wave collapses to line

// thickness-derived (computed so they react to prop changes)
const effectiveThickness = computed(() => props.thickness ?? 4);
const waveMid  = computed(() => AMP + effectiveThickness.value / 2);
const waveViewH = computed(() => 2 * AMP + effectiveThickness.value);

const waveWidth = PERIOD * PERIODS; // 1600px — covers any container width

// ── Wavy indeterminate (LinearWavyProgressModifiers + ProgressIndicator.kt's keyframes) ──
// Two lines run along the track over a 1750ms cycle, their heads and tails on EmphasizedAccelerate keyframes;
// the track fills the rest, TrackActiveSpace (4dp) away from them. Once a value arrives, the lines on the
// track finish leaving it at up to 2.5x speed (lines that haven't entered are skipped), then the bar grows from
// the empty track into the value over ProgressAnimationSpec (500ms, linear).
const CYCLE = 1750;
const LINES = [
  { head: [0, 1000], tail: [250, 1000] },
  { head: [650, 850], tail: [900, 850] },
] as const;
const FIRST_LINE_EXIT = 250 + 1000;
const SECOND_LINE_ENTERS = 650;
const INDET_WAVELENGTH = 20;   // IndeterminateActiveWaveWavelength
const TRACK_GAP = 4;           // TrackActiveSpace
const HANDOFF_MAX_SPEED = 2.5;
const HANDOFF_RAMP = 150;
const HANDOFF_ACCEL = (HANDOFF_MAX_SPEED - 1) / HANDOFF_RAMP;
const HANDOFF_RAMP_DISTANCE = ((1 + HANDOFF_MAX_SPEED) / 2) * HANDOFF_RAMP;
const GROW_MS = 500;

// cubic-bezier(0.3, 0, 0.8, 0.15): EasingEmphasizedAccelerateCubicBezier
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(x1, x2, m) < x) lo = m; else hi = m; }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const emphasizedAccelerate = bezier(0.3, 0, 0.8, 0.15);
const keyframe = ([delay, dur]: readonly [number, number], t: number) =>
  t <= delay ? 0 : t >= delay + dur ? 1 : emphasizedAccelerate((t - delay) / dur);
// How far into the cycle the exit gets in `time` ms, ramping from 1x to 2.5x over 150ms
const handoffDistance = (time: number) =>
  time <= HANDOFF_RAMP
    ? time + (HANDOFF_ACCEL / 2) * time * time
    : HANDOFF_RAMP_DISTANCE + HANDOFF_MAX_SPEED * (time - HANDOFF_RAMP);

// ── rAF state (plain JS — no Vue refs to avoid 60fps reactive overhead) ───
//
// Architecture mirrors MCircleProgressBar:
//   • displayedValue  follows clampedValue with exponential smoothing (~300ms)
//   • appearanceF     animates 0↔1 at the WAVE_START threshold and at 100%
//   • animPhase       advances every frame to scroll the wave leftward
// clip-path and track.left are written via direct DOM setAttribute/style
// to avoid the CSS-transition vs rAF conflict.
let displayedValue = 0;
let appearanceF    = 0;
let animPhase      = 0;

// Wavy indeterminate state
type Mode = "determinate" | "indeterminate" | "leaving";
let mode: Mode = "determinate";
const showIndeterminate = ref(false); // flips once per mode change, never per frame
let cycleT = 0;
let drawSecond = true;
let leaveFrom = 0, leaveTo = 0, leaveTime = 0;
let growT0 = -1;
let indetPhase = 0;
let width = 0;

type Anim = { from: number; to: number; t0: number; dur: number };
const appearAnim: Anim = { from: 0, to: 0, t0: -1, dur: 500 };

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
function startAnim(a: Anim, from: number, to: number, now: number) {
  if (Math.abs(from - to) < 0.001) { a.t0 = -1; a.to = to; return; }
  a.from = from; a.to = to; a.t0 = now;
}
function tickAnim(a: Anim, now: number): number {
  if (a.t0 < 0) return a.to;
  const t = Math.min(1, (now - a.t0) / a.dur);
  const v = a.from + (a.to - a.from) * easeInOut(t);
  if (t >= 1) a.t0 = -1;
  return v;
}

// ── Template refs for direct DOM updates ─────────────────────────────────
const waveClipEl = ref<HTMLDivElement | null>(null);
const trackEl    = ref<HTMLDivElement | null>(null);
const stopDotEl  = ref<HTMLDivElement | null>(null);
const wavyRoot   = ref<HTMLDivElement | null>(null);
const indetActiveEl = ref<SVGPathElement | null>(null);
const indetTrackEl  = ref<SVGPathElement | null>(null);
const wavePath   = ref("");  // updated in tick → drives path's :d binding

// ── rAF tick ─────────────────────────────────────────────────────────────
let lastTime: number | null = null;
let rafId = 0;
const PHASE_PER_MS = (2 * Math.PI) / 800; // one full PERIOD scroll per 800ms
const VALUE_TAU    = 130;                  // exponential τ → ~300ms 90%-settle

function buildWavePath(factor: number, ph: number): string {
  const mid = waveMid.value;
  const pts: string[] = [];
  for (let x = 0; x <= waveWidth; x += STEP) {
    const y = mid - AMP * factor * Math.sin((x / PERIOD) * Math.PI * 2 + ph);
    pts.push(`${x === 0 ? "M" : "L"}${x},${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

function setMode(m: Mode) {
  mode = m;
  showIndeterminate.value = m !== "determinate";
}

function startIndeterminate() {
  setMode("indeterminate");
  cycleT = 0;
  drawSecond = true;
  growT0 = -1;
  if (!rafId) { lastTime = null; rafId = requestAnimationFrame(tick); }
}

function beginLeave() {
  drawSecond = drawSecond && cycleT > SECOND_LINE_ENTERS;
  leaveFrom = cycleT;
  leaveTo = drawSecond ? CYCLE : FIRST_LINE_EXIT;
  leaveTime = 0;
  if (leaveTo <= cycleT) startGrow();
  else setMode("leaving");
}

function startGrow() {
  setMode("determinate");
  displayedValue = 0;
  growT0 = performance.now();
  const v = clampedValue.value;
  appearanceF = (v > WAVE_START && v < 100) ? 1 : 0;
  appearAnim.to = appearanceF;
  appearAnim.t0 = -1;
}

// Line i's [tail, head] as fractions of the track at cycle time t
function lineAt(i: number, t: number): [number, number] {
  const l = LINES[i]!;
  return [keyframe(l.tail, t), keyframe(l.head, t)];
}

function wavySegment(x0: number, x1: number, mid: number, ph: number): string {
  let d = `M${x0.toFixed(2)},${(mid - AMP * Math.sin((x0 / INDET_WAVELENGTH) * Math.PI * 2 + ph)).toFixed(2)}`;
  for (let x = Math.ceil(x0 / STEP) * STEP; x < x1; x += STEP) {
    d += `L${x},${(mid - AMP * Math.sin((x / INDET_WAVELENGTH) * Math.PI * 2 + ph)).toFixed(2)}`;
  }
  return d + `L${x1.toFixed(2)},${(mid - AMP * Math.sin((x1 / INDET_WAVELENGTH) * Math.PI * 2 + ph)).toFixed(2)}`;
}

function drawIndeterminate() {
  const active = indetActiveEl.value, track = indetTrackEl.value;
  if (!active || !track) return;
  if (wavyRoot.value) width = wavyRoot.value.clientWidth || width;
  const th = effectiveThickness.value;
  const cap = th / 2;
  const span = Math.max(0, width - th);
  const mid = waveMid.value;
  const lines: [number, number][] = [];
  for (let i = 0; i < 2; i++) {
    if (i === 1 && !drawSecond) continue;
    const [tail, head] = lineAt(i, cycleT);
    if (head - tail > 0.0005) lines.push([cap + tail * span, cap + head * span]);
  }
  lines.sort((a, b) => a[0] - b[0]);
  active.setAttribute("d", lines.map(([a, b]) => wavySegment(a, b, mid, indetPhase)).join(" "));
  // The track: what the lines leave, TRACK_GAP from their round caps
  const clear = TRACK_GAP + th;
  let d = "";
  let from = cap;
  for (const [a, b] of [...lines, [width - cap + clear, width] as [number, number]]) {
    const to = a - clear;
    if (to - from > 0.01) d += `M${from.toFixed(2)},${mid}L${to.toFixed(2)},${mid}`;
    from = Math.max(from, b + clear);
  }
  track.setAttribute("d", d);
}

function tickIndeterminate(dt: number) {
  if (mode === "indeterminate") {
    if (!isIndeterminate.value) beginLeave();
    else {
      cycleT += dt;
      if (cycleT >= CYCLE) { cycleT %= CYCLE; drawSecond = true; }
    }
  } else if (mode === "leaving") {
    if (isIndeterminate.value) setMode("indeterminate");
    else {
      leaveTime += dt;
      cycleT = Math.min(leaveFrom + handoffDistance(leaveTime), leaveTo);
      if (cycleT >= leaveTo) { startGrow(); return; }
    }
  }
  // One wavelength per second (indeterminateWaveSpeed = the wavelength)
  indetPhase -= (dt / 1000) * Math.PI * 2;
  drawIndeterminate();
}

function tick(now: number) {
  const dt = lastTime !== null ? now - lastTime : 0;
  lastTime = now;

  if (mode !== "determinate") {
    tickIndeterminate(dt);
    rafId = requestAnimationFrame(tick);
    return;
  }

  // 1. Wave phase scrolls leftward
  animPhase -= dt * PHASE_PER_MS;

  // 2. Smooth displayed value (exponential interpolation); right after an indeterminate run it grows from 0
  let grow = 1;
  if (growT0 >= 0) {
    grow = Math.min(1, (now - growT0) / GROW_MS);
    displayedValue = clampedValue.value * grow;
    if (grow >= 1) growT0 = -1;
  } else if (dt > 0) {
    const k = 1 - Math.exp(-dt / VALUE_TAU);
    displayedValue += (clampedValue.value - displayedValue) * k;
  }
  if (stopDotEl.value) stopDotEl.value.style.scale = String(grow);

  // 3. Advance appearance animation
  appearanceF = tickAnim(appearAnim, now);

  // 4. Update DOM directly
  const margin = MARGIN_PX * appearanceF;
  const dv     = displayedValue;

  if (waveClipEl.value)
    waveClipEl.value.style.clipPath = `inset(0 ${(100 - dv).toFixed(3)}% 0 0)`;

  if (trackEl.value) {
    trackEl.value.style.left   = `calc(${dv.toFixed(3)}% + ${margin.toFixed(2)}px)`;
    trackEl.value.style.height = `${effectiveThickness.value}px`;
  }

  // 5. Rebuild wave path (drives :d via Vue ref)
  wavePath.value = buildWavePath(appearanceF, animPhase);

  rafId = requestAnimationFrame(tick);
}

// ── Watchers ─────────────────────────────────────────────────────────────
watch(clampedValue, (v, prev) => {
  if (props.variant !== "wavy" || isIndeterminate.value || mode !== "determinate") return;
  const now = performance.now();

  if      (prev <= WAVE_START && v > WAVE_START && v < 100) startAnim(appearAnim, appearanceF, 1, now);
  else if (prev > WAVE_START  && v <= WAVE_START)           startAnim(appearAnim, appearanceF, 0, now);
  else if (v === 100)                                       startAnim(appearAnim, appearanceF, 0, now);
  else if (prev === 100 && v > WAVE_START)                  startAnim(appearAnim, appearanceF, 1, now);
});

function initAndStart() {
  displayedValue = clampedValue.value;
  const v = clampedValue.value;
  appearanceF   = (v > WAVE_START && v < 100) ? 1 : 0;
  appearAnim.to = appearanceF;
  appearAnim.t0 = -1;

  // Set initial DOM values immediately to avoid a one-frame flash
  const margin = MARGIN_PX * appearanceF;
  if (waveClipEl.value)
    waveClipEl.value.style.clipPath = `inset(0 ${(100 - v).toFixed(3)}% 0 0)`;
  if (trackEl.value) {
    trackEl.value.style.left   = `calc(${v.toFixed(3)}% + ${margin.toFixed(2)}px)`;
    trackEl.value.style.height = `${effectiveThickness.value}px`;
  }
  wavePath.value = buildWavePath(appearanceF, animPhase);

  if (!rafId) rafId = requestAnimationFrame(tick);
}

function stopRaf() {
  cancelAnimationFrame(rafId);
  rafId = 0; lastTime = null;
  appearAnim.t0 = -1;
}

onMounted(() => {
  if (props.variant !== "wavy") return;
  if (isIndeterminate.value) startIndeterminate();
  else initAndStart();
});
onUnmounted(stopRaf);

watch(() => props.variant, async (v) => {
  stopRaf();
  setMode("determinate");
  if (v !== "wavy") return;
  await nextTick();
  if (isIndeterminate.value) startIndeterminate();
  else initAndStart();
});
// Into indeterminate: the cycle starts over. Out of it: the tick plays the handoff (beginLeave)
watch(isIndeterminate, async (v) => {
  if (props.variant !== "wavy") return;
  if (v && mode === "determinate") { await nextTick(); startIndeterminate(); }
});
</script>

<template>
  <div class="flex flex-col gap-1" :style="colorVars">
    <span v-if="label" class="text-label-small text-on-surface-variant">{{ label }}</span>

    <!-- ── Linear variant ────────────────────────────────────────────────── -->
    <div
      v-if="variant === 'linear'"
      class="relative w-full overflow-hidden rounded-full m3-rtl:-scale-x-100"
      :class="isIndeterminate ? 'bg-(--m3-progress-track)' : ''"
      :style="{ height: `${effectiveThickness}px` }"
      role="progressbar"
      :aria-valuenow="isIndeterminate ? undefined : clampedValue"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <!-- LinearProgressIndicatorTokens.TrackActiveSpace=4dp: the track starts
           a fixed gap after the active bar, not flush against it. -->
      <template v-if="!isIndeterminate">
        <div
          class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-in-out bg-(--m3-progress-bar)"
          :style="{ width: `${clampedValue}%` }"
        />
        <div
          class="absolute inset-y-0 right-0 rounded-full transition-[left] duration-300 ease-in-out bg-(--m3-progress-track)"
          :style="{ left: `calc(${clampedValue}% + 4px)` }"
        />
      </template>
      <div
        v-else
        class="absolute inset-y-0 w-2/5 rounded-full animate-[m3-progress-indeterminate_1.6s_ease-in-out_infinite] bg-(--m3-progress-bar)"
      />
    </div>

    <!-- ── Wavy variant ───────────────────────────────────────────────────── -->
    <div
      v-else
      ref="wavyRoot"
      class="relative w-full overflow-visible m3-rtl:-scale-x-100"
      :style="{ height: `${waveViewH}px` }"
      role="progressbar"
      :aria-valuenow="isIndeterminate ? undefined : clampedValue"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <!-- DETERMINATE — rAF drives clip-path, track.left, and wave path -->
      <template v-if="!showIndeterminate">
        <!-- Active wave, clipped to displayedValue% -->
        <div
          ref="waveClipEl"
          class="absolute inset-0 overflow-hidden"
          style="clip-path: inset(0 100% 0 0)"
        >
          <svg
            class="absolute top-0 left-0 h-full text-(--m3-progress-bar)"
            :width="waveWidth"
            :height="waveViewH"
            :viewBox="`0 0 ${waveWidth} ${waveViewH}`"
          >
            <path
              :d="wavePath"
              fill="none"
              stroke="currentColor"
              :stroke-width="effectiveThickness"
              stroke-linecap="round"
            />
          </svg>
        </div>

        <!-- Inactive track — rAF owns left and height; no Vue-managed left -->
        <div
          ref="trackEl"
          class="absolute right-0 bg-(--m3-progress-track)"
          style="border-radius: 9999px; top: 50%; transform: translateY(-50%);"
        />

        <!-- Stop dot at far right -->
        <div
          ref="stopDotEl"
          class="absolute rounded-full bg-(--m3-progress-bar)"
          :style="{
            right: '0',
            top: '50%',
            transform: 'translateY(-50%)',
            width: `${effectiveThickness}px`,
            height: `${effectiveThickness}px`,
          }"
        />
      </template>

      <!-- INDETERMINATE — two wavy lines along the track, drawn by the rAF tick -->
      <svg v-else class="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <path ref="indetTrackEl" fill="none" class="stroke-(--m3-progress-track)" :stroke-width="effectiveThickness" stroke-linecap="round" />
        <path ref="indetActiveEl" fill="none" class="stroke-(--m3-progress-bar)" :stroke-width="effectiveThickness" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </div>
  </div>
</template>

<style>
@keyframes m3-progress-indeterminate {
  0%   { left: -40%; }
  100% { left: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .animate-\[m3-progress-indeterminate_1\.6s_ease-in-out_infinite\] {
    animation: none !important;
  }
}
/* createM3UI({ reducedMotion: 'always' }) */
:root[data-m3-motion='reduce'] .animate-\[m3-progress-indeterminate_1\.6s_ease-in-out_infinite\] {
  animation: none !important;
}

</style>
