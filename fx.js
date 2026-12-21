/* Visual effects: exploded card grids, liquid photos, dither bursts */
(function () {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var doc = document;

  /* 1. Exploded view: the four work areas lift out of one stacked block on scroll */
  [].slice.call(doc.querySelectorAll(".pillars, .project-grid, .rules")).forEach(function (grid) {
    var cards = [].slice.call(grid.children), queued = false;
    cards.forEach(function (c) { c.classList.remove("reveal"); c.style.position = "relative"; });
    var draw = function () {
      queued = false;
      var r = grid.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.75)));
      var k = Math.pow(1 - p, 3);
      var cx = grid.clientWidth / 2, wide = cards[0].offsetWidth < grid.clientWidth * 0.8;
      cards.forEach(function (c, i) {
        var dx = wide ? (cx - (c.offsetLeft - grid.offsetLeft + c.offsetWidth / 2)) : 0;
        var dy = wide ? (cards[0].offsetTop - c.offsetTop) : i * -24;
        c.style.zIndex = cards.length - i;
        c.style.transform = k < 0.001 ? "" :
          "perspective(1200px) translate3d(" + dx * k + "px," + (dy - i * 18) * k + "px,0) rotateX(" +
          38 * k + "deg) rotateZ(" + (i - 1.5) * -4 * k + "deg)";
      });
    };
    var ask = function () { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    draw();
  });

  /* 2. Liquid distortion: the home hero photo ripples where the pointer moves */
  [].slice.call(doc.querySelectorAll("img.arch, img.photo")).forEach(function (img) {
    img.loading = "eager";
    if (img.complete && img.naturalWidth) liquid(img);
    else img.addEventListener("load", function () { liquid(img); }, { once: true });
  });
  function liquid(img) {
    var cv = doc.createElement("canvas"), gl = cv.getContext("webgl");
    if (!gl) return;
    var vs = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}";
    var fs = "precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 m,s;uniform float a,c;" +
      "void main(){vec2 d=v-m;float l=length(d);float w=sin(l*45.-c*7.)*exp(-l*6.)*a*.06;" +
      "vec2 u=v+normalize(d+.0001)*w;gl_FragColor=texture2D(t,(u-.5)*s+.5);}";
    var pr = gl.createProgram();
    [[35633, vs], [35632, fs]].forEach(function (x) {
      var sh = gl.createShader(x[0]); gl.shaderSource(sh, x[1]); gl.compileShader(sh); gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { return; }
    var U = function (n) { return gl.getUniformLocation(pr, n); };
    var box = img.parentNode, amp = 0, mx = 0.5, my = 0.5, running = false;
    cv.style.cssText = "position:absolute;pointer-events:none;z-index:1";
    cv.style.borderRadius = getComputedStyle(img).borderRadius;
    if (getComputedStyle(box).position === "static") box.style.position = "relative";
    box.insertBefore(cv, img.nextSibling);
    function frame(time) {
      var w = img.clientWidth, h = img.clientHeight;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = w + "px"; cv.style.height = h + "px"; gl.viewport(0, 0, w, h); }
      cv.style.left = img.offsetLeft + "px"; cv.style.top = img.offsetTop + "px";
      var ratio = (w / h) / (img.naturalWidth / img.naturalHeight);
      gl.uniform2f(U("s"), Math.min(1, ratio), Math.min(1, 1 / ratio));
      gl.uniform2f(U("m"), mx, my); gl.uniform1f(U("a"), amp); gl.uniform1f(U("c"), time / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      amp *= 0.955;
      running = amp > 0.01;
      cv.hidden = !running;
      if (running) requestAnimationFrame(frame);
    }
    function start(x, y) {
      mx = x; my = y; amp = 1;
      if (!running) { running = true; cv.hidden = false; requestAnimationFrame(frame); }
    }
    new IntersectionObserver(function (es, io) {
      if (es[0].isIntersecting) { io.disconnect(); setTimeout(function () { start(0.5, 0.5); }, 700); }
    }, { threshold: 0.5 }).observe(img);
    function poke(e) {
      var r = img.getBoundingClientRect();
      start((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    }
    cv.hidden = true;
    box.addEventListener("pointermove", poke);
    box.addEventListener("pointerdown", poke);
  }

  /* Liquid hero: the whole home hero ripples with the pointer, then settles crisp */
  var hero = doc.querySelector("section.hero");
  if (hero) {
    doc.body.insertAdjacentHTML("beforeend",
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="liquid-hero" x="-5%" y="-5%" width="110%" height="110%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="2" seed="4" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></svg>');
    var noise = doc.querySelector("#liquid-hero feTurbulence"), disp = doc.querySelector("#liquid-hero feDisplacementMap");
    var force = 0, moving = false, last = null;
    var flow = function (t) {
      disp.setAttribute("scale", force.toFixed(1));
      noise.setAttribute("baseFrequency", (0.008 + Math.sin(t / 420) * 0.002) + " " + (0.02 + Math.cos(t / 350) * 0.006));
      force *= 0.94;
      moving = force > 0.5;
      if (moving) requestAnimationFrame(flow); else hero.firstElementChild.style.filter = "";
    };
    var stir = function (amount) {
      force = Math.min(28, force + amount);
      if (!moving) { moving = true; hero.firstElementChild.style.filter = "url(#liquid-hero)"; requestAnimationFrame(flow); }
    };
    hero.addEventListener("pointermove", function (e) {
      if (last) stir(Math.hypot(e.clientX - last.x, e.clientY - last.y) * 0.08);
      last = { x: e.clientX, y: e.clientY };
    });
    hero.addEventListener("pointerleave", function () { last = null; });
    hero.addEventListener("pointerdown", function () { stir(22); });
    setTimeout(function () { stir(26); }, 900);
  }

  /* 3. Dither explosion: gallery photos burst into ordered-dither pixels when opened */
  doc.addEventListener("click", function (e) {
    var item = e.target.closest(".g-item, .btn.gold, .btn.wa, .btn[href*='#give']");
    if (!item || !e.clientX) return;
    var bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    var colors = ["#f6ba4a", "#93121d", "#ffffff", "#12306a"];
    var cv = doc.createElement("canvas"), x = cv.getContext("2d"), bits = [], start = null;
    cv.width = innerWidth; cv.height = innerHeight;
    cv.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:9999";
    doc.body.appendChild(cv);
    for (var gy = -12; gy < 12; gy++) for (var gx = -12; gx < 12; gx++) {
      var d = Math.hypot(gx, gy), t = bayer[((gy & 3) << 2) | (gx & 3)] / 16;
      if (d > 12 || t > 1 - d / 14) continue;
      bits.push({ x: gx * 10, y: gy * 10, t: t, c: colors[Math.floor(t * 4)] });
    }
    requestAnimationFrame(function step(now) {
      start = start || now;
      var p = (now - start) / 900;
      x.clearRect(0, 0, cv.width, cv.height);
      if (p >= 1) return cv.remove();
      var spread = 1 + 4 * (1 - Math.pow(1 - p, 3));
      bits.forEach(function (b) {
        if (b.t < p - 0.1) return;
        x.fillStyle = b.c;
        x.fillRect(e.clientX + b.x * spread, e.clientY + b.y * spread + 90 * p * p, 9, 9);
      });
      requestAnimationFrame(step);
    });
  }, true);
})();
