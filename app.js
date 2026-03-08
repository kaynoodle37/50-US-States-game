/* ═══════════════════════════════════════════════════════════════
   U.S. 50 States Quiz — app.js
   ═══════════════════════════════════════════════════════════════ */

// ── DOM refs ──────────────────────────────────────────────────────
const views = {
  home:    document.getElementById('home-view'),
  game:    document.getElementById('game-view'),
  results: document.getElementById('results-view'),
};

const el = {
  // home
  btnPin:          document.getElementById('btn-pin'),
  btnMc:           document.getElementById('btn-mc'),
  homeHighScores:  document.getElementById('home-high-scores'),
  // hud
  hudMode:         document.getElementById('hud-mode'),
  hudProgress:     document.getElementById('hud-progress'),
  hudScore:        document.getElementById('hud-score'),
  hudTimer:        document.getElementById('hud-timer'),
  quitBtn:         document.getElementById('quit-btn'),
  // game
  promptArea:      document.getElementById('prompt-area'),
  promptState:     document.getElementById('prompt-state'),
  feedbackBanner:  document.getElementById('feedback-banner'),
  mapContainer:    document.getElementById('map-container'),
  choicesArea:     document.getElementById('choices-area'),
  choiceBtns:      Array.from(document.querySelectorAll('.choice-btn')),
  // results
  resultsHeading:  document.getElementById('results-heading'),
  resultsModeLabel:document.getElementById('results-mode-label'),
  resultsPct:      document.getElementById('results-pct'),
  resultsDetail:   document.getElementById('results-detail'),
  resultsCorrect:  document.getElementById('results-correct'),
  resultsWrong:    document.getElementById('results-wrong'),
  resultsTime:     document.getElementById('results-time'),
  newHighBadge:    document.getElementById('new-high-badge'),
  btnPlayAgain:    document.getElementById('btn-play-again'),
  btnHome:         document.getElementById('btn-home'),
};

// ── State ─────────────────────────────────────────────────────────
let currentMode    = null;   // 'pin' | 'mc'
let queue          = [];     // shuffled STATES array for this session
let questionIndex  = 0;
let score          = 0;
let startTime      = 0;
let timerInterval  = null;
let locked         = false;  // prevents double-clicks during feedback delay
let svgReady       = false;  // map rendered?
let attempts       = 0;      // wrong attempts on current Pin Mode question (max 3)

// ── SVG map setup ────────────────────────────────────────────────
const MAP_TOPO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json';

async function initMap() {
  const topo = await d3.json(MAP_TOPO_URL);
  const states = topojson.feature(topo, topo.objects.states);
  const mesh   = topojson.mesh(topo, topo.objects.states, (a, b) => a !== b);

  const W = 960, H = 600;
  const projection = d3.geoAlbersUsa().fitSize([W, H], states);
  const path = d3.geoPath(projection);

  const svg = d3.select('#map-container')
    .append('svg')
    .attr('viewBox', `0 0 ${W} ${H}`)
    .attr('aria-label', 'Map of the United States');

  // State fills
  svg.selectAll('path.state')
    .data(states.features)
    .join('path')
    .attr('class', 'state')
    .attr('d', path)
    .attr('id', d => {
      // FIPS id from TopoJSON is a number; zero-pad to 2 digits then look up abbr
      const fips = String(d.id).padStart(2, '0');
      const s = STATE_BY_FIPS[fips];
      return s ? s.abbr : null;
    })
    .attr('aria-label', d => {
      const fips = String(d.id).padStart(2, '0');
      const s = STATE_BY_FIPS[fips];
      return s ? s.name : null;
    })
    .on('click', handleMapClick);

  // State borders (mesh)
  svg.append('path')
    .datum(mesh)
    .attr('fill', 'none')
    .attr('stroke', '#fff')
    .attr('stroke-width', 0.5)
    .attr('d', path);

  svgReady = true;
}

// ── View routing ──────────────────────────────────────────────────
function showView(name) {
  Object.values(views).forEach(v => v.classList.remove('active'));
  views[name].classList.add('active');
}

// ── Fisher-Yates shuffle ──────────────────────────────────────────
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Timer ─────────────────────────────────────────────────────────
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function startTimer() {
  startTime = Date.now();
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    el.hudTimer.textContent = formatTime(elapsed);
  }, 500);
}

function stopTimer() {
  clearInterval(timerInterval);
  return Math.floor((Date.now() - startTime) / 1000);
}

// ── High score (localStorage) ─────────────────────────────────────
function getHighScore(mode) {
  try {
    const raw = localStorage.getItem(`hs_${mode}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveHighScore(mode, score, time) {
  try {
    localStorage.setItem(`hs_${mode}`, JSON.stringify({ score, time }));
  } catch { /* ignore */ }
}

function renderHomeHighScores() {
  const pin = getHighScore('pin');
  const mc  = getHighScore('mc');
  const parts = [];
  if (pin) parts.push(`📍 Pin best: <span>${pin.score}/50</span> (${formatTime(pin.time)})`);
  if (mc)  parts.push(`🔤 MC best: <span>${mc.score}/50</span> (${formatTime(mc.time)})`);
  el.homeHighScores.innerHTML = parts.length ? parts.join(' &nbsp;·&nbsp; ') : '';
}

// ── Map highlight helpers ─────────────────────────────────────────
// Clears everything (used on game start/quit)
function resetHighlights() {
  document.querySelectorAll('.state').forEach(p => {
    p.classList.remove('correct', 'partial', 'wrong', 'highlighted');
  });
}

// Between questions: only clear the blue MC highlight; correct (green) and wrong (red) stay
function clearTransientHighlights() {
  document.querySelectorAll('.state').forEach(p => {
    p.classList.remove('highlighted');
  });
}

function highlightState(abbr, cls) {
  const el = document.getElementById(abbr);
  if (el) el.classList.add(cls);
}

// ── Feedback banner ───────────────────────────────────────────────
let feedbackTimeout = null;

function showFeedback(msg, type) {
  el.feedbackBanner.textContent = msg;
  el.feedbackBanner.className = `show ${type}-fb`;
  clearTimeout(feedbackTimeout);
  feedbackTimeout = setTimeout(() => {
    el.feedbackBanner.classList.remove('show');
  }, 1500);
}

// ── Game start ────────────────────────────────────────────────────
function startGame(mode) {
  currentMode   = mode;
  queue         = shuffle(STATES);
  questionIndex = 0;
  score         = 0;
  locked        = false;

  el.hudMode.textContent     = mode === 'pin' ? 'Pin' : 'Multiple Choice';
  el.hudScore.textContent    = '0';
  el.hudProgress.textContent = `0 / 50`;
  el.hudTimer.textContent    = '0:00';

  resetHighlights();
  showView('game');

  if (mode === 'pin') {
    el.promptArea.style.display = '';
    el.choicesArea.classList.remove('active');
    el.mapContainer.classList.remove('map-locked');
  } else {
    el.promptArea.style.display = 'none';
    el.choicesArea.classList.add('active');
    el.mapContainer.classList.add('map-locked');
  }

  startTimer();
  nextQuestion();
}

// ── Per-question setup ────────────────────────────────────────────
function nextQuestion() {
  if (questionIndex >= queue.length) {
    endGame();
    return;
  }

  locked = false;
  attempts = 0;
  clearTransientHighlights();
  el.feedbackBanner.classList.remove('show');

  const state = queue[questionIndex];

  if (currentMode === 'pin') {
    el.promptState.textContent = state.name;
  } else {
    // MC: highlight the state on the map
    highlightState(state.abbr, 'highlighted');
    renderChoices(state);
  }

  updateHud();
}

function updateHud() {
  el.hudProgress.textContent = `${questionIndex} / 50`;
  el.hudScore.textContent    = score;
}

// ── Pin Mode handler ──────────────────────────────────────────────
function handleMapClick(event, d) {
  if (currentMode !== 'pin' || locked) return;

  const clicked = event.currentTarget;
  const clickedAbbr = clicked.id;
  if (!clickedAbbr) return;

  const correct = queue[questionIndex];

  if (clickedAbbr === correct.abbr) {
    locked = true;
    if (attempts === 0) {
      highlightState(correct.abbr, 'correct');
      score++;
      el.hudScore.textContent = score;
      showFeedback(`✓ Correct! That's ${correct.name}.`, 'correct');
    } else {
      highlightState(correct.abbr, 'partial');
      showFeedback(`✓ Got it! That's ${correct.name}.`, 'correct');
    }
    setTimeout(advance, 900);
  } else {
    attempts++;
    if (attempts >= 3) {
      locked = true;
      highlightState(correct.abbr, 'wrong');
      showFeedback(`✗ Out of tries! The answer was ${correct.name}.`, 'wrong');
      setTimeout(advance, 1400);
    } else {
      const left = 3 - attempts;
      showFeedback(`✗ Incorrect — ${left} ${left === 1 ? 'try' : 'tries'} left.`, 'wrong');
    }
  }
}

// ── Multiple Choice ───────────────────────────────────────────────
function generateChoices(correct) {
  const wrong = shuffle(STATES.filter(s => s.abbr !== correct.abbr)).slice(0, 3);
  return shuffle([correct, ...wrong]);
}

function renderChoices(correct) {
  const choices = generateChoices(correct);

  el.choiceBtns.forEach((btn, i) => {
    btn.textContent = choices[i].name;
    btn.dataset.abbr = choices[i].abbr;
    btn.className = 'choice-btn';
    btn.disabled  = false;

    btn.onclick = () => handleChoice(btn, choices[i].abbr === correct.abbr, correct);
  });
}

function handleChoice(btn, isCorrect, correct) {
  if (locked) return;
  locked = true;

  el.choiceBtns.forEach(b => { b.disabled = true; });

  if (isCorrect) {
    btn.classList.add('correct-choice');
    score++;
    showFeedback(`✓ Correct! That's ${correct.name}.`, 'correct');
    el.hudScore.textContent = score;
  } else {
    btn.classList.add('wrong-choice');
    // Mark the correct button green
    el.choiceBtns.forEach(b => {
      if (b.dataset.abbr === correct.abbr) b.classList.add('correct-choice');
    });
    showFeedback(`✗ Incorrect. The correct answer is ${correct.name}.`, 'wrong');
  }

  setTimeout(advance, 1100);
}

// ── Advance to next question ──────────────────────────────────────
function advance() {
  questionIndex++;
  nextQuestion();
}

// ── End game / Results ────────────────────────────────────────────
function endGame() {
  const elapsed = stopTimer();
  showResults(score, elapsed);
}

function showResults(finalScore, elapsed) {
  const total = STATES.length;
  const pct   = Math.round((finalScore / total) * 100);
  const wrong = total - finalScore;

  // Check high score
  const prev      = getHighScore(currentMode);
  const isNewHigh = !prev || finalScore > prev.score ||
                    (finalScore === prev.score && elapsed < prev.time);
  if (isNewHigh) saveHighScore(currentMode, finalScore, elapsed);

  // Score color
  el.resultsPct.className = 'score-big';
  if (pct < 50) el.resultsPct.classList.add('low');
  else if (pct < 80) el.resultsPct.classList.add('partial');

  // Heading
  el.resultsHeading.textContent = pct === 100 ? '🎉 Perfect Score!' :
                                  pct >= 80   ? '🌟 Great Job!'     :
                                  pct >= 50   ? '👍 Good Effort!'   : '📚 Keep Practicing!';

  el.resultsModeLabel.textContent = currentMode === 'pin' ? 'Pin Mode' : 'Multiple Choice';
  el.resultsPct.textContent       = `${pct}%`;
  el.resultsDetail.textContent    = `${finalScore} of ${total} correct`;
  el.resultsCorrect.textContent   = finalScore;
  el.resultsWrong.textContent     = wrong;
  el.resultsTime.textContent      = formatTime(elapsed);
  el.newHighBadge.classList.toggle('show', isNewHigh);

  showView('results');
}

// ── Event listeners ───────────────────────────────────────────────
el.btnPin.addEventListener('click', () => startGame('pin'));
el.btnMc.addEventListener('click',  () => startGame('mc'));

el.quitBtn.addEventListener('click', () => {
  stopTimer();
  resetHighlights();
  showView('home');
  renderHomeHighScores();
});

el.btnPlayAgain.addEventListener('click', () => startGame(currentMode));

el.btnHome.addEventListener('click', () => {
  resetHighlights();
  renderHomeHighScores();
  showView('home');
});

// ── Bootstrap ─────────────────────────────────────────────────────
(async function init() {
  renderHomeHighScores();
  await initMap();
})();
