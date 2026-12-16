/* ============================================================
   plano.js — La esquina del hero que se levanta
   ------------------------------------------------------------
   Se agarra la punta de la esquina doblada y se tira: la página
   se dobla siguiendo la mano y deja ver debajo un plano del
   sitio con robots pixel trabajando. Al soltar lejos, la página
   se levanta del todo; si no, vuelve a su sitio. Un toque (o
   Enter) también la abre; «Volver a la página» o Esc la cierra.

   Geometría: C es la esquina de la página (arriba a la derecha)
   y P la punta que se arrastra. El pliegue es la mediatriz del
   segmento C–P. Lo que queda del lado de C se descubre (plano) y
   su reflejo sobre el pliegue es la solapa (reverso de la página).
============================================================ */
(() => {
  const pliego = document.getElementById('pliego');
  if (!pliego) return;

  const plano = pliego.querySelector('.plano');
  const solapa = pliego.querySelector('.pliego__solapa');
  const papel = pliego.querySelector('.pliego__papel');
  const sombraPliegue = pliego.querySelector('.plano__sombra-pliegue');
  const tirador = pliego.querySelector('.pliego__tirador');
  const cerrar = pliego.querySelector('.plano__cerrar');
  const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  pliego.classList.add('pliego--js');

  // ── Geometría ──────────────────────────────────────────────────
  const medida = () => ({ W: pliego.clientWidth, H: pliego.clientHeight });
  const lado = () => Math.min(120, Math.max(64, innerWidth * 0.11)); // tamaño de la esquina

  // Recorta un polígono por un semiplano: se queda con (X − M)·n ≥ 0
  const recorta = (pts, M, n) => {
    const fuera = [];
    for (let i = 0; i < pts.length; i++) {
      const A = pts[i], B = pts[(i + 1) % pts.length];
      const da = (A.x - M.x) * n.x + (A.y - M.y) * n.y;
      const db = (B.x - M.x) * n.x + (B.y - M.y) * n.y;
      if (da >= 0) fuera.push(A);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        fuera.push({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });
      }
    }
    return fuera;
  };
  const poligono = pts => `polygon(${pts.map(p => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(', ')})`;

  // Dibuja el pliegue para la punta P (coordenadas del hero)
  const pinta = P => {
    const { W, H } = medida();
    const C = { x: W, y: 0 };
    const dx = C.x - P.x, dy = C.y - P.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) return;
    const n = { x: dx / d, y: dy / d };               // del pliegue hacia la esquina
    const M = { x: (C.x + P.x) / 2, y: (C.y + P.y) / 2 };

    const visto = recorta([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], M, n);
    const reflejo = visto.map(X => {
      const k = 2 * ((X.x - M.x) * n.x + (X.y - M.y) * n.y);
      return { x: X.x - k * n.x, y: X.y - k * n.y };
    });
    plano.style.clipPath = visto.length > 2 ? poligono(visto) : 'polygon(0 0, 0 0, 0 0)';
    solapa.style.clipPath = reflejo.length > 2 ? poligono(reflejo) : 'polygon(0 0, 0 0, 0 0)';

    // Sombreado del reverso (hacia la punta) y sombra sobre el plano (hacia la esquina)
    const ang = Math.atan2(n.y, n.x) * 180 / Math.PI;
    papel.style.setProperty('--largo', `${d / 2 + 2}px`);
    papel.style.transform = `translate(${M.x}px, ${M.y}px) rotate(${ang + 180}deg)`;
    sombraPliegue.style.transform = `translate(${M.x}px, ${M.y}px) rotate(${ang}deg)`;

    tirador.style.transform = `translate(${P.x}px, ${P.y}px)`;
  };

  // Puntas de referencia
  const enReposo = t => {
    const { W } = medida();
    const a = lado();
    // «Respira»: crece y encoge un poco, con el pliegue algo inclinado
    const f = reducir ? 0 : Math.sin(t / 900);
    const g = reducir ? 0 : Math.sin(t / 1300 + 1);
    return { x: W - a * (1 + 0.07 * f), y: a * (1 + 0.07 * g) };
  };
  const abierta = () => {
    // La punta más allá de la esquina opuesta: todo el hero queda descubierto
    const { W, H } = medida();
    return { x: W - 2.15 * W, y: 2.15 * H };
  };

  // ── Estado y animación ────────────────────────────────────────
  let estado = 'reposo';     // reposo | arrastre | abriendo | abierto | cerrando
  let P = enReposo(0);
  let tween = null;          // { desde, hacia(): punto, inicio, dura, fin }
  let raf = 0, visible = true;

  const suave = t => 1 - Math.pow(1 - t, 3);            // abrir: sale rápido y frena
  // Volver: arranca despacio y se posa con suavidad, como una hoja que cae
  const posa = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const anima = (hacia, dura, fin, curva = suave) => {
    tween = { desde: { ...P }, hacia, inicio: performance.now(), dura: reducir ? 1 : dura, fin, curva };
  };

  const cuadro = t => {
    if (tween) {
      const k = tween.curva(Math.min(1, (t - tween.inicio) / tween.dura));
      const h = tween.hacia(t);
      P = { x: tween.desde.x + (h.x - tween.desde.x) * k, y: tween.desde.y + (h.y - tween.desde.y) * k };
      if (k >= 1) { const fin = tween.fin; tween = null; fin?.(); }
    } else if (estado === 'reposo') {
      P = enReposo(t);
    } else if (estado === 'abierto') {
      P = abierta();
    }
    pinta(P);
    raf = visible && !document.hidden ? requestAnimationFrame(cuadro) : 0;
  };
  const sigue = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(cuadro); };

  // Los cursores de Lucía y Mateo (y sus marcas) se esconden en cuanto se
  // toca la hoja y no vuelven hasta que la home está otra vez en su sitio
  const ocultaCursores = si => document.documentElement.classList.toggle('plano-abierto', si);
  const enSuSitio = () => { estado = 'reposo'; robots.detiene(); ocultaCursores(false); };

  let scrollAlAbrir = 0;
  const abre = () => {
    if (estado === 'reposo') calca(); // con teclado (al arrastrar ya se calcó)
    estado = 'abriendo';
    scrollAlAbrir = scrollY;
    pliego.classList.add('is-abierto');
    ocultaCursores(true);
    getSelection()?.removeAllRanges();
    plano.inert = false;
    tirador.setAttribute('aria-expanded', 'true');
    robots.arranca();
    anima(abierta, 750, () => {
      estado = 'abierto';
      cerrar.focus({ preventScroll: true });
    });
  };
  const cierra = (enfoca = true) => {
    estado = 'cerrando';
    pliego.classList.remove('is-abierto');
    plano.inert = true;
    tirador.setAttribute('aria-expanded', 'false');
    anima(enReposo, 1300, () => {
      enSuSitio();
      if (enfoca) tirador.focus({ preventScroll: true });
    }, posa);
  };

  // ── Arrastre ─────────────────────────────────────────────────
  let inicio = null;
  const local = e => {
    const r = pliego.getBoundingClientRect();
    const { W } = medida();
    // La punta se queda a la izquierda de la esquina y por debajo del borde
    return {
      x: Math.min(e.clientX - r.left, W - 8),
      y: Math.max(e.clientY - r.top, 8),
    };
  };

  tirador.addEventListener('pointerdown', e => {
    if (estado !== 'reposo') return;
    e.preventDefault();
    tirador.setPointerCapture(e.pointerId);
    inicio = { x: e.clientX, y: e.clientY, movido: false };
    estado = 'arrastre';
    tween = null;
    calca();
    pliego.classList.add('is-arrastrando');
    ocultaCursores(true);
    robots.arranca();
  });

  tirador.addEventListener('pointermove', e => {
    if (estado !== 'arrastre' || !inicio) return;
    if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 6) inicio.movido = true;
    if (inicio.movido) P = local(e);
  });

  const suelta = e => {
    if (estado !== 'arrastre') return;
    pliego.classList.remove('is-arrastrando');
    // El punto de suelta también cuenta (puede no haber llegado un pointermove)
    if (inicio && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 6) {
      inicio.movido = true;
      P = local(e);
    }
    const { W, H } = medida();
    const tirado = Math.hypot(W - P.x, P.y);
    const movido = inicio?.movido;
    inicio = null;
    // Un toque abre; un tirón largo también; uno corto vuelve a su sitio
    if (!movido || tirado > Math.min(W, H) * 0.5) {
      abre();
    } else {
      estado = 'cerrando';
      anima(enReposo, 900, enSuSitio, posa);
    }
  };
  tirador.addEventListener('pointerup', suelta);
  tirador.addEventListener('pointercancel', suelta);

  // Teclado: Enter / espacio llegan como click sin puntero
  tirador.addEventListener('click', e => {
    if (e.detail === 0 && estado === 'reposo') abre();
  });
  cerrar.addEventListener('click', () => cierra());
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (estado === 'abierto' || estado === 'abriendo')) cierra();
  });

  // Al hacer scroll con el plano abierto, la página vuelve a su sitio
  addEventListener('scroll', () => {
    if ((estado === 'abierto' || estado === 'abriendo') && Math.abs(scrollY - scrollAlAbrir) > 30) {
      cierra(false);
    }
  }, { passive: true });

  // El plano llega hasta el borde izquierdo: mide el margen que el body
  // deja para el dock (en mobile el dock va abajo y no hay margen)
  const mideDesborde = () => {
    const hero = pliego.parentElement.getBoundingClientRect();
    const body = document.body.getBoundingClientRect();
    pliego.style.setProperty('--desborde', `${Math.max(0, hero.left - body.left)}px`);
  };
  mideDesborde();

  // Solo se anima con el hero a la vista y la pestaña visible
  // (si el hero sale de la vista a media animación, se termina de golpe:
  // si no, los cursores se quedarían ocultos hasta volver arriba)
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!visible && tween) { const fin = tween.fin; P = tween.hacia(performance.now()); tween = null; fin?.(); }
    sigue();
  }).observe(pliego);
  document.addEventListener('visibilitychange', sigue);
  addEventListener('resize', () => { mideDesborde(); pinta(P); });
  sigue();

  // ── Calco 1:1 del hero ──────────────────────────────────────────
  // Mide cada elemento real que cubre la hoja y lo redibuja en su sitio
  // como wireframe: textos en contorno con su tipografía, renglones,
  // botones, contenedor, eje, cotas y el dock. Se rehace al abrir y al
  // cambiar el tamaño, así que siempre coincide con lo que hay encima.
  const calco = pliego.querySelector('.plano__calco');
  const hero = pliego.parentElement;
  // El título se «descifra» con glifos de otros alfabetos: guardamos el texto
  // real antes de que empiece (este script corre antes del load)
  const TITULO = [...hero.querySelectorAll('.hero-title-line')].map(l => l.textContent.trim());

  const calca = () => {
    const base = plano.getBoundingClientRect();
    const rel = r => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height,
      r: r.right - base.left, b: r.bottom - base.top });
    const textoDe = el => { const rg = document.createRange(); rg.selectNodeContents(el); return rg; };
    let i = 0;

    calco.replaceChildren();
    const pieza = (cls, x, y, w, h, texto) => {
      const el = document.createElement('div');
      el.className = `calco ${cls}`;
      Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
      if (w != null) el.style.width = `${w}px`;
      if (h != null) el.style.height = `${h}px`;
      if (texto != null) el.textContent = texto;
      el.style.setProperty('--i', i++);
      calco.append(el);
      return el;
    };
    const etq = (x, y, texto) => pieza('calco-etq', x, y, null, null, texto);
    const caja = (q, radio) => {
      const el = pieza('calco-caja', q.x, q.y, q.w, q.h);
      if (radio) el.style.borderRadius = radio;
      return el;
    };
    const cota = (x1, y1, x2, y2, texto) => {
      const el = y1 === y2
        ? pieza('calco-cota is-h', x1, y1, x2 - x1, null)
        : pieza('calco-cota is-v', x1, y1, null, y2 - y1);
      const s = document.createElement('span');
      s.textContent = texto;
      el.append(s);
    };
    const copiaFuente = (el, desde) => {
      const cs = getComputedStyle(desde);
      Object.assign(el.style, {
        fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight,
        letterSpacing: cs.letterSpacing, textTransform: cs.textTransform, lineHeight: cs.lineHeight,
      });
      return cs;
    };
    const px = n => `${Math.round(n)} px`;

    const contenedor = hero.querySelector('.container');
    const lineas = [...hero.querySelectorAll('.hero-title-line')];
    const subtitulo = hero.querySelector('.hero-subtitle');
    const desc = hero.querySelector('.hero-desc');
    const botones = [...contenedor.querySelectorAll('.btn')];
    const dock = document.querySelector('.dock');
    if (!contenedor || !lineas.length) return;

    // Contenedor: guías a los lados del contenido y eje de simetría
    const cont = rel(contenedor.getBoundingClientRect());
    const csC = getComputedStyle(contenedor);
    const izq = cont.x + parseFloat(csC.paddingLeft);
    const der = cont.r - parseFloat(csC.paddingRight);
    const eje = (izq + der) / 2;
    pieza('calco-eje', izq, 0);
    pieza('calco-eje', der, 0);
    pieza('calco-eje is-eje', eje, 0);

    // Título: cada línea en contorno, con su caja, línea base y medida
    const cajasTitulo = lineas.map((linea, n) => {
      const q = rel(linea.getBoundingClientRect());
      const t = pieza('calco-texto', 0, q.y, null, q.h, TITULO[n] ?? '');
      const cs = copiaFuente(t, linea);
      t.style.left = `${eje}px`;
      t.style.transform = 'translateX(-50%)';
      const m = rel(t.getBoundingClientRect());
      caja(m);
      pieza('calco-base', m.x - 14, m.y + m.h * 0.78, m.w + 28, null);
      return { ...m, cs };
    });
    const t0 = cajasTitulo[0];
    const tN = cajasTitulo[cajasTitulo.length - 1];
    const familia = t0.cs.fontFamily.split(',')[0].replace(/["']/g, '');
    etq(t0.x, t0.y - 14, `h1 · ${familia} ${t0.cs.fontWeight} · ${px(parseFloat(t0.cs.fontSize))}`);
    // Rótulos del contenedor y del eje, por encima de la cota del título
    etq(eje + 6, t0.y - 76, 'Eje');
    etq(izq + 6, t0.y - 76, `.container · ${px(der - izq)}`);
    const anchoTitulo = Math.max(...cajasTitulo.map(c => c.w));
    cota(eje - anchoTitulo / 2, t0.y - 46, eje + anchoTitulo / 2, t0.y - 46, px(anchoTitulo));

    // Subtítulo: texto real fino, con su caja
    let sub = null;
    if (subtitulo) {
      const q = rel(textoDe(subtitulo).getBoundingClientRect());
      const t = pieza('calco-texto calco-texto--fino', q.x, q.y, null, q.h, subtitulo.textContent.trim());
      copiaFuente(t, subtitulo);
      sub = rel(t.getBoundingClientRect());
      caja(sub);
      etq(sub.x, sub.y - 12, 'p.subtítulo');
    }

    // Párrafo: un renglón rayado por línea de texto, dentro de su caja
    let parrafo = null;
    if (desc) {
      parrafo = rel(desc.getBoundingClientRect());
      caja(parrafo);
      const renglones = [];
      for (const r of textoDe(desc).getClientRects()) {
        const q = rel(r);
        if (q.w < 2) continue;
        const igual = renglones.find(l => Math.abs(l.y - q.y) < q.h / 2);
        if (igual) { igual.x = Math.min(igual.x, q.x); igual.r = Math.max(igual.r, q.r); }
        else renglones.push({ ...q });
      }
      renglones.forEach(l => pieza('calco-linea', l.x, l.y + l.h * 0.32, l.r - l.x, l.h * 0.36));
      etq(parrafo.x, parrafo.y - 12, `p.lead · ${renglones.length} líneas`);
    }

    // Botones: misma forma y radio; el principal relleno
    const cajasBoton = botones.map((b, n) => {
      const q = rel(b.getBoundingClientRect());
      const el = pieza(`calco-boton${n === 0 ? ' is-lleno' : ''}`, q.x, q.y, q.w, q.h, b.textContent.trim());
      const cs = copiaFuente(el, b);
      el.style.borderRadius = cs.borderRadius;
      return q;
    });
    if (cajasBoton.length) {
      const b0 = cajasBoton[0];
      const bN = cajasBoton[cajasBoton.length - 1];
      etq(b0.x, b0.y - 12, `a.btn × ${cajasBoton.length}`);
      // Hueco entre botones
      if (cajasBoton.length > 1 && Math.abs(b0.y - bN.y) < 4) {
        cota(b0.r, b0.b + 14, cajasBoton[1].x, b0.b + 14, px(cajasBoton[1].x - b0.r));
      }
    }

    // Cota vertical: del título al último botón
    const abajo = cajasBoton.length ? Math.max(...cajasBoton.map(c => c.b)) : (parrafo?.b ?? tN.b);
    const derecha = Math.max(t0.r, tN.r, sub?.r ?? 0, parrafo?.r ?? 0, ...cajasBoton.map(c => c.r));
    const xCota = Math.min(derecha + 40, base.width - 30);
    cota(xCota, t0.y, xCota, abajo, px(abajo - t0.y));

    // Dock: la píldora y cada enlace en su sitio, con su nota
    let cajaDock = null;
    if (dock) {
      cajaDock = rel(dock.getBoundingClientRect());
      caja(cajaDock, getComputedStyle(dock).borderRadius);
      dock.querySelectorAll('.dock__link').forEach(a => {
        const q = rel(a.getBoundingClientRect());
        pieza('calco-boton', q.x, q.y, q.w, q.h).style.borderRadius = '50%';
      });
      if (cajaDock.x < base.width / 3 && cajaDock.h > cajaDock.w) {
        // Dock lateral: la nota sale a la derecha
        const y = cajaDock.y + cajaDock.h / 2;
        pieza('calco-ref', cajaDock.r + 4, y, 34, null);
        etq(cajaDock.r + 44, y - 4, 'nav.dock · fixed');
      } else {
        etq(cajaDock.x, cajaDock.y - 14, 'nav.dock · fixed');
      }
    }

    // Robots: cada uno trabaja sobre un elemento del calco
    robots.situa('martillo', t0.r - 70, t0.y - 33 + 2);
    // El soldador al final del subtítulo; si no cabe al lado, encima
    if (sub && sub.r + 52 < base.width) robots.situa('soldador', sub.r + 6, sub.y + sub.h / 2 - 20, { mira: -1 });
    else if (sub) robots.situa('soldador', sub.r - 46, sub.y - 31, { mira: -1 });
    if (parrafo) {
      const suelo = cajasBoton.length ? (parrafo.b + cajasBoton[0].y) / 2 + 4 : parrafo.b + 30;
      robots.situa('carga', parrafo.x, suelo - 33, { desde: parrafo.x, hasta: parrafo.r - 42 });
    }
    // El medidor junto a la cota; si no cabe a la derecha, a la izquierda
    const yMedidor = t0.y + (abajo - t0.y) / 2 - 16;
    if (xCota + 54 < base.width) robots.situa('medidor', xCota + 8, yMedidor, { mira: -1 });
    else robots.situa('medidor', xCota - 50, yMedidor);
  };

  // Se calca al cargar (tras el «descifrado» del título), al agarrar la hoja,
  // al abrirla y al cambiar el tamaño
  addEventListener('load', () => setTimeout(calca, 1600));
  let esperaCalco = 0;
  addEventListener('resize', () => { clearTimeout(esperaCalco); esperaCalco = setTimeout(calca, 150); });

  // ── Robots pixel ──────────────────────────────────────────────
  // Cada robot es un canvas de 14 × 11. Cuerpo común + piernas + herramienta.
  const robots = (() => {
    const COLOR = { W: '#e8f1ff', Y: '#e8ff00', D: '#0b2f6b', O: '#ffb347' };
    const CUERPO = [
      '....Y.....',
      '....W.....',
      '..WWWWWW..',
      '..WYWWYW..',
      '..WWWWWW..',
      '...WDDW...',
      '.WWWWWWWW.',
      '.W.WWWW.W.',
      '...WWWW...',
    ];
    const PIERNAS = [
      ['...W..W...', '..WW..WW..'],
      ['..W....W..', '.WW....WW.'],
    ];

    // Herramientas por robot y por cuadro: [x, y, color]
    const HERRAMIENTA = {
      martillo: f => (f % 2 === 0
        ? [[11, 6, 'W'], [12, 5, 'W'], [11, 3, 'Y'], [12, 3, 'Y'], [13, 3, 'Y'], [12, 4, 'Y']]
        : [[11, 8, 'W'], [12, 8, 'W'], [13, 7, 'Y'], [13, 8, 'Y'], [13, 9, 'Y'], [12, 10, 'O'], [13, 10, 'O']]),
      carga: () => [[10, 4, 'Y'], [11, 4, 'Y'], [12, 4, 'Y'], [13, 4, 'Y'], [10, 5, 'Y'], [13, 5, 'Y'], [10, 6, 'Y'], [11, 6, 'Y'], [12, 6, 'Y'], [13, 6, 'Y']],
      soldador: f => [[11, 8, 'W'], [12, 8, 'Y'],
        ...[[13, 7], [13, 9], [12, 6], [13, 10], [12, 10]].filter((_, i) => (i + f) % 2 === 0).map(([x, y]) => [x, y, 'O'])],
      medidor: f => [[11, 7, 'Y'], [12, 7, 'Y'], ...(f % 4 < 2 ? [[13, 7, 'Y']] : [])],
    };

    const lista = [...pliego.querySelectorAll('.plano__robot')].map(canvas => ({
      canvas,
      ctx: canvas.getContext('2d'),
      tipo: canvas.dataset.robot,
      x: 0, y: 0, mira: 1,
      desde: 0, hasta: 0, dir: 1, // solo para el que camina
    }));
    const coloca = r => {
      r.canvas.style.transform = `translate(${r.x}px, ${r.y}px)${r.mira < 0 ? ' scaleX(-1)' : ''}`;
    };

    const dibuja = (r, f) => {
      const { ctx, tipo } = r;
      ctx.clearRect(0, 0, 14, 11);
      const anda = tipo === 'carga';
      const filas = [...CUERPO, ...PIERNAS[anda ? f % 2 : 0]];
      // El medidor parpadea de vez en cuando (ojos sin color)
      const parpadea = tipo === 'medidor' && f % 12 === 0;
      filas.forEach((fila, y) => [...fila].forEach((c, x) => {
        if (c === '.') return;
        ctx.fillStyle = COLOR[parpadea && c === 'Y' && y === 3 ? 'W' : c];
        ctx.fillRect(x, y, 1, 1);
      }));
      for (const [x, y, c] of HERRAMIENTA[tipo](f)) {
        ctx.fillStyle = COLOR[c];
        ctx.fillRect(x, y, 1, 1);
      }
      // El que carga camina de un lado a otro y se gira al cambiar de sentido
      if (anda && r.hasta > r.desde) {
        r.x += r.dir * 4;
        if (r.x > r.hasta) { r.x = r.hasta; r.dir = -1; }
        if (r.x < r.desde) { r.x = r.desde; r.dir = 1; }
        r.mira = r.dir;
        coloca(r);
      }
    };

    let f = 0, reloj = 0;
    const tic = () => { f++; lista.forEach(r => dibuja(r, f)); };
    lista.forEach(r => dibuja(r, 0));

    return {
      arranca() { if (!reloj && !reducir) reloj = setInterval(tic, 140); },
      detiene() { clearInterval(reloj); reloj = 0; },
      // Coloca un robot (px dentro del plano). mira: -1 lo gira hacia la izquierda;
      // desde/hasta: tramo por el que camina el que carga
      situa(tipo, x, y, { mira = 1, desde, hasta } = {}) {
        const r = lista.find(l => l.tipo === tipo);
        if (!r) return;
        Object.assign(r, { x, y, mira });
        if (desde != null) Object.assign(r, { desde, hasta, x: Math.min(Math.max(r.x, desde), hasta) });
        coloca(r);
      },
    };
  })();
})();
