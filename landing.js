import { bindSlider } from './boldness.js';
import { replay } from './motion.js';

const EXAMPLES = [
  "Now I’m curious. What’s the secret?",
  "Best in the city? I’d love to hear how you know.",
  "Bold claim. I’m free Thursday to fact-check it.",
  "Dangerous thing to tell someone who’d cross the city for you and dumplings.",
  'Dinner at yours, then. Saturday, and I bring the wine.',
];
const line = document.querySelector('#demo-line');

bindSlider(document.querySelector('#demo-bold'), (level) => {
  line.textContent = EXAMPLES[level];
  replay(line, 'sung');
});
