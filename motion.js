export const calm = matchMedia('(prefers-reduced-motion: reduce)');

// A short tap you can feel, on phones that support it.
export function buzz(pattern = 8) {
  if (!calm.matches) navigator.vibrate?.(pattern);
}

// Runs a CSS animation class from its start, even if it is already on.
export function replay(element, name) {
  element.classList.remove(name);
  element.getBoundingClientRect();
  element.classList.add(name);
}
