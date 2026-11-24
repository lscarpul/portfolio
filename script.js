/* Labirinto con il 42 al centro: recursive backtracker + BFS,
   come nel progetto A-Maze-ing. */
(function () {
  "use strict";

  var canvas = document.getElementById("maze");
  var statsEl = document.getElementById("maze-stats");
  var btn = document.getElementById("maze-new");
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext("2d");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var COLORS = { wall: "#172033", fortyTwo: "#F2B705", path: "#2B45E0", bg: "#F7F8F9", visited: "#E3E7F7" };

  // 7 x 5, "4" e "2" con una colonna di spazio
  var PATTERN = [
    "X.X.XXX",
    "X.X...X",
    "XXX.XXX",
    "..X.X..",
    "..X.XXX"
  ];

  var N = 1, E = 2, S = 4, W = 8;
  var DIRS = [
    { bit: N, dx: 0, dy: -1, opp: S },
    { bit: E, dx: 1, dy: 0, opp: W },
    { bit: S, dx: 0, dy: 1, opp: N },
    { bit: W, dx: -1, dy: 0, opp: E }
  ];

  var state = null;
  var anim = null;

  function cellSizeFor(width) {
    if (width < 480) return 18;
    if (width < 900) return 22;
    return 26;
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function build(seed) {
    var rect = canvas.getBoundingClientRect();
    var size = cellSizeFor(rect.width);
    var cols = Math.max(11, Math.floor((rect.width - 4) / size));
    var rows = Math.max(9, Math.floor((rect.height - 4) / size));
    var rand = mulberry32(seed);

    // Blocca le celle del 42 al centro
    var blocked = new Uint8Array(cols * rows);
    var k2 = (rows >= 14 && cols >= 24) ? 2 : 1;
    var px = Math.floor((cols - 7 * k2) / 2), py = Math.floor((rows - 5 * k2) / 2);
    PATTERN.forEach(function (line, y) {
      for (var x = 0; x < line.length; x++) {
        if (line[x] !== "X") continue;
        for (var by = 0; by < k2; by++) for (var bx = 0; bx < k2; bx++)
          blocked[(py + y * k2 + by) * cols + px + x * k2 + bx] = 1;
      }
    });

    // Recursive backtracker (iterativo)
    var walls = new Uint8Array(cols * rows).fill(15);
    var seen = new Uint8Array(cols * rows);
    var stack = [0];
    seen[0] = 1;
    while (stack.length) {
      var cur = stack[stack.length - 1];
      var cx = cur % cols, cy = (cur / cols) | 0;
      var options = [];
      for (var d = 0; d < 4; d++) {
        var nx = cx + DIRS[d].dx, ny = cy + DIRS[d].dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        var ni = ny * cols + nx;
        if (!seen[ni] && !blocked[ni]) options.push([d, ni]);
      }
      if (!options.length) { stack.pop(); continue; }
      var pick = options[(rand() * options.length) | 0];
      walls[cur] &= ~DIRS[pick[0]].bit;
      walls[pick[1]] &= ~DIRS[pick[0]].opp;
      seen[pick[1]] = 1;
      stack.push(pick[1]);
    }

    // BFS dall'ingresso all'uscita
    var start = 0, end = cols * rows - 1;
    var prev = new Int32Array(cols * rows).fill(-1);
    var order = [];
    var queue = [start];
    prev[start] = start;
    for (var qi = 0; qi < queue.length; qi++) {
      var c = queue[qi];
      order.push(c);
      if (c === end) break;
      var x0 = c % cols, y0 = (c / cols) | 0;
      for (var k = 0; k < 4; k++) {
        if (walls[c] & DIRS[k].bit) continue;
        var n = (y0 + DIRS[k].dy) * cols + x0 + DIRS[k].dx;
        if (prev[n] === -1) { prev[n] = c; queue.push(n); }
      }
    }
    var path = [];
    for (var p = end; p !== start; p = prev[p]) path.push(p);
    path.push(start);
    path.reverse();

    return { cols: cols, rows: rows, size: size, walls: walls, blocked: blocked, path: path, order: order,
      ox: Math.floor((rect.width - cols * size) / 2), oy: Math.floor((rect.height - rows * size) / 2),
      w: rect.width, h: rect.height };
  }

  function setupCanvas(s) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(s.w * dpr);
    canvas.height = Math.round(s.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function center(s, i) {
    return [s.ox + (i % s.cols) * s.size + s.size / 2, s.oy + ((i / s.cols) | 0) * s.size + s.size / 2];
  }

  function draw(s, exploredCount, pathCount) {
    var z = s.size;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, s.w, s.h);

    // Celle esplorate dalla BFS
    ctx.fillStyle = COLORS.visited;
    for (var e = 0; e < exploredCount && e < s.order.length; e++) {
      var oi = s.order[e];
      ctx.fillRect(s.ox + (oi % s.cols) * z, s.oy + ((oi / s.cols) | 0) * z, z, z);
    }

    // Il 42
    ctx.fillStyle = COLORS.fortyTwo;
    for (var b = 0; b < s.blocked.length; b++) {
      if (s.blocked[b]) ctx.fillRect(s.ox + (b % s.cols) * z, s.oy + ((b / s.cols) | 0) * z, z, z);
    }

    // Muri
    ctx.strokeStyle = COLORS.wall;
    ctx.lineWidth = 2;
    ctx.lineCap = "square";
    ctx.beginPath();
    for (var i = 0; i < s.walls.length; i++) {
      var x = s.ox + (i % s.cols) * z, y = s.oy + ((i / s.cols) | 0) * z, w = s.walls[i];
      if (s.blocked[i]) continue;
      if (w & N) { ctx.moveTo(x, y); ctx.lineTo(x + z, y); }
      if (w & W) { ctx.moveTo(x, y); ctx.lineTo(x, y + z); }
      if (w & S) { ctx.moveTo(x, y + z); ctx.lineTo(x + z, y + z); }
      if (w & E) { ctx.moveTo(x + z, y); ctx.lineTo(x + z, y + z); }
    }
    ctx.stroke();

    // Percorso
    if (pathCount > 1) {
      ctx.strokeStyle = COLORS.path;
      ctx.lineWidth = Math.max(4, z * 0.28);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      var p0 = center(s, s.path[0]);
      ctx.moveTo(p0[0], p0[1]);
      for (var k = 1; k < pathCount && k < s.path.length; k++) {
        var pk = center(s, s.path[k]);
        ctx.lineTo(pk[0], pk[1]);
      }
      ctx.stroke();
    }

    // Ingresso e uscita
    var a = center(s, s.path[0]), o = center(s, s.path[s.path.length - 1]);
    ctx.fillStyle = COLORS.path;
    ctx.beginPath(); ctx.arc(a[0], a[1], z * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.wall;
    ctx.fillRect(o[0] - z * 0.3, o[1] - z * 0.3, z * 0.6, z * 0.6);
  }

  function report(s) {
    if (!statsEl) return;
    statsEl.textContent = "Questo: " + s.cols + " × " + s.rows + " celle, uscita trovata in " +
      (s.path.length - 1) + " passi esplorandone " + s.order.length + ".";
  }

  function run(seed) {
    if (anim) cancelAnimationFrame(anim);
    state = build(seed);
    setupCanvas(state);
    var s = state;

    if (reduceMotion.matches) {
      draw(s, s.order.length, s.path.length);
      report(s);
      return;
    }

    var exploreMs = 1100, pathMs = 900, t0 = null;
    function frame(t) {
      if (t0 === null) t0 = t;
      var el = t - t0;
      var ex = Math.min(1, el / exploreMs);
      var pa = Math.min(1, Math.max(0, (el - exploreMs) / pathMs));
      var ease = function (v) { return 1 - Math.pow(1 - v, 3); };
      draw(s, Math.round(ease(ex) * s.order.length), Math.round(ease(pa) * s.path.length));
      if (pa < 1) anim = requestAnimationFrame(frame);
      else { anim = null; report(s); }
    }
    if (statsEl) statsEl.textContent = "";
    anim = requestAnimationFrame(frame);
  }

  var seed = (Math.random() * 1e9) | 0;
  run(seed);

  if (btn) btn.addEventListener("click", function () { seed = (Math.random() * 1e9) | 0; run(seed); });

  var lastW = canvas.getBoundingClientRect().width;
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var w = canvas.getBoundingClientRect().width;
      if (Math.abs(w - lastW) > 40) { lastW = w; run(seed); }
    }, 200);
  });
})();

/* Header con bordo dopo lo scroll */
(function () {
  var top = document.querySelector(".top");
  if (!top) return;
  function onScroll() { top.classList.toggle("is-scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();

/* Copia email */
(function () {
  var btn = document.getElementById("copy-mail");
  var status = document.getElementById("copy-status");
  if (!btn) return;
  btn.addEventListener("click", function () {
    var mail = btn.getAttribute("data-mail");
    var done = function () {
      status.textContent = "Indirizzo copiato";
      setTimeout(function () { status.textContent = ""; }, 2500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(mail).then(done, function () { status.textContent = "Copia non riuscita: selezionalo a mano"; });
    } else {
      status.textContent = "Copia non riuscita: selezionalo a mano";
    }
  });
})();
