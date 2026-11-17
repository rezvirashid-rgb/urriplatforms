/* =========================================================
   Urri Platforms — WebGL animated gradient-mesh background
   Raw WebGL (no dependencies). Theme-aware. Graceful fallback.
   ========================================================= */
(function () {
  "use strict";

  var canvas = document.getElementById("gl-canvas");
  if (!canvas) return;

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { fallback(); return; }

  var gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: false })
        || canvas.getContext("experimental-webgl");
  if (!gl) { fallback(); return; }

  // ---- Shaders ----
  var vert =
    "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";

  var frag = [
    "precision highp float;",
    "uniform vec2 u_res;",
    "uniform float u_time;",
    "uniform vec2 u_mouse;",
    "uniform float u_dark;",   // 1.0 dark, 0.0 light
    "uniform vec3 u_c1;",
    "uniform vec3 u_c2;",
    "uniform vec3 u_c3;",
    // 2D simplex-ish noise via hash
    "vec2 hash(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.0+2.0*fract(sin(p)*43758.5453123); }",
    "float noise(vec2 p){",
    "  vec2 i=floor(p); vec2 f=fract(p);",
    "  vec2 u=f*f*(3.0-2.0*f);",
    "  return mix(mix(dot(hash(i+vec2(0.0,0.0)),f-vec2(0.0,0.0)),",
    "                 dot(hash(i+vec2(1.0,0.0)),f-vec2(1.0,0.0)),u.x),",
    "             mix(dot(hash(i+vec2(0.0,1.0)),f-vec2(0.0,1.0)),",
    "                 dot(hash(i+vec2(1.0,1.0)),f-vec2(1.0,1.0)),u.x),u.y);",
    "}",
    "float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.0; a*=0.5; } return v; }",
    "void main(){",
    "  vec2 uv = gl_FragCoord.xy / u_res.xy;",
    "  vec2 asp = vec2(u_res.x/u_res.y, 1.0);",
    "  vec2 p = uv * asp;",
    "  float t = u_time * 0.05;",
    "  vec2 m = u_mouse * asp * 0.35;",
    "  // flowing domain warp",
    "  vec2 q = vec2(fbm(p*1.6 + t), fbm(p*1.6 - t + 4.0));",
    "  vec2 r = vec2(fbm(p*1.6 + q + m), fbm(p*1.6 + q*1.2 - m + 2.0));",
    "  float f = fbm(p*1.7 + r*1.4);",
    "  f = smoothstep(-0.6, 0.9, f);",
    "  // blend three brand colors",
    "  vec3 col = mix(u_c1, u_c2, clamp(f*1.5, 0.0, 1.0));",
    "  col = mix(col, u_c3, clamp(length(r)*0.8, 0.0, 1.0));",
    "  // radial vignette toward top-center glow",
    "  float d = distance(uv, vec2(0.5, 0.86));",
    "  float glow = smoothstep(0.9, 0.0, d);",
    "  // intensity: subtle so it's easy on the eyes",
    "  float intensity = mix(0.14, 0.22, u_dark);",
    "  vec3 outc = col * (0.35 + 0.65*f) * glow * intensity;",
    "  float alpha = glow * mix(0.5, 0.8, u_dark);",
    "  gl_FragColor = vec4(outc, alpha);",
    "}"
  ].join("\n");

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { return null; }
    return s;
  }

  var vs = compile(gl.VERTEX_SHADER, vert);
  var fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) { fallback(); return; }

  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { fallback(); return; }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  var U = {
    res: gl.getUniformLocation(prog, "u_res"),
    time: gl.getUniformLocation(prog, "u_time"),
    mouse: gl.getUniformLocation(prog, "u_mouse"),
    dark: gl.getUniformLocation(prog, "u_dark"),
    c1: gl.getUniformLocation(prog, "u_c1"),
    c2: gl.getUniformLocation(prog, "u_c2"),
    c3: gl.getUniformLocation(prog, "u_c3")
  };

  // Brand colors (match CSS ramp)
  var C1 = [0.184, 0.902, 0.780]; // #2fe6c7
  var C2 = [0.435, 0.482, 1.000]; // #6f7bff
  var C3 = [0.725, 0.420, 1.000]; // #b96bff

  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var w = 0, h = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.floor(window.innerWidth * dpr);
    h = Math.floor(window.innerHeight * dpr);
    canvas.width = w; canvas.height = h;
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    gl.viewport(0, 0, w, h);
  }
  window.addEventListener("resize", resize, { passive: true });
  resize();

  var mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  window.addEventListener("mousemove", function (e) {
    mouse.tx = e.clientX / window.innerWidth;
    mouse.ty = 1.0 - e.clientY / window.innerHeight;
  }, { passive: true });

  function isDark() {
    return (document.documentElement.getAttribute("data-theme") || "dark") !== "light";
  }

  var start = performance.now();
  var running = true;
  document.addEventListener("visibilitychange", function () {
    running = !document.hidden;
    if (running) { start = performance.now() - elapsed * 1000; loop(); }
  });

  var elapsed = 0;
  function loop() {
    if (!running) return;
    elapsed = (performance.now() - start) / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;

    gl.uniform2f(U.res, w, h);
    gl.uniform1f(U.time, elapsed);
    gl.uniform2f(U.mouse, mouse.x, mouse.y);
    gl.uniform1f(U.dark, isDark() ? 1.0 : 0.0);
    gl.uniform3fv(U.c1, C1);
    gl.uniform3fv(U.c2, C2);
    gl.uniform3fv(U.c3, C3);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(loop);
  }
  loop();

  // ---- CSS fallback if WebGL is unavailable ----
  function fallback() {
    if (!canvas) return;
    canvas.style.background =
      "radial-gradient(900px 600px at 50% 0%, rgba(111,123,255,0.22), transparent 60%)," +
      "radial-gradient(700px 500px at 80% 20%, rgba(47,230,199,0.12), transparent 60%)";
  }
})();
