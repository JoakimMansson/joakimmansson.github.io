/* ============================================================
   neural-field.js
   Hero signature experience: a live neural network canvas.
   Nodes drift; edges chain near the cursor like dendrites;
   signal pulses travel edge-to-edge and fire neighbouring
   nodes; a click injects a burst at the nearest node.
   Zero dependencies. Pauses off-screen. Static under
   prefers-reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  var canvas = document.getElementById("neuralField");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var hero = canvas.parentElement;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var COLORS = {
    node: "169, 204, 235",   // glacier
    pulse: "232, 163, 61",   // solar amber
    edge: "169, 204, 235",
  };

  var W = 0, H = 0, DPR = 1;
  var nodes = [], edges = [], pulses = [], bursts = [];
  var mouse = { x: -1e4, y: -1e4, active: false };
  var running = false, rafId = 0, lastSpawn = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }

  function build() {
    var area = W * H;
    var target = Math.min(90, Math.max(38, Math.round(area / 22000)));
    nodes = [];
    for (var i = 0; i < target; i++) {
      // bias density toward the right half so the name stays readable
      var r = Math.random();
      var x = r < 0.45 ? rand(0.05, 0.62) * W : rand(0.35, 0.98) * W;
      nodes.push({
        x: x,
        y: rand(0.04, 0.96) * H,
        vx: rand(-0.06, 0.06),
        vy: rand(-0.06, 0.06),
        r: rand(1.1, 2.4),
        charge: 0,     // brightens with cursor proximity
        fire: 0,       // flashes when hit by a pulse
        layer: Math.floor(i % 3),
      });
    }
    recomputeEdges();
  }

  var LINK = 170;
  function recomputeEdges() {
    edges = [];
    for (var i = 0; i < nodes.length; i++) {
      var deg = 0;
      for (var j = i + 1; j < nodes.length; j++) {
        if (deg > 4) break;
        var dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < LINK) {
          edges.push({ a: i, b: j, len: d });
          deg++;
        }
      }
    }
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = hero.clientWidth;
    H = hero.clientHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    build();
    if (reduced) drawFrame(true);
  }

  /* ---- pulses: signals travelling between nodes ---- */
  function spawnPulse(fromNode) {
    var candidates = edges.filter(function (e) {
      return (fromNode == null && Math.random() < 1) ||
             (fromNode != null && (e.a === fromNode || e.b === fromNode));
    });
    if (!candidates.length) candidates = edges;
    var e = candidates[Math.floor(Math.random() * candidates.length)];
    var forward = Math.random() < 0.5;
    pulses.push({
      a: forward ? e.a : e.b,
      b: forward ? e.b : e.a,
      t: 0,
      speed: rand(0.012, 0.022),
      hops: 3 + Math.floor(Math.random() * 4),
    });
  }

  function burstAt(idx) {
    bursts.push({ node: idx, t: 0 });
    for (var k = 0; k < 2; k++) spawnPulse(idx);
  }

  /* ---- drawing ---- */
  function drawFrame(staticOnly) {
    ctx.clearRect(0, 0, W, H);

    // edges
    ctx.lineWidth = 1;
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      var a = nodes[e.a], b = nodes[e.b];
      var alpha = 0.05 + 0.05 * (a.fire + b.fire) + 0.10 * Math.max(a.charge, b.charge);
      ctx.strokeStyle = "rgba(" + COLORS.edge + "," + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // cursor dendrites: temporary bright edges from nodes near the pointer
    if (mouse.active && !staticOnly) {
      for (var n = 0; n < nodes.length; n++) {
        var nd = nodes[n];
        var dx = nd.x - mouse.x, dy = nd.y - mouse.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 200) {
          var t = 1 - d / 200;
          ctx.strokeStyle = "rgba(" + COLORS.node + "," + (0.28 * t * t).toFixed(3) + ")";
          ctx.beginPath();
          ctx.moveTo(nd.x, nd.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
    }

    // pulses (with a short comet tail)
    for (var p = 0; p < pulses.length; p++) {
      var pu = pulses[p];
      var pa = nodes[pu.a], pb = nodes[pu.b];
      var px = pa.x + (pb.x - pa.x) * pu.t;
      var py = pa.y + (pb.y - pa.y) * pu.t;
      var tx = pa.x + (pb.x - pa.x) * Math.max(0, pu.t - 0.12);
      var ty = pa.y + (pb.y - pa.y) * Math.max(0, pu.t - 0.12);
      var grad = ctx.createLinearGradient(tx, ty, px, py);
      grad.addColorStop(0, "rgba(" + COLORS.pulse + ",0)");
      grad.addColorStop(1, "rgba(" + COLORS.pulse + ",0.9)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = "rgba(" + COLORS.pulse + ",1)";
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // click bursts: expanding rings
    for (var bI = 0; bI < bursts.length; bI++) {
      var bu = bursts[bI];
      var bn = nodes[bu.node];
      if (!bn) continue;
      ctx.strokeStyle = "rgba(" + COLORS.pulse + "," + (0.55 * (1 - bu.t)).toFixed(3) + ")";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bn.x, bn.y, 8 + bu.t * 90, 0, Math.PI * 2);
      ctx.stroke();
    }

    // nodes
    for (var m = 0; m < nodes.length; m++) {
      var nd2 = nodes[m];
      var glow = Math.max(nd2.fire, nd2.charge * 0.6);
      var rad = nd2.r * (1 + glow * 1.6);
      ctx.fillStyle = "rgba(" + COLORS.node + "," + (0.35 + glow * 0.65).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(nd2.x, nd2.y, rad, 0, Math.PI * 2);
      ctx.fill();
      if (nd2.fire > 0.5) {
        ctx.fillStyle = "rgba(" + COLORS.pulse + "," + ((nd2.fire - 0.5) * 0.8).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(nd2.x, nd2.y, rad * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function step(ts) {
    if (!running) return;
    // move nodes
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
      n.fire *= 0.94;
      // cursor gravity: gentle attraction + proximity charge
      if (mouse.active) {
        var dx = mouse.x - n.x, dy = mouse.y - n.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 240 && d > 1) {
          var pull = 0.35 * (1 - d / 240);
          n.x += (dx / d) * pull;
          n.y += (dy / d) * pull;
          n.charge = Math.max(n.charge, 1 - d / 240);
        } else {
          n.charge *= 0.95;
        }
      } else {
        n.charge *= 0.95;
      }
    }

    // ambient pulse spawning
    if (ts - lastSpawn > 1400 && pulses.length < 14) {
      spawnPulse(null);
      lastSpawn = ts;
    }

    // advance pulses; on arrival, fire node and chain onward
    for (var p = pulses.length - 1; p >= 0; p--) {
      var pu = pulses[p];
      pu.t += pu.speed;
      if (pu.t >= 1) {
        var hit = nodes[pu.b];
        if (hit) hit.fire = 1;
        pulses.splice(p, 1);
        if (pu.hops > 1 && pulses.length < 16) spawnPulse(pu.b);
      }
    }
    // advance bursts
    for (var b = bursts.length - 1; b >= 0; b--) {
      bursts[b].t += 0.03;
      if (bursts[b].t >= 1) bursts.splice(b, 1);
    }

    drawFrame(false);
    rafId = requestAnimationFrame(step);
  }

  function start() {
    if (running || reduced) return;
    running = true;
    rafId = requestAnimationFrame(step);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  /* ---- wiring ---- */
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 200);
  });

  hero.addEventListener("pointermove", function (ev) {
    var rect = canvas.getBoundingClientRect();
    mouse.x = ev.clientX - rect.left;
    mouse.y = ev.clientY - rect.top;
    mouse.active = true;
  });
  hero.addEventListener("pointerleave", function () { mouse.active = false; });
  hero.addEventListener("pointerdown", function (ev) {
    if (reduced) return;
    var rect = canvas.getBoundingClientRect();
    var mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
    var best = 0, bestD = Infinity;
    for (var i = 0; i < nodes.length; i++) {
      var dx = nodes[i].x - mx, dy = nodes[i].y - my;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    burstAt(best);
  });

  // pause the loop while the hero is off-screen
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) start(); else stop();
      });
    }, { threshold: 0.05 }).observe(hero);
  }

  resize();
  if (!reduced) {
    // seed a few chains so the field wakes up alive
    for (var s = 0; s < 4; s++) spawnPulse(null);
    start();
  }
})();
