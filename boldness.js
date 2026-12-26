import { buzz, replay } from './motion.js';

export const LEVELS = ['Gentle', 'Easy', 'Playful', 'Flirty', 'Bold'];

export function bindSlider(input, onChange = () => {}) {
  input.addEventListener('input', () => {
    const level = LEVELS[input.value - 1];
    input.nextElementSibling.textContent = level;
    input.style.setProperty('--at', `${(input.value - 1) * 25}%`);
    replay(input.nextElementSibling, 'tick');
    buzz();
    input.setAttribute('aria-valuetext', level);
    onChange(input.value - 1);
  });
  input.setAttribute('aria-valuetext', LEVELS[input.value - 1]);
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
