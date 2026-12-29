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
  const btnActionPause = document.getElementById("btn-action-pause");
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
      btnPause.textContent = nextState === STATES.PAUSED ? "RESUME" : "PAUSE";
    }
    if (btnActionPause) {
      btnActionPause.disabled =
        nextState === STATES.READY || nextState === STATES.GAMEOVER || nextState === STATES.VICTORY;
      btnActionPause.textContent = nextState === STATES.PAUSED ? "RESUME (P)" : "PAUSE (P)";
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
    sky.addColorStop(0, "#070b16");
    sky.addColorStop(0.55, "#101a34");
    sky.addColorStop(1, "#1a294d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Distant skyline silhouettes
    ctx.fillStyle = "#0b1223";
    const buildings = [
      [18, 150, 72], [105, 195, 55], [175, 125, 82], [272, 168, 58],
      [635, 160, 68], [718, 200, 76], [810, 135, 62], [886, 175, 54],
    ];
    for (const [bx, bh, bw] of buildings) {
      ctx.fillRect(bx, FLOOR_Y - bh, bw, bh);
    }

    // Neon dojo pillars with pulsing glow
    const pulse = 0.22 + Math.sin(game.elapsed * 3) * 0.08;
    [130, 310, 650, 830].forEach((px) => {
      ctx.fillStyle = "#121c34";
      ctx.fillRect(px - 10, 36, 20, FLOOR_Y - 36);
      ctx.fillStyle = `rgba(0, 229, 255, ${pulse})`;
      ctx.fillRect(px - 2, 36, 4, FLOOR_Y - 36);
    });

    // Center spotlight
    const spot = ctx.createRadialGradient(PLAYER_X, FLOOR_Y - 85, 20, PLAYER_X, FLOOR_Y - 60, 230);
    spot.addColorStop(0, "rgba(0, 229, 255, 0.18)");
    spot.addColorStop(1, "rgba(0, 229, 255, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(PLAYER_X - 240, 36, 480, FLOOR_Y - 36);

    // Perspective grid floor
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    ctx.strokeStyle = "rgba(0, 229, 255, 0.16)";
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(PLAYER_X + i * 48, FLOOR_Y);
      ctx.lineTo(PLAYER_X + i * 115, H);
      ctx.stroke();
    }
    for (let y = FLOOR_Y + 18; y < H; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(W, FLOOR_Y);
    ctx.stroke();

    // Strike & perfect zone pads
    [-1, 1].forEach((side) => {
      const zx = side === -1 ? PLAYER_X - CONFIG.strikeMaxDist : PLAYER_X + CONFIG.strikeMinDist;
      const zw = CONFIG.strikeMaxDist - CONFIG.strikeMinDist;
      ctx.fillStyle = "rgba(0, 229, 255, 0.14)";
      ctx.fillRect(zx, FLOOR_Y - 8, zw, 8);

      const px = side === -1 ? PLAYER_X - CONFIG.perfectMaxDist : PLAYER_X + CONFIG.perfectMinDist;
      const pw = CONFIG.perfectMaxDist - CONFIG.perfectMinDist;
      ctx.fillStyle = "rgba(255, 204, 0, 0.45)";
      ctx.fillRect(px, FLOOR_Y - 10, pw, 10);
    });
  }

  function drawPlayerRobot() {
    const hit = game.player.hitFlash > 0;
    const bob = Math.sin(game.elapsed * 5.5) * 2.5;
    ctx.save();
    ctx.translate(PLAYER_X, FLOOR_Y + bob);

    ctx.fillStyle = "rgba(0, 229, 255, 0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated legs
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-16, -24, 11, 24);
    ctx.fillRect(5, -24, 11, 24);

    // Mecha-Guardian Torso
    ctx.fillStyle = hit ? "#ff3b5c" : "#0ea5e9";
    ctx.fillRect(-20, -76, 40, 52);

    // Gold shoulder pauldrons
    ctx.fillStyle = "#ffcc00";
    ctx.fillRect(-26, -78, 10, 16);
    ctx.fillRect(16, -78, 10, 16);

    // Glowing energy core
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.arc(0, -54, 7, 0, Math.PI * 2);
    ctx.fill();

    // Helmet + Visor + Antenna
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-14, -100, 28, 22);
    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(-10, -93, 20, 6);
    ctx.fillStyle = "#ffcc00";
    ctx.fillRect(-2, -110, 4, 10);

    // Energized Plasma Punch
    if (game.player.punchSide !== 0) {
      const dir = game.player.punchSide;
      ctx.fillStyle = "#ffcc00";
      ctx.fillRect(dir === 1 ? 20 : -68, -64, 48, 14);
      ctx.fillStyle = "#00e5ff";
      ctx.beginPath();
      ctx.arc(dir === 1 ? 72 : -72, -57, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawOpponentBot(bot) {
    const stride = Math.sin(game.elapsed * 11 + bot.bobPhase) * 4;
    const hoverOffset = bot.type === "hover" ? -18 + Math.sin(game.elapsed * 6 + bot.bobPhase) * 6 : 0;
    ctx.save();
    ctx.translate(bot.x, bot.y + hoverOffset);

    const bodyColor = bot.windup ? "#ffcc00" : bot.color;

    if (bot.type === "bruiser") {
      ctx.fillStyle = bodyColor;
      ctx.fillRect(-24, -82, 48, 60);
      ctx.fillStyle = "#1e1b4b";
      ctx.fillRect(-20, -98, 40, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bot.side === 1 ? -12 : 4, -92, 8, 6);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-24, -22 + stride * 0.4, 18, 22);
      ctx.fillRect(6, -22 - stride * 0.4, 18, 22);
    } else if (bot.type === "scout") {
      ctx.fillStyle = bodyColor;
      ctx.fillRect(-14, -62, 28, 42);
      ctx.fillStyle = "#431407";
      ctx.fillRect(-12, -76, 24, 14);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(bot.side === 1 ? -8 : 2, -72, 6, 5);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-14, -20 + stride, 10, 20);
      ctx.fillRect(4, -20 - stride, 10, 20);
    } else if (bot.type === "hover") {
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(0, -48, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-12, -52, 24, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bot.side === 1 ? -8 : 2, -50, 6, 4);
    } else {
      ctx.fillStyle = bodyColor;
      ctx.fillRect(-17, -68, 34, 48);
      ctx.fillStyle = "#2b3c66";
      ctx.fillRect(-14, -84, 28, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bot.side === 1 ? -10 : 4, -79, 6, 6);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-16, -20 + stride * 0.7, 12, 20);
      ctx.fillRect(4, -20 - stride * 0.7, 12, 20);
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
  if (btnActionPause) btnActionPause.addEventListener("click", togglePause);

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
