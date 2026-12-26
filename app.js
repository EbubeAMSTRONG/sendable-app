import { TASKS, askGemini } from './ai.js';
import { bindSlider } from './boldness.js';
import { buzz, calm, replay } from './motion.js';

const $ = (selector, root = document) => root.querySelector(selector);

// GitHub Pages only serves files, so there the visitor's own key is the only way to reach an AI.
const hasServer = !location.hostname.endsWith('.github.io');

let geminiKey = '';
try {
  geminiKey = localStorage.getItem('gemini-key') ?? '';
} catch {} // Storage is blocked; a key then lasts until the page closes.

function showKey() {
  $('#key-open').textContent = geminiKey ? 'Using your Gemini key' : 'Use my Gemini key';
  $('#key-remove').hidden = !geminiKey;
  for (const name of document.querySelectorAll('[data-ai]')) name.textContent = geminiKey || !hasServer ? 'Google’s Gemini' : 'Anthropic’s Claude';
}
showKey();

const keyDialog = $('#key-dialog');
$('#key-open').addEventListener('click', () => {
  keyDialog.returnValue = '';
  keyDialog.showModal();
});
keyDialog.addEventListener('close', () => {
  const input = $('#key-input');
  if (keyDialog.returnValue === 'save') geminiKey = input.value.trim();
  if (keyDialog.returnValue === 'remove') geminiKey = '';
  input.value = '';
  showKey();
  try {
    if (geminiKey) localStorage.setItem('gemini-key', geminiKey);
    else localStorage.removeItem('gemini-key');
  } catch {}
});

async function post(path, body) {
  if (geminiKey) return TASKS[path].result(await askGemini(TASKS[path].request(body), geminiKey));
  if (!hasServer) {
    $('#key-open').click();
    throw new Error('Add your Gemini key first, then try again.');
  }
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Sendable couldn't connect. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something broke on our side. Try again.');
  return data;
}

function fail(view, message) {
  const error = $('.error', view);
  error.textContent = message;
  replay(error, 'nudge');
  buzz([20, 40, 20]);
  error.scrollIntoView({ block: 'nearest' });
}

// Runs one request for a view, with its loading and error states.
async function run(view, waiting, task) {
  const button = $('form > .button', view);
  const status = $('.status', view);
  const error = $('.error', view);
  if (button.disabled) return;
  button.disabled = true;
  error.textContent = '';
  status.textContent = waiting;
  status.classList.add('waiting');
  try {
    status.textContent = await task();
    status.scrollIntoView({ block: 'nearest' });
    offerInstall();
  } catch (e) {
    status.textContent = '';
    fail(view, e.message);
  } finally {
    status.classList.remove('waiting');
    button.disabled = false;
  }
}

// Shrinks the screenshot and drops its metadata before it leaves the phone.
async function toJpeg(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function lineItem({ text, why }) {
  const item = document.createElement('li');
  item.innerHTML = '<p class="lyric"><span class="fill"></span></p><p class="why"></p><button type="button" class="copy"><svg viewBox="0 0 16 16" aria-hidden="true"><path pathLength="1" d="M3 8.5l3.5 3.5L13 4.5"/></svg><span>Copy</span></button>';
  $('.fill', item).textContent = text;
  $('.why', item).textContent = why;
  const copy = $('.copy', item);
  const label = $('span', copy);
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      getSelection().selectAllChildren($('.fill', item));
      label.textContent = 'Selected';
      return;
    }
    for (const other of item.parentElement.children) {
      $('.fill', other).classList.toggle('sung', other === item);
      $('.copy', other).classList.toggle('taken', other === item);
      $('.copy span', other).textContent = other === item ? 'Copied' : 'Copy';
    }
    buzz(15);
  });
  return item;
}

for (const form of document.querySelectorAll('form[data-mode]')) {
  const view = form.closest('.view');
  const list = $('.lines', view);
  const button = $('form > .button', view);
  const file = $('input[type=file]', form);
  const text = form.elements.text;
  let image;
  let shown = [];

  const startOver = () => {
    shown = [];
    button.textContent = button.dataset.first;
  };
  text.addEventListener('input', startOver);

  file?.addEventListener('change', async () => {
    if (!file.files[0]) return;
    const error = $('.error', view);
    const preview = $('.preview', form);
    error.textContent = '';
    try {
      const url = await toJpeg(file.files[0]);
      image = url.split(',')[1];
      preview.src = url;
      preview.hidden = false;
      replay(preview, 'arrive');
      $('.file span', form).textContent = 'Change screenshot';
      startOver();
    } catch {
      fail(view, 'That file could not be opened. Use a PNG or JPG screenshot.');
    }
    file.value = '';
  });

  bindSlider(form.elements.boldness);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (form.dataset.mode === 'reply' && !image && !text.value.trim()) {
      fail(view, 'Add a screenshot or paste the chat first.');
      return;
    }
    run(view, form.dataset.mode === 'reply' ? 'Reading the chat' : 'Writing openers', async () => {
      const { problem, lines } = await post('api/lines', {
        mode: form.dataset.mode,
        image,
        text: text.value.trim(),
        boldness: Number(form.elements.boldness.value),
        avoid: shown.slice(-30),
      });
      if (problem) throw new Error(problem);
      shown.push(...lines.map((l) => l.text));
      list.replaceChildren(...lines.map(lineItem));
      view.classList.add('has-lines');
      button.textContent = button.dataset.more;
      return lines.some((l) => /\[.+?\]/.test(l.text)) ? 'Pick one and fill in the [blanks] before you send it' : 'Pick one and make it yours';
    });
  });
}

const advice = $('#advice');
const chatForm = $('#chat-form');
const question = chatForm.elements.text;
const messages = [];

function addMessage(role, content) {
  messages.push({ role, content });
  const item = document.createElement('li');
  item.className = role;
  item.innerHTML = '<span class="who"></span><p><span></span></p>';
  $('.who', item).textContent = role === 'user' ? 'You' : 'Sendable';
  $('p span', item).textContent = content;
  $('p span', item).className = role === 'user' ? 'fill sung' : '';
  $('.log', advice).append(item);
  return item;
}

function ask(content) {
  if (!content || $('.button', chatForm).disabled) return;
  const item = addMessage('user', content);
  question.value = '';
  $('.starters', advice).hidden = true;
  run(advice, 'Thinking it over', async () => {
    try {
      // An odd count keeps the first and last message the user's.
      const { reply } = await post('api/chat', { messages: messages.slice(-39) });
      addMessage('assistant', reply);
      return '';
    } catch (error) {
      messages.pop();
      item.remove();
      question.value ||= content;
      $('.starters', advice).hidden = messages.length > 0;
      throw error;
    }
  });
}
chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  ask(question.value.trim());
});
question.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});
$('.starters', advice).addEventListener('click', (event) => {
  if (event.target.matches('button')) ask(event.target.textContent);
});

const coach = $('#coach');
const coachForm = $('#coach-form');

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem('notes')) ?? [];
  } catch {
    return [];
  }
}

function noteItem(note) {
  const item = document.createElement('article');
  item.className = 'note';
  item.innerHTML = '<h2></h2><button type="button" class="copy">Delete</button><dl></dl>';
  const date = new Date(note.at).toLocaleDateString(undefined, { dateStyle: 'medium' });
  $('h2', item).textContent = note.title ? `${note.title}, ${date}` : date;
  for (const [key, label] of [['next', 'Work on next'], ['feedback', 'Coach'], ['pattern', 'Pattern'], ['well', 'You: what went well'], ['improve', 'You: what could improve'], ['said', 'You: what was said']]) {
    if (!note[key]) continue;
    const term = document.createElement('dt');
    const text = document.createElement('dd');
    term.textContent = label;
    text.textContent = note[key];
    if (key === 'next') text.className = 'lyric';
    $('dl', item).append(term, text);
  }
  $('button', item).addEventListener('click', () => {
    if (!confirm('Delete this note? It can\u2019t be undone.')) return;
    localStorage.setItem('notes', JSON.stringify(loadNotes().filter((n) => n.at !== note.at)));
    showNotes();
    $('.status', coach).textContent = 'Note deleted';
  });
  return item;
}

function showNotes(notes = loadNotes()) {
  const [latest, ...past] = notes.toReversed().map(noteItem);
  $('.latest', coach).replaceChildren(...(latest ? [latest] : []));
  $('.past > div', coach).replaceChildren(...past);
  $('.past', coach).hidden = past.length === 0;
  coach.classList.toggle('has-lines', notes.length > 0);
}

coachForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const note = { at: new Date().toISOString() };
  for (const key of ['title', 'well', 'improve', 'said']) note[key] = coachForm.elements[key].value.trim();
  if (!note.well && !note.improve && !note.said) {
    fail(coach, 'Write what went well or what could improve first.');
    return;
  }
  run(coach, 'Reading your notes', async () => {
    Object.assign(note, await post('api/coach', { notes: [...loadNotes().slice(-9), note] }));
    const notes = [...loadNotes(), note];
    showNotes(notes);
    $('.note', coach).classList.add('arrive');
    try {
      localStorage.setItem('notes', JSON.stringify(notes));
    } catch {
      throw new Error('This note couldn\u2019t be saved in your browser. Copy anything you want to keep.');
    }
    coachForm.reset();
    return 'Note saved';
  });
});
showNotes();

// Browsers that can install say so with this event; an iPhone only installs from its Share menu.
let installEvent;
const iPhone = 'standalone' in navigator && !navigator.standalone;
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installEvent = event;
});
addEventListener('appinstalled', () => { $('#install').hidden = true; });

// Asked only after Sendable has been useful once, and never again after "Not now".
function offerInstall() {
  let declined = false;
  try {
    declined = localStorage.getItem('install-declined') !== null;
  } catch {}
  if (declined || (!installEvent && !iPhone)) return;
  if (!installEvent) {
    $('#install p').textContent = 'To install Sendable, tap Share, then Add to Home Screen.';
    $('#install-yes').hidden = true;
  }
  $('#install').hidden = false;
}
$('#install-yes').addEventListener('click', () => {
  $('#install').hidden = true;
  installEvent.prompt();
  installEvent = undefined; // each event can only ask once
});
$('#install-no').addEventListener('click', () => {
  $('#install').hidden = true;
  try {
    localStorage.setItem('install-declined', '1');
  } catch {}
});

function showConnection() {
  $('#offline').textContent = navigator.onLine ? '' : 'You\u2019re offline. Your coach notes are still here, but new replies need a connection.';
}
addEventListener('online', showConnection);
addEventListener('offline', showConnection);
showConnection();

const tabs = [...document.querySelectorAll('.tabs a')];
const currentTab = () => tabs.findIndex((tab) => tab.hasAttribute('aria-current'));

function show() {
  const id = ['openers', 'coach', 'advice'].find((v) => location.hash === `#${v}`) ?? 'reply';
  for (const view of document.querySelectorAll('.view')) view.hidden = view.id !== id;
  for (const tab of tabs) {
    if (tab.hash === `#${id}`) {
      tab.setAttribute('aria-current', 'page');
      document.title = `${tab.textContent} | Sendable`;
    } else tab.removeAttribute('aria-current');
  }
  scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', () => {
  if (!document.startViewTransition || calm.matches) return show();
  const from = currentTab();
  document.startViewTransition(() => {
    show();
    document.documentElement.dataset.go = currentTab() < from ? 'back' : 'on';
  });
});
show();
