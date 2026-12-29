(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // HUD elements
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const hudCombo = document.getElementById("hud-combo");
  const hudState = document.getElementById("hud-state");
  const hudWave = document.getElementById("hud-wave");
  const hudBots = document.getElementById("hud-bots");
  const hudHpFill = document.getElementById("hud-hp-fill");
  const hudHpText = document.getElementById("hud-hp-text");

  // Overlay elements
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySubtitle = document.getElementById("overlay-subtitle");
  const overlayStats = document.getElementById("overlay-stats");
  const finalScore = document.getElementById("final-score");
  const finalBots = document.getElementById("final-bots");
  const finalCombo = document.getElementById("final-combo");
  const btnStart = document.getElementById("btn-start");

  const W = canvas.width;
  const H = canvas.height;
  const FLOOR_Y = H - 96;
  const PLAYER_X = W / 2;

  // Medium difficulty tuning
  const CONFIG = {
    maxHp: 100,
    punchCooldown: 0.24,
    punchDuration: 0.14,
    strikeMinDist: 44,
    strikeMaxDist: 122,
    perfectMinDist: 62,
    perfectMaxDist: 98,
    baseSpawnInterval: 1.45,
    minSpawnInterval: 0.58,
    baseBotSpeed: 155,
    botDamage: 20,
  };

  const STATES = {
    READY: "READY",
    FIGHTING: "FIGHTING",
    PAUSED: "PAUSED",
    GAMEOVER: "GAMEOVER",
  };

  const BEST_KEY = "timed_punch_best_v1";

  const game = {
    state: STATES.READY,
    score: 0,
    best: Number(localStorage.getItem(BEST_KEY) || 0),
    combo: 1,
    maxCombo: 1,
    botsDefeated: 0,
    wave: 1,
    hp: CONFIG.maxHp,
    spawnTimer: 0.8,
    lastTime: 0,
    bots: [],
    particles: [],
    floatingTexts: [],
    player: {
      facing: 1,
      punchSide: 0, // -1 left, 1 right, 0 idle
      punchTimer: 0,
      cooldown: 0,
      hitFlash: 0,
    },
  };

  // Lightweight Web Audio synth for arcade feedback
  let audioCtx = null;
  function playTone(freq, duration, type = "square", gainVal = 0.08) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors if blocked
    }
  }

  function setState(nextState) {
    game.state = nextState;
    hudState.textContent = nextState === STATES.GAMEOVER ? "GAME OVER" : nextState;
    hudState.className = "state-badge";
    if (nextState === STATES.READY) hudState.classList.add("state-ready");
    if (nextState === STATES.FIGHTING) hudState.classList.add("state-fighting");
    if (nextState === STATES.PAUSED) hudState.classList.add("state-paused");
    if (nextState === STATES.GAMEOVER) hudState.classList.add("state-gameover");
  }

  function syncHud() {
    hudScore.textContent = game.score;
    hudBest.textContent = game.best;
    hudCombo.textContent = `x${game.combo}`;
    hudBots.textContent = game.botsDefeated;
    hudWave.textContent = `WAVE ${game.wave}`;
    const hpPct = Math.max(0, Math.round((game.hp / CONFIG.maxHp) * 100));
    hudHpFill.style.width = `${hpPct}%`;
    hudHpText.textContent = game.hp;
  }

  function resetGame() {
    game.score = 0;
    game.combo = 1;
    game.maxCombo = 1;
    game.botsDefeated = 0;
    game.wave = 1;
    game.hp = CONFIG.maxHp;
    game.spawnTimer = 0.7;
    game.bots = [];
    game.particles = [];
    game.floatingTexts = [];
    game.player.punchSide = 0;
    game.player.punchTimer = 0;
    game.player.cooldown = 0;
    game.player.hitFlash = 0;
    setState(STATES.FIGHTING);
    overlay.classList.add("hidden");
    overlayStats.classList.add("hidden");
    syncHud();
  }

  function showGameOver() {
    setState(STATES.GAMEOVER);
    if (game.score > game.best) {
      game.best = game.score;
      localStorage.setItem(BEST_KEY, String(game.best));
    }
    syncHud();
    overlayTitle.textContent = "GAME OVER";
    overlaySubtitle.textContent = "The training bots overwhelmed your guard. Ready for another round?";
    finalScore.textContent = game.score;
    finalBots.textContent = game.botsDefeated;
    finalCombo.textContent = `x${game.maxCombo}`;
    overlayStats.classList.remove("hidden");
    btnStart.textContent = "PLAY AGAIN";
    overlay.classList.remove("hidden");
    playTone(130, 0.35, "sawtooth", 0.1);
  }

  function spawnBot() {
    const side = Math.random() < 0.5 ? -1 : 1; // -1 from left, 1 from right
    const speedScale = 1 + (game.wave - 1) * 0.1;
    const isFast = game.wave >= 2 && Math.random() < 0.28;
    const speed = CONFIG.baseBotSpeed * speedScale * (isFast ? 1.28 : 1);

    game.bots.push({
      x: side === -1 ? -40 : W + 40,
      y: FLOOR_Y,
      side,
      speed,
      isFast,
      windup: false,
      dead: false,
    });
  }

  function addFloatingText(x, y, text, color) {
    game.floatingTexts.push({ x, y, text, color, life: 0.75 });
  }

  function addParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 200;
      game.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60,
        color,
        life: 0.4 + Math.random() * 0.25,
      });
    }
  }

  function triggerPunch(side) {
    if (game.state !== STATES.FIGHTING) return;
    if (game.player.cooldown > 0) return;

    game.player.facing = side;
    game.player.punchSide = side;
    game.player.punchTimer = CONFIG.punchDuration;
    game.player.cooldown = CONFIG.punchCooldown;

    // Find closest bot on that side within strike range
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
      target.dead = true;
      const isPerfect = bestDist >= CONFIG.perfectMinDist && bestDist <= CONFIG.perfectMaxDist;
      const basePts = isPerfect ? 150 : 100;
      game.score += basePts * game.combo;
      game.combo = Math.min(12, game.combo + 1);
      game.maxCombo = Math.max(game.maxCombo, game.combo);
      game.botsDefeated += 1;
      game.wave = 1 + Math.floor(game.botsDefeated / 8);

      addParticles(target.x, target.y - 42, isPerfect ? "#ffcc00" : "#00e5ff", 16);
      addFloatingText(
        target.x,
        target.y - 88,
        isPerfect ? "PERFECT!" : "GOOD!",
        isPerfect ? "#ffcc00" : "#2ee59d"
      );
      playTone(isPerfect ? 660 : 480, 0.09, "triangle", 0.1);
    } else {
      game.combo = 1;
      addFloatingText(PLAYER_X + side * 65, FLOOR_Y - 82, "MISS", "#8ea0c6");
      playTone(190, 0.07, "sine", 0.06);
    }

    syncHud();
  }

  function update(dt) {
    if (game.state !== STATES.FIGHTING) return;

    // Player timers
    if (game.player.cooldown > 0) game.player.cooldown = Math.max(0, game.player.cooldown - dt);
    if (game.player.punchTimer > 0) {
      game.player.punchTimer = Math.max(0, game.player.punchTimer - dt);
      if (game.player.punchTimer === 0) game.player.punchSide = 0;
    }
    if (game.player.hitFlash > 0) game.player.hitFlash = Math.max(0, game.player.hitFlash - dt);

    // Spawning
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnBot();
      const interval = Math.max(
        CONFIG.minSpawnInterval,
        CONFIG.baseSpawnInterval - (game.wave - 1) * 0.09
      );
      game.spawnTimer = interval * (0.8 + Math.random() * 0.4);
    }

    // Bots movement & collision
    for (const bot of game.bots) {
      if (bot.dead) continue;
      bot.x += -bot.side * bot.speed * dt;
      const dist = Math.abs(bot.x - PLAYER_X);
      bot.windup = dist <= CONFIG.strikeMaxDist && dist >= CONFIG.strikeMinDist;

      if (dist < 34) {
        bot.dead = true;
        game.hp = Math.max(0, game.hp - CONFIG.botDamage);
        game.combo = 1;
        game.player.hitFlash = 0.25;
        addParticles(PLAYER_X, FLOOR_Y - 40, "#ff3b5c", 14);
        addFloatingText(PLAYER_X, FLOOR_Y - 98, `-${CONFIG.botDamage} HP`, "#ff3b5c");
        playTone(110, 0.18, "sawtooth", 0.12);
        syncHud();

        if (game.hp <= 0) {
          showGameOver();
          return;
        }
      }
    }

    game.bots = game.bots.filter((b) => !b.dead);

    // Particles
    for (const p of game.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);

    // Floating texts
    for (const t of game.floatingTexts) {
      t.y -= 42 * dt;
      t.life -= dt;
    }
    game.floatingTexts = game.floatingTexts.filter((t) => t.life > 0);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // Arena background
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#0d1528");
    grad.addColorStop(1, "#070b14");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Floor
    ctx.fillStyle = "#162038";
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.strokeStyle = "#2b3c66";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(W, FLOOR_Y);
    ctx.stroke();

    // Strike zone guides (left & right)
    [-1, 1].forEach((side) => {
      const zx = side === -1 ? PLAYER_X - CONFIG.strikeMaxDist : PLAYER_X + CONFIG.strikeMinDist;
      const zw = CONFIG.strikeMaxDist - CONFIG.strikeMinDist;
      ctx.fillStyle = "rgba(0, 229, 255, 0.08)";
      ctx.fillRect(zx, FLOOR_Y - 12, zw, 12);

      const px = side === -1 ? PLAYER_X - CONFIG.perfectMaxDist : PLAYER_X + CONFIG.perfectMinDist;
      const pw = CONFIG.perfectMaxDist - CONFIG.perfectMinDist;
      ctx.fillStyle = "rgba(255, 204, 0, 0.22)";
      ctx.fillRect(px, FLOOR_Y - 12, pw, 12);
    });

    // Player
    const hit = game.player.hitFlash > 0;
    ctx.save();
    ctx.translate(PLAYER_X, FLOOR_Y);
    ctx.fillStyle = hit ? "#ff3b5c" : "#00e5ff";
    ctx.fillRect(-18, -74, 36, 54); // torso
    ctx.fillStyle = "#e8eefc";
    ctx.beginPath();
    ctx.arc(0, -88, 15, 0, Math.PI * 2); // head
    ctx.fill();

    // Legs
    ctx.fillStyle = "#1d2d50";
    ctx.fillRect(-16, -20, 12, 20);
    ctx.fillRect(4, -20, 12, 20);

    // Punch arm
    if (game.player.punchSide !== 0) {
      ctx.fillStyle = "#ffcc00";
      const armX = game.player.punchSide === 1 ? 18 : -64;
      ctx.fillRect(armX, -62, 46, 14);
    }
    ctx.restore();

    // Training Robots
    for (const bot of game.bots) {
      ctx.save();
      ctx.translate(bot.x, bot.y);
      ctx.fillStyle = bot.windup ? "#ffcc00" : bot.isFast ? "#ff6b35" : "#ff3b5c";
      ctx.fillRect(-17, -68, 34, 48);
      ctx.fillStyle = "#2b3c66";
      ctx.fillRect(-14, -84, 28, 16);
      // Glowing eye
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bot.side === 1 ? -10 : 4, -79, 6, 6);
      // Treads
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-20, -20, 40, 20);
      ctx.restore();
    }

    // Particles
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    // Floating texts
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
    const dt = Math.min(0.05, (timestamp - game.lastTime) / 1000);
    game.lastTime = timestamp;

    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Input handlers
  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (key === "a" || e.key === "ArrowLeft") {
      triggerPunch(-1);
    } else if (key === "d" || e.key === "ArrowRight") {
      triggerPunch(1);
    } else if (key === "p") {
      if (game.state === STATES.FIGHTING) {
        setState(STATES.PAUSED);
        overlayTitle.textContent = "PAUSED";
        overlaySubtitle.textContent = "Take a breather. Press P or click Resume to continue.";
        overlayStats.classList.add("hidden");
        btnStart.textContent = "RESUME";
        overlay.classList.remove("hidden");
      } else if (game.state === STATES.PAUSED) {
        setState(STATES.FIGHTING);
        overlay.classList.add("hidden");
      }
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (game.state !== STATES.FIGHTING) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    triggerPunch(clickX < rect.width / 2 ? -1 : 1);
  });

  btnStart.addEventListener("click", () => {
    if (game.state === STATES.PAUSED) {
      setState(STATES.FIGHTING);
      overlay.classList.add("hidden");
    } else {
      resetGame();
    }
  });

  syncHud();
  requestAnimationFrame(loop);
})();
