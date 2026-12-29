(() => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const gameShell = document.querySelector(".game-shell");
  const overlayCard = document.querySelector(".overlay-card");

  // HUD elements
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const hudCombo = document.getElementById("hud-combo");
  const hudState = document.getElementById("hud-state");
  const hudWave = document.getElementById("hud-wave");
  const hudTimer = document.getElementById("hud-timer");
  const hudBots = document.getElementById("hud-bots");
  const hudHpFill = document.getElementById("hud-hp-fill");
  const hudHpText = document.getElementById("hud-hp-text");

  // Buttons & Overlay
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySubtitle = document.getElementById("overlay-subtitle");
  const overlayStats = document.getElementById("overlay-stats");
  const finalScore = document.getElementById("final-score");
  const finalBots = document.getElementById("final-bots");
  const finalCombo = document.getElementById("final-combo");
  const btnStart = document.getElementById("btn-start");
  const btnLevels = document.getElementById("btn-levels");
  const btnLevelsBack = document.getElementById("btn-levels-back");
  const btnInstructions = document.getElementById("btn-instructions");
  const btnInstructionsBack = document.getElementById("btn-instructions-back");
  const panelLevels = document.getElementById("panel-levels");
  const panelInstructions = document.getElementById("panel-instructions");
  const levelGrid = document.getElementById("level-grid");
  const btnPause = document.getElementById("btn-pause");
  const btnBack = document.getElementById("btn-back");
  const panelBack = document.getElementById("panel-back");
  const btnConfirmMenu = document.getElementById("btn-confirm-menu");
  const btnConfirmExit = document.getElementById("btn-confirm-exit");
  const btnConfirmCancel = document.getElementById("btn-confirm-cancel");
  const btnBgm = document.getElementById("btn-bgm");
  const btnSound = document.getElementById("btn-sound");
  const btnPunchLeft = document.getElementById("btn-punch-left");
  const btnPunchRight = document.getElementById("btn-punch-right");
  const playerCustomizationForm = document.getElementById("player-customization-form");
  const playerNameInput = document.getElementById("player-name-input");
  const btnResetName = document.getElementById("btn-reset-name");
  const playerAvatarSelect = document.getElementById("player-avatar-select");
  const arenaThemeSelect = document.getElementById("arena-theme-select");
  const playerCustomizationStatus = document.getElementById("player-customization-status");

  const W = canvas.width;
  const H = canvas.height;
  const FLOOR_Y = H - 96;
  const PLAYER_X = W / 2;
  const PLAYER_AVATAR_SCALE = 1.28;
  const MAX_LEVEL = 15;
  const DEFAULT_LEVEL_TIME = 180; // 3 minutes
  const FAST_CLEAR_THRESHOLD = 90; // 1.5 minutes
  const FAST_NEXT_LEVEL_TIME = 120; // 2 minutes for next level
  const SPEED_BONUS_POINTS = 500;

  const CONFIG = {
    maxHp: 5,
    punchCooldown: 0.21,
    punchDuration: 0.14,
    strikeMinDist: 42,
    strikeMaxDist: 128,
    perfectMinDist: 62,
    perfectMaxDist: 98,
    baseSpawnInterval: 1.55,
    minSpawnInterval: 0.58,
    baseBotSpeed: 138,
  };
  ctx.imageSmoothingEnabled = true;

  const STATES = {
    READY: "READY",
    FIGHTING: "FIGHTING",
    PAUSED: "PAUSED",
    GAMEOVER: "GAMEOVER",
    VICTORY: "VICTORY",
  };

  const BOT_TYPES = {
    striker: { speedMult: 1.0, hp: 1, damage: 1, points: 100, color: "#ff3b5c" },
    scout: { speedMult: 1.32, hp: 1, damage: 1, points: 130, color: "#ff8c24" },
    bruiser: { speedMult: 0.74, hp: 2, damage: 1, points: 200, color: "#b84dff" },
    hover: { speedMult: 1.14, hp: 1, damage: 1, points: 140, color: "#38bdf8" },
  };

  const BEST_KEY = "timed_punch_best_v1";
  const UNLOCKED_KEY = "timed_punch_unlocked_v1";
  const PLAYER_NAME_KEY = "robot_punch_player_name_v1";
  const PLAYER_AVATAR_KEY = "robot_punch_player_avatar_v1";
  const ARENA_THEME_KEY = "robot_punch_arena_theme_v1";
  const DEFAULT_PLAYER_NAME = "Vettaiyan";
  const PLAYER_AVATARS = ["vettaiyan", "striker", "scout", "hover", "bruiser"];
  const ARENA_THEMES = ["neon", "cyber", "alien"];
  const AVATAR_LABELS = {
    vettaiyan: "Vettaiyan",
    striker: "Striker",
    scout: "Scout",
    hover: "Hover",
    bruiser: "Bruiser",
  };
  const ARENA_THEME_LABELS = {
    neon: "Neon Stadium",
    cyber: "Cyber City",
    alien: "Alien World",
  };

  function normalizePlayerName(name) {
    return Array.from(name.trim()).slice(0, 16).join("");
  }

  function readPlayerName() {
    try {
      const savedName = localStorage.getItem(PLAYER_NAME_KEY);
      if (!savedName) return DEFAULT_PLAYER_NAME;
      const normalized = normalizePlayerName(savedName);
      if (!normalized || normalized.toLowerCase() === DEFAULT_PLAYER_NAME.toLowerCase()) {
        return DEFAULT_PLAYER_NAME;
      }
      return normalized;
    } catch {
      return DEFAULT_PLAYER_NAME;
    }
  }

  function readPreference(key, allowedValues, fallback) {
    try {
      const saved = localStorage.getItem(key);
      return allowedValues.includes(saved) ? saved : fallback;
    } catch {
      return fallback;
    }
  }

  function readBest() {
    try {
      return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest(val) {
    try {
      localStorage.setItem(BEST_KEY, String(val));
    } catch {
      // Ignore storage errors
    }
  }

  function readUnlocked() {
    try {
      const val = Number(localStorage.getItem(UNLOCKED_KEY) || 1) || 1;
      return Math.min(MAX_LEVEL, Math.max(1, val));
    } catch {
      return 1;
    }
  }

  function saveUnlocked(lvl) {
    try {
      localStorage.setItem(UNLOCKED_KEY, String(lvl));
    } catch {
      // Ignore storage errors
    }
  }

  const game = {
    state: STATES.READY,
    exited: false,
    soundOn: true,
    bgmOn: true,
    playerName: readPlayerName(),
    playerAvatar: readPreference(PLAYER_AVATAR_KEY, PLAYER_AVATARS, "vettaiyan"),
    arenaTheme: readPreference(ARENA_THEME_KEY, ARENA_THEMES, "neon"),
    score: 0,
    best: readBest(),
    combo: 1,
    maxCombo: 1,
    botsDefeated: 0,
    level: 1,
    unlockedLevel: readUnlocked(),
    levelTarget: 8,
    levelDefeated: 0,
    levelTimeLimit: DEFAULT_LEVEL_TIME,
    levelTimeLeft: DEFAULT_LEVEL_TIME,
    pausesLeft: 3,
    chancesLeft: 2,
    hp: CONFIG.maxHp,
    spawnTimer: 0.8,
    lastTime: 0,
    elapsed: 0,
    bots: [],
    particles: [],
    shockwaves: [],
    ambientSparks: Array.from({ length: 22 }, () => ({
      x: Math.random() * 960,
      y: Math.random() * 440,
      vy: 14 + Math.random() * 24,
      size: 1.5 + Math.random() * 2,
    })),
    floatingTexts: [],
    shakeTimer: 0,
    shakeMag: 0,
    player: {
      facing: 1,
      punchSide: 0,
      punchTimer: 0,
      cooldown: 0,
      hitFlash: 0,
    },
  };
  if (playerNameInput) playerNameInput.value = game.playerName;
  if (playerAvatarSelect) playerAvatarSelect.value = game.playerAvatar;
  if (arenaThemeSelect) arenaThemeSelect.value = game.arenaTheme;
  if (playerCustomizationStatus) {
    playerCustomizationStatus.textContent =
      `Name auto-saves • ${AVATAR_LABELS[game.playerAvatar]} • ${ARENA_THEME_LABELS[game.arenaTheme]}`;
  }

  // Web Audio: SFX + Robotic Arcade BGM Sequencer
  let audioCtx = null;
  let bgmTimer = null;
  let bgmStep = 0;

  function ensureAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration, type = "square", gainVal = 0.08) {
    if (!game.soundOn) return;
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(gainVal, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration);
    } catch {
      // Ignore audio errors
    }
  }

  // An original minor-key synthwave loop generated locally with Web Audio.
  const BASS_NOTES = [65.41, 65.41, 98, 65.41, 77.78, 77.78, 116.54, 58.27];
  const ARP_NOTES = [523.25, 622.25, 783.99, 932.33, 783.99, 698.46, 622.25, 783.99];
  const LEAD_NOTES = [1046.5, 0, 932.33, 783.99, 698.46, 0, 783.99, 932.33];
  const CHORDS = [
    [261.63, 311.13, 392],
    [207.65, 261.63, 311.13],
    [174.61, 207.65, 261.63],
    [196, 246.94, 293.66],
  ];

  function playSynthNote(freq, now, duration, type, volume, attack = 0.012) {
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(type === "sawtooth" ? 900 : 4200, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 3), now + duration * 0.8);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function playNoiseBurst(now, duration, volume, cutoff) {
    const ac = audioCtx;
    const length = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      samples[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const source = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    source.buffer = buffer;
    filter.type = "highpass";
    filter.frequency.setValueAtTime(cutoff, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    source.start(now);
    source.stop(now + duration);
  }

  function playBgmStep() {
    if (!game.bgmOn || game.state !== STATES.FIGHTING) return;
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;

      // Syncopated bass line and bright off-beat arpeggio.
      const bassFreq = BASS_NOTES[bgmStep % BASS_NOTES.length];
      playSynthNote(bassFreq, now, 0.2, "sawtooth", 0.07);
      if (bgmStep % 2 === 0) {
        const arpFreq = ARP_NOTES[(bgmStep / 2) % ARP_NOTES.length];
        playSynthNote(arpFreq, now, 0.16, "triangle", 0.04);
      }

      // Slow chord stabs and a memorable high-register hook.
      if (bgmStep % 4 === 0) {
        const chord = CHORDS[Math.floor(bgmStep / 4) % CHORDS.length];
        chord.forEach((freq, index) => playSynthNote(freq, now + index * 0.018, 0.46, "sine", 0.018));
        const leadFreq = LEAD_NOTES[(bgmStep / 4) % LEAD_NOTES.length];
        if (leadFreq > 0) {
          playSynthNote(leadFreq, now, 0.27, "square", 0.02);
        }
      }

      // Punchy kick, filtered-noise snare backbeat, and bright hi-hat ticks.
      if (bgmStep % 8 === 0) {
        const oscKick = ac.createOscillator();
        const gainKick = ac.createGain();
        oscKick.type = "sine";
        oscKick.frequency.setValueAtTime(150, now);
        oscKick.frequency.exponentialRampToValueAtTime(38, now + 0.14);
        gainKick.gain.setValueAtTime(0.15, now);
        gainKick.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        oscKick.connect(gainKick);
        gainKick.connect(ac.destination);
        oscKick.start(now);
        oscKick.stop(now + 0.16);
      } else if (bgmStep % 8 === 4) {
        playNoiseBurst(now, 0.18, 0.075, 900);
        playSynthNote(180, now, 0.1, "triangle", 0.028);
      }
      if (bgmStep % 2 === 1) {
        playNoiseBurst(now, 0.045, 0.012, 6500);
      }

      bgmStep = (bgmStep + 1) % 16;
    } catch {
      // Ignore BGM errors
    }
  }

  function startBgm() {
    stopBgm();
    if (!game.bgmOn) return;
    ensureAudio();
    bgmTimer = setInterval(playBgmStep, 134);
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function getBotsForLevel(lvl) {
    return 6 + lvl * 2; // Level 1: 8 bots ... Level 15: 36 bots
  }

  function setState(nextState) {
    game.state = nextState;
    if (gameShell) gameShell.classList.toggle("menu-open", nextState === STATES.READY);
    if (hudState) {
      hudState.textContent =
        nextState === STATES.GAMEOVER ? "GAME OVER" : nextState === STATES.VICTORY ? "VICTORY" : nextState;
      hudState.className = "state-badge";
      if (nextState === STATES.READY) hudState.classList.add("state-ready");
      if (nextState === STATES.FIGHTING) hudState.classList.add("state-fighting");
      if (nextState === STATES.PAUSED) hudState.classList.add("state-paused");
      if (nextState === STATES.GAMEOVER) hudState.classList.add("state-gameover");
      if (nextState === STATES.VICTORY) hudState.classList.add("state-fighting");
    }
    if (btnPause) {
      btnPause.disabled =
        nextState === STATES.READY || nextState === STATES.GAMEOVER || nextState === STATES.VICTORY;
      btnPause.textContent = nextState === STATES.PAUSED ? "▶" : `⏸ ${game.pausesLeft}`;
      btnPause.title = game.pausesLeft > 0
        ? `Pause / Resume (P / Enter) — ${game.pausesLeft} left`
        : "Next pause restarts this level";
    }
    if (btnBack) {
      btnBack.disabled =
        nextState === STATES.READY || nextState === STATES.GAMEOVER || nextState === STATES.VICTORY;
    }
    if (nextState === STATES.FIGHTING) {
      startBgm();
    } else {
      stopBgm();
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function syncHud() {
    if (hudScore) hudScore.textContent = game.score;
    if (hudBest) hudBest.textContent = game.best;
    if (hudCombo) hudCombo.textContent = `x${game.combo}`;
    if (hudBots) hudBots.textContent = `${game.levelDefeated} / ${game.levelTarget}`;
    if (hudWave) hudWave.textContent = `LEVEL ${game.level} / ${MAX_LEVEL}`;
    if (hudTimer) hudTimer.textContent = `TIME ${formatTime(game.levelTimeLeft)}`;
    const hpPct = Math.max(0, Math.round((game.hp / CONFIG.maxHp) * 100));
    if (hudHpFill) hudHpFill.style.width = `${hpPct}%`;
    if (hudHpText) hudHpText.textContent = game.hp;
  }

  function renderLevelGrid() {
    if (!levelGrid) return;
    levelGrid.innerHTML = "";
    for (let i = 1; i <= MAX_LEVEL; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-btn" + (i === game.level ? " active" : "");
      btn.textContent = i <= game.unlockedLevel ? `L${i}` : `🔒`;
      btn.disabled = i > game.unlockedLevel;
      btn.addEventListener("click", () => {
        startLevel(i, DEFAULT_LEVEL_TIME);
      });
      levelGrid.appendChild(btn);
    }
  }

  function closeInstructions() {
    if (panelInstructions) panelInstructions.classList.add("hidden");
    if (overlayCard) overlayCard.classList.remove("instructions-only");
    if (gameShell) gameShell.classList.remove("instructions-open");
  }

  function startLevel(lvl, timeLimit = DEFAULT_LEVEL_TIME) {
    closeInstructions();
    if (lvl === 1 && game.state !== STATES.VICTORY) {
      game.score = 0;
      game.combo = 1;
      game.maxCombo = 1;
      game.botsDefeated = 0;
    }
    game.level = lvl;
    game.levelTarget = getBotsForLevel(lvl);
    game.levelDefeated = 0;
    game.levelTimeLimit = timeLimit;
    game.levelTimeLeft = timeLimit;
    game.hp = CONFIG.maxHp;
    game.spawnTimer = 0.7;
    game.bots = [];
    game.particles = [];
    game.shockwaves = [];
    game.floatingTexts = [];
    game.shakeTimer = 0;
    game.player.punchSide = 0;
    game.player.punchTimer = 0;
    game.player.cooldown = 0;
    game.player.hitFlash = 0;
    bgmStep = 0;
    setState(STATES.FIGHTING);
    if (overlay) overlay.classList.add("hidden");
    if (overlayStats) overlayStats.classList.add("hidden");
    if (panelLevels) panelLevels.classList.add("hidden");
    if (overlayCard) overlayCard.classList.remove("level-selection-open");
    if (panelInstructions) panelInstructions.classList.add("hidden");
    syncHud();
  }

  function resetGame() {
    game.score = 0;
    game.combo = 1;
    game.maxCombo = 1;
    game.botsDefeated = 0;
    game.pausesLeft = 3;
    game.chancesLeft = 2;
    if (btnStart) btnStart.disabled = false;
    if (btnLevels) btnLevels.disabled = false;
    if (btnInstructions) btnInstructions.disabled = false;
    startLevel(1, DEFAULT_LEVEL_TIME);
  }

  function failLevel() {
    if (game.chancesLeft > 1) {
      game.chancesLeft -= 1;
      showEndScreen(false);
      if (overlayTitle) overlayTitle.textContent = "⚠ WARNING: YOU LOST!";
      if (overlaySubtitle) {
        overlaySubtitle.textContent = `Level ${game.level} failed! You have 1 chance left before the game restarts at Level 1.`;
      }
      if (btnStart) {
        btnStart.textContent = `RETRY LEVEL ${game.level}`;
        btnStart.dataset.nextLevel = String(game.level);
        btnStart.dataset.nextTime = String(game.levelTimeLimit);
      }
      return;
    }

    game.chancesLeft = 0;
    showEndScreen(false);
    if (overlayTitle) overlayTitle.textContent = "WARNING: RUN RESTARTING";
    if (overlaySubtitle) {
      overlaySubtitle.textContent = "Both chances are used. Starting a fresh run at Level 1 in 3 seconds.";
    }
    if (btnStart) {
      btnStart.textContent = "RESTARTING...";
      btnStart.disabled = true;
    }
    if (btnLevels) btnLevels.disabled = true;
    if (btnInstructions) btnInstructions.disabled = true;
    setTimeout(resetGame, 3000);
  }

  function togglePause() {
    if (game.state === STATES.FIGHTING) {
      if (game.pausesLeft <= 0) {
        const level = game.level;
        const timeLimit = game.levelTimeLimit;
        window.alert(`Pause limit reached. Level ${level} will restart.`);
        game.pausesLeft = 3;
        game.combo = 1;
        startLevel(level, timeLimit);
        return;
      }
      game.pausesLeft -= 1;
      setState(STATES.PAUSED);
      if (overlayTitle) overlayTitle.textContent = "PAUSED";
      if (overlaySubtitle) {
        overlaySubtitle.textContent = game.pausesLeft > 0
          ? `Take a breather (${game.pausesLeft} pauses left). Press P/Enter or click Resume.`
          : "No pauses left. Pausing again restarts this level. Press P/Enter or click Resume.";
      }
      if (overlayStats) overlayStats.classList.add("hidden");
      if (btnStart) btnStart.textContent = "RESUME";
      if (overlay) overlay.classList.remove("hidden");
    } else if (game.state === STATES.PAUSED) {
      setState(STATES.FIGHTING);
      closeInstructions();
      if (overlay) overlay.classList.add("hidden");
    }
  }

  function showEndScreen(isVictory) {
    setState(isVictory ? STATES.VICTORY : STATES.GAMEOVER);
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    syncHud();
    if (overlayTitle) overlayTitle.textContent = isVictory ? "VICTORY!" : "GAME OVER";
    if (overlaySubtitle) {
      overlaySubtitle.textContent = isVictory ? "All 15 levels cleared" : `Level ${game.level} / ${MAX_LEVEL}`;
    }
    if (finalScore) finalScore.textContent = game.score;
    if (finalBots) finalBots.textContent = game.botsDefeated;
    if (finalCombo) finalCombo.textContent = `x${game.maxCombo}`;
    if (overlayStats) overlayStats.classList.remove("hidden");
    if (btnStart) {
      delete btnStart.dataset.nextLevel;
      delete btnStart.dataset.nextTime;
      btnStart.textContent = "PLAY AGAIN";
    }
    if (overlay) overlay.classList.remove("hidden");
    playTone(isVictory ? 587.33 : 130, 0.35, isVictory ? "triangle" : "sawtooth", 0.11);
  }

  function pickBotType() {
    const r = Math.random();
    const lvl = game.level;
    if (lvl >= 4 && r < Math.min(0.28, 0.1 + lvl * 0.012)) return "bruiser";
    if (lvl >= 2 && r < 0.45) return "scout";
    if (lvl >= 3 && r < 0.7) return "hover";
    return "striker";
  }

  function spawnBot() {
    const side = Math.random() < 0.5 ? -1 : 1;
    const typeKey = pickBotType();
    const spec = BOT_TYPES[typeKey];
    // Gradual, fair speed scaling across 15 levels
    const speedScale = 1 + (game.level - 1) * 0.065;

    game.bots.push({
      type: typeKey,
      x: side === -1 ? -46 : W + 46,
      y: FLOOR_Y,
      side,
      speed: CONFIG.baseBotSpeed * speedScale * spec.speedMult,
      hp: spec.hp,
      maxHp: spec.hp,
      damage: spec.damage,
      points: spec.points,
      color: spec.color,
      windup: false,
      dead: false,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  function addFloatingText(x, y, text, color) {
    game.floatingTexts.push({ x, y, text, color, life: 0.75 });
  }

  function addParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 210;
      game.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60,
        color,
        life: 0.38 + Math.random() * 0.25,
      });
    }
  }

  function advanceLevelIfReady() {
    if (game.levelDefeated < game.levelTarget) return;
    if (game.level >= MAX_LEVEL) {
      showEndScreen(true);
      return;
    }
    const elapsedOnLevel = game.levelTimeLimit - game.levelTimeLeft;
    const isFastClear = elapsedOnLevel < FAST_CLEAR_THRESHOLD;

    if (game.level + 1 > game.unlockedLevel) {
      game.unlockedLevel = game.level + 1;
      saveUnlocked(game.unlockedLevel);
    }

    const nextTimeLimit = isFastClear ? FAST_NEXT_LEVEL_TIME : DEFAULT_LEVEL_TIME;
    if (isFastClear) {
      game.score += SPEED_BONUS_POINTS;
    }

    // Pause in menu and allow player to proceed to next level
    setState(STATES.READY);
    if (overlayTitle) overlayTitle.textContent = `LEVEL ${game.level} COMPLETE`;
    if (overlaySubtitle) {
      overlaySubtitle.textContent = isFastClear
        ? `Speed Bonus +${SPEED_BONUS_POINTS} (02:00)`
        : `Level ${game.level + 1} unlocked`;
    }
    if (finalScore) finalScore.textContent = game.score;
    if (finalBots) finalBots.textContent = game.botsDefeated;
    if (finalCombo) finalCombo.textContent = `x${game.maxCombo}`;
    if (overlayStats) overlayStats.classList.remove("hidden");
    if (btnStart) {
      btnStart.textContent = `NEXT LEVEL (L${game.level + 1})`;
      btnStart.dataset.nextLevel = String(game.level + 1);
      btnStart.dataset.nextTime = String(nextTimeLimit);
    }
    renderLevelGrid();
    if (overlay) overlay.classList.remove("hidden");
    playTone(587.33, 0.22, "triangle", 0.11);
  }

  function addShockwave(x, y, color) {
    game.shockwaves.push({ x, y, r: 10, color, life: 0.28 });
  }

  function triggerShake(mag = 6, duration = 0.14) {
    game.shakeMag = mag;
    game.shakeTimer = duration;
  }

  function triggerPunch(side) {
    if (game.state !== STATES.FIGHTING) return;
    if (game.player.cooldown > 0) return;

    game.player.facing = side;
    game.player.punchSide = side;
    game.player.punchTimer = CONFIG.punchDuration;
    game.player.cooldown = CONFIG.punchCooldown;

    let target = null;
    let bestDist = Infinity;

    for (const bot of game.bots) {
      if (bot.dead || bot.side !== side) continue;
      const dist = Math.abs(bot.x - PLAYER_X);
      if (dist >= CONFIG.strikeMinDist && dist <= CONFIG.strikeMaxDist && dist < bestDist) {
        bestDist = dist;
        target = bot;
      }
    }

    if (target) {
      const isPerfect = bestDist >= CONFIG.perfectMinDist && bestDist <= CONFIG.perfectMaxDist;
      target.hp -= 1;

      if (target.hp <= 0) {
        target.dead = true;
        const basePts = isPerfect ? Math.round(target.points * 1.5) : target.points;
        game.score += basePts * game.combo;
        game.combo = Math.min(12, game.combo + 1);
        game.maxCombo = Math.max(game.maxCombo, game.combo);
        game.botsDefeated += 1;
        game.levelDefeated += 1;

        addParticles(target.x, target.y - 44, isPerfect ? "#ffcc00" : "#00e5ff", 18);
        addShockwave(target.x, target.y - 48, isPerfect ? "#ffcc00" : "#00e5ff");
        if (isPerfect) triggerShake(6, 0.12);
        addFloatingText(
          target.x,
          target.y - 94,
          isPerfect ? "PERFECT!" : "GOOD!",
          isPerfect ? "#ffcc00" : "#2ee59d"
        );
        playTone(isPerfect ? 680 : 490, 0.09, "triangle", 0.1);
        advanceLevelIfReady();
      } else {
        target.x += target.side * 44;
        addParticles(target.x, target.y - 44, "#b84dff", 10);
        addFloatingText(target.x, target.y - 94, "ARMOR CRACK!", "#b84dff");
        playTone(320, 0.08, "square", 0.09);
      }
    } else {
      game.combo = 1;
      addFloatingText(PLAYER_X + side * 65, FLOOR_Y - 82, "MISS", "#8ea0c6");
      playTone(190, 0.07, "sine", 0.06);
    }

    syncHud();
  }

  function update(dt) {
    game.elapsed += dt;
    if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - dt);

    for (const s of game.ambientSparks) {
      s.y -= s.vy * dt;
      if (s.y < 10) {
        s.y = FLOOR_Y - 10;
        s.x = Math.random() * W;
      }
    }

    if (game.state !== STATES.FIGHTING) return;

    game.levelTimeLeft = Math.max(0, game.levelTimeLeft - dt);
    if (hudTimer) hudTimer.textContent = `TIME ${formatTime(game.levelTimeLeft)}`;
    if (game.levelTimeLeft <= 0) {
      failLevel();
      return;
    }

    if (game.player.cooldown > 0) game.player.cooldown = Math.max(0, game.player.cooldown - dt);
    if (game.player.punchTimer > 0) {
      game.player.punchTimer = Math.max(0, game.player.punchTimer - dt);
      if (game.player.punchTimer === 0) game.player.punchSide = 0;
    }
    if (game.player.hitFlash > 0) game.player.hitFlash = Math.max(0, game.player.hitFlash - dt);

    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnBot();
      const interval = Math.max(
        CONFIG.minSpawnInterval,
        CONFIG.baseSpawnInterval - (game.level - 1) * 0.065
      );
      game.spawnTimer = interval * (0.82 + Math.random() * 0.36);
    }

    for (const bot of game.bots) {
      if (bot.dead) continue;
      bot.x += -bot.side * bot.speed * dt;
      const dist = Math.abs(bot.x - PLAYER_X);
      bot.windup = dist <= CONFIG.strikeMaxDist && dist >= CONFIG.strikeMinDist;

      if (dist < 34) {
        bot.dead = true;
        game.hp = Math.max(0, game.hp - bot.damage);
        game.combo = 1;
        game.player.hitFlash = 0.25;
        triggerShake(9, 0.18);
        addParticles(PLAYER_X, FLOOR_Y - 40, "#ff3b5c", 14);
        addFloatingText(PLAYER_X, FLOOR_Y - 102, `-${bot.damage} HP`, "#ff3b5c");
        playTone(110, 0.18, "sawtooth", 0.12);
        syncHud();

        if (game.hp <= 0) {
          failLevel();
          return;
        }
      }
    }

    game.bots = game.bots.filter((b) => !b.dead);

    for (const p of game.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);

    for (const sw of game.shockwaves) {
      sw.r += 240 * dt;
      sw.life -= dt;
    }
    game.shockwaves = game.shockwaves.filter((sw) => sw.life > 0);

    for (const t of game.floatingTexts) {
      t.y -= 42 * dt;
      t.life -= dt;
    }
    game.floatingTexts = game.floatingTexts.filter((t) => t.life > 0);
  }

  function drawAlienArena() {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, "#050817");
    sky.addColorStop(0.48, "#171b48");
    sky.addColorStop(1, "#56365f");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    const nebula = ctx.createRadialGradient(510, 204, 12, 510, 204, 390);
    nebula.addColorStop(0, "rgba(113, 62, 173, 0.22)");
    nebula.addColorStop(0.58, "rgba(49, 88, 161, 0.12)");
    nebula.addColorStop(1, "rgba(20, 33, 75, 0)");
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    const stars = [
      [34, 45], [92, 83], [125, 31], [242, 57], [303, 35], [365, 101],
      [450, 41], [565, 77], [634, 31], [701, 92], [877, 43], [931, 82],
      [51, 178], [355, 167], [626, 146], [915, 191], [204, 133], [276, 188],
      [413, 125], [491, 86], [546, 171], [684, 49], [754, 154], [862, 117],
      [48, 112], [324, 145], [592, 40], [744, 32], [895, 168], [152, 202],
      [473, 194], [809, 75], [943, 143], [229, 96], [393, 70], [657, 194],
    ];
    for (const [sx, sy] of stars) {
      ctx.globalAlpha = 0.3 + (Math.sin(game.elapsed * 1.8 + sx) + 1) * 0.32;
      ctx.fillStyle = sx % 2 ? "#b3ffe9" : "#ffe6b5";
      ctx.beginPath();
      ctx.arc(sx, sy, sx % 3 === 0 ? 1.8 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(165, 119);
    ctx.shadowColor = "#7affdf";
    ctx.shadowBlur = 34;
    ctx.fillStyle = "rgba(112, 255, 222, 0.08)";
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(120, 239, 223, 0.42)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(165, 119, 104, 22, -0.18, 0, Math.PI * 2);
    ctx.stroke();

    const planet = ctx.createRadialGradient(153, 100, 8, 165, 119, 105);
    planet.addColorStop(0, "#b8ffdf");
    planet.addColorStop(0.42, "#4db5a8");
    planet.addColorStop(0.78, "#315d8f");
    planet.addColorStop(1, "#292951");
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(165, 119, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(165, 119, 70, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(186, 255, 218, 0.2)";
    ctx.lineWidth = 8;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(165, 91 + i * 20, 78, 7, -0.1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(174, 255, 227, 0.62)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(165, 119, 104, 22, -0.18, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();

    const moon = ctx.createRadialGradient(785, 87, 5, 800, 115, 58);
    moon.addColorStop(0, "#f5edbd");
    moon.addColorStop(0.55, "#a9cdb6");
    moon.addColorStop(1, "#6576a2");
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(800, 115, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(76, 80, 126, 0.28)";
    ctx.beginPath();
    ctx.arc(788, 101, 8, 0, Math.PI * 2);
    ctx.arc(814, 124, 5, 0, Math.PI * 2);
    ctx.arc(794, 131, 3, 0, Math.PI * 2);
    ctx.fill();

    const aurora = ctx.createLinearGradient(0, 90, 0, 265);
    aurora.addColorStop(0, "rgba(72, 255, 208, 0)");
    aurora.addColorStop(0.42, "rgba(72, 255, 208, 0.17)");
    aurora.addColorStop(0.72, "rgba(135, 105, 255, 0.1)");
    aurora.addColorStop(1, "rgba(117, 96, 235, 0)");
    const auroraDrift = Math.sin(game.elapsed * 0.24) * 26;
    ctx.fillStyle = aurora;
    ctx.beginPath();
    ctx.moveTo(0, 220 + auroraDrift);
    ctx.bezierCurveTo(220, 90 - auroraDrift, 410, 260 + auroraDrift, 610, 142);
    ctx.bezierCurveTo(760, 70 + auroraDrift, 850, 150 - auroraDrift, W, 108);
    ctx.lineTo(W, 218);
    ctx.bezierCurveTo(740, 262 - auroraDrift, 550, 196 + auroraDrift, 360, 278);
    ctx.bezierCurveTo(190, 348, 95, 231 - auroraDrift, 0, 300);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#211d3d";
    ctx.beginPath();
    ctx.moveTo(0, 327);
    ctx.lineTo(0, 300);
    ctx.lineTo(76, 251);
    ctx.lineTo(126, 282);
    ctx.lineTo(216, 226);
    ctx.lineTo(278, 278);
    ctx.lineTo(376, 246);
    ctx.lineTo(448, 291);
    ctx.lineTo(548, 228);
    ctx.lineTo(627, 279);
    ctx.lineTo(731, 236);
    ctx.lineTo(812, 286);
    ctx.lineTo(906, 235);
    ctx.lineTo(W, 275);
    ctx.lineTo(W, FLOOR_Y);
    ctx.lineTo(0, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    const terrain = ctx.createLinearGradient(0, 295, 0, FLOOR_Y);
    terrain.addColorStop(0, "#42305f");
    terrain.addColorStop(0.45, "#26364d");
    terrain.addColorStop(1, "#172338");
    ctx.fillStyle = terrain;
    ctx.beginPath();
    ctx.moveTo(0, 349);
    ctx.bezierCurveTo(120, 302, 196, 363, 310, 326);
    ctx.bezierCurveTo(442, 280, 545, 364, 659, 324);
    ctx.bezierCurveTo(776, 286, 861, 350, W, 308);
    ctx.lineTo(W, FLOOR_Y);
    ctx.lineTo(0, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    for (const [x, base, height] of [[37, 391, 72], [118, 407, 49], [833, 394, 78], [916, 410, 54]]) {
      ctx.fillStyle = "#192a3b";
      ctx.beginPath();
      ctx.moveTo(x - 11, base);
      ctx.lineTo(x - 5, base - height * 0.58);
      ctx.lineTo(x, base - height);
      ctx.lineTo(x + 8, base - height * 0.55);
      ctx.lineTo(x + 13, base);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(103, 239, 204, 0.62)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, base - height + 5);
      ctx.lineTo(x - 5, base - height * 0.58);
      ctx.lineTo(x - 8, base - 4);
      ctx.stroke();
      ctx.fillStyle = "#8fffc9";
      ctx.beginPath();
      ctx.arc(x, base - height + 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawUfo(baseX, baseY, scale, phase) {
      const x = baseX + Math.sin(game.elapsed * 0.32 + phase) * 24;
      const y = baseY + Math.sin(game.elapsed * 1.2 + phase) * 5;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      const beam = ctx.createLinearGradient(0, 8, 0, 126);
      beam.addColorStop(0, "rgba(99, 255, 213, 0.18)");
      beam.addColorStop(1, "rgba(99, 255, 213, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-54, 126);
      ctx.lineTo(54, 126);
      ctx.lineTo(12, 8);
      ctx.closePath();
      ctx.fill();

      ctx.shadowColor = "#74ffe1";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.ellipse(0, 1, 48, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#bac8d1";
      ctx.beginPath();
      ctx.ellipse(0, -3, 38, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(121, 255, 223, 0.88)";
      ctx.beginPath();
      ctx.ellipse(0, -7, 17, 12, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#17283c";
      ctx.beginPath();
      ctx.ellipse(0, 1, 48, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let light = -2; light <= 2; light++) {
        ctx.fillStyle = (light + Math.floor(game.elapsed * 5)) % 2 === 0 ? "#b3ff8b" : "#77f6ed";
        ctx.beginPath();
        ctx.arc(light * 15, 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawUfo(257, 176, 0.92, 0);
    drawUfo(727, 207, 0.7, 2.2);
    drawUfo(500, 119, 0.42, 4.1);

    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    floor.addColorStop(0, "#292943");
    floor.addColorStop(0.18, "#171b31");
    floor.addColorStop(1, "#070a17");
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.fillStyle = "rgba(255, 122, 184, 0.13)";
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, FLOOR_Y + 17, 430, 50, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(119, 239, 236, 0.2)";
    ctx.lineWidth = 1;
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(PLAYER_X + i * 52, FLOOR_Y);
      ctx.lineTo(PLAYER_X + i * 126, H);
      ctx.stroke();
    }
    for (let y = FLOOR_Y + 14; y < H; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = "rgba(255, 195, 115, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, FLOOR_Y + 23, 188, 31, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#ff9f87";
    ctx.fillRect(0, FLOOR_Y - 3, W, 2);
    ctx.fillStyle = `rgba(106, 229, 208, ${0.58 + Math.sin(game.elapsed * 4) * 0.2})`;
    ctx.fillRect(0, FLOOR_Y, W, 3);
    const floorGlow = ctx.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 34);
    floorGlow.addColorStop(0, "rgba(106, 229, 208, 0.16)");
    floorGlow.addColorStop(1, "rgba(106, 229, 208, 0)");
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, FLOOR_Y, W, 34);

    [-1, 1].forEach((side) => {
      const zx = side === -1 ? PLAYER_X - CONFIG.strikeMaxDist : PLAYER_X + CONFIG.strikeMinDist;
      const zw = CONFIG.strikeMaxDist - CONFIG.strikeMinDist;
      ctx.fillStyle = "rgba(106, 229, 208, 0.18)";
      ctx.fillRect(zx, FLOOR_Y - 10, zw, 10);
      ctx.fillStyle = "rgba(106, 229, 208, 0.08)";
      ctx.fillRect(zx, FLOOR_Y - 40, zw, 30);
      ctx.fillStyle = "rgba(255, 202, 112, 0.82)";
      ctx.fillRect(
        side === -1 ? PLAYER_X - CONFIG.perfectMaxDist : PLAYER_X + CONFIG.perfectMinDist,
        FLOOR_Y - 12,
        CONFIG.perfectMaxDist - CONFIG.perfectMinDist,
        3
      );
      ctx.fillStyle = "rgba(238, 241, 220, 0.6)";
      for (let mark = 0; mark < 4; mark++) {
        const markX = zx + 9 + mark * 16;
        ctx.fillRect(markX, FLOOR_Y - 7, 7, 2);
      }
    });
  }

  function drawThemeFloor(colors) {
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    floor.addColorStop(0, colors.floorTop);
    floor.addColorStop(1, colors.floorBottom);
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    ctx.fillStyle = colors.floorGlow;
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, FLOOR_Y + 18, 430, 50, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(PLAYER_X + i * 52, FLOOR_Y);
      ctx.lineTo(PLAYER_X + i * 126, H);
      ctx.stroke();
    }
    for (let y = FLOOR_Y + 14; y < H; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    ctx.fillStyle = colors.horizon;
    ctx.fillRect(0, FLOOR_Y - 3, W, 3);
    ctx.fillStyle = colors.zone;
    ctx.fillRect(0, FLOOR_Y, W, 2);
    [-1, 1].forEach((side) => {
      const zoneX = side === -1 ? PLAYER_X - CONFIG.strikeMaxDist : PLAYER_X + CONFIG.strikeMinDist;
      const zoneWidth = CONFIG.strikeMaxDist - CONFIG.strikeMinDist;
      ctx.fillStyle = colors.zone;
      ctx.fillRect(zoneX, FLOOR_Y - 30, zoneWidth, 30);
      ctx.fillStyle = colors.perfect;
      ctx.fillRect(
        side === -1 ? PLAYER_X - CONFIG.perfectMaxDist : PLAYER_X + CONFIG.perfectMinDist,
        FLOOR_Y - 12,
        CONFIG.perfectMaxDist - CONFIG.perfectMinDist,
        3
      );
      ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
      for (let mark = 0; mark < 4; mark++) {
        ctx.fillRect(zoneX + 9 + mark * 16, FLOOR_Y - 7, 7, 2);
      }
    });
  }

  function drawNeonArena() {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, "#080b20");
    sky.addColorStop(0.58, "#20224f");
    sky.addColorStop(1, "#804478");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    const centerGlow = ctx.createRadialGradient(PLAYER_X, 245, 12, PLAYER_X, 245, 360);
    centerGlow.addColorStop(0, "rgba(255, 92, 178, 0.28)");
    centerGlow.addColorStop(0.62, "rgba(95, 89, 234, 0.13)");
    centerGlow.addColorStop(1, "rgba(13, 16, 43, 0)");
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    for (const [x, width, height] of [[0, 112, 124], [128, 74, 81], [216, 92, 116], [652, 84, 105], [748, 90, 75], [854, 106, 132]]) {
      ctx.fillStyle = "#10152d";
      ctx.fillRect(x, FLOOR_Y - height, width, height);
      ctx.fillStyle = "rgba(142, 135, 255, 0.3)";
      ctx.fillRect(x, FLOOR_Y - height, width, 3);
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < Math.floor(width / 20); col++) {
          ctx.fillStyle = (row + col) % 3 === 0 ? "rgba(255, 112, 198, 0.72)" : "rgba(88, 224, 255, 0.38)";
          ctx.fillRect(x + 8 + col * 20, FLOOR_Y - height + 12 + row * 15, 8, 4);
        }
      }
    }

    for (let arch = 0; arch < 5; arch++) {
      ctx.strokeStyle = arch % 2 === 0 ? "rgba(94, 236, 255, 0.3)" : "rgba(255, 113, 207, 0.24)";
      ctx.lineWidth = arch === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.ellipse(PLAYER_X, 253, 118 + arch * 50, 82 + arch * 27, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.shadowColor = "#8ff9ff";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#c8ffff";
    ctx.font = "700 14px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("NEON LEAGUE", PLAYER_X, 91);
    ctx.restore();

    for (const [x, color] of [[65, "#56e9ff"], [895, "#ff6dcb"]]) {
      const beam = ctx.createLinearGradient(x, 30, PLAYER_X, FLOOR_Y);
      beam.addColorStop(0, `${color}66`);
      beam.addColorStop(1, `${color}00`);
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 9, 30);
      ctx.lineTo(x + 9, 30);
      ctx.lineTo(x + (PLAYER_X - x) * 0.28, FLOOR_Y);
      ctx.lineTo(x + (PLAYER_X - x) * 0.72, FLOOR_Y);
      ctx.closePath();
      ctx.fill();
    }

    drawThemeFloor({
      floorTop: "#272341",
      floorBottom: "#090d1d",
      floorGlow: "rgba(255, 84, 196, 0.13)",
      grid: "rgba(104, 221, 255, 0.2)",
      horizon: "#ff75c7",
      zone: "rgba(91, 222, 255, 0.18)",
      perfect: "rgba(255, 218, 120, 0.9)",
    });
  }

  function drawCyberArena() {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, "#050f20");
    sky.addColorStop(0.58, "#0b3450");
    sky.addColorStop(1, "#18566a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    const haze = ctx.createRadialGradient(PLAYER_X, 250, 12, PLAYER_X, 250, 360);
    haze.addColorStop(0, "rgba(37, 235, 206, 0.2)");
    haze.addColorStop(0.62, "rgba(23, 112, 166, 0.12)");
    haze.addColorStop(1, "rgba(5, 15, 33, 0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    const towers = [
      [0, 90, 182], [96, 95, 126], [198, 76, 158], [282, 105, 99],
      [574, 104, 112], [687, 78, 162], [774, 90, 128], [872, 88, 190],
    ];
    for (const [x, width, height] of towers) {
      ctx.fillStyle = "#081a30";
      ctx.fillRect(x, FLOOR_Y - height, width, height);
      ctx.strokeStyle = "rgba(63, 241, 220, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, FLOOR_Y - height + 3, width - 6, height - 3);
      for (let row = 0; row < Math.floor(height / 18); row++) {
        for (let col = 0; col < Math.floor(width / 17); col++) {
          ctx.fillStyle = (row + col) % 4 === 0 ? "rgba(255, 190, 91, 0.72)" : "rgba(59, 229, 218, 0.4)";
          ctx.fillRect(x + 9 + col * 17, FLOOR_Y - height + 10 + row * 18, 6, 8);
        }
      }
    }

    ctx.fillStyle = "#0a2038";
    ctx.fillRect(0, FLOOR_Y - 78, W, 10);
    ctx.fillStyle = "rgba(49, 255, 229, 0.72)";
    ctx.fillRect(0, FLOOR_Y - 68, W, 3);
    ctx.strokeStyle = "rgba(112, 255, 220, 0.56)";
    ctx.lineWidth = 2;
    for (let x = 25; x < W; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y - 78);
      ctx.lineTo(x + 18, FLOOR_Y - 96);
      ctx.lineTo(x + 44, FLOOR_Y - 96);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(80, 255, 217, 0.8)";
    ctx.font = "700 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ROBOT PUNCH // SECTOR 09", PLAYER_X, 67);

    drawThemeFloor({
      floorTop: "#163343",
      floorBottom: "#06101e",
      floorGlow: "rgba(37, 235, 206, 0.14)",
      grid: "rgba(77, 255, 221, 0.19)",
      horizon: "#37f0d2",
      zone: "rgba(46, 232, 210, 0.17)",
      perfect: "rgba(255, 193, 91, 0.9)",
    });
  }

  function drawArena() {
    const isMenu = game.state !== STATES.FIGHTING && game.state !== STATES.PAUSED;
    const theme = isMenu ? "neon" : game.arenaTheme;
    if (theme === "alien") drawAlienArena();
    else if (theme === "cyber") drawCyberArena();
    else drawNeonArena();
  }

  function drawPlayerRobot() {
    const hit = game.player.hitFlash > 0;
    const bob = Math.sin(game.elapsed * 5.5) * 2.5;
    if (game.playerAvatar !== "vettaiyan") {
      const avatar = BOT_TYPES[game.playerAvatar];
      if (avatar) {
        drawOpponentBot({
          type: game.playerAvatar,
          x: PLAYER_X,
          y: FLOOR_Y + bob,
          side: game.player.facing,
          color: avatar.color,
          windup: false,
          bobPhase: 1,
          playerControlled: true,
          punchSide: game.player.punchSide,
        });
        drawPlayerNameplate();
        return;
      }
    }

    ctx.save();
    ctx.translate(PLAYER_X, FLOOR_Y + bob);
    ctx.scale(PLAYER_AVATAR_SCALE, PLAYER_AVATAR_SCALE);

    // Twin glowing cyber-wings to make player robot distinct
    ctx.fillStyle = "rgba(0, 229, 255, 0.35)";
    ctx.beginPath();
    ctx.moveTo(-18, -82);
    ctx.lineTo(-42, -96);
    ctx.lineTo(-34, -56);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, -82);
    ctx.lineTo(42, -96);
    ctx.lineTo(34, -56);
    ctx.closePath();
    ctx.fill();

    if (game.combo >= 3) {
      ctx.strokeStyle = "rgba(255, 204, 0, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -54, 42 + Math.sin(game.elapsed * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(106, 229, 208, 0.3)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#171b2c";
    ctx.fillRect(-18, -27, 13, 25);
    ctx.fillRect(5, -27, 13, 25);
    ctx.fillStyle = "#d4c9a7";
    ctx.fillRect(-22, -7, 19, 7);
    ctx.fillRect(3, -7, 19, 7);
    ctx.fillStyle = "#596475";
    ctx.fillRect(-16, -29, 9, 4);
    ctx.fillRect(7, -29, 9, 4);

    ctx.fillStyle = hit ? "#f06561" : "#398b91";
    ctx.beginPath();
    ctx.moveTo(-20, -78);
    ctx.lineTo(-15, -90);
    ctx.lineTo(15, -90);
    ctx.lineTo(21, -78);
    ctx.lineTo(17, -34);
    ctx.lineTo(10, -27);
    ctx.lineTo(-10, -27);
    ctx.lineTo(-18, -36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#c9c5a7";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#26374a";
    ctx.fillRect(-8, -79, 16, 29);
    ctx.fillStyle = "#f4b65f";
    ctx.beginPath();
    ctx.arc(0, -64, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff0bc";
    ctx.beginPath();
    ctx.arc(0, -64, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d9d2b3";
    ctx.fillRect(-28, -84, 11, 20);
    ctx.fillRect(17, -84, 11, 20);
    ctx.fillStyle = "#75847e";
    ctx.fillRect(-30, -80, 5, 11);
    ctx.fillRect(25, -80, 5, 11);

    ctx.fillStyle = "#cfcbb6";
    ctx.beginPath();
    ctx.moveTo(-14, -111);
    ctx.lineTo(-10, -123);
    ctx.lineTo(10, -123);
    ctx.lineTo(15, -111);
    ctx.lineTo(12, -94);
    ctx.lineTo(-12, -94);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fff0bc";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#162734";
    ctx.fillRect(-11, -112, 22, 8);
    ctx.fillStyle = "#7de8d1";
    ctx.fillRect(-8, -110, 16, 3);
    ctx.fillStyle = "#f4b65f";
    ctx.fillRect(9, -122, 3, 9);
    ctx.fillRect(-17, -101, 4, 8);

    ctx.fillStyle = "#232d3c";
    ctx.fillRect(-28, -76, 9, 20);
    ctx.fillRect(19, -76, 9, 20);
    ctx.fillStyle = "#cfcbb6";
    ctx.fillRect(-29, -59, 11, 10);
    ctx.fillRect(18, -59, 11, 10);

    if (game.player.punchSide !== 0) {
      const dir = game.player.punchSide;
      ctx.fillStyle = "#f4b65f";
      ctx.fillRect(dir === 1 ? 20 : -68, -67, 48, 15);
      ctx.fillStyle = "#7de8d1";
      ctx.beginPath();
      ctx.arc(dir === 1 ? 72 : -72, -59, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff0bc";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
    drawPlayerNameplate();
  }

  function drawPlayerNameplate() {
    const avatarOffsets = { vettaiyan: 170, striker: 140, scout: 131, hover: 126, bruiser: 154 };
    const offset = avatarOffsets[game.playerAvatar] || avatarOffsets.vettaiyan;
    ctx.save();
    ctx.translate(PLAYER_X, FLOOR_Y - offset);
    const playerName = game.playerName.toUpperCase();
    ctx.font = "700 9px Segoe UI, sans-serif";
    const nameplateWidth = Math.max(84, Math.min(148, ctx.measureText(playerName).width + 24));
    ctx.fillStyle = "rgba(7, 15, 31, 0.84)";
    ctx.strokeStyle = "rgba(125, 232, 209, 0.78)";
    ctx.lineWidth = 1;
    ctx.fillRect(-nameplateWidth / 2, -10, nameplateWidth, 18);
    ctx.strokeRect(-nameplateWidth / 2, -10, nameplateWidth, 18);
    ctx.fillStyle = "#a9fff0";
    ctx.textAlign = "center";
    ctx.fillText(playerName, 0, 2);
    ctx.restore();
  }

  function drawOpponentBot(bot) {
    const stride = Math.sin(game.elapsed * 11 + bot.bobPhase) * 4;
    const hoverOffset = bot.type === "hover" ? -20 + Math.sin(game.elapsed * 6 + bot.bobPhase) * 7 : 0;
    ctx.save();
    ctx.translate(bot.x, bot.y + hoverOffset);
    if (bot.playerControlled) ctx.scale(PLAYER_AVATAR_SCALE, PLAYER_AVATAR_SCALE);

    const bodyColor = bot.windup ? "#ffd16a" : bot.color;
    const eyeX = bot.side < 0 ? 3 : -8;
    ctx.fillStyle = `${bot.color}44`;
    ctx.beginPath();
    ctx.ellipse(0, 0, bot.type === "bruiser" ? 29 : 21, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (bot.type === "hover") {
      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -48, 28, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#293044";
      ctx.fillRect(-30, -54, 9, 14);
      ctx.fillRect(21, -54, 9, 14);
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(-20, -48);
      ctx.lineTo(-12, -69);
      ctx.lineTo(12, -69);
      ctx.lineTo(21, -48);
      ctx.lineTo(12, -30);
      ctx.lineTo(-12, -30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#181c2b";
      ctx.fillRect(-13, -53, 26, 10);
      ctx.fillStyle = bot.windup ? "#fff2b0" : "#e4f6e8";
      ctx.fillRect(eyeX, -51, 6, 5);
      ctx.fillStyle = "#ffd16a";
      ctx.fillRect(-3, -27, 6, 9);
      ctx.fillStyle = "#72e7d4";
      ctx.beginPath();
      ctx.arc(0, -17, 5 + Math.sin(game.elapsed * 10) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const isBruiser = bot.type === "bruiser";
      const isScout = bot.type === "scout";
      const halfWidth = isBruiser ? 25 : isScout ? 15 : 19;
      const bodyTop = isBruiser ? -87 : isScout ? -70 : -77;
      const bodyBottom = isBruiser ? -24 : -21;
      const headWidth = isBruiser ? 21 : isScout ? 14 : 17;
      const legWidth = isBruiser ? 17 : 11;
      const legHeight = isBruiser ? 25 : 21;

      ctx.fillStyle = "#181b2a";
      ctx.fillRect(-halfWidth + 2, bodyBottom + stride * 0.45, legWidth, legHeight);
      ctx.fillRect(halfWidth - legWidth - 2, bodyBottom - stride * 0.45, legWidth, legHeight);
      ctx.fillStyle = "#495062";
      ctx.fillRect(-halfWidth, -4 + stride * 0.45, legWidth + 5, 5);
      ctx.fillRect(halfWidth - legWidth - 4, -4 - stride * 0.45, legWidth + 5, 5);

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(-halfWidth, bodyTop + 12);
      ctx.lineTo(-halfWidth + 6, bodyTop);
      ctx.lineTo(halfWidth - 6, bodyTop);
      ctx.lineTo(halfWidth, bodyTop + 12);
      ctx.lineTo(halfWidth - 4, bodyBottom);
      ctx.lineTo(-halfWidth + 4, bodyBottom);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `${bot.color}cc`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#303446";
      ctx.fillRect(-halfWidth - 5, bodyTop + 10, 9, isBruiser ? 24 : 18);
      ctx.fillRect(halfWidth - 4, bodyTop + 10, 9, isBruiser ? 24 : 18);
      ctx.fillStyle = "#25283a";
      ctx.fillRect(-headWidth, bodyTop - 16, headWidth * 2, 18);
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(-headWidth, bodyTop - 12);
      ctx.lineTo(-headWidth + 4, bodyTop - 23);
      ctx.lineTo(headWidth - 4, bodyTop - 23);
      ctx.lineTo(headWidth, bodyTop - 12);
      ctx.lineTo(headWidth - 2, bodyTop);
      ctx.lineTo(-headWidth + 2, bodyTop);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bot.windup ? "#fff2b0" : "#f4e7d0";
      ctx.fillRect(eyeX, bodyTop - 15, 7, 5);
      ctx.fillStyle = "#22283a";
      ctx.fillRect(-halfWidth + 5, bodyTop + 25, halfWidth * 2 - 10, 5);
      ctx.fillStyle = "#ffe0a2";
      ctx.fillRect(-3, bodyTop - 29, 6, 7);

      if (isScout) {
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.moveTo(-halfWidth + 1, bodyTop + 8);
        ctx.lineTo(-halfWidth - 8, bodyTop + 18);
        ctx.lineTo(-halfWidth + 2, bodyTop + 27);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(halfWidth - 1, bodyTop + 8);
        ctx.lineTo(halfWidth + 8, bodyTop + 18);
        ctx.lineTo(halfWidth - 2, bodyTop + 27);
        ctx.fill();
      }
      if (isBruiser) {
        ctx.fillStyle = "#f5c46b";
        ctx.fillRect(-8, bodyTop + 37, 16, 8);
        ctx.fillStyle = "#f3eee1";
        ctx.fillRect(-14, bodyTop + 4, 7, 3);
        ctx.fillRect(7, bodyTop + 4, 7, 3);
      }
    }

    if (bot.playerControlled && bot.punchSide !== 0) {
      const punchX = bot.punchSide === 1 ? 10 : -42;
      ctx.fillStyle = bodyColor;
      ctx.fillRect(punchX, -57, 32, 10);
      ctx.fillStyle = "#fff0bc";
      ctx.beginPath();
      ctx.arc(punchX + (bot.punchSide === 1 ? 34 : -2), -52, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (game.shakeTimer > 0) {
      const dx = (Math.random() - 0.5) * game.shakeMag * 2;
      const dy = (Math.random() - 0.5) * game.shakeMag * 2;
      ctx.translate(dx, dy);
    }

    drawArena();
    drawPlayerRobot();

    for (const bot of game.bots) {
      drawOpponentBot(bot);
    }

    for (const sw of game.shockwaves) {
      ctx.globalAlpha = Math.max(0, sw.life * 3.2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    ctx.font = "bold 16px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    for (const t of game.floatingTexts) {
      ctx.globalAlpha = Math.max(0, t.life * 1.4);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function loop(timestamp) {
    if (game.exited) return;
    if (!game.lastTime) game.lastTime = timestamp;
    const dt = Math.min(0.05, Math.max(0, (timestamp - game.lastTime) / 1000));
    game.lastTime = timestamp;

    update(dt);
    draw();
    animationFrameId = requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", (e) => {
    if (
      e.target instanceof Element &&
      e.target.closest("input, textarea, select, [contenteditable='true']")
    ) {
      return;
    }
    const key = e.key.toLowerCase();
    if (e.repeat) return;
    if (key === "a" || e.key === "ArrowLeft") {
      e.preventDefault();
      triggerPunch(-1);
    } else if (key === "d" || e.key === "ArrowRight") {
      e.preventDefault();
      triggerPunch(1);
    } else if (key === "p" || key === "enter") {
      if (
        key === "enter" &&
        e.target instanceof Element &&
        e.target.closest("button")
      ) return;
      e.preventDefault();
      togglePause();
    } else if (key === "backspace") {
      e.preventDefault();
      if (gameShell && gameShell.classList.contains("instructions-open")) {
        closeInstructions();
      } else if (panelBack && !panelBack.classList.contains("hidden")) {
        if (btnConfirmCancel) btnConfirmCancel.click();
      } else if (panelLevels && !panelLevels.classList.contains("hidden")) {
        panelLevels.classList.add("hidden");
        if (overlayCard) overlayCard.classList.remove("level-selection-open");
      } else if (
        (game.state === STATES.FIGHTING || game.state === STATES.PAUSED) &&
        btnBack &&
        !btnBack.disabled
      ) {
        btnBack.click();
      }
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (game.state !== STATES.FIGHTING) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    triggerPunch(clickX < rect.width / 2 ? -1 : 1);
  });

  if (btnStart) {
    btnStart.addEventListener("click", () => {
      if (game.state === STATES.PAUSED) {
        togglePause();
      } else if (btnStart.dataset.nextLevel) {
        const nextLvl = Number(btnStart.dataset.nextLevel);
        const nextTime = Number(btnStart.dataset.nextTime) || DEFAULT_LEVEL_TIME;
        delete btnStart.dataset.nextLevel;
        delete btnStart.dataset.nextTime;
        startLevel(nextLvl, nextTime);
      } else {
        resetGame();
      }
    });
  }

  if (
    playerCustomizationForm &&
    playerNameInput &&
    playerAvatarSelect &&
    arenaThemeSelect &&
    playerCustomizationStatus
  ) {
    if (btnResetName) {
      btnResetName.addEventListener("click", () => {
        game.playerName = DEFAULT_PLAYER_NAME;
        playerNameInput.value = DEFAULT_PLAYER_NAME;
        try {
          localStorage.setItem(PLAYER_NAME_KEY, DEFAULT_PLAYER_NAME);
          playerCustomizationStatus.textContent = `Robot name restored: ${DEFAULT_PLAYER_NAME}`;
        } catch {
          playerCustomizationStatus.textContent =
            `Robot name set to ${DEFAULT_PLAYER_NAME} for this session; it could not be saved.`;
        }
      });
    }

    playerNameInput.addEventListener("keydown", (e) => {
      e.stopPropagation();
    });

    playerNameInput.addEventListener("input", () => {
      const playerName = normalizePlayerName(playerNameInput.value);
      if (!playerName) {
        playerCustomizationStatus.textContent = "Enter a name for your robot.";
        return;
      }

      game.playerName = playerName;
      try {
        localStorage.setItem(PLAYER_NAME_KEY, playerName);
        playerCustomizationStatus.textContent = `Robot name saved: ${playerName}`;
      } catch {
        playerCustomizationStatus.textContent = `Robot name set to ${playerName} for this session; it could not be saved.`;
      }
    });

    playerCustomizationForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const playerName = normalizePlayerName(playerNameInput.value);
      if (!playerName) {
        playerCustomizationStatus.textContent = "Enter a name for your robot.";
        playerNameInput.focus();
        return;
      }

      const playerAvatar = playerAvatarSelect.value;
      const arenaTheme = arenaThemeSelect.value;
      if (!PLAYER_AVATARS.includes(playerAvatar) || !ARENA_THEMES.includes(arenaTheme)) {
        playerCustomizationStatus.textContent = "Choose a valid avatar and arena theme.";
        return;
      }

      game.playerName = playerName;
      game.playerAvatar = playerAvatar;
      game.arenaTheme = arenaTheme;
      playerNameInput.value = playerName;
      try {
        localStorage.setItem(PLAYER_NAME_KEY, playerName);
        localStorage.setItem(PLAYER_AVATAR_KEY, playerAvatar);
        localStorage.setItem(ARENA_THEME_KEY, arenaTheme);
        playerCustomizationStatus.textContent =
          `Saved: ${playerName} • ${AVATAR_LABELS[game.playerAvatar]} • ${ARENA_THEME_LABELS[game.arenaTheme]}`;
      } catch {
        playerCustomizationStatus.textContent = "Look applied for this session, but preferences could not be saved.";
      }
    });
  }

  if (btnLevels && panelLevels) {
    btnLevels.addEventListener("click", () => {
      renderLevelGrid();
      panelLevels.classList.toggle("hidden");
      if (overlayCard) {
        overlayCard.classList.toggle("level-selection-open", !panelLevels.classList.contains("hidden"));
      }
      closeInstructions();
    });
  }

  if (btnLevelsBack && panelLevels) {
    btnLevelsBack.addEventListener("click", () => {
      panelLevels.classList.add("hidden");
      if (overlayCard) overlayCard.classList.remove("level-selection-open");
    });
  }

  if (btnInstructions && panelInstructions) {
    btnInstructions.addEventListener("click", () => {
      panelInstructions.classList.remove("hidden");
      if (panelLevels) panelLevels.classList.add("hidden");
      if (overlayCard) overlayCard.classList.remove("level-selection-open");
      if (overlayCard) overlayCard.classList.add("instructions-only");
      if (gameShell) gameShell.classList.add("instructions-open");
    });
  }

  if (btnInstructionsBack) btnInstructionsBack.addEventListener("click", closeInstructions);

  if (btnPause) btnPause.addEventListener("click", togglePause);

  if (btnBack && panelBack) {
    btnBack.addEventListener("click", () => {
      if (game.state !== STATES.FIGHTING && game.state !== STATES.PAUSED) return;
      setState(STATES.PAUSED);
      if (overlayTitle) overlayTitle.textContent = "LEAVE FIGHT?";
      if (overlaySubtitle) overlaySubtitle.textContent = "";
      if (overlayStats) overlayStats.classList.add("hidden");
      if (panelLevels) panelLevels.classList.add("hidden");
      if (panelInstructions) panelInstructions.classList.add("hidden");
      panelBack.classList.remove("hidden");
      if (overlay) overlay.classList.remove("hidden");
    });
  }

  if (btnConfirmMenu) {
    btnConfirmMenu.addEventListener("click", () => {
      if (panelBack) panelBack.classList.add("hidden");
      setState(STATES.READY);
      if (overlayTitle) overlayTitle.textContent = "ROBOT PUNCH";
      if (overlaySubtitle) {
        overlaySubtitle.textContent = "Pick your fighter and arena, then punch through the robot waves.";
      }
      if (btnStart) btnStart.textContent = "START FIGHT";
      if (overlayStats) overlayStats.classList.add("hidden");
      if (overlay) overlay.classList.remove("hidden");
    });
  }

  if (btnConfirmExit) {
    btnConfirmExit.addEventListener("click", () => {
      game.exited = true;
      stopBgm();
      if (animationFrameId !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      document.body.replaceChildren();
      try {
        window.close();
      } catch {
        // The browser may refuse to close a tab it did not open by script.
      }
      if (!window.closed) {
        try {
          window.location.replace("about:blank");
        } catch {
          document.documentElement.replaceChildren();
        }
      }
    });
  }

  if (btnConfirmCancel) {
    btnConfirmCancel.addEventListener("click", () => {
      if (panelBack) panelBack.classList.add("hidden");
      setState(STATES.FIGHTING);
      if (overlay) overlay.classList.add("hidden");
    });
  }

  if (btnBgm) {
    btnBgm.addEventListener("click", () => {
      game.bgmOn = !game.bgmOn;
      btnBgm.textContent = game.bgmOn ? "BGM: ON" : "BGM: OFF";
      if (game.bgmOn && game.state === STATES.FIGHTING) startBgm();
      else stopBgm();
    });
  }

  if (btnSound) {
    btnSound.addEventListener("click", () => {
      game.soundOn = !game.soundOn;
      btnSound.textContent = game.soundOn ? "SFX: ON" : "SFX: OFF";
    });
  }

  if (btnPunchLeft) btnPunchLeft.addEventListener("click", () => triggerPunch(-1));
  if (btnPunchRight) btnPunchRight.addEventListener("click", () => triggerPunch(1));

  setState(STATES.READY);
  syncHud();
  let animationFrameId = requestAnimationFrame(loop);

  // Game Loading Progress
  const loadingScreen = document.getElementById("loading-screen");
  const loadingFill = document.getElementById("loading-fill");
  const loadingText = document.getElementById("loading-text");

  if (loadingScreen && loadingFill && loadingText) {
    let progress = 0;
    const stages = [
      "Initializing Arena...",
      `Calibrating ${game.playerName}...`,
      "Spawning Training Bots...",
      "Tuning Robotic BGM...",
      "Ready!",
    ];
    const loadTimer = setInterval(() => {
      progress = Math.min(100, progress + 4);
      loadingFill.style.width = `${progress}%`;
      const stageIdx = Math.min(stages.length - 1, Math.floor(progress / 25));
      loadingText.textContent = `${stages[stageIdx]} ${progress}%`;
      if (progress >= 100) {
        clearInterval(loadTimer);
        setTimeout(() => {
          loadingScreen.classList.add("hidden");
        }, 350);
      }
    }, 90);
  }
})();
