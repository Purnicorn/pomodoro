// ── State ────────────────────────────────────────────────────
const CIRCUMFERENCE = 2 * Math.PI * 90; // r=90

let state = {
  workSeconds: 25 * 60,
  breakSeconds: 5 * 60,
  longBreakSeconds: 15 * 60,
  remaining: 25 * 60,
  totalPhase: 25 * 60,
  running: false,
  paused: false,
  phase: 'work', // 'work' | 'short_break' | 'long_break'
  completedSessions: 0,
  timerId: null,
};

// ── DOM refs ─────────────────────────────────────────────────
const el = {
  timerText: document.getElementById('timerText'),
  phaseIndicator: document.getElementById('phaseIndicator'),
  sessionCounter: document.getElementById('sessionCounter'),
  taskInput: document.getElementById('taskInput'),
  progressRing: document.getElementById('progressRing'),
  btnStart: document.getElementById('btnStart'),
  btnPause: document.getElementById('btnPause'),
  btnReset: document.getElementById('btnReset'),
  workSlider: document.getElementById('workSlider'),
  breakSlider: document.getElementById('breakSlider'),
  longBreakSlider: document.getElementById('longBreakSlider'),
  workVal: document.getElementById('workVal'),
  breakVal: document.getElementById('breakVal'),
  longVal: document.getElementById('longVal'),
  topmostToggle: document.getElementById('topmostToggle'),
};

// ── Helpers ──────────────────────────────────────────────────
function fmt(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateDisplay() {
  el.timerText.textContent = fmt(state.remaining);
  const elapsed = state.totalPhase - state.remaining;
  const offset = CIRCUMFERENCE * (1 - elapsed / state.totalPhase);
  el.progressRing.setAttribute('stroke-dashoffset', offset);
}

function setPhaseRing(phase) {
  const color = phase === 'work' ? '#f2c042' : '#c37255';
  el.progressRing.setAttribute('stroke', color);
  el.progressRing.setAttribute('stroke-dashoffset', '0');
  el.progressRing.setAttribute('stroke-dasharray', CIRCUMFERENCE);
  el.phaseIndicator.className = phase === 'work' ? 'phase-indicator' : 'phase-indicator break';
  el.btnStart.style.background = phase === 'work' ? '#f2c042' : '#c37255';
}

// ── Timer logic ──────────────────────────────────────────────
function tick() {
  if (state.remaining <= 0) {
    onTimerEnd();
    return;
  }
  state.remaining--;
  updateDisplay();
  state.timerId = setTimeout(tick, 1000);
}

function startTimer() {
  if (state.running && state.paused) {
    // resume
    state.paused = false;
    el.btnStart.textContent = 'Running...';
    el.btnStart.classList.add('primary');
    state.timerId = setTimeout(tick, 1000);
    return;
  }
  if (state.running) return;

  state.running = true;
  state.paused = false;
  state.totalPhase = state.remaining;
  updateDisplay();
  el.btnStart.textContent = 'Running...';
  el.btnStart.classList.add('primary');
  state.timerId = setTimeout(tick, 1000);
}

function pauseTimer() {
  if (!state.running || state.paused) return;
  state.paused = true;
  clearTimeout(state.timerId);
  el.btnStart.textContent = 'Resume';
  el.btnStart.classList.remove('primary');
}

function resetTimer() {
  state.running = false;
  state.paused = false;
  clearTimeout(state.timerId);
  state.phase = 'work';
  state.remaining = state.workSeconds;
  state.totalPhase = state.workSeconds;
  el.phaseIndicator.textContent = 'FOCUS';
  setPhaseRing('work');
  el.btnStart.textContent = 'Start';
  el.btnStart.classList.add('primary');
  updateDisplay();
}

async function onTimerEnd() {
  state.running = false;
  clearTimeout(state.timerId);

  // Beep via AudioContext
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = i % 2 === 0 ? 1000 : 800;
      osc.type = 'sine';
      gain.gain.value = 0.3;
      osc.start(ctx.currentTime + i * 0.25);
      osc.stop(ctx.currentTime + i * 0.25 + 0.15);
    }
  } catch (_) { /* audio not available */ }

  if (state.phase === 'work') {
    state.completedSessions++;
    el.sessionCounter.textContent = `Completed: ${state.completedSessions}`;

    const isLong = state.completedSessions % 4 === 0;
    state.phase = isLong ? 'long_break' : 'short_break';
    state.remaining = isLong ? state.longBreakSeconds : state.breakSeconds;
    el.phaseIndicator.textContent = isLong ? 'LONG BREAK' : 'BREAK';
    setPhaseRing('break');

    await window.electronAPI?.notify(
      'Pomodoro Complete!',
      `Session ${state.completedSessions} done. Take a ${isLong ? 'long ' : ''}break!`
    );
  } else {
    state.phase = 'work';
    state.remaining = state.workSeconds;
    el.phaseIndicator.textContent = 'FOCUS';
    setPhaseRing('work');

    await window.electronAPI?.notify('Break Over!', 'Time to get back to work!');
  }

  state.totalPhase = state.remaining;
  el.btnStart.textContent = 'Start';
  el.btnStart.classList.add('primary');
  updateDisplay();
}

// ── Settings ─────────────────────────────────────────────────
function onSettingsChange() {
  if (state.running) return;
  state.workSeconds = parseInt(el.workSlider.value) * 60;
  state.breakSeconds = parseInt(el.breakSlider.value) * 60;
  state.longBreakSeconds = parseInt(el.longBreakSlider.value) * 60;
  state.remaining = state.workSeconds;
  state.totalPhase = state.workSeconds;
  el.workVal.textContent = el.workSlider.value;
  el.breakVal.textContent = el.breakSlider.value;
  el.longVal.textContent = el.longBreakSlider.value;
  updateDisplay();
}

// ── Event bindings ───────────────────────────────────────────
el.btnStart.addEventListener('click', startTimer);
el.btnPause.addEventListener('click', pauseTimer);
el.btnReset.addEventListener('click', resetTimer);
el.workSlider.addEventListener('input', onSettingsChange);
el.breakSlider.addEventListener('input', onSettingsChange);
el.longBreakSlider.addEventListener('input', onSettingsChange);
el.topmostToggle.addEventListener('change', () => {
  window.electronAPI?.setAlwaysOnTop(el.topmostToggle.checked);
});

// ── Init ─────────────────────────────────────────────────────
setPhaseRing('work');
updateDisplay();
