/* =========================================================
   DESAFIO RIO SULENSE — SCRIPT.JS
   Quiz gamificado 100% client-side (sem backend)
   ========================================================= */

/* ---------------------------------------------------------
   1. CONFIGURAÇÃO GERAL
   --------------------------------------------------------- */
const CONFIG = {
  totalQuestions: 20,
  timePerQuestion: 60,      // segundos
  warningTime: 10,          // segundos restantes para alerta visual/sonoro
  scoreCorrect: 100,
  scoreMaxSpeedBonus: 50,
  feedbackDuration: 1000,   // ms exibindo certo/errado antes de avançar
  rankingMaxItems: 20,
  storageKeyRanking: 'rioQuizRanking',
  storageKeyResults: 'rioQuizResults',
  csvDefaultPath: 'perguntas.csv',
};

/* ---------------------------------------------------------
   2. ESTADO GLOBAL DA APLICAÇÃO
   --------------------------------------------------------- */
const state = {
  allQuestions: [],     // todas as perguntas carregadas do CSV
  quizQuestions: [],    // as 20 selecionadas e embaralhadas para esta partida
  currentIndex: 0,
  score: 0,
  correctCount: 0,
  wrongCount: 0,
  player: { nome: '', empresa: '', cidade: '' },
  quizStartTime: null,
  questionStartTime: null,
  timerInterval: null,
  timeLeft: CONFIG.timePerQuestion,
  answered: false,
  soundEnabled: true,
};

/* ---------------------------------------------------------
   3. ÁUDIO (Web Audio API — sem necessidade de arquivos externos)
   Gera efeitos sonoros sintetizados para acerto, erro,
   contagem regressiva e fim do desafio.
   --------------------------------------------------------- */
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playTone(freq, duration, type, volume, delay) {
  type = type || 'sine';
  volume = volume === undefined ? 0.18 : volume;
  delay = delay || 0;
  if (!state.soundEnabled) return;
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const startAt = ctx.currentTime + delay;
    osc.start(startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.stop(startAt + duration + 0.02);
  } catch (e) { /* silencioso */ }
}

const Sound = {
  correct: function () {
    playTone(880, 0.12, 'triangle', 0.2);
    playTone(1320, 0.18, 'triangle', 0.18, 0.08);
  },
  wrong: function () {
    playTone(220, 0.22, 'sawtooth', 0.15);
    playTone(160, 0.28, 'sawtooth', 0.13, 0.05);
  },
  tick: function () {
    playTone(1500, 0.06, 'square', 0.10);
  },
  finish: function () {
    [523, 659, 784, 1046].forEach(function (f, i) { playTone(f, 0.22, 'triangle', 0.2, i * 0.14); });
  },
  click: function () {
    playTone(700, 0.05, 'sine', 0.08);
  }
};

/* ---------------------------------------------------------
   4. UTILITÁRIOS
   --------------------------------------------------------- */
function shuffleArray(array) {
  const arr = array.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function getInitial(name) {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModal(id) {
  document.getElementById(id).classList.add('show');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('show');
}

/* ---------------------------------------------------------
   5. PARSER DE CSV
   Formato esperado (separador ;):
   Pergunta;A;B;C;D;Correta;Explicação;Categoria;Nível
   Suporta campos entre aspas (") contendo ';' ou quebras de linha.
   --------------------------------------------------------- */
function parseCSV(text) {
  // Remove BOM se existir
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') { field += '"'; i++; }
      else if (char === '"') { inQuotes = false; }
      else { field += char; }
    } else {
      if (char === '"') { inQuotes = true; }
      else if (char === ';') { row.push(field); field = ''; }
      else if (char === '\r') { /* ignora */ }
      else if (char === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += char;
      }
    }
  }
  // última linha (se o arquivo não termina com \n)
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // remove linhas totalmente vazias
  const cleanRows = rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  if (cleanRows.length === 0) return [];

  const header = cleanRows[0].map(function (h) { return h.trim().toLowerCase(); });
  const idx = {
    pergunta: header.findIndex(function (h) { return h.indexOf('pergunta') !== -1; }),
    a: header.findIndex(function (h) { return h === 'a' || h.indexOf('alternativa a') !== -1; }),
    b: header.findIndex(function (h) { return h === 'b' || h.indexOf('alternativa b') !== -1; }),
    c: header.findIndex(function (h) { return h === 'c' || h.indexOf('alternativa c') !== -1; }),
    d: header.findIndex(function (h) { return h === 'd' || h.indexOf('alternativa d') !== -1; }),
    correta: header.findIndex(function (h) { return h.indexOf('correta') !== -1; }),
    explicacao: header.findIndex(function (h) { return h.indexOf('explica') !== -1; }),
    categoria: header.findIndex(function (h) { return h.indexOf('categoria') !== -1; }),
    nivel: header.findIndex(function (h) { return h.indexOf('nível') !== -1 || h.indexOf('nivel') !== -1; }),
  };

  const questions = [];
  for (let r = 1; r < cleanRows.length; r++) {
    const cols = cleanRows[r];
    if (!cols[idx.pergunta] || !cols[idx.pergunta].trim()) continue;

    const correctRaw = (cols[idx.correta] || '').trim().toUpperCase();
    const alternativesMap = { A: cols[idx.a], B: cols[idx.b], C: cols[idx.c], D: cols[idx.d] };
    const correctText = alternativesMap[correctRaw];

    if (!correctText) continue; // pergunta inválida, ignora

    questions.push({
      pergunta: (cols[idx.pergunta] || '').trim(),
      alternativas: [
        (alternativesMap.A || '').trim(),
        (alternativesMap.B || '').trim(),
        (alternativesMap.C || '').trim(),
        (alternativesMap.D || '').trim(),
      ],
      correta: correctText.trim(),
      explicacao: (cols[idx.explicacao] || '').trim(),
      categoria: (cols[idx.categoria] || 'Geral').trim(),
      nivel: (cols[idx.nivel] || 'Médio').trim(),
    });
  }
  return questions;
}

/* ---------------------------------------------------------
   6. CARREGAMENTO DO CSV
   --------------------------------------------------------- */
function loadQuestionsFromCSV(path) {
  return fetch(path, { cache: 'no-store' })
    .then(function (resp) {
      if (!resp.ok) throw new Error('Não foi possível carregar ' + path);
      return resp.text();
    })
    .then(function (text) {
      const questions = parseCSV(text);
      if (questions.length === 0) throw new Error('Nenhuma pergunta válida encontrada no CSV.');
      state.allQuestions = questions;
      saveQuestionsToLocalStorage(questions);
      return questions;
    })
    .catch(function (err) {
      console.warn('Falha ao carregar CSV via fetch:', err.message);
      // fallback: tenta usar perguntas salvas anteriormente (ex: importadas via admin)
      const saved = loadQuestionsFromLocalStorage();
      if (saved && saved.length > 0) {
        state.allQuestions = saved;
        return saved;
      }
      throw err;
    });
}

function saveQuestionsToLocalStorage(questions) {
  try { localStorage.setItem('rioQuizQuestions', JSON.stringify(questions)); } catch (e) {}
}
function loadQuestionsFromLocalStorage() {
  try {
    const raw = localStorage.getItem('rioQuizQuestions');
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

/* ---------------------------------------------------------
   7. SELEÇÃO E EMBARALHAMENTO DAS PERGUNTAS DA PARTIDA
   --------------------------------------------------------- */
function buildQuizQuestions() {
  const pool = shuffleArray(state.allQuestions);
  const selected = pool.slice(0, Math.min(CONFIG.totalQuestions, pool.length));

  return selected.map(function (q) {
    const shuffledAlts = shuffleArray(q.alternativas.map(function (text, i) {
      return { text: text, isCorrect: text === q.correta };
    }));
    return {
      pergunta: q.pergunta,
      explicacao: q.explicacao,
      categoria: q.categoria,
      nivel: q.nivel,
      alternativas: shuffledAlts,
    };
  });
}

/* ---------------------------------------------------------
   8. MOTOR DO QUIZ
   --------------------------------------------------------- */
const TIMER_CIRCUMFERENCE = 2 * Math.PI * 52; // r=52 definido no SVG

function startQuiz() {
  state.quizQuestions = buildQuizQuestions();
  state.currentIndex = 0;
  state.score = 0;
  state.correctCount = 0;
  state.wrongCount = 0;
  state.quizStartTime = Date.now();

  updateScoreDisplay();
  showScreen('screen-quiz');
  renderQuestion();
}

function renderQuestion() {
  state.answered = false;
  const q = state.quizQuestions[state.currentIndex];
  const total = state.quizQuestions.length;
  const num = state.currentIndex + 1;

  document.getElementById('progressLabel').textContent = 'Pergunta ' + num + ' de ' + total;
  document.getElementById('progressFill').style.width = ((num - 1) / total * 100) + '%';
  document.getElementById('questionCategory').textContent = q.categoria + ' · ' + q.nivel;
  document.getElementById('questionText').textContent = q.pergunta;

  const grid = document.getElementById('answersGrid');
  grid.innerHTML = '';
  const letters = ['A', 'B', 'C', 'D'];
  q.alternativas.forEach(function (alt, i) {
    const btn = document.createElement('button');
    btn.className = 'answer-btn';
    btn.innerHTML = '<span class="answer-letter">' + letters[i] + '</span><span>' + escapeHtml(alt.text) + '</span>';
    btn.addEventListener('click', function () { handleAnswer(i, btn); });
    grid.appendChild(btn);
  });

  const banner = document.getElementById('feedbackBanner');
  banner.className = 'feedback-banner';
  banner.textContent = '';

  startTimer();
  state.questionStartTime = Date.now();
}

function startTimer() {
  clearInterval(state.timerInterval);
  state.timeLeft = CONFIG.timePerQuestion;
  updateTimerDisplay();

  state.timerInterval = setInterval(function () {
    state.timeLeft -= 1;
    updateTimerDisplay();

    if (state.timeLeft <= CONFIG.warningTime && state.timeLeft > 0) {
      Sound.tick();
    }

    if (state.timeLeft <= 0) {
      clearInterval(state.timerInterval);
      handleTimeout();
    }
  }, 1000);
}

function updateTimerDisplay() {
  const ring = document.getElementById('timerRingFg');
  const valueEl = document.getElementById('timerValue');
  const centerEl = valueEl.parentElement;

  const fraction = Math.max(state.timeLeft, 0) / CONFIG.timePerQuestion;
  const offset = TIMER_CIRCUMFERENCE * (1 - fraction);
  ring.style.strokeDasharray = TIMER_CIRCUMFERENCE;
  ring.style.strokeDashoffset = offset;
  valueEl.textContent = Math.max(state.timeLeft, 0);

  const isWarning = state.timeLeft <= CONFIG.warningTime;
  ring.classList.toggle('warning', isWarning);
  centerEl.classList.toggle('warning', isWarning);
}

function handleAnswer(selectedIndex, btnEl) {
  if (state.answered) return;
  state.answered = true;
  clearInterval(state.timerInterval);

  const q = state.quizQuestions[state.currentIndex];
  const selected = q.alternativas[selectedIndex];
  const isCorrect = !!selected.isCorrect;
  const elapsed = (Date.now() - state.questionStartTime) / 1000;

  revealAnswers(q, btnEl, isCorrect);

  if (isCorrect) {
    const speedBonus = Math.round(CONFIG.scoreMaxSpeedBonus * Math.max(0, (CONFIG.timePerQuestion - elapsed) / CONFIG.timePerQuestion));
    const gained = CONFIG.scoreCorrect + speedBonus;
    state.score += gained;
    state.correctCount += 1;
    Sound.correct();
    showFeedback('✔ Correto! +' + gained + ' pontos', 'correct');
  } else {
    state.wrongCount += 1;
    Sound.wrong();
    showFeedback('✖ Resposta incorreta', 'wrong');
  }

  updateScoreDisplay();
  scheduleNext();
}

function handleTimeout() {
  if (state.answered) return;
  state.answered = true;
  const q = state.quizQuestions[state.currentIndex];
  state.wrongCount += 1;
  revealAnswers(q, null, false);
  Sound.wrong();
  showFeedback('⏱ Tempo esgotado!', 'timeout');
  updateScoreDisplay();
  scheduleNext();
}

function revealAnswers(q, clickedBtn, isCorrect) {
  const buttons = document.querySelectorAll('#answersGrid .answer-btn');
  buttons.forEach(function (btn, i) {
    btn.disabled = true;
    const alt = q.alternativas[i];
    if (alt.isCorrect) {
      btn.classList.add('correct');
    } else if (btn === clickedBtn) {
      btn.classList.add('wrong');
    } else {
      btn.classList.add('dim');
    }
  });
}

function showFeedback(text, type) {
  const banner = document.getElementById('feedbackBanner');
  banner.textContent = text;
  banner.className = 'feedback-banner show ' + type;
}

function updateScoreDisplay() {
  document.getElementById('scoreValue').textContent = state.score;
}

function scheduleNext() {
  setTimeout(function () {
    state.currentIndex += 1;
    if (state.currentIndex >= state.quizQuestions.length) {
      finishQuiz();
    } else {
      renderQuestion();
    }
  }, CONFIG.feedbackDuration);
}

/* ---------------------------------------------------------
   9. FINALIZAÇÃO E RESULTADO
   --------------------------------------------------------- */
function getClassification(percent) {
  if (percent >= 95) return { label: 'Lenda Rio Sulense', medal: '🏆' };
  if (percent >= 90) return { label: 'Especialista Rio Sulense', medal: '🥇' };
  if (percent >= 80) return { label: 'Consultor Premium', medal: '🥈' };
  if (percent >= 70) return { label: 'Consultor', medal: '🥉' };
  return { label: 'Continue treinando', medal: '📘' };
}

function finishQuiz() {
  document.getElementById('progressFill').style.width = '100%';
  const totalTimeSeconds = Math.round((Date.now() - state.quizStartTime) / 1000);
  const total = state.quizQuestions.length;
  const percent = Math.round((state.correctCount / total) * 100);
  const classification = getClassification(percent);

  document.getElementById('resultMedal').textContent = classification.medal;
  document.getElementById('resultClassification').textContent = classification.label;
  document.getElementById('resultName').textContent = state.player.nome;
  document.getElementById('resultCompany').textContent = state.player.empresa + ' · ' + state.player.cidade;
  document.getElementById('statCorrect').textContent = state.correctCount;
  document.getElementById('statWrong').textContent = state.wrongCount;
  document.getElementById('statPercent').textContent = percent + '%';
  document.getElementById('statTime').textContent = formatTime(totalTimeSeconds);
  document.getElementById('statScore').textContent = state.score;

  const certBtn = document.getElementById('btnCertificate');
  certBtn.style.display = percent >= 80 ? 'flex' : 'none';

  const resultRecord = {
    nome: state.player.nome,
    empresa: state.player.empresa,
    cidade: state.player.cidade,
    acertos: state.correctCount,
    erros: state.wrongCount,
    percentual: percent,
    tempoSegundos: totalTimeSeconds,
    pontuacao: state.score,
    classificacao: classification.label,
    data: new Date().toISOString(),
  };
  saveResult(resultRecord);
  addToRanking(resultRecord);

  showScreen('screen-result');
  Sound.finish();
  if (percent >= 70) launchConfetti();

  window._lastResult = resultRecord;
}

/* ---------------------------------------------------------
   10. PERSISTÊNCIA: RESULTADOS E RANKING (localStorage)
   --------------------------------------------------------- */
function saveResult(record) {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeyResults);
    const list = raw ? JSON.parse(raw) : [];
    list.push(record);
    localStorage.setItem(CONFIG.storageKeyResults, JSON.stringify(list));
  } catch (e) { console.warn('Não foi possível salvar resultado:', e); }
}

function getAllResults() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeyResults);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function addToRanking(record) {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeyRanking);
    let list = raw ? JSON.parse(raw) : [];
    list.push({
      nome: record.nome,
      empresa: record.empresa,
      pontuacao: record.pontuacao,
      tempoSegundos: record.tempoSegundos,
      data: record.data,
    });
    list.sort(function (a, b) { return b.pontuacao - a.pontuacao || a.tempoSegundos - b.tempoSegundos; });
    list = list.slice(0, CONFIG.rankingMaxItems);
    localStorage.setItem(CONFIG.storageKeyRanking, JSON.stringify(list));
  } catch (e) { console.warn('Não foi possível salvar ranking:', e); }
}

function getRanking() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeyRanking);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function clearRanking() {
  localStorage.removeItem(CONFIG.storageKeyRanking);
}

function renderRanking() {
  const list = getRanking();
  const container = document.getElementById('rankingList');
  if (list.length === 0) {
    container.innerHTML = '<div class="ranking-empty">Ainda não há participantes no ranking.<br>Seja o primeiro a completar o desafio! 🏁</div>';
    return;
  }
  const topClasses = ['top1', 'top2', 'top3'];
  container.innerHTML = list.map(function (item, i) {
    const cls = topClasses[i] ? ' ' + topClasses[i] : '';
    return '<div class="ranking-item' + cls + '">' +
      '<span class="ranking-pos">#' + (i + 1) + '</span>' +
      '<div class="ranking-info">' +
        '<div class="rname">' + escapeHtml(item.nome) + '</div>' +
        '<div class="rcompany">' + escapeHtml(item.empresa) + '</div>' +
      '</div>' +
      '<div class="ranking-score">' +
        '<div class="rpts">' + item.pontuacao + ' pts</div>' +
        '<div class="rtime">' + formatTime(item.tempoSegundos) + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

/* ---------------------------------------------------------
   11. CONFETE (Canvas — sem dependências externas)
   --------------------------------------------------------- */
const confettiColors = ['#FF5A0A', '#F4B400', '#1FAA59', '#1B1B1F', '#FFFFFF'];
let confettiParticles = [];
let confettiAnimating = false;

function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.display = 'block';

  confettiParticles = [];
  const count = 140;
  for (let i = 0; i < count; i++) {
    confettiParticles.push({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      size: 5 + Math.random() * 6,
      color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
      speedY: 2 + Math.random() * 3,
      speedX: (Math.random() - 0.5) * 2,
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 10,
      shape: Math.random() > 0.5 ? 'rect' : 'circle',
    });
  }

  const duration = 3200;
  const startTime = Date.now();
  confettiAnimating = true;

  function animate() {
    if (!confettiAnimating) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let stillFalling = false;

    confettiParticles.forEach(function (p) {
      p.y += p.speedY;
      p.x += p.speedX;
      p.rotation += p.rotationSpeed;
      if (p.y < canvas.height + 30) stillFalling = true;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation * Math.PI / 180);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    const elapsed = Date.now() - startTime;
    if (elapsed < duration && stillFalling) {
      requestAnimationFrame(animate);
    } else {
      confettiAnimating = false;
      canvas.style.display = 'none';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(animate);
}

/* ---------------------------------------------------------
   12. CERTIFICADO EM PDF (gerado via jsPDF, carregado via CDN)
   --------------------------------------------------------- */
function ensureJsPDFLoaded() {
  return new Promise(function (resolve, reject) {
    if (window.jspdf && window.jspdf.jsPDF) { resolve(); return; }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.onload = function () { resolve(); };
    script.onerror = function () { reject(new Error('Não foi possível carregar a biblioteca de PDF.')); };
    document.head.appendChild(script);
  });
}

function generateCertificate() {
  const result = window._lastResult;
  if (!result) return;

  ensureJsPDFLoaded().then(function () {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    // Fundo
    doc.setFillColor(255, 251, 248);
    doc.rect(0, 0, pageW, pageH, 'F');

    // Faixa laranja superior
    doc.setFillColor(255, 90, 10);
    doc.rect(0, 0, pageW, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('RIO SULENSE', pageW / 2, 16, { align: 'center' });

    // Borda decorativa
    doc.setDrawColor(255, 90, 10);
    doc.setLineWidth(1.2);
    doc.rect(10, 34, pageW - 20, pageH - 46);

    // Título
    doc.setTextColor(27, 27, 31);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.text('CERTIFICADO DE CONCLUSÃO', pageW / 2, 56, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.text('Certificamos que', pageW / 2, 70, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(24);
    doc.setTextColor(255, 90, 10);
    doc.text(result.nome, pageW / 2, 84, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.setTextColor(27, 27, 31);
    const empresaLine = result.empresa ? (result.empresa + (result.cidade ? ' — ' + result.cidade : '')) : '';
    if (empresaLine) doc.text(empresaLine, pageW / 2, 92, { align: 'center' });

    doc.setFontSize(13);
    const dataFormatada = new Date(result.data).toLocaleDateString('pt-BR');
    doc.text(
      'concluiu o Desafio Rio Sulense em ' + dataFormatada + ', obtendo ' + result.percentual + '% de aproveitamento',
      pageW / 2, 106, { align: 'center', maxWidth: pageW - 50 }
    );
    doc.text(
      'com pontuação final de ' + result.pontuacao + ' pontos, alcançando a classificação de "' + result.classificacao + '".',
      pageW / 2, 114, { align: 'center', maxWidth: pageW - 50 }
    );

    // Linha de assinatura
    doc.setDrawColor(150, 140, 130);
    doc.setLineWidth(0.4);
    doc.line(pageW / 2 - 45, 142, pageW / 2 + 45, 142);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Rio Sulense', pageW / 2, 149, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 95);
    doc.text('Treinamento e Desenvolvimento', pageW / 2, 154, { align: 'center' });

    doc.save('Certificado_RioSulense_' + result.nome.replace(/\s+/g, '_') + '.pdf');
  }).catch(function (err) {
    alert('Erro ao gerar certificado: ' + err.message);
  });
}

/* ---------------------------------------------------------
   13. QR CODE (gerado via biblioteca externa qrcode.js / CDN)
   --------------------------------------------------------- */
function ensureQRCodeLoaded() {
  return new Promise(function (resolve, reject) {
    if (window.QRCode) { resolve(); return; }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
    script.onload = function () { resolve(); };
    script.onerror = function () { reject(new Error('Não foi possível carregar o gerador de QR Code.')); };
    document.head.appendChild(script);
  });
}

function renderQRCode() {
  const wrap = document.getElementById('qrWrap');
  wrap.innerHTML = '<p style="font-size:13px;color:#999;">Gerando QR Code...</p>';
  ensureQRCodeLoaded().then(function () {
    wrap.innerHTML = '';
    new window.QRCode(wrap, {
      text: window.location.href,
      width: 200,
      height: 200,
      colorDark: '#1B1B1F',
      colorLight: '#FFFFFF',
      correctLevel: window.QRCode.CorrectLevel.H,
    });
  }).catch(function () {
    wrap.innerHTML = '<p style="font-size:13px;color:#E53A3A;">Não foi possível gerar o QR Code. Verifique sua conexão com a internet.</p>';
  });
}

/* ---------------------------------------------------------
   14. MODO ADMINISTRADOR
   --------------------------------------------------------- */
function renderAdminQuestionsTable() {
  document.getElementById('adminTotalPerguntas').textContent = state.allQuestions.length;
  const tbody = document.querySelector('#adminQuestionsTable tbody');
  tbody.innerHTML = state.allQuestions.map(function (q, i) {
    return '<tr>' +
      '<td>' + (i + 1) + '</td>' +
      '<td>' + escapeHtml(q.pergunta) + '</td>' +
      '<td>' + escapeHtml(q.categoria) + '</td>' +
      '<td>' + escapeHtml(q.nivel) + '</td>' +
      '<td>' + escapeHtml(q.correta) + '</td>' +
      '</tr>';
  }).join('');
}

function handleCSVImport(file) {
  const statusEl = document.getElementById('csvImportStatus');
  statusEl.textContent = 'Lendo arquivo...';
  statusEl.style.color = '#999';

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const questions = parseCSV(e.target.result);
      if (questions.length === 0) throw new Error('Nenhuma pergunta válida encontrada.');
      state.allQuestions = questions;
      saveQuestionsToLocalStorage(questions);
      renderAdminQuestionsTable();
      statusEl.style.color = '#1FAA59';
      statusEl.textContent = '✔ ' + questions.length + ' perguntas importadas com sucesso!';
    } catch (err) {
      statusEl.style.color = '#E53A3A';
      statusEl.textContent = '✖ Erro ao importar: ' + err.message;
    }
  };
  reader.onerror = function () {
    statusEl.style.color = '#E53A3A';
    statusEl.textContent = '✖ Erro ao ler o arquivo.';
  };
  reader.readAsText(file, 'UTF-8');
}

function exportResultsToExcel() {
  const results = getAllResults();
  if (results.length === 0) {
    alert('Ainda não há resultados registrados neste navegador.');
    return;
  }
  const header = ['Nome', 'Empresa', 'Cidade', 'Acertos', 'Erros', 'Percentual', 'Tempo (s)', 'Pontuação', 'Classificação', 'Data'];
  const rows = results.map(function (r) {
    return [
      r.nome, r.empresa, r.cidade, r.acertos, r.erros, r.percentual + '%',
      r.tempoSegundos, r.pontuacao, r.classificacao, new Date(r.data).toLocaleString('pt-BR'),
    ];
  });

  const csvLines = [header.join(';')].concat(rows.map(function (row) {
    return row.map(function (cell) {
      const str = String(cell == null ? '' : cell);
      return str.indexOf(';') !== -1 ? '"' + str.replace(/"/g, '""') + '"' : str;
    }).join(';');
  }));

  const csvContent = '\uFEFF' + csvLines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'resultados_rio_sulense_' + Date.now() + '.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function setupAdminTabs() {
  document.querySelectorAll('.admin-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.admin-tab').forEach(function (t) { t.classList.remove('active'); });
      document.querySelectorAll('.admin-panel').forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
      if (tab.dataset.tab === 'ranking') renderAdminRankingStatus();
    });
  });
}

function renderAdminRankingStatus() {
  const status = document.getElementById('clearRankingStatus');
  const count = getRanking().length;
  status.style.color = '#666';
  status.textContent = count + ' participante(s) atualmente no ranking.';
}

/* ---------------------------------------------------------
   15. INICIALIZAÇÃO E EVENT LISTENERS
   --------------------------------------------------------- */
function initAudioToggle() {
  const btn = document.getElementById('audioToggle');
  const onIcon = document.getElementById('iconSoundOn');
  const offIcon = document.getElementById('iconSoundOff');
  btn.addEventListener('click', function () {
    state.soundEnabled = !state.soundEnabled;
    onIcon.style.display = state.soundEnabled ? 'block' : 'none';
    offIcon.style.display = state.soundEnabled ? 'none' : 'block';
    if (state.soundEnabled) Sound.click();
  });
}

function initStartForm() {
  const form = document.getElementById('formStart');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const nome = document.getElementById('inputNome').value.trim();
    const empresa = document.getElementById('inputEmpresa').value.trim();
    const cidade = document.getElementById('inputCidade').value.trim();
    if (!nome || !empresa || !cidade) return;

    state.player = { nome: nome, empresa: empresa, cidade: cidade };
    document.getElementById('playerName').textContent = nome;
    document.getElementById('playerInitial').textContent = getInitial(nome);

    if (state.allQuestions.length === 0) {
      alert('As perguntas ainda estão carregando. Aguarde um instante e tente novamente.');
      return;
    }
    Sound.click();
    startQuiz();
  });
}

function initModals() {
  document.querySelectorAll('[data-close]').forEach(function (btn) {
    btn.addEventListener('click', function () { closeModal(btn.dataset.close); });
  });
  document.querySelectorAll('.modal-overlay').forEach(function (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.classList.remove('show');
    });
  });

  document.getElementById('btnShowRanking').addEventListener('click', function () {
    renderRanking();
    openModal('modalRanking');
  });
  document.getElementById('btnSeeRanking').addEventListener('click', function () {
    renderRanking();
    openModal('modalRanking');
  });
  document.getElementById('btnShowQR').addEventListener('click', function () {
    openModal('modalQR');
    renderQRCode();
  });
}

function initResultActions() {
  document.getElementById('btnCertificate').addEventListener('click', generateCertificate);
  document.getElementById('btnRestart').addEventListener('click', function () {
    showScreen('screen-start');
  });
}

function initAdminAccess() {
  // Acesso oculto: 5 cliques rápidos no botão invisível no canto inferior direito
  let clickCount = 0;
  let clickTimer = null;
  document.getElementById('adminTrigger').addEventListener('click', function () {
    clickCount++;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(function () { clickCount = 0; }, 1500);
    if (clickCount >= 5) {
      clickCount = 0;
      renderAdminQuestionsTable();
      openModal('modalAdmin');
    }
  });

  // Acesso alternativo via teclado: Ctrl+Shift+A
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === 'A') {
      renderAdminQuestionsTable();
      openModal('modalAdmin');
    }
  });

  setupAdminTabs();

  document.getElementById('csvFileInput').addEventListener('change', function (e) {
    if (e.target.files && e.target.files[0]) {
      handleCSVImport(e.target.files[0]);
    }
  });

  document.getElementById('btnExportExcel').addEventListener('click', exportResultsToExcel);

  document.getElementById('btnClearRanking').addEventListener('click', function () {
    if (confirm('Tem certeza que deseja apagar todo o ranking? Esta ação não pode ser desfeita.')) {
      clearRanking();
      renderAdminRankingStatus();
    }
  });
}

function init() {
  initAudioToggle();
  initStartForm();
  initModals();
  initResultActions();
  initAdminAccess();

  loadQuestionsFromCSV(CONFIG.csvDefaultPath)
    .then(function (questions) {
      console.log('Perguntas carregadas:', questions.length);
    })
    .catch(function (err) {
      console.error('Erro ao carregar perguntas:', err);
      const subtitle = document.querySelector('.start-subtitle');
      if (subtitle) {
        subtitle.innerHTML = '⚠️ Não foi possível carregar o arquivo <code>perguntas.csv</code>. ' +
          'Verifique se ele está na mesma pasta do index.html, ou importe um novo arquivo pelo Modo Administrador.';
        subtitle.style.color = '#E53A3A';
      }
    });
}

document.addEventListener('DOMContentLoaded', init);
