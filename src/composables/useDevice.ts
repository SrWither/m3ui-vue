import { computed, ref, onMounted, onUnmounted, type Ref } from 'vue'
import { isHydrating } from './_hydration'
import { initialState } from './_ssrState'

const MOBILE_BREAKPOINT = 768

const isMobile = ref(typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT)
let listeners = 0

function update() {
  isMobile.value = window.innerWidth < MOBILE_BREAKPOINT
}

/**
 * `isMobile`: whether the window is narrower than 768px, kept up to date on resize. In the browser it's right from
 * the first render. Server-side rendering with `createM3UI({ initialState: { viewport } })` (the viewport cookie the
 * Nuxt module keeps) renders and hydrates with the size the server was given, then follows the window; without a
 * viewport the server renders the desktop markup (`false`).
 */
export function useDevice(): { isMobile: Readonly<Ref<boolean>> } {
  const server = typeof window === 'undefined'
  const hydrating = !server && isHydrating()
  const start = server || hydrating ? initialState()?.viewport : undefined
  const startMobile = start ? start.width < MOBILE_BREAKPOINT : false

  onMounted(() => {
    if (listeners === 0) {
      update()
      window.addEventListener('resize', update)
    }
    listeners++
  })

  onUnmounted(() => {
    listeners--
    if (listeners === 0) {
      window.removeEventListener('resize', update)
    }
  })

  if (server) return { isMobile: computed(() => startMobile) }
  if (hydrating) {
    // The server's answer until mounted, so the hydrated markup matches, then the window's
    const mounted = ref(false)
    onMounted(() => { mounted.value = true })
    return { isMobile: computed(() => (mounted.value ? isMobile.value : startMobile)) }
  }
  return { isMobile }
}
