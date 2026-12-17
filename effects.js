(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.RPSEffects = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  let audioCtx = null;
  let muted = false;
  let confettiRaf = null;
  let particles = [];

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
  }

  function isMuted() {
    return muted;
  }

  function getAudioContext() {
    if (muted) return null;
    try {
      const Ctor = root && (root.AudioContext || root.webkitAudioContext);
      if (!Ctor) return null;
      if (!audioCtx) {
        audioCtx = new Ctor();
      }
      if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration = 0.12, type = "sine", gainPeak = 0.08, delay = 0) {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors in restricted environments
    }
  }

  function playClick() {
    playTone(540, 0.06, "triangle", 0.05);
  }

  function playTick(count) {
    const freqMap = { 3: 392, 2: 493.88, 1: 587.33 };
    playTone(freqMap[count] || 440, 0.09, "sine", 0.06);
  }

  function playWin() {
    playTone(523.25, 0.11, "triangle", 0.08, 0);
    playTone(659.25, 0.12, "triangle", 0.08, 0.08);
    playTone(783.99, 0.18, "triangle", 0.09, 0.16);
  }

  function playLose() {
    playTone(311.13, 0.14, "sawtooth", 0.05, 0);
    playTone(233.08, 0.22, "sawtooth", 0.05, 0.12);
  }

  function playDraw() {
    playTone(440, 0.1, "sine", 0.06, 0);
    playTone(440, 0.12, "sine", 0.05, 0.1);
  }

  function playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.18, "triangle", 0.09, idx * 0.09);
    });
  }

  function launchConfetti(canvas, count = 75) {
    if (!canvas || typeof canvas.getContext !== "function") return;
    try {
      if (root && root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const width = (canvas.width = root.innerWidth || 800);
      const height = (canvas.height = root.innerHeight || 600);
      const colors = ["#00f0ff", "#9d4edd", "#ff2a85", "#ffb703", "#10b981", "#ffffff"];

      for (let i = 0; i < count; i++) {
        particles.push({
          x: width * (0.25 + Math.random() * 0.5),
          y: height * 0.35,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 1.2) * 13,
          size: 5 + Math.random() * 6,
          color: colors[i % colors.length],
          alpha: 1,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
        });
      }

      if (confettiRaf !== null) return;

      const raf = root.requestAnimationFrame || ((cb) => setTimeout(cb, 16));
      const tick = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles = particles.filter((p) => p.alpha > 0.04 && p.y < canvas.height + 30);

        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.32;
          p.vx *= 0.99;
          p.rotation += p.vRot;
          p.alpha -= 0.011;

          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }

        if (particles.length > 0) {
          confettiRaf = raf(tick);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          confettiRaf = null;
        }
      };

      confettiRaf = raf(tick);
    } catch {
      // Ignore canvas failures in headless/non-DOM environments
    }
  }

  return {
    setMuted,
    isMuted,
    playClick,
    playTick,
    playWin,
    playLose,
    playDraw,
    playVictory,
    launchConfetti,
  };
});
