// High-accuracy stopwatch using performance.now() + rAF
(() => {
  const timeDisplay = document.getElementById('timeDisplay');
  const startPauseBtn = document.getElementById('startPauseBtn');
  const lapBtn = document.getElementById('lapBtn');
  const resetBtn = document.getElementById('resetBtn');
  const exportBtn = document.getElementById('exportBtn');
  const clearLapsBtn = document.getElementById('clearLapsBtn');
  const lapListEl = document.getElementById('lapList');

  let running = false;
  let startTime = 0;           // performance.now() when started
  let elapsedBefore = 0;      // ms accumulated before current run
  let rafId = null;
  let lastRender = 0;

  let laps = []; // each lap: { index, timeMs, diffMs }

  // format ms -> mm:ss.mmm or hh:mm:ss.mmm if long
  function formatTime(ms) {
    const msPart = Math.floor(ms % 1000).toString().padStart(3,'0');
    const totalSeconds = Math.floor(ms / 1000);
    const seconds = (totalSeconds % 60).toString().padStart(2,'0');
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const minsStr = minutes.toString().padStart(2,'0');
    const hours = Math.floor(totalSeconds / 3600);
    if (hours > 0) {
      const hrsStr = hours.toString().padStart(2,'0');
      return `${hrsStr}:${minsStr}:${seconds}.${msPart}`;
    } else {
      return `${minsStr}:${seconds}.${msPart}`;
    }
  }

  function updateDisplay(now) {
    const current = running ? (elapsedBefore + (now - startTime)) : elapsedBefore;
    timeDisplay.textContent = formatTime(current);
  }

  function loop(now) {
    // now is high-res DOMHighResTimeStamp from rAF
    if (!lastRender) lastRender = now;
    updateDisplay(now);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (running) return;
    startTime = performance.now();
    running = true;
    startPauseBtn.textContent = 'Pause';
    lapBtn.disabled = false;
    resetBtn.disabled = false;
    // begin rAF
    if (!rafId) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function pause() {
    if (!running) return;
    const now = performance.now();
    elapsedBefore += now - startTime;
    running = false;
    startPauseBtn.textContent = 'Start';
    // stop rAF
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; lastRender = 0;}
  }

  function reset() {
    // reset all
    running = false;
    startTime = 0;
    elapsedBefore = 0;
    laps = [];
    updateDisplay(performance.now());
    renderLaps();
    startPauseBtn.textContent = 'Start';
    lapBtn.disabled = true;
    resetBtn.disabled = true;
    exportBtn.disabled = true;
    clearLapsBtn.disabled = true;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; lastRender = 0;}
  }

  function recordLap() {
    // compute current time
    const now = running ? performance.now() : performance.now();
    const currentMs = running ? (elapsedBefore + (now - startTime)) : elapsedBefore;
    const prevTotal = laps.length ? laps[laps.length - 1].timeMs : 0;
    const diff = currentMs - prevTotal;
    const lap = { index: laps.length + 1, timeMs: currentMs, diffMs: diff };
    laps.push(lap);
    renderLaps();
    exportBtn.disabled = false;
    clearLapsBtn.disabled = false;
  }

  function renderLaps() {
    // render empty state
    if (!laps.length) {
      lapListEl.className = 'lap-list empty';
      lapListEl.innerHTML = 'No laps yet — press <span class="kbd">L</span> or click Lap.';
      return;
    }

    // determine fastest (smallest diff) and slowest lap
    const diffs = laps.map(l => l.diffMs);
    const fastest = Math.min(...diffs);
    const slowest = Math.max(...diffs);

    lapListEl.className = 'lap-list';
    lapListEl.innerHTML = ''; // clear
    // show each lap (reverse order for convenience: latest on top)
    const toShow = [...laps].reverse();
    toShow.forEach(lap => {
      const item = document.createElement('div');
      item.className = 'lap-item';
      if (lap.diffMs === fastest) item.classList.add('best');
      if (lap.diffMs === slowest) item.classList.add('worst');

      const idx = document.createElement('div');
      idx.className = 'lap-index';
      idx.textContent = `#${lap.index}`;

      const time = document.createElement('div');
      time.className = 'lap-time';
      time.textContent = formatTime(lap.timeMs);

      const diff = document.createElement('div');
      diff.className = 'lap-diff';
      diff.textContent = `+${formatTime(lap.diffMs)}`;

      item.appendChild(idx);
      item.appendChild(time);
      item.appendChild(diff);
      lapListEl.appendChild(item);
    });
  }

  function exportCSV() {
    if (!laps.length) return;
    const header = ['Lap Number','Lap Cumulative','Lap Interval (ms)'];
    const rows = laps.map(l => [l.index, formatTime(l.timeMs), Math.round(l.diffMs)]);
    const csv = [header, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stopwatch_laps_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function clearLaps() {
    laps = [];
    renderLaps();
    exportBtn.disabled = true;
    clearLapsBtn.disabled = true;
  }

  // Event hookups
  startPauseBtn.addEventListener('click', () => {
    if (!running) start(); else pause();
  });

  lapBtn.addEventListener('click', () => {
    if (startPauseBtn.disabled) return;
    if (!resetBtn.disabled) recordLap();
  });

  resetBtn.addEventListener('click', () => {
    reset();
  });

  exportBtn.addEventListener('click', () => {
    exportCSV();
  });

  clearLapsBtn.addEventListener('click', () => {
    clearLaps();
  });

  // Keyboard shortcuts: Space - Start/Pause, L - Lap, R - Reset
  window.addEventListener('keydown', (e) => {
    // avoid interfering with typing in inputs (none here but safe)
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      startPauseBtn.click();
      return;
    }
    if (e.key.toLowerCase() === 'l') {
      e.preventDefault();
      if (!lapBtn.disabled) lapBtn.click();
      return;
    }
    if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      resetBtn.click();
      return;
    }
  });

  // initial state setup
  reset(); // sets everything to default

  // Expose small debug API (optional)
  window.__stopwatch = {
    start, pause, reset, recordLap, getLaps: () => laps.slice()
  };
})();
