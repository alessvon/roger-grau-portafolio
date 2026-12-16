/* ============================================================
   plano.js — La esquina de la página que se levanta
   ------------------------------------------------------------
   Se agarra la punta de la esquina doblada (arriba a la derecha
   del documento) y se tira: la página entera se dobla siguiendo
   la mano y deja ver debajo su plano, un calco 1:1 de todas las
   secciones con robots pixel trabajando. Al soltar lejos, la hoja
   se levanta del todo y el plano se recorre con scroll; si no,
   vuelve a su sitio. Un toque (o Enter) también la abre;
   «Volver a la página» o Esc la cierra.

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

  // La hoja es la página entera: el pliego sale del hero y pasa a ser una
  // capa del documento, de arriba abajo (justo antes de <main>, para que
  // la esquina sea lo primero al tabular). Sin JS se queda en el hero.
  const heroEl = pliego.parentElement;
  const principal = document.querySelector('main') || heroEl;
  principal.before(pliego);

  // Alto de la capa = alto del documento (medido sin la propia capa)
  const ajustaAlto = () => {
    pliego.style.height = '0px';
    pliego.style.height = `${document.documentElement.scrollHeight}px`;
  };
  ajustaAlto();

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
    // La punta más allá de la esquina opuesta: toda la página queda descubierta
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
    raf = activo() ? requestAnimationFrame(cuadro) : 0;
  };
  // Se anima con la esquina a la vista o mientras la hoja se mueve o está levantada
  const activo = () => !document.hidden && (visible || estado !== 'reposo');
  const sigue = () => { if (!raf && activo()) raf = requestAnimationFrame(cuadro); };

  // Los cursores de Lucía y Mateo (y sus marcas) se esconden en cuanto se
  // toca la hoja y no vuelven hasta que la home está otra vez en su sitio
  const ocultaCursores = si => document.documentElement.classList.toggle('plano-abierto', si);
  const enSuSitio = () => { estado = 'reposo'; robots.detiene(); ocultaCursores(false); };

  // El foco solo se mueve (al botón de volver, y luego a la esquina) si se
  // está usando el teclado. Con ratón o dedo no: el navegador pintaba el
  // anillo de foco sobre la esquina al cerrar.
  let conTeclado = false;
  addEventListener('keydown', e => { if (!e.metaKey && !e.altKey && !e.ctrlKey) conTeclado = true; }, true);
  addEventListener('pointerdown', () => { conTeclado = false; }, true);

  const abre = () => {
    if (estado === 'reposo') calca(); // con teclado (al arrastrar ya se calcó)
    estado = 'abriendo';
    sigue();
    pliego.classList.add('is-abierto');
    ocultaCursores(true);
    getSelection()?.removeAllRanges();
    plano.inert = false;
    tirador.setAttribute('aria-expanded', 'true');
    robots.arranca();
    anima(abierta, 900, () => {
      estado = 'abierto';
      if (conTeclado) cerrar.focus({ preventScroll: true });
      guia.programa();
    });
  };
  // porGuia: la cierra Lucía (ella misma se despide después)
  const cierra = (enfoca = true, porGuia = false) => {
    if (!porGuia) guia.cancela();
    // Lo decide quien cierra: Lucía nunca mueve el foco
    const devuelveFoco = enfoca && conTeclado && !porGuia;
    estado = 'cerrando';
    if (!devuelveFoco && plano.contains(document.activeElement)) document.activeElement.blur();
    pliego.classList.remove('is-abierto');
    plano.inert = true;
    tirador.setAttribute('aria-expanded', 'false');
    anima(enReposo, 1300, () => {
      enSuSitio();
      if (devuelveFoco) tirador.focus({ preventScroll: true });
    }, posa);
  };

  // ── Lucía viene a buscarte ──────────────────────────────────────
  // Tras 10 s en el plano aparece el cursor de Lucía, cruza la pantalla
  // hasta «Volver a la página», lo pulsa y la hoja vuelve a su sitio.
  // Si cierras tú antes, no aparece. Con movimiento reducido no ocurre.
  const guia = (() => {
    if (reducir) return { programa() {}, cancela() {} };
    const FLECHA =
      '<svg class="cursor-rol__arrow" viewBox="0 0 26 26" aria-hidden="true"><path transform="translate(1.25 1.25)" ' +
      'd="M0.93 2.18C0.62 1.37 1.42 0.57 2.23 0.88L22.22 8.5C23.07 8.82 23.06 10.02 22.21 10.33L14.17 13.28C13.89 13.38 13.68 13.6 13.6 13.87L10.71 23.32C10.45 24.19 9.23 24.23 8.91 23.39L0.93 2.18Z" ' +
      'stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const ESPERA = 10000;
    let reloj = 0, vuelta = 0, el = null;

    const pausa = ms => new Promise(r => setTimeout(r, ms));
    const pon = p => { el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`; };
    const despide = () => {
      const e = el;
      el = null;
      if (!e) return;
      e.classList.remove('is-visible');
      setTimeout(() => e.remove(), 450);
    };
    const cancela = () => { clearTimeout(reloj); vuelta++; despide(); };

    // Viaje en curva (como los demás cursores), acelerando y frenando
    const viaja = (desde, destino, dura, mia) => new Promise(listo => {
      const inicio = performance.now();
      const curva = (Math.random() < 0.5 ? -1 : 1) * 0.22;
      const paso = t => {
        if (mia !== vuelta || !el) return listo(false);
        const k = Math.min(1, (t - inicio) / dura);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        const h = destino();
        const dx = h.x - desde.x, dy = h.y - desde.y;
        const c = { x: desde.x + dx / 2 - dy * curva, y: desde.y + dy / 2 + dx * curva };
        const u = 1 - e;
        pon({ x: u * u * desde.x + 2 * u * e * c.x + e * e * h.x, y: u * u * desde.y + 2 * u * e * c.y + e * e * h.y });
        if (k < 1) requestAnimationFrame(paso);
        else listo(true);
      };
      requestAnimationFrame(paso);
    });

    const llega = async () => {
      const mia = vuelta;
      if (estado !== 'abierto') return;
      el = document.createElement('div');
      el.className = 'cursor-rol cursor-rol--guia';
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--rol', 'var(--rol-diseno)');
      el.innerHTML = `${FLECHA}<span class="cursor-rol__tag">Lucía</span>`;
      document.body.append(el);
      const tag = el.querySelector('.cursor-rol__tag');

      // Entra por la izquierda, a media altura, y va al botón
      const desde = { x: -30, y: innerHeight * (0.55 + Math.random() * 0.25) };
      pon(desde);
      requestAnimationFrame(() => el?.classList.add('is-visible'));
      const boton = () => {
        const r = cerrar.getBoundingClientRect();
        return { x: r.left + r.width * 0.42, y: r.top + r.height * 0.55 };
      };
      if (!(await viaja(desde, boton, 1700, mia))) return;

      tag.textContent = 'Lucía: ¡volvamos a la página!';
      await pausa(900);
      if (mia !== vuelta || estado !== 'abierto') return;

      // Clic: el cursor se encoge y el botón se marca un instante
      el.classList.add('is-pressing');
      cerrar.classList.add('is-pulsado');
      await pausa(220);
      el?.classList.remove('is-pressing');
      cerrar.classList.remove('is-pulsado');
      if (mia !== vuelta || estado !== 'abierto') return;

      cierra(true, true);
      tag.textContent = 'Lucía';
      await pausa(1000);
      if (mia === vuelta) despide();
    };

    return {
      programa() { cancela(); reloj = setTimeout(llega, ESPERA); },
      cancela,
    };
  })();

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
    const { W } = medida();
    const tirado = Math.hypot(W - P.x, P.y);
    const movido = inicio?.movido;
    inicio = null;
    // Un toque abre; un tirón largo (media pantalla) también; uno corto vuelve
    if (!movido || tirado > Math.min(W, innerHeight) * 0.5) {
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

  // Con el plano abierto se puede hacer scroll: se recorre toda la página.

  // Margen que el body deja a la izquierda para el dock (en mobile el dock
  // va abajo y no hay): el marco del plano empieza después
  const mideDesborde = () => {
    pliego.style.setProperty('--desborde', `${Math.max(0, principal.getBoundingClientRect().left)}px`);
  };
  mideDesborde();

  // En reposo solo se anima mientras la esquina (arriba del hero) está a la vista
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sigue(); }).observe(heroEl);
  document.addEventListener('visibilitychange', sigue);
  addEventListener('resize', () => { mideDesborde(); ajustaAlto(); pinta(P); });
  addEventListener('load', ajustaAlto);
  sigue();

  // ── Calco 1:1 de la página ──────────────────────────────────────
  // Mide cada elemento real que cubre la hoja y lo redibuja en su sitio
  // como wireframe: textos en contorno con su tipografía, renglones,
  // botones, imágenes, tarjetas, secciones, eje, cotas y el dock. Se
  // rehace al abrir y al cambiar el tamaño, así que siempre coincide con
  // lo que hay encima. El hero lleva además su detalle de acotado.
  const calco = pliego.querySelector('.plano__calco');
  const hero = heroEl;
  // El título se «descifra» con glifos de otros alfabetos: guardamos el texto
  // real antes de que empiece (este script corre antes del load)
  const TITULO = [...hero.querySelectorAll('.hero-title-line')].map(l => l.textContent.trim());

  const dibujaCalco = () => {
    ajustaAlto();
    robots.reinicia();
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
    const qHero = rel(hero.getBoundingClientRect());
    pieza('calco-eje', izq, qHero.y, null, qHero.h);
    pieza('calco-eje', der, qHero.y, null, qHero.h);
    pieza('calco-eje is-eje', eje, qHero.y, null, qHero.h);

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

    // Dock: la píldora y cada enlace donde están con la página arriba del
    // todo (es fijo: se dibuja en su sitio sobre la primera pantalla)
    const arriba = q => ({ ...q, y: q.y - scrollY, b: q.b - scrollY });
    let cajaDock = null;
    if (dock) {
      cajaDock = arriba(rel(dock.getBoundingClientRect()));
      caja(cajaDock, getComputedStyle(dock).borderRadius);
      dock.querySelectorAll('.dock__link').forEach(a => {
        const q = arriba(rel(a.getBoundingClientRect()));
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

    // ── El resto de la página, sección a sección ──
    const desborde = parseFloat(pliego.style.getPropertyValue('--desborde')) || 0;
    const xMargen = desborde ? desborde + 16 : 7;   // cotas de alto de cada sección
    const visibleQ = q => q.w > 2 && q.h > 2;
    // Texto que se ve (sin lo que solo es para lectores de pantalla)
    const textoVisible = el => {
      const copia = el.cloneNode(true);
      copia.querySelectorAll('.visually-hidden').forEach(n => n.remove());
      return copia.textContent.replace(/\s+/g, ' ').trim();
    };
    const secciones = [...document.querySelectorAll('main > section, body > footer')];
    const resto = secciones.filter(s => s !== hero);
    const en = sel => resto.flatMap(s => [...s.querySelectorAll(sel)])
      .filter(el => !el.closest('.visually-hidden, .pliego'));

    // Renglones de un bloque de texto: una barra rayada por línea
    const renglonesDe = el => {
      const lineas = [];
      for (const r of textoDe(el).getClientRects()) {
        const q = rel(r);
        if (q.w < 2) continue;
        const igual = lineas.find(l => Math.abs(l.y - q.y) < q.h / 2);
        if (igual) { igual.x = Math.min(igual.x, q.x); igual.r = Math.max(igual.r, q.r); }
        else lineas.push({ ...q });
      }
      lineas.forEach(l => pieza('calco-linea', l.x, l.y + l.h * 0.32, l.r - l.x, l.h * 0.36));
      return lineas.length;
    };

    // Secciones: corte a todo el ancho, nombre y cota de alto en el margen
    secciones.forEach(sec => {
      const q = rel(sec.getBoundingClientRect());
      if (!visibleQ(q)) return;
      const nombre = sec.id ? `section#${sec.id}` : sec.tagName.toLowerCase();
      pieza('calco-corte', 0, q.y, base.width, null);
      if (sec !== hero) etq(xMargen + 12, q.y + 10, nombre);
      cota(xMargen, q.y + 4, xMargen, q.b - 4, px(q.h));
    });

    // Tarjetas y bloques: caja con su medida
    en('article, .whatsapp-cta, form').forEach(el => {
      const q = rel(el.getBoundingClientRect());
      if (!visibleQ(q)) return;
      caja(q, getComputedStyle(el).borderRadius);
      etq(q.x, q.y - 12, `${el.tagName.toLowerCase()} · ${Math.round(q.w)} × ${Math.round(q.h)}`);
    });

    // Imágenes: el rectángulo con aspas, como en los planos
    en('img, video').forEach(el => {
      const q = rel(el.getBoundingClientRect());
      if (visibleQ(q)) pieza('calco-media', q.x, q.y, q.w, q.h);
    });

    // Titulares: el texto en contorno con su tipografía, en su caja
    const titulares = en('h2, h3, h4').map(el => {
      const q = rel(el.getBoundingClientRect());
      if (!visibleQ(q)) return null;
      const t = pieza('calco-texto', q.x, q.y, q.w, null, textoVisible(el));
      const cs = copiaFuente(t, el);
      Object.assign(t.style, { whiteSpace: 'normal', textAlign: cs.textAlign });
      if (parseFloat(cs.fontSize) < 22) t.classList.add('calco-texto--fino');
      const m = rel(textoDe(el).getBoundingClientRect());
      caja(m);
      return { el, ...m };
    }).filter(Boolean);

    // Textos: renglones
    en('p, li:not(.project-tile__tech li), figcaption, blockquote, address')
      .filter(el => !el.querySelector('p, li') && !el.closest('.btn'))
      .forEach(renglonesDe);

    // Botones, etiquetas y enlaces destacados: su forma con el texto
    en('.btn, .badge-section, .project-tile__cta, .project-tile__tech li, footer nav a').forEach(el => {
      const q = rel(el.getBoundingClientRect());
      if (!visibleQ(q)) return;
      const lleno = el.matches('.btn-accent');
      const b = pieza(`calco-boton${lleno ? ' is-lleno' : ''}`, q.x, q.y, q.w, q.h, textoVisible(el));
      const cs = copiaFuente(b, el);
      b.style.borderRadius = cs.borderRadius;
      if (parseFloat(cs.borderTopWidth) === 0 && !lleno) b.classList.add('is-enlace');
    });

    // Campos de formulario
    en('input:not([type="hidden"]), textarea, select').forEach(el => {
      const q = rel(el.getBoundingClientRect());
      if (visibleQ(q)) pieza('calco-boton', q.x, q.y, q.w, q.h, el.placeholder || el.name || '');
    });

    // Robots: cada uno trabaja sobre un elemento del calco
    // (en cada sección, uno en su titular; en cada tarjeta, uno que la recorre)
    const oficios = ['soldador', 'martillo', 'medidor'];
    resto.forEach((sec, n) => {
      const h = titulares.find(t => sec.contains(t.el) && t.el.matches('h2'));
      if (!h) return;
      const oficio = oficios[n % oficios.length];
      if (oficio === 'martillo') robots.extra('martillo', h.r - 46, h.y - 31);
      else if (h.r + 52 < base.width) robots.extra(oficio, h.r + 8, h.y + h.h / 2 - 20, { mira: -1 });
      else robots.extra(oficio, h.x - 50, h.y + h.h / 2 - 20);
    });
    en('article').forEach(el => {
      const q = rel(el.getBoundingClientRect());
      if (visibleQ(q) && q.w > 120) robots.extra('carga', q.x + 8, q.y - 31, { desde: q.x + 8, hasta: q.r - 50 });
    });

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

  // Se mide con las animaciones de entrada de la página anuladas un
  // instante (html.calcando): así cada pieza va a su posición final aunque
  // la tarjeta real esté a medio aparecer. El plano no anima nada.
  const calca = () => {
    const html = document.documentElement;
    html.classList.add('calcando');
    try { dibujaCalco(); } finally { html.classList.remove('calcando'); }
  };

  // Se calca al cargar (tras el «descifrado» del título), al agarrar la hoja,
  // al abrirla y cuando cambia el ancho (en mobile el alto cambia al hacer
  // scroll, cuando se esconde la barra del navegador: eso no rehace nada)
  addEventListener('load', () => setTimeout(calca, 1600));
  let esperaCalco = 0, anchoCalcado = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === anchoCalcado) return;
    anchoCalcado = innerWidth;
    clearTimeout(esperaCalco);
    esperaCalco = setTimeout(calca, 150);
  });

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
    const tic = () => { f++; lista.forEach(r => !r.canvas.hidden && dibuja(r, f)); };
    lista.forEach(r => dibuja(r, 0));

    // Los cuatro del hero son fijos; el resto de secciones pide robots extra,
    // que se reutilizan entre calcos
    const fijos = [...lista];
    const extras = [];
    const capa = pliego.querySelector('.plano__robots');
    let usados = 0;

    const ubica = (r, x, y, { mira = 1, desde, hasta } = {}) => {
      Object.assign(r, { x, y, mira, desde: 0, hasta: 0 });
      if (desde != null) Object.assign(r, { desde, hasta, x: Math.min(Math.max(x, desde), hasta) });
      dibuja(r, f);
      coloca(r);
    };

    return {
      arranca() { if (!reloj && !reducir) reloj = setInterval(tic, 140); },
      detiene() { clearInterval(reloj); reloj = 0; },
      // Coloca un robot (px dentro del plano). mira: -1 lo gira hacia la izquierda;
      // desde/hasta: tramo por el que camina el que carga
      situa(tipo, x, y, opciones) {
        const r = fijos.find(l => l.tipo === tipo);
        if (r) ubica(r, x, y, opciones);
      },
      extra(tipo, x, y, opciones) {
        let r = extras[usados++];
        if (!r) {
          const canvas = document.createElement('canvas');
          canvas.className = 'plano__robot';
          canvas.width = 14;
          canvas.height = 11;
          capa.append(canvas);
          r = { canvas, ctx: canvas.getContext('2d'), dir: 1 };
          extras.push(r);
          lista.push(r);
        }
        r.tipo = tipo;
        r.canvas.hidden = false;
        ubica(r, x, y, opciones);
      },
      reinicia() {
        usados = 0;
        extras.forEach(r => { r.canvas.hidden = true; });
      },
    };
  })();
})();
