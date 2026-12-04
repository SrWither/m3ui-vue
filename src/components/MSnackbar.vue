<script setup lang="ts">
/**
 * Renders the toasts shown with `useToast()`. It's mounted for you the first time `useToast()` is called, so you
 * don't place it yourself; its position comes from `useToast().position`.
 */
import { computed } from "vue";
import { useToast } from "../composables/useToast";
import MIcon from "./MIcon.vue";
import MSpinner from "./MSpinner.vue";
import { useLocale } from '../composables/useLocale';

const props = defineProps<{
  /** Accessible label of each toast's close button. Defaults to the locale's "Close". */
  closeAriaLabel?: string
}>()

const locale = useLocale()

const { toasts, position, dismiss } = useToast();

const isTop = computed(() => position.value.startsWith("top"));

const containerClass = computed(() => {
  const base = "pointer-events-none fixed z-[300] flex flex-col";
  switch (position.value) {
    case "top-left":
      return `${base} top-4 left-4 items-start`;
    case "top-center":
      return `${base} top-4 left-1/2 -translate-x-1/2 items-center`;
    case "top-right":
      return `${base} top-4 right-4 items-end`;
    case "bottom-left":
      return `${base} bottom-4 left-4 items-start`;
    case "bottom-right":
      return `${base} bottom-4 right-4 items-end`;
    default:
      return `${base} bottom-4 left-1/2 -translate-x-1/2 items-center`;
  }
});

type VariantStyle = {
  container: string;
  icon: string;
  iconName: string;
  action: string;
  close: string;
  progress: string;
};

const variantStyles: Record<string, VariantStyle> = {
  info: {
    // secondary-container tokens are adaptive light/dark out of the box
    container:
      "bg-secondary-container text-on-secondary-container ring-1 ring-inset ring-on-secondary-container/8",
    icon: "text-on-secondary-container/70",
    iconName: "info",
    action: "text-on-secondary-container hover:bg-on-secondary-container/10",
    close: "text-on-secondary-container/60 hover:bg-on-secondary-container/10",
    progress: "bg-on-secondary-container/25",
  },
  success: {
    container:
      "bg-success-container text-on-success-container ring-1 ring-inset ring-on-success-container/8",
    icon: "text-success",
    iconName: "check_circle",
    action: "text-on-success-container hover:bg-on-success-container/10",
    close: "text-on-success-container/60 hover:bg-on-success-container/10",
    progress: "bg-on-success-container/25",
  },
  warning: {
    container:
      "bg-warning-container text-on-warning-container ring-1 ring-inset ring-on-warning-container/8",
    icon: "text-warning",
    iconName: "warning",
    action: "text-on-warning-container hover:bg-on-warning-container/10",
    close: "text-on-warning-container/60 hover:bg-on-warning-container/10",
    progress: "bg-on-warning-container/25",
  },
  error: {
    container:
      "bg-error-container text-on-error-container ring-1 ring-inset ring-on-error-container/8",
    icon: "text-error",
    iconName: "error",
    action: "text-on-error-container hover:bg-on-error-container/10",
    close: "text-on-error-container/60 hover:bg-on-error-container/10",
    progress: "bg-on-error-container/25",
  },
};

const getVariantStyle = (variant: string): VariantStyle =>
  variantStyles[variant] ?? variantStyles.info!;
</script>

<template>
  <div :class="containerClass">
    <TransitionGroup :name="isTop ? 'm3-toast-top' : 'm3-toast-bot'">
      <div v-for="t in toasts" :key="t.id" class="toast-row relative w-full min-w-64 max-w-xs">
        <Transition name="m3-badge">
          <span
            v-if="t.count >= 2"
            class="toast-count-badge absolute -top-1.5 -end-1.5 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-on-primary shadow-elevation-1"
          >
            <Transition name="m3-count" mode="out-in">
              <span :key="t.count">{{ t.count }}</span>
            </Transition>
          </span>
        </Transition>

        <div
          class="toast-inner pointer-events-auto relative flex min-h-12 items-center gap-3 overflow-hidden rounded px-4 py-4 shadow-elevation-3"
          :class="t.color ? 'text-white ring-1 ring-inset ring-white/10' : getVariantStyle(t.variant).container"
          :style="t.color ? { backgroundColor: t.color } : undefined"
        >
          <MSpinner v-if="t.loading" :size="24" class="shrink-0" />
          <MIcon
            v-else-if="t.icon !== null"
            :name="t.icon ?? getVariantStyle(t.variant).iconName"
            :size="24"
            class="shrink-0"
            :class="t.color ? '' : getVariantStyle(t.variant).icon"
          />

          <div v-if="t.description" class="min-w-0 flex-1">
            <p class="text-label-large leading-snug">{{ t.message }}</p>
            <p class="mt-0.5 text-body-small leading-snug opacity-80">{{ t.description }}</p>
          </div>
          <p v-else class="flex-1 text-body-medium leading-snug">{{ t.message }}</p>

          <div class="flex shrink-0 items-center gap-0.5">
            <button
              v-if="t.action"
              type="button"
              class="cursor-pointer rounded px-2 py-1 text-label-large font-semibold transition-colors"
              :class="t.color ? 'text-white/90 hover:bg-white/15' : getVariantStyle(t.variant).action"
              @click="
                () => {
                  t.action!.onClick();
                  dismiss(t.id);
                }
              "
            >
              {{ t.action.label }}
            </button>

            <button
              type="button"
              class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors"
              :class="t.color ? 'text-white/60 hover:bg-white/15' : getVariantStyle(t.variant).close"
              :aria-label="closeAriaLabel ?? locale.close"
              @click="dismiss(t.id)"
            >
              <MIcon name="close" :size="18" />
            </button>
          </div>

          <!-- Countdown progress bar -->
          <div
            v-if="t.duration > 0"
            class="absolute end-0 bottom-0 start-0 h-0.5 origin-left m3-rtl:origin-right"
            :class="t.color ? 'bg-white/30' : getVariantStyle(t.variant).progress"
            :style="{ animation: `m3-toast-progress ${t.duration}ms linear forwards` }"
          />
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
/*
  .toast-row is a grid container — animating grid-template-rows: 1fr → 0fr
  collapses height smoothly without position:absolute, so sibling toasts
  shift up gracefully instead of jumping.
*/
.toast-row {
  display: grid;
  grid-template-rows: 1fr;
  padding-bottom: 8px;
}
.toast-row > .toast-inner {
  min-height: 0; /* required for 0fr collapse */
}

/* ─── Bottom toasts ─────────────────────────────────────────────── */
.m3-toast-bot-enter-active {
  transition:
    grid-template-rows 220ms cubic-bezier(0.2, 0, 0, 1),
    padding-bottom 220ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-toast-bot-enter-active > .toast-inner {
  transition:
    opacity 180ms ease,
    transform 220ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-toast-bot-enter-from {
  grid-template-rows: 0fr;
  padding-bottom: 0;
}
.m3-toast-bot-enter-from > .toast-inner {
  opacity: 0;
  transform: translateY(20px) scale(0.94);
}

.m3-toast-bot-leave-active {
  transition:
    grid-template-rows 300ms cubic-bezier(0.2, 0, 0, 1),
    padding-bottom 300ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-toast-bot-leave-active > .toast-inner {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}
.m3-toast-bot-leave-to {
  grid-template-rows: 0fr;
  padding-bottom: 0;
}
.m3-toast-bot-leave-to > .toast-inner {
  opacity: 0;
  transform: scale(0.92);
}
.m3-toast-bot-leave-active > .toast-count-badge {
  transition: opacity 150ms ease, transform 150ms ease;
}
.m3-toast-bot-leave-to > .toast-count-badge {
  opacity: 0;
  transform: scale(0.5);
}

/* ─── Top toasts ────────────────────────────────────────────────── */
.m3-toast-top-enter-active {
  transition:
    grid-template-rows 220ms cubic-bezier(0.2, 0, 0, 1),
    padding-bottom 220ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-toast-top-enter-active > .toast-inner {
  transition:
    opacity 180ms ease,
    transform 220ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-toast-top-enter-from {
  grid-template-rows: 0fr;
  padding-bottom: 0;
}
.m3-toast-top-enter-from > .toast-inner {
  opacity: 0;
  transform: translateY(-20px) scale(0.94);
}

.m3-toast-top-leave-active {
  transition:
    grid-template-rows 300ms cubic-bezier(0.2, 0, 0, 1),
    padding-bottom 300ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-toast-top-leave-active > .toast-inner {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}
.m3-toast-top-leave-to {
  grid-template-rows: 0fr;
  padding-bottom: 0;
}
.m3-toast-top-leave-to > .toast-inner {
  opacity: 0;
  transform: scale(0.92);
}
.m3-toast-top-leave-active > .toast-count-badge {
  transition: opacity 150ms ease, transform 150ms ease;
}
.m3-toast-top-leave-to > .toast-count-badge {
  opacity: 0;
  transform: scale(0.5);
}

/* badge appear/disappear */
.m3-badge-enter-active { transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); }
.m3-badge-leave-active  { transition: opacity 0.15s ease, transform 0.15s ease; }
.m3-badge-enter-from, .m3-badge-leave-to { opacity: 0; transform: scale(0.5); }

/* count number bump when incrementing */
.m3-count-enter-active { transition: opacity 0.12s ease, transform 0.12s ease; }
.m3-count-leave-active  { transition: opacity 0.08s ease, transform 0.08s ease; }
.m3-count-enter-from    { opacity: 0; transform: scale(1.5) translateY(-3px); }
.m3-count-leave-to      { opacity: 0; transform: scale(0.6) translateY(2px); }

@keyframes m3-toast-progress {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}
</style>
