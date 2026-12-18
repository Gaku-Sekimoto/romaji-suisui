'use strict';

const lessons = [
  ['あ', 'a'], ['い', 'i'], ['う', 'u'], ['え', 'e'], ['お', 'o'],
  ['か', 'ka'], ['き', 'ki'], ['く', 'ku'], ['け', 'ke'], ['こ', 'ko'],
  ['さ', 'sa'], ['し', 'shi'], ['す', 'su'], ['せ', 'se'], ['そ', 'so'],
  ['た', 'ta'], ['ち', 'chi'], ['つ', 'tsu'], ['て', 'te'], ['と', 'to'],
  ['な', 'na'], ['に', 'ni'], ['ぬ', 'nu'], ['ね', 'ne'], ['の', 'no'],
  ['は', 'ha'], ['ひ', 'hi'], ['ふ', 'fu'], ['へ', 'he'], ['ほ', 'ho'],
  ['ま', 'ma'], ['み', 'mi'], ['む', 'mu'], ['め', 'me'], ['も', 'mo'],
  ['や', 'ya'], ['ゆ', 'yu'], ['よ', 'yo'],
  ['ら', 'ra'], ['り', 'ri'], ['る', 'ru'], ['れ', 're'], ['ろ', 'ro'],
  ['わ', 'wa'], ['を', 'o'], ['ん', 'n'],
];

// Each stroke has its own starting badge, positioned beside the writing line.
const glyphs = {
  a: [['M72 62 C61 48 37 51 34 72 C29 95 56 105 72 87', 79, 48], ['M73 54 L73 96', 88, 60]],
  c: [['M73 61 C57 47 34 54 33 75 C32 95 57 105 73 89', 80, 47]],
  e: [['M34 74 L74 74 C75 47 37 46 33 73 C29 98 56 104 73 91', 19, 69]],
  f: [['M69 33 C54 26 46 32 46 47 L46 96', 80, 22], ['M33 56 L65 56', 20, 49]],
  h: [['M34 32 L34 96', 23, 21], ['M34 70 C43 51 73 47 73 71 L73 96', 22, 65]],
  i: [['M54 55 L54 96', 39, 51], ['M54 37 L54 39', 40, 28]],
  k: [['M34 32 L34 96', 21, 20], ['M72 54 L34 78 L75 96', 84, 44]],
  m: [['M24 55 L24 96', 13, 44], ['M24 69 C30 51 53 48 53 70 L53 96', 37, 66], ['M53 69 C61 51 84 48 84 70 L84 96', 65, 66]],
  n: [['M34 55 L34 96', 22, 43], ['M34 70 C43 51 73 47 73 71 L73 96', 47, 64]],
  o: [['M72 61 C57 46 33 55 33 75 C33 102 74 104 75 77 C75 70 75 66 72 61', 83, 46]],
  r: [['M38 55 L38 96', 26, 45], ['M38 72 C44 56 56 51 69 56', 50, 65]],
  s: [['M72 60 C60 50 35 52 35 64 C35 78 73 71 73 86 C73 99 48 102 34 91', 83, 48]],
  t: [['M54 34 L54 83 Q54 100 69 94', 42, 22], ['M36 55 L70 55', 23, 44]],
  u: [['M34 54 L34 79 C34 101 61 102 73 81', 22, 43], ['M73 54 L73 96', 85, 43]],
  w: [['M20 54 L35 96 L54 64 L73 96 L88 54', 12, 42]],
  y: [['M29 54 L53 92', 18, 43], ['M77 54 L46 116', 88, 43]],
};

const colors = ['#a8402e', '#24755d', '#246c9d'];
const guideColors = ['#f5aaa0', '#91ceba', '#9dcbe7'];
const nextHint = 'いろの ついた せんを なぞってね';
const storageKey = 'romaji-suisui-progress';
const width = 108;
const height = 128;
const $ = (id) => document.getElementById(id);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const completed = loadProgress();
const geometry = new Map();
const kanaButtons = [];
let lessonIndex = 0;
let currentLetter = 0;
let letters = [];
let drawing = null;
let muted = false;
let celebrating = false;
let nextTimer = 0;
let replayFrame = 0;
let confettiTimer = 0;
let audio = null;

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) return new Set(saved.filter((kana) => lessons.some(([key]) => key === kana)));
  } catch {}
  return new Set();
}

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...completed]));
  } catch {}
}

function getStrokes(char) {
  if (geometry.has(char)) return geometry.get(char);
  const strokes = glyphs[char].map(([pathData, badgeX, badgeY]) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    const length = path.getTotalLength();
    const steps = Math.max(1, Math.ceil(length / 5));
    const points = Array.from({ length: steps + 1 }, (_, i) => path.getPointAtLength(length * i / steps));
    const start = points[0];
    const ahead = path.getPointAtLength(Math.min(length, 8));
    const angle = Math.atan2(ahead.y - start.y, ahead.x - start.x);
    return { shape: new Path2D(pathData), path, points, length, badgeX, badgeY, angle };
  });
  geometry.set(char, strokes);
  return strokes;
}

function init() {
  lessons.forEach(([kana], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'kana-button';
    button.textContent = kana;
    button.addEventListener('click', () => selectLesson(index));
    $('kana-list').append(button);
    kanaButtons.push(button);
  });
  $('previous').onclick = () => selectLesson(lessonIndex - 1);
  $('next').onclick = () => selectLesson(lessonIndex + 1);
  $('clear').onclick = () => selectLesson(lessonIndex);
  $('check').onclick = checkAnswer;
  $('replay').onclick = replay;
  $('reset-progress').onclick = () => $('reset-dialog').showModal();
  $('confirm-reset').onclick = resetProgress;
  $('sound').onclick = () => {
    muted = !muted;
    $('sound').setAttribute('aria-pressed', String(!muted));
  };
  if ('ResizeObserver' in window) {
    new ResizeObserver(redraw).observe($('board'));
  } else {
    window.addEventListener('resize', redraw);
  }
  selectLesson(0);
}

function updateChooser() {
  $('progress').textContent = `${completed.size} / ${lessons.length} できた`;
  kanaButtons.forEach((button, index) => {
    const done = completed.has(lessons[index][0]);
    button.classList.toggle('done', done);
    button.setAttribute('aria-pressed', String(index === lessonIndex));
    button.setAttribute('aria-label', done ? `${lessons[index][0]}、れんしゅうずみ` : lessons[index][0]);
  });
}

function resetProgress() {
  completed.clear();
  saveProgress();
  $('reset-dialog').close();
  selectLesson(0);
  $('hint').textContent = 'きろくを リセットしたよ。あ から はじめよう';
}

function selectLesson(index) {
  if (!lessons[index]) return;
  clearTimeout(nextTimer);
  stopReplay();
  drawing = null;
  celebrating = false;
  lessonIndex = index;
  currentLetter = 0;
  const [kana, roman] = lessons[index];
  $('kana').textContent = kana;
  $('previous').disabled = index === 0;
  $('next').disabled = index === lessons.length - 1;
  $('success').hidden = true;
  $('hint').textContent = nextHint;
  $('board').replaceChildren();
  $('board').setAttribute('aria-label', `なぞる ローマ字 ${roman.split('').join('、')}`);
  letters = [...roman].map((char, position) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'letter';
    canvas.setAttribute('aria-label', `${position + 1}もじめ ${char}`);
    canvas.textContent = char;
    canvas.addEventListener('pointerdown', (event) => beginDrawing(event, position));
    canvas.addEventListener('pointermove', moveDrawing);
    canvas.addEventListener('pointerup', finishDrawing);
    canvas.addEventListener('pointercancel', cancelDrawing);
    canvas.addEventListener('lostpointercapture', cancelDrawing);
    $('board').append(canvas);
    return { canvas, strokes: getStrokes(char), traces: [] };
  });
  updateChooser();
  redraw();
}

function drawLine(ctx, points) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
  if (points.length === 1) ctx.lineTo(points[0].x + 0.1, points[0].y);
  ctx.stroke();
}

function paint(letter, index, replayPoint) {
  const { canvas, strokes, traces } = letter;
  canvas.classList.toggle('current', index === currentLetter);
  canvas.classList.toggle('done', traces.length === strokes.length);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const pixelWidth = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = '#eadbd1';
  for (const y of [31, 54, 96, 116]) drawLine(ctx, [{ x: 6, y }, { x: 102, y }]);

  strokes.forEach(({ shape }, i) => {
    ctx.strokeStyle = guideColors[i];
    ctx.lineWidth = 7;
    ctx.stroke(shape);
  });
  ctx.strokeStyle = '#b6471f';
  ctx.lineWidth = 3.7;
  traces.forEach((points) => drawLine(ctx, points));
  if (drawing?.position === index) drawLine(ctx, drawing.points);
  strokes.forEach((stroke, i) => drawBadge(ctx, stroke, i));
  if (replayPoint) {
    ctx.beginPath();
    ctx.arc(replayPoint.x, replayPoint.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#8e391c';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'white';
    ctx.stroke();
  }
}

function drawBadge(ctx, { badgeX, badgeY, angle }, index) {
  ctx.save();
  ctx.translate(badgeX, badgeY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(12, -3);
  ctx.lineTo(15, 0);
  ctx.lineTo(12, 3);
  ctx.strokeStyle = '#fffefa';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = colors[index];
  ctx.lineWidth = 1.9;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = colors[index];
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(index + 1, badgeX, badgeY + 0.4);
}

function redraw() {
  letters.forEach((letter, index) => paint(letter, index));
}

function positionOf(event) {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - canvas.clientLeft) / canvas.clientWidth * width,
    y: (event.clientY - rect.top - canvas.clientTop) / canvas.clientHeight * height,
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function beginDrawing(event, position) {
  if (drawing || celebrating || event.button !== 0) return;
  const letter = letters[position];
  if (position !== currentLetter) {
    if (currentLetter < letters.length) $('hint').textContent = 'ひだりから じゅんに なぞろう';
    return;
  }
  event.preventDefault();
  const stroke = letter.strokes[letter.traces.length];
  const point = positionOf(event);
  if (distance(point, stroke.points[0]) > 17) {
    $('hint').textContent = `${letter.traces.length + 1}ばんの やじるしの ちかくから はじめよう`;
    return;
  }
  stopReplay();
  $('hint').textContent = nextHint;
  drawing = { pointer: event.pointerId, position, stroke, points: [point], next: 1, travel: 0 };
  letter.canvas.setPointerCapture(event.pointerId);
  redraw();
}

function recordPoint(point) {
  const last = drawing.points.at(-1);
  const length = distance(point, last);
  if (length < 0.25) return;
  drawing.points.push(point);
  drawing.travel += length;
  const checks = Math.ceil(length / 4);
  const guide = drawing.stroke.points;
  for (let i = 1; i <= checks; i++) {
    const part = i / checks;
    const sample = { x: last.x + (point.x - last.x) * part, y: last.y + (point.y - last.y) * part };
    while (drawing.next < guide.length && distance(sample, guide[drawing.next]) <= 12) drawing.next++;
  }
}

function moveDrawing(event) {
  if (drawing?.pointer !== event.pointerId) return;
  event.preventDefault();
  recordPoint(positionOf(event));
  paint(letters[drawing.position], drawing.position);
}

function finishDrawing(event) {
  if (drawing?.pointer !== event.pointerId) return;
  const end = positionOf(event);
  recordPoint(end);
  const { position, stroke, points, next, travel } = drawing;
  const letter = letters[position];
  drawing = null;
  const valid = stroke.length <= 4 || (
    next === stroke.points.length &&
    distance(end, stroke.points.at(-1)) <= 15 &&
    travel >= stroke.length * 0.63
  );
  if (valid) {
    letter.traces.push(points);
    if (letter.traces.length === letter.strokes.length) currentLetter++;
    $('hint').textContent = currentLetter === letters.length ? 'ぜんぶ なぞれたね。「できた！」を おそう' : nextHint;
  } else {
    $('hint').textContent = 'もういちど、やじるしの ほうへ せんを なぞってみよう';
  }
  redraw();
}

function cancelDrawing(event) {
  if (drawing?.pointer !== event.pointerId) return;
  drawing = null;
  redraw();
}

function stopReplay() {
  cancelAnimationFrame(replayFrame);
  replayFrame = 0;
}

function replay() {
  if (drawing || celebrating) return;
  stopReplay();
  redraw();
  $('hint').textContent = 'ひだりから、1ばん、2ばんの じゅんで なぞろう';
  if (reduceMotion.matches) return;
  let start = performance.now();
  const sequence = letters.flatMap((letter, index) => letter.strokes.map((stroke) => ({ stroke, index })));
  let step = 0;
  function frame(time) {
    const { stroke, index } = sequence[step];
    const duration = Math.max(330, Math.min(1100, stroke.length * 10));
    const part = Math.max(0, Math.min(1, (time - start) / duration));
    paint(letters[index], index, stroke.path.getPointAtLength(stroke.length * part));
    if (part === 1) {
      step++;
      start = time + 90;
      paint(letters[index], index);
    }
    if (step < sequence.length) replayFrame = requestAnimationFrame(frame);
  }
  replayFrame = requestAnimationFrame(frame);
}

function checkAnswer() {
  if (celebrating) return;
  if (currentLetter !== letters.length) {
    $('hint').textContent = 'もうすこし！ ぜんぶの せんを なぞってね';
    return;
  }
  stopReplay();
  redraw();
  celebrating = true;
  completed.add(lessons[lessonIndex][0]);
  saveProgress();
  updateChooser();
  $('success').hidden = false;
  $('hint').textContent = 'すごい！ きれいに かけたね';
  celebrate();
  if (lessonIndex + 1 < lessons.length) {
    nextTimer = setTimeout(() => selectLesson(lessonIndex + 1), 1650);
  }
}

function celebrate() {
  if (!muted) playSound();
  if (reduceMotion.matches) return;
  const host = $('confetti');
  host.replaceChildren();
  clearTimeout(confettiTimer);
  for (let i = 0; i < 24; i++) {
    const piece = document.createElement('i');
    piece.style.left = `${28 + Math.random() * 44}%`;
    piece.style.background = [ '#ed865d', '#f2c554', '#63ba9e', '#6caadc' ][i % 4];
    piece.style.setProperty('--duration', `${1.2 + Math.random() * 0.7}s`);
    piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 230}px`);
    host.append(piece);
  }
  confettiTimer = setTimeout(() => host.replaceChildren(), 2050);
}

function playSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
    [523.25, 659.25, 783.99].forEach((frequency, i) => {
      const note = audio.createOscillator();
      const gain = audio.createGain();
      const time = audio.currentTime + i * 0.11;
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.13, time + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.32);
      note.connect(gain).connect(audio.destination);
      note.start(time);
      note.stop(time + 0.34);
    });
  } catch {}
}

init();
