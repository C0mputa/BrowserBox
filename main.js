import { BrowserBoxGame } from './game.js';

const canvas = document.getElementById('gameCanvas');
const dateDisplay = document.getElementById('dateDisplay');
const humanCountDisplay = document.getElementById('humanCountDisplay');
const deathCountDisplay = document.getElementById('deathCountDisplay');
const murderCountDisplay = document.getElementById('murderCountDisplay');
const birthCountDisplay = document.getElementById('birthCountDisplay');
const toolSelect = document.getElementById('toolSelect');
const brushSelect = document.getElementById('brushSelect');
const brushSizeInput = document.getElementById('brushSize');
const brushSizeValue = document.getElementById('brushSizeValue');
const newMapBtn = document.getElementById('newMapBtn');

const game = new BrowserBoxGame(canvas, {
  onStatsUpdate: ({
    dateString,
    humanCount,
    deathCount,
    murderCount,
    birthCount
  }) => {
    dateDisplay.textContent = dateString;
    humanCountDisplay.textContent = `Humans: ${humanCount}`;
    deathCountDisplay.textContent = `Deaths: ${deathCount}`;
    murderCountDisplay.textContent = `Murders: ${murderCount}`;
    birthCountDisplay.textContent = `Births: ${birthCount}`;
  }
});

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  game.resize();
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let pointerDown = false;

function getCanvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  let clientX, clientY;
  if (evt.touches && evt.touches[0]) {
    clientX = evt.touches[0].clientX;
    clientY = evt.touches[0].clientY;
  } else {
    clientX = evt.clientX;
    clientY = evt.clientY;
  }
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height
  };
}

function handlePaint(evt) {
  const pos = getCanvasPos(evt);
  const tool = toolSelect.value;
  const brush = brushSelect.value;
  const size = parseInt(brushSizeInput.value, 10);

  if (tool === 'paint') {
    game.paintAt(pos.x, pos.y, brush, size);
  } else if (tool === 'erase') {
    game.paintAt(pos.x, pos.y, 'empty', size);
  } else if (tool === 'human') {
    game.placeHumanAt(pos.x, pos.y);
  } else if (tool === 'meteor') {
    game.dropMeteorAt(pos.x, pos.y);
  }
}

canvas.addEventListener('mousedown', (e) => {
  pointerDown = true;
  handlePaint(e);
});
canvas.addEventListener('mousemove', (e) => {
  if (!pointerDown) return;
  handlePaint(e);
});
window.addEventListener('mouseup', () => {
  pointerDown = false;
});

canvas.addEventListener(
  'touchstart',
  (e) => {
    pointerDown = true;
    handlePaint(e);
    e.preventDefault();
  },
  { passive: false }
);
canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!pointerDown) return;
    handlePaint(e);
    e.preventDefault();
  },
  { passive: false }
);
window.addEventListener('touchend', () => {
  pointerDown = false;
});

brushSizeInput.addEventListener('input', () => {
  brushSizeValue.textContent = brushSizeInput.value;
});

newMapBtn.addEventListener('click', () => {
  game.generateNewMap();
});

game.start();

