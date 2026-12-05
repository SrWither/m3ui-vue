// M3's minimum touch target (minimumInteractiveComponentSize, 48dp) as Tailwind classes: on a touch screen
// (pointer: coarse) an invisible ::after box centered on the element, at least 48px each way, that takes the tap
// for it. Not with a mouse, where it would only widen the hover and overlap neighbors. The element must be
// positioned and must not clip (no overflow-hidden on it or a parent between it and the box): MButton and
// MIconButton write the same classes inline.
export const TOUCH_TARGET =
  "pointer-coarse:after:content-[''] pointer-coarse:after:absolute pointer-coarse:after:left-1/2 pointer-coarse:after:top-1/2 " +
  'pointer-coarse:after:-translate-x-1/2 pointer-coarse:after:-translate-y-1/2 pointer-coarse:after:size-full ' +
  'pointer-coarse:after:min-h-12 pointer-coarse:after:min-w-12'
