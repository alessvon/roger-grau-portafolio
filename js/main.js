/* ============================================================
   main.js — Lógica general del portfolio
============================================================ */

/* ── 0. Avatar fallback ─────────────────────────────────── */
const avatarImg = document.getElementById('avatar-img');
if (avatarImg) {
  avatarImg.addEventListener('error', () => {
    avatarImg.classList.add('d-none');
    const fallback = document.getElementById('avatar-fallback');
    if (fallback) fallback.classList.remove('d-none');
  });
}

/* ── 3. Animación fade-in con IntersectionObserver ───────── */
const fadeEls = document.querySelectorAll(
  '.section-heading, .project-tile, .about-card, .whatsapp-cta, ' +
  '.skill-card, .project-card, .contact-form, .avatar-img, .quick-facts'
);

fadeEls.forEach(el => el.classList.add('fade-in'));

const observer = new IntersectionObserver(
  entries => {
    // Los que entran en el mismo instante (p. ej. una fila de tarjetas)
    // aparecen escalonados, uno tras otro.
    entries
      .filter(entry => entry.isIntersecting)
      .forEach((entry, i) => {
        entry.target.style.setProperty('--reveal-delay', `${Math.min(i, 5) * 90}ms`);
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      });
  },
  { threshold: 0.12 }
);

fadeEls.forEach(el => observer.observe(el));

/* ── 5. Malla de partículas interactiva (canvas) ─────────── */
/* Un único <canvas> fijo al viewport que dibuja una malla del alto   */
/* del documento: los puntos se dibujan en coordenadas de documento   */
/* con offset de scroll, así la malla se desplaza con el contenido.   */
/* Sólo se dibuja lo visible por frame (rinde con miles de puntos).   */
const meshCanvas = document.getElementById('particles-bg');

if (meshCanvas && meshCanvas.getContext) {
  const ctx = meshCanvas.getContext('2d');
  const TAU = Math.PI * 2;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover)').matches;

  // Parámetros
  const SPACING = 11.5;     // separación entre puntos (px)
  const DOT     = 0.9;      // radio base del punto (px)
  const RADIUS  = 65;       // radio de influencia del cursor (px)
  const LIFT    = 16;       // elevación máxima bajo el cursor (px)
  const GROW    = 1.4;      // crecimiento extra máximo (escala)
  const HUE_EDGE = 300, HUE_SWEEP = 150, HUE_DRIFT = 0.05;
  // Color de los puntos: sale del tema (amarillo en oscuro, oliva en claro)
  // y se actualiza si el sistema cambia de modo con la página abierta.
  const leeAcento = () =>
    getComputedStyle(document.documentElement).getPropertyValue('--accent-ink-rgb').trim() || '232 255 0';
  let ACCENT = leeAcento();
  const alCambiarTema = () => { ACCENT = leeAcento(); buildLayers(); dirty = true; };
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', alCambiarTema);
  document.addEventListener('temachange', alCambiarTema);

  // Capas pre-renderizadas: la malla base se pinta UNA vez en un canvas
  // aparte y cada frame se copia con un solo drawImage (antes: miles de
  // arcos por frame). El brillo de la figura es un sprite (sin shadowBlur).
  let baseLayer = null, baseCtx = null;
  let glowSprite = null, GLOW_HALF = 0;
  let dirty = true, lastScrollY = -1;

  let dpr = 1, vw = 0, vh = 0, docH = 0;
  let cols = 0, rows = 0, offsetX = 0, offsetY = SPACING / 2;

  // Figura (mano 🖐) animada, anclada al hero (coords de documento)
  const SHAPE_RES = 200;
  let shapeFlags = null;         // Uint8Array(cols*rows): 1 = punto del contorno
  let shapeLit = [];             // celdas encendidas en este frame ({ idx, x, y })
  let shapeCandidates = [];      // celdas dentro de la zona de la mano
  let shapeBox = null;           // { x, y, w, h } en coords de documento
  let shapeCanvas = null, shapeCtx = null;

  // Letrero (marquee): banda de ANCHO COMPLETO de la pantalla. El texto entra
  // por el borde derecho y sale por el izquierdo, cruzando todo el viewport.
  const MQ_RES_H = 110;          // resolución vertical del muestreo del texto
  const MQ_TEXT_FRAC = 0.82;     // alto de la letra respecto a la banda (deja margen para tildes)
  let marqueeBand = null;        // { x:0, y, w:vw, h } en coords de documento
  let marqueeCandidates = [];    // celdas dentro de la banda
  let mqCanvas = null, mqCtx = null, mqCanvasW = 0;

  // Punteros de iluminación (coords de pantalla)
  const pointers = [];
  let mouseX = -9999, mouseY = -9999;

  // ── Medición / (re)construcción de la grilla ──────────────
  const measure = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    docH = Math.max(document.documentElement.scrollHeight, vh);

    meshCanvas.width = Math.round(vw * dpr);
    meshCanvas.height = Math.round(vh * dpr);
    meshCanvas.style.width = vw + 'px';
    meshCanvas.style.height = vh + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cols = Math.max(1, Math.ceil(vw / SPACING) + 1);
    rows = Math.max(1, Math.ceil(docH / SPACING) + 1);
    offsetX = (vw - (cols - 1) * SPACING) / 2;
    shapeFlags = new Uint8Array(cols * rows);
    shapeLit = [];
    setupShapeZone();
    buildLayers();
    dirty = true;
    renderFrame(performance.now()); // repinta al instante (evita canvas en blanco)
  };

  // Pinta la malla base (una fila de más para el desplazamiento sub-fila)
  // y el sprite con brillo de los puntos de la figura.
  const buildLayers = () => {
    if (!vw) return;
    const h = vh + SPACING * 2;
    if (!baseLayer) {
      baseLayer = document.createElement('canvas');
      baseCtx = baseLayer.getContext('2d');
    }
    baseLayer.width = Math.round(vw * dpr);
    baseLayer.height = Math.round(h * dpr);
    baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    baseCtx.clearRect(0, 0, vw, h);
    baseCtx.fillStyle = `rgb(${ACCENT} / 0.22)`;
    baseCtx.beginPath();
    for (let y = 0; y < h; y += SPACING) {
      for (let c = 0; c < cols; c++) {
        const x = offsetX + c * SPACING;
        baseCtx.moveTo(x + DOT, y);
        baseCtx.arc(x, y, DOT, 0, TAU);
      }
    }
    baseCtx.fill();

    const blur = 6, rad = DOT * 1.7;
    GLOW_HALF = Math.ceil(rad + blur * 2);
    if (!glowSprite) glowSprite = document.createElement('canvas');
    glowSprite.width = glowSprite.height = Math.ceil(GLOW_HALF * 2 * dpr);
    const g = glowSprite.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, GLOW_HALF * 2, GLOW_HALF * 2);
    g.shadowBlur = blur * dpr;
    g.shadowColor = `rgb(${ACCENT} / 0.9)`;
    g.fillStyle = `rgb(${ACCENT} / 1)`;
    g.beginPath();
    g.arc(GLOW_HALF, GLOW_HALF, rad, 0, TAU);
    g.fill();
  };

  // Define la zona de la mano (encima del título) en coords de documento
  const setupShapeZone = () => {
    shapeCandidates = [];
    shapeBox = null;
    const title = document.querySelector('#hero h1');
    if (!title) return;
    const rect = title.getBoundingClientRect();
    const topDoc = rect.top + window.scrollY;
    const available = topDoc - 88 - 16;
    if (available < 120) return;
    const boxH = Math.min(available, 560);
    const boxW = boxH;
    const boxX = rect.left + rect.width / 2 - boxW / 2;
    const boxY = topDoc - boxH - 16;
    shapeBox = { x: boxX, y: boxY, w: boxW, h: boxH };

    const c0 = Math.max(0, Math.floor((boxX - offsetX) / SPACING));
    const c1 = Math.min(cols - 1, Math.ceil((boxX + boxW - offsetX) / SPACING));
    const r0 = Math.max(0, Math.floor((boxY - offsetY) / SPACING));
    const r1 = Math.min(rows - 1, Math.ceil((boxY + boxH - offsetY) / SPACING));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const x = offsetX + c * SPACING;
        const y = offsetY + r * SPACING;
        if (x >= boxX && x <= boxX + boxW && y >= boxY && y <= boxY + boxH) {
          shapeCandidates.push({ idx: r * cols + c, x, y });
        }
      }
    }

    if (!shapeCanvas) {
      shapeCanvas = document.createElement('canvas');
      shapeCanvas.width = SHAPE_RES;
      shapeCanvas.height = SHAPE_RES;
      shapeCtx = shapeCanvas.getContext('2d', { willReadFrequently: true });
    }

    // Banda del letrero: ancho completo del viewport, centrada a la altura de
    // la mano. Recoge todas las celdas de la grilla dentro de esa franja.
    const bandH = Math.max(60, Math.round(boxH * 0.42));
    const bandY = boxY + boxH / 2 - bandH / 2;
    marqueeBand = { x: 0, y: bandY, w: vw, h: bandH };
    marqueeCandidates = [];
    const mr0 = Math.max(0, Math.floor((bandY - offsetY) / SPACING));
    const mr1 = Math.min(rows - 1, Math.ceil((bandY + bandH - offsetY) / SPACING));
    for (let r = mr0; r <= mr1; r++) {
      for (let c = 0; c < cols; c++) {
        const x = offsetX + c * SPACING;
        const y = offsetY + r * SPACING;
        if (y >= bandY && y <= bandY + bandH) {
          marqueeCandidates.push({ idx: r * cols + c, x, y });
        }
      }
    }

    // Canvas del letrero: ancho proporcional a la banda para no deformar la
    // letra (píxeles cuadrados respecto al muestreo vertical MQ_RES_H).
    mqCanvasW = Math.max(1, Math.round(vw * (MQ_RES_H / bandH)));
    if (!mqCanvas) {
      mqCanvas = document.createElement('canvas');
      mqCtx = mqCanvas.getContext('2d', { willReadFrequently: true });
    }
    mqCanvas.width = mqCanvasW;
    mqCanvas.height = MQ_RES_H;
  };

  // Cartel de puntos: saluda con la mano (🖐) y luego pasa un letrero LED con
  // las frases, en bucle. La mano se muestrea por CONTORNO (líneas) y el texto
  // por RELLENO (letras sólidas, más legibles).
  //   Ciclo: saluda ~1.5 s  →  pasa el letrero  →  repite.
  // Citas famosas y breves sobre producto. Se muestran de a una; entre cada
  // una vuelve a aparecer el saludo. (Editá libremente este array.)
  const PHRASES = [
    'Enamorate del problema, no de la solución.  — Uri Levine',
    'Enfocate en el usuario y lo demás vendrá solo.  — Google',
    'La simplicidad es la máxima sofisticación.  — Da Vinci',
    'Hacé algo que la gente quiera.  — Y Combinator',
    'El diseño es cómo funciona.  — Steve Jobs',
    'Empezá con el porqué.  — Simon Sinek',
  ];
  const WAVE_MAX = 0.30, WAVE_PERIOD = 850;
  const WAVE_DURATION = 3000;   // ms de saludo entre una frase y la siguiente
  const SCROLL_SPEED = 180;     // px de PANTALLA por segundo (desplazamiento)
  const marqueeFont = () =>
    `700 ${Math.round(MQ_RES_H * MQ_TEXT_FRAC)}px system-ui, "Segoe UI", Arial, sans-serif`;

  // Estado del ciclo (se reinicia solo): saludo → frase[i] → saludo → frase[i+1]…
  let mqPhase = 'wave';         // 'wave' | 'marquee'
  let mqPhaseStart = -1;        // se fija en el 1er frame
  let mqLastT = -1;
  let mqIndex = 0;              // frase actual
  let mqText = '';              // texto de la frase en curso
  let mqScrollX = 0;            // borde izq. del texto (px de pantalla; vw = fuera, a la derecha)
  let mqTextW = 0;              // ancho del texto en px de pantalla

  // Dibuja la mano (rotada) en el canvas oculto
  const drawHand = (sctx, R, angle) => {
    sctx.save();
    const pvx = R / 2, pvy = R * 0.9;
    sctx.translate(pvx, pvy);
    sctx.rotate(angle);
    sctx.translate(-pvx, -pvy);
    sctx.font = `${R * 0.6}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('🖐', R / 2, R * 0.5);
    sctx.restore();
  };

  // Fase saludo: enciende las celdas del CONTORNO de la mano (caja cuadrada)
  const sampleHand = (t) => {
    const R = SHAPE_RES, sctx = shapeCtx;
    sctx.clearRect(0, 0, R, R);
    drawHand(sctx, R, reduceMotion ? 0 : WAVE_MAX * Math.sin((t - mqPhaseStart) / WAVE_PERIOD * TAU));

    let data;
    try { data = sctx.getImageData(0, 0, R, R).data; } catch (e) { return; }

    const { x: bx, y: by, w: bw, h: bh } = shapeBox;
    const k = Math.max(2, Math.round((R / bw) * SPACING));
    const inside = (sx, sy) =>
      sx >= 0 && sy >= 0 && sx < R && sy < R && data[(sy * R + sx) * 4 + 3] > 90;

    for (const cand of shapeCandidates) {
      const sx = Math.min(R - 1, ((cand.x - bx) / bw * R) | 0);
      const sy = Math.min(R - 1, ((cand.y - by) / bh * R) | 0);
      if (inside(sx, sy) &&                     // contorno → sólo el borde
        (!inside(sx - k, sy) || !inside(sx + k, sy) ||
         !inside(sx, sy - k) || !inside(sx, sy + k))) {
        shapeFlags[cand.idx] = 1;
        shapeLit.push(cand);
      }
    }
  };

  // Fase letrero: enciende las celdas del RELLENO del texto en la banda de
  // ancho completo. mqScrollX está en px de pantalla; se escala al canvas.
  const sampleMarquee = () => {
    if (!mqCtx || !marqueeBand || !mqCanvasW) return;
    const W = mqCanvasW, H = MQ_RES_H, mctx = mqCtx;
    const { x: bx, y: by, w: bw, h: bh } = marqueeBand;
    const scale = W / bw;                       // px de canvas por px de pantalla

    mctx.clearRect(0, 0, W, H);
    mctx.font = marqueeFont();
    mctx.textAlign = 'left';
    mctx.textBaseline = 'middle';
    mctx.fillText(mqText, mqScrollX * scale, H * 0.5);

    let data;
    try { data = mctx.getImageData(0, 0, W, H).data; } catch (e) { return; }
    const inside = (sx, sy) =>
      sx >= 0 && sy >= 0 && sx < W && sy < H && data[(sy * W + sx) * 4 + 3] > 90;

    for (const cand of marqueeCandidates) {
      const sx = Math.min(W - 1, Math.max(0, ((cand.x - bx) / bw * W) | 0));
      const sy = Math.min(H - 1, Math.max(0, ((cand.y - by) / bh * H) | 0));
      if (inside(sx, sy)) {                        // relleno → letras sólidas
        shapeFlags[cand.idx] = 1;
        shapeLit.push(cand);
      }
    }
  };

  // Recalcula qué celdas se encienden en este frame (mano o letrero)
  const updateShape = (t) => {
    if (!shapeFlags) return;
    clearShape();
    if (!shapeBox || !shapeCtx) return;

    if (reduceMotion) { sampleHand(t); return; } // mano estática, sin letrero

    if (mqPhaseStart < 0) { mqPhaseStart = t; mqLastT = t; }
    const dt = Math.min((t - mqLastT) / 1000, 0.1);
    mqLastT = t;

    if (mqPhase === 'wave') {
      sampleHand(t);
      if (t - mqPhaseStart >= WAVE_DURATION && mqCtx && marqueeBand) {
        // Toma la frase actual, la mide (px de pantalla) y la coloca a la derecha
        mqText = PHRASES[mqIndex];
        mqCtx.font = marqueeFont();
        mqTextW = mqCtx.measureText(mqText).width * marqueeBand.w / mqCanvasW;
        mqScrollX = marqueeBand.w;              // = vw → entra desde el borde derecho
        mqPhase = 'marquee';
        mqPhaseStart = t;
      }
    } else {
      sampleMarquee();
      mqScrollX -= SCROLL_SPEED * dt;           // se desplaza hacia la izquierda
      if (mqScrollX <= -mqTextW) {              // salió por completo por la izquierda
        mqIndex = (mqIndex + 1) % PHRASES.length; // siguiente frase
        mqPhase = 'wave';                       // vuelve a saludar 3 s
        mqPhaseStart = t;
      }
    }
  };

  // ── Bucle de dibujo ───────────────────────────────────────
  const r2 = RADIUS * RADIUS;
  let raf = 0;
  let shapeWasLit = false, pointersWere = false;

  const clearShape = () => {
    for (const cand of shapeLit) shapeFlags[cand.idx] = 0;
    shapeLit.length = 0;
  };

  const renderFrame = (t) => {
    const scrollY = window.scrollY || window.pageYOffset || 0;

    // Punteros virtuales (móvil / sin hover): recorren la pantalla
    if (!canHover && !reduceMotion && pointers.length) {
      const dt = 1 / 60;
      for (const p of pointers) {
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const a = Math.atan2(p.vy, p.vx) + (Math.random() - 0.5) * 0.8 * dt;
        p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < 0) { p.x = 0; p.vx = Math.abs(p.vx); }
        else if (p.x > vw) { p.x = vw; p.vx = -Math.abs(p.vx); }
        if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy); }
        else if (p.y > vh) { p.y = vh; p.vy = -Math.abs(p.vy); }
      }
    } else if (canHover && !reduceMotion) {
      pointers.length = 0;
      if (mouseX > -9999) pointers.push({ x: mouseX, y: mouseY });
    }

    // ¿La zona de la mano está visible? Sólo entonces la animamos.
    const shapeVisible = !!shapeBox &&
      shapeBox.y + shapeBox.h > scrollY && shapeBox.y < scrollY + vh;

    // Sin cambios (sin scroll, sin puntero, sin figura animándose): no se
    // redibuja nada. Así la página en reposo no gasta CPU ni GPU.
    const animando = pointers.length > 0 || (shapeVisible && !reduceMotion);
    if (!dirty && !animando && !pointersWere && scrollY === lastScrollY && !(shapeWasLit && !shapeVisible)) return;
    dirty = false;
    pointersWere = pointers.length > 0;
    lastScrollY = scrollY;

    if (shapeVisible) updateShape(t); else if (shapeFlags) clearShape();
    shapeWasLit = shapeLit.length > 0;

    ctx.clearRect(0, 0, vw, vh);

    // Paso 1: malla base pre-renderizada, desplazada con el scroll
    if (baseLayer) {
      let frac = (scrollY - offsetY) % SPACING;
      if (frac < 0) frac += SPACING;
      const y = Math.round(-frac * dpr) / dpr;
      ctx.drawImage(baseLayer, 0, y, vw, baseLayer.height / dpr);
    }

    // Paso 2: puntos encendidos de la figura (sprite con brillo)
    if (shapeLit.length) {
      const s = GLOW_HALF * 2;
      for (const cand of shapeLit) {
        ctx.drawImage(glowSprite, cand.x - GLOW_HALF, cand.y - scrollY - GLOW_HALF, s, s);
      }
    }

    // Paso 3: puntos iluminados por el cursor (sólo las celdas cercanas)
    if (pointers.length) {
      const lit = new Map();
      for (const p of pointers) {
        const c0 = Math.max(0, Math.floor((p.x - RADIUS - offsetX) / SPACING));
        const c1 = Math.min(cols - 1, Math.ceil((p.x + RADIUS - offsetX) / SPACING));
        const r0 = Math.max(0, Math.floor((p.y + scrollY - RADIUS - offsetY) / SPACING));
        const r1 = Math.min(rows - 1, Math.ceil((p.y + scrollY + RADIUS - offsetY) / SPACING));
        for (let r = r0; r <= r1; r++) {
          const sy = offsetY + r * SPACING - scrollY;
          for (let c = c0; c <= c1; c++) {
            const idx = r * cols + c;
            if (shapeFlags[idx]) continue;
            const x = offsetX + c * SPACING;
            const dx = x - p.x, dy = sy - p.y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= r2) continue;
            const f = 1 - Math.sqrt(d2) / RADIUS;
            const prev = lit.get(idx);
            if (!prev || f > prev.f) lit.set(idx, { x, y: sy, f });
          }
        }
      }
      // Borra el punto base bajo cada punto que se eleva
      for (const p of lit.values()) ctx.clearRect(p.x - DOT - 1, p.y - DOT - 1, DOT * 2 + 2, DOT * 2 + 2);
      for (const p of lit.values()) {
        const f = p.f;
        const hue = ((HUE_EDGE - f * HUE_SWEEP + t * HUE_DRIFT) % 360 + 360) % 360;
        const light = 45 + f * 25;
        const a = Math.min(1, f * 1.25);
        const col = `hsla(${hue.toFixed(0)}, 100%, ${light.toFixed(0)}%, ${a.toFixed(3)})`;
        ctx.shadowBlur = f * 16;
        ctx.shadowColor = col;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(p.x, p.y - f * LIFT, DOT * (1 + f * GROW), 0, TAU);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
  };

  const loop = (t) => {
    renderFrame(t);
    raf = requestAnimationFrame(loop);
  };

  // ── Inicio ────────────────────────────────────────────────
  measure();

  if (!canHover && !reduceMotion) {
    for (let i = 0; i < 3; i++) {
      const ang = Math.random() * TAU, sp = 45 + Math.random() * 45;
      pointers.push({ x: Math.random() * vw, y: Math.random() * vh, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp });
    }
  }

  if (canHover && !reduceMotion) {
    window.addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY; });
    document.documentElement.addEventListener('mouseleave', () => { mouseX = mouseY = -9999; });
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 200);
  });
  // El alto del documento puede cambiar tras cargar (fuentes, imágenes)
  window.addEventListener('load', () => setTimeout(measure, 100));

  raf = requestAnimationFrame(loop); // arranca el bucle (measure() ya pintó el 1er frame)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else raf = requestAnimationFrame(loop);
  });
}


/* ── 6. Hero: título que se «descifra» (recurso Revuelto de Moxen) ─ */
/* Cada letra pasa por otros alfabetos y cae en su sitio al cargar.    */
const heroTitle = document.getElementById('hero-title');
if (heroTitle && window.Revuelto) {
  const lineas = Array.from(heroTitle.querySelectorAll('.hero-title-line'));
  if (lineas.length) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        // Cada palabra («Roger», «Grau») se descifra por separado con la misma
        // animación. Los glifos de otros alfabetos (hebreo, chino) usan fuentes
        // de reserva más altas, así que fijamos la altura de cada línea y
        // evitamos el salto de palabra mientras dura el efecto: así ninguna
        // línea reflúye a la de abajo ni al subtítulo.
        lineas.forEach(linea => {
          const texto = linea.textContent.trim();
          linea.style.height = linea.offsetHeight + 'px';
          linea.style.whiteSpace = 'nowrap';
          linea.style.overflow = 'hidden';
          window.Revuelto.cambia(linea, texto, { dura: 1100 }).then(() => {
            linea.style.height = '';
            linea.style.whiteSpace = '';
            linea.style.overflow = '';
          });
        });
      }, 180);
    });
  }
}


/* ── 9. Carrusel de proyectos (recurso «Puntos» de Moxen) ────────── */
/* Reemplaza el stack vertical: una card a la vez, con paginación       */
/* «gusano», flechas y swipe. La lógica vive en vendor/puntos.js.       */
if (window.Puntos) {
  document.querySelectorAll('[data-puntos-raiz]').forEach(raiz => {
    window.Puntos(raiz);
  });
}


/* ── 10. Cursor estilo Figma con la etiqueta «Yo» ─────────────── */
/* Solo con mouse o trackpad: en táctil se queda el comportamiento   */
/* nativo. La flecha sigue al puntero sin retraso (como en Figma).   */
(() => {
  const conMouse = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!conMouse.matches) return;

  const cursor = document.createElement('div');
  cursor.className = 'figma-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML =
    // Flecha triangular de Figma (punta arriba a la izquierda, sin cola)
    '<svg class="figma-cursor__arrow" viewBox="0 0 26 26">' +
      '<path transform="translate(1.25 1.25)" d="M0.93 2.18C0.62 1.37 1.42 0.57 2.23 0.88L22.22 8.5C23.07 8.82 23.06 10.02 22.21 10.33L14.17 13.28C13.89 13.38 13.68 13.6 13.6 13.87L10.71 23.32C10.45 24.19 9.23 24.23 8.91 23.39L0.93 2.18Z" ' +
      'fill="#E8FF00" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>' +
    '</svg>' +
    '<span class="figma-cursor__tag">Yo</span>';
  document.body.appendChild(cursor);
  document.documentElement.classList.add('has-figma-cursor');

  const interactivos = 'a, button, [role="button"], label, summary, input, select, textarea';
  let x = 0, y = 0, pendiente = false;

  const pinta = () => {
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    pendiente = false;
  };

  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    x = e.clientX;
    y = e.clientY;
    cursor.classList.add('is-visible');
    cursor.classList.toggle('is-hovering', !!e.target.closest?.(interactivos));
    if (!pendiente) {
      pendiente = true;
      requestAnimationFrame(pinta);
    }
  }, { passive: true });

  // Se esconde al salir de la ventana y vuelve al entrar
  document.documentElement.addEventListener('mouseleave', () => cursor.classList.remove('is-visible'));
  window.addEventListener('blur', () => cursor.classList.remove('is-visible'));

  document.addEventListener('pointerdown', () => cursor.classList.add('is-pressing'));
  document.addEventListener('pointerup', () => cursor.classList.remove('is-pressing'));
})();


/* ── 11. Botón de tema claro/oscuro ───────────────────────────── */
/* Por defecto manda el sistema. Si la persona elige un tema distinto */
/* al de su sistema, se guarda; si vuelve al del sistema, se olvida    */
/* la elección y el sitio vuelve a seguir al dispositivo.              */
(() => {
  const boton = document.getElementById('theme-toggle');
  if (!boton) return;
  const raiz = document.documentElement;
  const sistemaClaro = window.matchMedia('(prefers-color-scheme: light)');

  const temaSistema = () => (sistemaClaro.matches ? 'light' : 'dark');
  const temaActual = () => raiz.dataset.theme || temaSistema();

  const pinta = () => {
    const claro = temaActual() === 'light';
    const etiqueta = claro ? 'Modo oscuro' : 'Modo claro';
    const trazo = claro
      ? '<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>'
      : '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v1.5M12 19.5V21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M3 12h1.5M19.5 12H21M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"/>';
    boton.innerHTML = `<svg class="dock__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trazo}</svg><span class="dock__label">${etiqueta}</span>`;
    boton.setAttribute('aria-label', claro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  };

  const cambia = nuevo => {
    try {
      if (nuevo === temaSistema()) {
        delete raiz.dataset.theme;
        localStorage.removeItem('tema');
      } else {
        raiz.dataset.theme = nuevo;
        localStorage.setItem('tema', nuevo);
      }
    } catch (e) {
      raiz.dataset.theme = nuevo;
    }
    pinta();
    document.dispatchEvent(new CustomEvent('temachange'));
  };

  // Con soporte de View Transitions, el tema nuevo se revela en círculo
  // desde el botón; sin soporte (o con movimiento reducido) cambia directo.
  boton.addEventListener('click', () => {
    const nuevo = temaActual() === 'light' ? 'dark' : 'light';
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reducir) return cambia(nuevo);

    const r = boton.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    raiz.style.setProperty('--vt-x', `${x}px`);
    raiz.style.setProperty('--vt-y', `${y}px`);
    raiz.style.setProperty('--vt-r', `${radio}px`);
    // A oscuro se expande; a claro, el oscuro se contrae hacia el botón.
    raiz.classList.add('vt-tema');
    raiz.classList.toggle('vt-tema--contrae', nuevo === 'light');

    const vt = document.startViewTransition(() => cambia(nuevo));
    const limpia = () => raiz.classList.remove('vt-tema', 'vt-tema--contrae');
    vt.ready.catch(() => {});
    vt.finished.then(limpia, limpia);
  });

  sistemaClaro.addEventListener('change', pinta);
  boton.hidden = false;
  pinta();
})();


/* ── 12. Dock: marca la sección visible (solo en la home) ─────── */
/* Los enlaces con data-seccion apuntan a secciones de esta página;   */
/* se marca como actual la que ocupa el centro de la pantalla.        */
(() => {
  const enlaces = [...document.querySelectorAll('.dock [data-seccion]')];
  const pares = enlaces
    .map(a => [a, document.getElementById(a.dataset.seccion)])
    .filter(([, s]) => s);
  if (!pares.length || !('IntersectionObserver' in window)) return;

  const marca = id => pares.forEach(([a, s]) => {
    if (s.id === id) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });

  const obs = new IntersectionObserver(entradas => {
    entradas.forEach(e => { if (e.isIntersecting) marca(e.target.id); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  pares.forEach(([, s]) => obs.observe(s));
})();


/* ── 13. Barras de scroll: visibles solo mientras se desplaza ─── */
/* El listener en fase de captura recibe también el scroll de los    */
/* contenedores internos (el evento no burbujea).                    */
(() => {
  const ESPERA = 900; // ms sin scroll antes de ocultar la barra
  const timers = new WeakMap();

  document.addEventListener('scroll', e => {
    const el = e.target === document ? document.documentElement : e.target;
    if (!(el instanceof Element)) return;
    el.classList.add('scroll-activo');
    clearTimeout(timers.get(el));
    timers.set(el, setTimeout(() => el.classList.remove('scroll-activo'), ESPERA));
  }, { capture: true, passive: true });
})();
