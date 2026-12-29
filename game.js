(() => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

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
  const btnInstructions = document.getElementById("btn-instructions");
  const panelLevels = document.getElementById("panel-levels");
  const panelInstructions = document.getElementById("panel-instructions");
  const levelGrid = document.getElementById("level-grid");
  const btnPause = document.getElementById("btn-pause");
  const btnBgm = document.getElementById("btn-bgm");
  const btnSound = document.getElementById("btn-sound");
  const btnPunchLeft = document.getElementById("btn-punch-left");
  const btnPunchRight = document.getElementById("btn-punch-right");

  const W = canvas.width;
  const H = canvas.height;
  const FLOOR_Y = H - 96;
  const PLAYER_X = W / 2;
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
    soundOn: true,
    bgmOn: true,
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
    hp: CONFIG.maxHp,
    spawnTimer: 0.8,
    lastTime: 0,
    elapsed: 0,
    bots: [],
    particles: [],
    floatingTexts: [],
    player: {
      facing: 1,
      punchSide: 0,
      punchTimer: 0,
      cooldown: 0,
      hitFlash: 0,
    },
  };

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

  // Driving 16-step cyber-robotic bass, lead & percussive pulse loop
  const BASS_NOTES = [110, 110, 220, 110, 130.81, 130.81, 146.83, 98];
  const ARP_NOTES = [440, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 659.25];
  const LEAD_NOTES = [880, 0, 783.99, 880, 1046.5, 0, 987.77, 783.99];

  function playBgmStep() {
    if (!game.bgmOn || game.state !== STATES.FIGHTING) return;
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;

      // 1. Driving octave bass
      const bassFreq = BASS_NOTES[bgmStep % BASS_NOTES.length];
      const oscBass = ac.createOscillator();
      const gainBass = ac.createGain();
      oscBass.type = "sawtooth";
      oscBass.frequency.setValueAtTime(bassFreq, now);
      gainBass.gain.setValueAtTime(0.05, now);
      gainBass.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      oscBass.connect(gainBass);
      gainBass.connect(ac.destination);
      oscBass.start(now);
      oscBass.stop(now + 0.16);

      // 2. Cyber-arp on even steps
      if (bgmStep % 2 === 0) {
        const arpFreq = ARP_NOTES[(bgmStep / 2) % ARP_NOTES.length];
        const oscArp = ac.createOscillator();
        const gainArp = ac.createGain();
        oscArp.type = "triangle";
        oscArp.frequency.setValueAtTime(arpFreq, now);
        gainArp.gain.setValueAtTime(0.03, now);
        gainArp.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        oscArp.connect(gainArp);
        gainArp.connect(ac.destination);
        oscArp.start(now);
        oscArp.stop(now + 0.14);
      }

      // 3. Robotic lead melody on every 4th step
      if (bgmStep % 4 === 0) {
        const leadFreq = LEAD_NOTES[(bgmStep / 4) % LEAD_NOTES.length];
        if (leadFreq > 0) {
          const oscLead = ac.createOscillator();
          const gainLead = ac.createGain();
          oscLead.type = "square";
          oscLead.frequency.setValueAtTime(leadFreq, now);
          gainLead.gain.setValueAtTime(0.02, now);
          gainLead.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          oscLead.connect(gainLead);
          gainLead.connect(ac.destination);
          oscLead.start(now);
          oscLead.stop(now + 0.23);
        }
      }

      // 4. Kick pulse on beats 0 and 8
      if (bgmStep % 8 === 0) {
        const oscKick = ac.createOscillator();
        const gainKick = ac.createGain();
        oscKick.type = "sine";
        oscKick.frequency.setValueAtTime(140, now);
        oscKick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        gainKick.gain.setValueAtTime(0.08, now);
        gainKick.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        oscKick.connect(gainKick);
        gainKick.connect(ac.destination);
        oscKick.start(now);
        oscKick.stop(now + 0.13);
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
    bgmTimer = setInterval(playBgmStep, 185);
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
      btnPause.textContent = nextState === STATES.PAUSED ? "▶" : "⏸";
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

  function startLevel(lvl, timeLimit = DEFAULT_LEVEL_TIME) {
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
    game.floatingTexts = [];
    game.player.punchSide = 0;
    game.player.punchTimer = 0;
    game.player.cooldown = 0;
    game.player.hitFlash = 0;
    bgmStep = 0;
    setState(STATES.FIGHTING);
    if (overlay) overlay.classList.add("hidden");
    if (overlayStats) overlayStats.classList.add("hidden");
    if (panelLevels) panelLevels.classList.add("hidden");
    if (panelInstructions) panelInstructions.classList.add("hidden");
    syncHud();
  }

  function resetGame() {
    game.score = 0;
    game.combo = 1;
    game.maxCombo = 1;
    game.botsDefeated = 0;
    startLevel(1, DEFAULT_LEVEL_TIME);
  }

  function togglePause() {
    if (game.state === STATES.FIGHTING) {
      setState(STATES.PAUSED);
      if (overlayTitle) overlayTitle.textContent = "PAUSED";
      if (overlaySubtitle) overlaySubtitle.textContent = "Take a breather. Press P or click Resume to continue.";
      if (overlayStats) overlayStats.classList.add("hidden");
      if (btnStart) btnStart.textContent = "RESUME";
      if (overlay) overlay.classList.remove("hidden");
    } else if (game.state === STATES.PAUSED) {
      setState(STATES.FIGHTING);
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
    if (overlayTitle) overlayTitle.textContent = isVictory ? "ARENA CHAMPION!" : "GAME OVER";
    if (overlaySubtitle) {
      overlaySubtitle.textContent = isVictory
        ? "You conquered all 15 levels of training robots!"
        : `Reached Level ${game.level} of ${MAX_LEVEL}. Ready for another round?`;
    }
    if (finalScore) finalScore.textContent = game.score;
    if (finalBots) finalBots.textContent = game.botsDefeated;
    if (finalCombo) finalCombo.textContent = `x${game.maxCombo}`;
    if (overlayStats) overlayStats.classList.remove("hidden");
    if (btnStart) btnStart.textContent = "PLAY AGAIN";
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
    if (overlayTitle) overlayTitle.textContent = `LEVEL ${game.level} COMPLETE!`;
    if (overlaySubtitle) {
      overlaySubtitle.textContent = isFastClear
        ? `Target achieved in under 1:30! Speed Bonus +${SPEED_BONUS_POINTS} pts. Next level: 02:00!`
        : `Target achieved! Level ${game.level + 1} is now unlocked.`;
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
    if (game.state !== STATES.FIGHTING) return;

    game.levelTimeLeft = Math.max(0, game.levelTimeLeft - dt);
    if (hudTimer) hudTimer.textContent = `TIME ${formatTime(game.levelTimeLeft)}`;
    if (game.levelTimeLeft <= 0) {
      showEndScreen(false);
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
        addParticles(PLAYER_X, FLOOR_Y - 40, "#ff3b5c", 14);
        addFloatingText(PLAYER_X, FLOOR_Y - 102, `-${bot.damage} HP`, "#ff3b5c");
        playTone(110, 0.18, "sawtooth", 0.12);
        syncHud();

        if (game.hp <= 0) {
          showEndScreen(false);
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

    for (const t of game.floatingTexts) {
      t.y -= 42 * dt;
      t.life -= dt;
    }
    game.floatingTexts = game.floatingTexts.filter((t) => t.life > 0);
  }

  function drawArena() {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, "#100d25");
    sky.addColorStop(0.48, "#282044");
    sky.addColorStop(1, "#75434b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    const stars = [
      [48, 48], [103, 91], [171, 37], [233, 79], [308, 31], [367, 99],
      [594, 55], [666, 31], [732, 90], [805, 48], [875, 78], [928, 33],
      [27, 194], [214, 162], [755, 173], [921, 205],
    ];
    ctx.fillStyle = "#ffe6b5";
    for (const [sx, sy] of stars) {
      ctx.globalAlpha = 0.45 + (Math.sin(game.elapsed * 2 + sx) + 1) * 0.25;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    const planet = ctx.createRadialGradient(476, 136, 8, 476, 136, 136);
    planet.addColorStop(0, "#ffd49b");
    planet.addColorStop(0.7, "#d77878");
    planet.addColorStop(1, "#793c68");
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(476, 136, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(476, 136, 86, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 226, 190, 0.22)";
    ctx.lineWidth = 9;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(476, 112 + i * 19, 92, 6, -0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const stands = ctx.createLinearGradient(0, 190, 0, FLOOR_Y);
    stands.addColorStop(0, "#3b2945");
    stands.addColorStop(1, "#18182d");
    ctx.fillStyle = stands;
    ctx.beginPath();
    ctx.moveTo(0, 206);
    ctx.quadraticCurveTo(PLAYER_X, 314, W, 206);
    ctx.lineTo(W, FLOOR_Y);
    ctx.lineTo(0, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    for (let row = 0; row < 5; row++) {
      const y = 247 + row * 30;
      ctx.strokeStyle = row % 2 ? "rgba(255, 174, 122, 0.22)" : "rgba(255, 211, 165, 0.15)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(PLAYER_X, y + 65, W, y);
      ctx.stroke();
      for (let x = 14; x < W; x += 26) {
        const color = (x + row * 17) % 4 === 0 ? "#ffc56e" : "#6ae5d0";
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.28 + ((x * 7 + row * 11) % 5) * 0.08;
        ctx.fillRect(x, y - 9, 3, 3);
      }
    }
    ctx.globalAlpha = 1;

    const pulse = 0.58 + Math.sin(game.elapsed * 3) * 0.16;
    for (const side of [-1, 1]) {
      const x = side < 0 ? 76 : W - 76;
      ctx.fillStyle = "#171629";
      ctx.beginPath();
      ctx.moveTo(x - 24, 126);
      ctx.lineTo(x + 24, 126);
      ctx.lineTo(x + 13, FLOOR_Y);
      ctx.lineTo(x - 13, FLOOR_Y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(255, 172, 103, ${pulse})`;
      ctx.fillRect(x - 3, 137, 6, FLOOR_Y - 137);
      ctx.fillStyle = "#f6a96b";
      ctx.fillRect(x - 31, 120, 62, 8);
      ctx.fillStyle = "#ffe1a3";
      ctx.fillRect(x - 18, 116, 36, 3);
    }

    for (const x of [236, 724]) {
      const beam = ctx.createRadialGradient(x, 177, 4, x, 280, 180);
      beam.addColorStop(0, "rgba(93, 231, 211, 0.2)");
      beam.addColorStop(1, "rgba(93, 231, 211, 0)");
      ctx.fillStyle = beam;
      ctx.fillRect(x - 180, 130, 360, FLOOR_Y - 130);
    }

    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    floor.addColorStop(0, "#25253a");
    floor.addColorStop(1, "#0b1020");
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.fillStyle = "rgba(255, 181, 119, 0.09)";
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, FLOOR_Y + 22, 380, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(135, 226, 214, 0.18)";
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

    ctx.fillStyle = "#f6a96b";
    ctx.fillRect(0, FLOOR_Y - 3, W, 3);
    ctx.fillStyle = `rgba(106, 229, 208, ${0.5 + Math.sin(game.elapsed * 4) * 0.15})`;
    ctx.fillRect(0, FLOOR_Y, W, 2);

    [-1, 1].forEach((side) => {
      const zx = side === -1 ? PLAYER_X - CONFIG.strikeMaxDist : PLAYER_X + CONFIG.strikeMinDist;
      const zw = CONFIG.strikeMaxDist - CONFIG.strikeMinDist;
      ctx.fillStyle = "rgba(106, 229, 208, 0.18)";
      ctx.fillRect(zx, FLOOR_Y - 10, zw, 10);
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

  function drawPlayerRobot() {
    const hit = game.player.hitFlash > 0;
    const bob = Math.sin(game.elapsed * 5.5) * 2.5;
    ctx.save();
    ctx.translate(PLAYER_X, FLOOR_Y + bob);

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
  }

  function drawOpponentBot(bot) {
    const stride = Math.sin(game.elapsed * 11 + bot.bobPhase) * 4;
    const hoverOffset = bot.type === "hover" ? -20 + Math.sin(game.elapsed * 6 + bot.bobPhase) * 7 : 0;
    ctx.save();
    ctx.translate(bot.x, bot.y + hoverOffset);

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

    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawArena();
    drawPlayerRobot();

    for (const bot of game.bots) {
      drawOpponentBot(bot);
    }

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
  }

  function loop(timestamp) {
    if (!game.lastTime) game.lastTime = timestamp;
    const dt = Math.min(0.05, Math.max(0, (timestamp - game.lastTime) / 1000));
    game.lastTime = timestamp;

    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (key === "a" || e.key === "ArrowLeft") {
      e.preventDefault();
      triggerPunch(-1);
    } else if (key === "d" || e.key === "ArrowRight") {
      e.preventDefault();
      triggerPunch(1);
    } else if (key === "p") {
      togglePause();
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

  if (btnLevels && panelLevels) {
    btnLevels.addEventListener("click", () => {
      renderLevelGrid();
      panelLevels.classList.toggle("hidden");
      if (panelInstructions) panelInstructions.classList.add("hidden");
    });
  }

  if (btnInstructions && panelInstructions) {
    btnInstructions.addEventListener("click", () => {
      panelInstructions.classList.toggle("hidden");
      if (panelLevels) panelLevels.classList.add("hidden");
    });
  }

  if (btnPause) btnPause.addEventListener("click", togglePause);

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
  requestAnimationFrame(loop);

  // Game Loading Progress
  const loadingScreen = document.getElementById("loading-screen");
  const loadingFill = document.getElementById("loading-fill");
  const loadingText = document.getElementById("loading-text");

  if (loadingScreen && loadingFill && loadingText) {
    let progress = 0;
    const stages = [
      "Initializing Arena...",
      "Calibrating Mecha-Guardian...",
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
