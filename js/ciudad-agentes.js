/* =====================================================================
   Ciudad de agentes · Contratacion.pro
   Escena isométrica low poly (Three.js, cámara ortográfica): cada uno de los
   ocho agentes es un edificio. Una camioneta (el CV) recorre cuatro de ellos y
   en cada parada el edificio se enciende. Al pasar el cursor, enfocar un
   botón o tocar un edificio aparece un popover flotante que explica qué hace
   ese agente y por qué existe.

   Módulo ES: se carga con <script type="module"> y un importmap para "three".
   ===================================================================== */
import * as THREE from 'three';

/* ---------- Contenido (sale del caso de estudio) ---------- */
const AGENTES = {
  octo: {
    nombre: 'Octo',
    rol: 'Asistente de la operación',
    que: 'Chat que consulta vacantes, candidatos, clientes, notas y Bandeja, orquesta a los demás agentes y ejecuta acciones con tu confirmación.',
    porque: 'Una vacante vivía en cinco herramientas distintas. Octo es un solo punto de entrada que acompaña la pantalla en la que estás, y propone cada acción como tarjeta: nada cambia hasta que la persona aprueba.',
    color: 0xff7a3d,
  },
  lupa: {
    nombre: 'Lupa',
    rol: 'Lectura de CVs',
    que: 'Convierte un CV (PDF o Word) en un perfil estructurado y deja en blanco lo que el CV no dice.',
    porque: 'Los recruiters filtraban CVs a mano y capturaban los mismos datos una y otra vez. Lupa quita ese trabajo repetitivo sin inventar nada.',
    color: 0x14b8a6,
  },
  sonda: {
    nombre: 'Sonda',
    rol: 'Perfilamiento',
    que: 'Arma el formulario que pregunta lo que el CV no dice.',
    porque: 'Si el CV no lo dice, se pregunta en lugar de suponerlo. Sonda completa los vacíos que Lupa deja en blanco con datos del propio candidato.',
    color: 0x3b82f6,
  },
  radar: {
    nombre: 'Radar',
    rol: 'Match y screening',
    que: 'Puntúa de 0 a 100 frente a cada vacante, con evidencia y brechas, y propone la acción siguiente.',
    porque: 'Cada persona leía los CVs con reglas distintas. Radar aplica el mismo criterio y lo explica: el modelo evalúa y el código decide el puntaje, así que es reproducible y defendible ante un cliente.',
    color: 0x8b63d0,
  },
  pluma: {
    nombre: 'Pluma',
    rol: 'Redacción',
    que: 'Escribe la vacante, la guía de entrevista, los resúmenes para el cliente y los borradores de seguimiento.',
    porque: 'Redactar es parte del trabajo repetitivo de reclutar. Pluma deja borradores reales en la Bandeja; la persona los edita y los envía con su clic. Nada sale solo.',
    color: 0xE8FF00,
  },
  abaco: {
    nombre: 'Ábaco',
    rol: 'Análisis',
    que: 'Compara periodos y explica qué cambió y por qué; crea reportes personalizados conversando.',
    porque: 'La dirección no sabía en qué etapa se atoraban los procesos. Ábaco convierte las cifras en una explicación, con evidencia.',
    color: 0xf472b6,
  },
  faro: {
    nombre: 'Faro',
    rol: 'Redescubrimiento',
    que: 'Encuentra en el banco de talento a quienes hoy sí calzan.',
    porque: 'Quien no calzó para una vacante puede calzar para otra. Faro vuelve a buscar en el banco de talento en lugar de empezar de cero.',
    color: 0xff5a5a,
  },
  prisma: {
    nombre: 'Prisma',
    rol: 'Lectura de pruebas',
    que: 'Describe en lenguaje claro lo que midió una prueba. No diagnostica ni recomienda.',
    porque: 'Un puntaje psicométrico que decide por sí solo es un riesgo legal y ético. Prisma solo explica, sus resultados son informativos y viene apagado por defecto.',
    color: 0x38bdf8,
  },
};

/* Recorrido del CV (las cuatro paradas de la camioneta, de izquierda a derecha) */
const RECORRIDO = ['lupa', 'sonda', 'radar', 'pluma'];
/* Posición de cada edificio: fila delantera (junto a la calle) y fila trasera */
const SITIO = {
  lupa: [-12.05, -1.2], sonda: [-2.15, -1.2], radar: [2.15, -1.2], pluma: [12.05, -1.2],
  faro: [-9.25, -3.8], octo: [-4.95, -3.8], abaco: [4.95, -3.8], prisma: [9.25, -3.8],
};

/* ---------- Arranque ---------- */
const raiz = document.querySelector('[data-ciudad]');
if (raiz) arrancar(raiz);

function arrancar(raiz) {
  const escena3d = raiz.querySelector('[data-ciudad-escena]');
  const lienzo = raiz.querySelector('[data-ciudad-lienzo]');
  const pop = raiz.querySelector('[data-ciudad-pop]');
  const dica = raiz.querySelector('[data-ciudad-hint]');
  const popUi = {
    vacio: pop.querySelector('[data-p-vacio]'),
    rol: pop.querySelector('[data-p-rol]'),
    nombre: pop.querySelector('[data-p-nombre]'),
    que: pop.querySelector('[data-p-que]'),
    porque: pop.querySelector('[data-p-porque]'),
  };
  const botones = [...raiz.querySelectorAll('[data-agente]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  } catch (e) {
    raiz.classList.add('ciudad--sin-webgl');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const escena = new THREE.Scene();

  /* Cámara ortográfica en ángulo isométrico */
  const camara = new THREE.OrthographicCamera(-20, 20, 12.5, -12.5, 1, 180);
  const OBJETIVO = new THREE.Vector3(0, 1.0, -1.65);
  camara.position.copy(OBJETIVO).add(new THREE.Vector3(46, 46, 46));
  camara.lookAt(OBJETIVO);

  /* Luces: el lado +z recibe sol, el +x queda en sombra → dos tonos por volumen */
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc9d3b8, 1.5);
  escena.add(hemi);
  const sol = new THREE.DirectionalLight(0xffffff, 2.6);
  sol.position.set(-12, 26, 16);
  sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096);
  Object.assign(sol.shadow.camera, { left: -27, right: 27, top: 25, bottom: -25, near: 1, far: 110 });
  sol.shadow.bias = -0.0005;
  escena.add(sol);

  /* ---------- Utilidades de modelado ---------- */
  const cacheMat = new Map();
  const mat = (color) => {
    if (!cacheMat.has(color)) cacheMat.set(color, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0 }));
    return cacheMat.get(color);
  };
  const matVentana = () => new THREE.MeshLambertMaterial({ color: 0x1b2a33, emissive: 0xfff0a8, emissiveIntensity: 0.12 });
  const gradiente = (w, h, dibujar) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    dibujar(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const sombras = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const caja = (w, h, d, material, x = 0, y = 0, z = 0) => {
    const m = sombras(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material));
    m.position.set(x, y, z);
    return m;
  };
  const cilindro = (rs, ri, h, seg, material, x = 0, y = 0, z = 0) => {
    const m = sombras(new THREE.Mesh(new THREE.CylinderGeometry(rs, ri, h, seg), material));
    m.position.set(x, y, z);
    return m;
  };
  const ventanasFrente = (g, luces, w, d, y, xs, zs) => {
    const mv = matVentana();
    luces.push(mv);
    for (const x of xs) g.add(caja(0.42, 0.5, 0.06, mv, x, y, d / 2 + 0.02));
    for (const z of zs) g.add(caja(0.06, 0.5, 0.42, mv, w / 2 + 0.02, y, z));
    return mv;
  };

  /* ---------- Isla y calles (cuadrícula de manzanas grandes) ---------- */
  const isla = new THREE.Group();
  const ISLA = { x: 14.0, zMin: -11.6, zMax: 8.3 };
  const ISLA_W = ISLA.x * 2, ISLA_D = ISLA.zMax - ISLA.zMin, ISLA_Z = (ISLA.zMax + ISLA.zMin) / 2;
  const capa = (w, h, d, color, y) => { const m = caja(w, h, d, mat(color), 0, y, ISLA_Z); m.castShadow = false; return m; };
  isla.add(
    capa(ISLA_W + 0.4, 0.3, ISLA_D + 0.4, 0xcfe8a9, -0.15),
    capa(ISLA_W + 0.2, 0.7, ISLA_D + 0.2, 0x7a5c48, -0.65),
    capa(ISLA_W - 0.6, 0.5, ISLA_D - 0.6, 0x5b4536, -1.25)
  );

  const asfalto = mat(0x2f3136);
  const calle = (w, d, x, z) => { const c = caja(w, 0.06, d, asfalto, x, 0.03, z); c.castShadow = false; return c; };
  const ZA = 1.6, ZB = 3.8, XE = 13.0;      // carriles de la avenida (ida y vuelta) y vueltas en U
  const ZM = -6.1, ZF = -10.6;              // calle entre las dos filas de manzanas y calle del fondo
  const XC = [-7.1, 0, 7.1];                // calles transversales

  isla.add(calle(ISLA_W, 3.6, 0, (ZA + ZB) / 2));                       // avenida
  isla.add(calle(ISLA_W, 1.2, 0, ZM), calle(ISLA_W, 1.2, 0, ZF));       // calles entre manzanas
  const zc0 = ISLA.zMin + 0.3, zc1 = 0.9;                                // cruces hacia el fondo
  for (const x of XC) isla.add(calle(1.1, zc1 - zc0, x, (zc0 + zc1) / 2));
  for (const x of [-7.1, 7.1]) isla.add(calle(1.1, ISLA.zMax - 0.3 - 4.5, x, (ISLA.zMax - 0.3 + 4.5) / 2)); // cruces al frente

  /* Camellón arbolado entre los dos sentidos de la avenida */
  const camellon = caja(ISLA_W - 1.4, 0.1, 0.5, mat(0x9ad27a), 0, 0.08, (ZA + ZB) / 2);
  camellon.castShadow = false;
  isla.add(camellon);

  const raya = mat(0xE8FF00);
  const rayas = (z, x0, x1, paso) => {
    for (let x = x0; x <= x1; x += paso) {
      const r = caja(0.5, 0.02, 0.06, raya, x, 0.07, z);
      r.castShadow = false; r.receiveShadow = false;
      isla.add(r);
    }
  };
  rayas(ZM, -13.4, 13.4, 1.3);
  rayas(ZF, -13.4, 13.4, 1.3);
  escena.add(isla);

  /* ---------- Edificios (uno por agente) ---------- */
  function construirOcto() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const m1 = mat(0xff7a3d), m2 = mat(0xffa270), mTecho = mat(0xb4491a);
    cuerpo.push(m1, m2);
    g.add(caja(2.6, 1.3, 2.2, m1, 0, 0.65, 0));
    g.add(caja(1.7, 1.7, 1.5, m2, 0, 2.15, 0));
    g.add(caja(2.0, 0.14, 1.8, mTecho, 0, 3.07, 0));
    g.add(caja(0.5, 0.8, 0.06, mat(0x7c2d12), 0, 0.4, 1.11));
    const mv = ventanasFrente(g, luces, 2.6, 2.2, 0.8, [-0.9, 0.9], [-0.5, 0.5]);
    g.add(caja(0.4, 0.5, 0.06, mv, -0.4, 2.2, 0.78), caja(0.4, 0.5, 0.06, mv, 0.4, 2.2, 0.78), caja(0.06, 0.5, 0.4, mv, 0.88, 2.2, 0));
    g.add(cilindro(0.06, 0.06, 0.9, 6, mat(0xffe3d1), 0, 3.6, 0));

    /* Anillo de cubos: los demás agentes orbitando a Octo, que los orquesta */
    const anillo = new THREE.Group();
    anillo.position.set(0, 4.15, 0);
    const otros = Object.keys(AGENTES).filter((c) => c !== 'octo');
    otros.forEach((c, i) => {
      const a = (i / otros.length) * Math.PI * 2;
      anillo.add(caja(0.27, 0.27, 0.27, new THREE.MeshLambertMaterial({ color: AGENTES[c].color }), Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95));
    });
    g.add(anillo);
    return {
      g, cuerpo, luces, altura: 4.7,
      anima(t, dt, activo, elev) {
        if (!reduce) anillo.rotation.y += dt * (0.45 + activo * 2 + elev * 1.5);
        anillo.position.y = 4.15 + (reduce ? 0 : Math.sin(t * 1.5) * 0.06);
      },
    };
  }

  function construirLupa() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const m1 = mat(0x14b8a6), m2 = mat(0x5eead4), mTecho = mat(0x0f766e);
    cuerpo.push(m1, m2);
    g.add(caja(2.6, 1.8, 2.2, m1, 0, 0.9, 0));
    g.add(caja(1.8, 0.9, 1.6, m2, -0.2, 2.25, -0.1));
    g.add(caja(2.05, 0.14, 1.85, mTecho, -0.2, 2.77, -0.1));
    g.add(caja(0.5, 0.8, 0.06, mat(0x134e4a), 0.75, 0.4, 1.11));
    const mv = ventanasFrente(g, luces, 2.6, 2.2, 1.2, [-0.85, 0.05], [-0.5, 0.5]);
    g.add(caja(0.5, 0.45, 0.06, mv, -0.2, 2.25, 0.72));

    const papel = mat(0xf5f0e6);
    g.add(caja(0.7, 0.08, 0.5, papel, 1.95, 0.04, 1.0));
    g.add(caja(0.7, 0.08, 0.5, papel, 1.98, 0.12, 1.02));
    g.add(caja(0.7, 0.08, 0.5, mat(0xe7dfcf), 1.93, 0.2, 0.99));

    const lupa = new THREE.Group();
    lupa.position.set(-0.2, 4.0, -0.1);
    lupa.rotation.y = Math.PI / 4;
    const aro = sombras(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.11, 6, 12), mat(0xf5f0e6)));
    const cristal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 0.04, 12),
      new THREE.MeshLambertMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.55 })
    );
    cristal.rotation.x = Math.PI / 2;
    const mango = sombras(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), mat(0x0f766e)));
    mango.position.set(0.67, -0.67, 0);
    mango.rotation.z = Math.PI / 4;
    lupa.add(aro, cristal, mango);
    g.add(lupa);
    return {
      g, cuerpo, luces, altura: 4.7,
      anima(t, dt, activo, elev) {
        lupa.position.y = 4.0 + Math.sin(t * 1.6) * 0.08;
        lupa.scale.setScalar(1 + activo * 0.18 + elev * 0.1);
        lupa.rotation.y = Math.PI / 4 + (reduce ? 0 : Math.sin(t * 1.2) * 0.12 * (0.4 + activo));
      },
    };
  }

  function construirSonda() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const m1 = mat(0x3b82f6), m2 = mat(0x93c5fd), mTecho = mat(0x1e3a8a);
    cuerpo.push(m1, m2);
    g.add(caja(2.4, 1.5, 2.0, m1, 0, 0.75, 0));
    g.add(caja(1.5, 0.8, 1.3, m2, -0.3, 1.9, -0.1));
    g.add(caja(1.8, 0.12, 1.6, mTecho, -0.3, 2.36, -0.1));
    g.add(caja(0.5, 0.8, 0.06, mat(0x1e3a8a), 0.7, 0.4, 1.01));
    ventanasFrente(g, luces, 2.4, 2.0, 1.0, [-0.8, 0.0], [-0.4, 0.4]);

    /* Cartel con el formulario */
    const cartel = new THREE.Group();
    cartel.position.set(-0.3, 3.15, -0.1);
    cartel.rotation.y = Math.PI / 4;
    cartel.add(caja(1.4, 0.95, 0.07, mat(0xf5f0e6), 0, 0, 0));
    cartel.add(caja(0.9, 0.09, 0.03, m1, -0.1, 0.25, 0.05), caja(0.9, 0.09, 0.03, m1, -0.1, 0.02, 0.05), caja(0.55, 0.09, 0.03, m1, -0.27, -0.21, 0.05));
    cartel.add(caja(0.14, 0.14, 0.03, mat(0xE8FF00), 0.5, 0.25, 0.05));
    g.add(cartel);
    g.add(caja(0.08, 0.5, 0.08, mat(0x1e3a8a), -0.9, 2.7, -0.1), caja(0.08, 0.5, 0.08, mat(0x1e3a8a), 0.3, 2.7, -0.1));

    /* La sonda: antena con punta que late */
    const antena = cilindro(0.05, 0.05, 1.1, 6, mat(0xdbeafe), 0.75, 2.95, 0.55);
    antena.rotation.z = -0.25;
    g.add(antena);
    const punta = sombras(new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), new THREE.MeshLambertMaterial({ color: 0xE8FF00, emissive: 0xE8FF00, emissiveIntensity: 0.6 })));
    punta.position.set(0.88, 3.52, 0.55);
    g.add(punta);
    return {
      g, cuerpo, luces, altura: 4.0,
      anima(t, dt, activo, elev) {
        const pulso = reduce ? 0 : Math.sin(t * (3 + activo * 6)) * 0.5 + 0.5;
        punta.scale.setScalar(1 + pulso * (0.3 + activo * 0.6));
        punta.material.emissiveIntensity = 0.5 + pulso * 0.8;
        cartel.position.y = 3.15 + (reduce ? 0 : Math.sin(t * 1.3) * 0.04) + elev * 0.05;
      },
    };
  }

  function construirRadar() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const mBase = mat(0x4c3380), mTorre = mat(0x8b63d0);
    cuerpo.push(mTorre);
    g.add(cilindro(1.25, 1.4, 0.7, 8, mBase, 0, 0.35, 0));
    g.add(cilindro(0.85, 1.0, 2.4, 8, mTorre, 0, 1.9, 0));
    const banda = new THREE.MeshLambertMaterial({ color: 0x2b1d4a, emissive: 0xd9c9ff, emissiveIntensity: 0.12 });
    luces.push(banda);
    g.add(cilindro(1.03, 1.03, 0.14, 8, banda, 0, 2.55, 0));
    g.add(cilindro(0.95, 0.95, 0.14, 8, banda, 0, 1.55, 0));
    g.add(cilindro(1.1, 0.9, 0.2, 8, mBase, 0, 3.2, 0));
    g.add(cilindro(0.08, 0.08, 0.55, 6, mat(0xe9e2ff), 0, 3.6, 0));
    const rotor = new THREE.Group();
    rotor.position.set(0, 4.0, 0);
    rotor.add(caja(1.4, 0.1, 0.1, mat(0xe9e2ff), 0.1, 0, 0));
    const plato = sombras(new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xf1ecff, side: THREE.DoubleSide })
    ));
    plato.geometry.rotateZ(Math.PI / 2);
    plato.position.set(0.8, 0, 0);
    rotor.add(plato);
    rotor.add(caja(0.12, 0.12, 0.12, mat(0xE8FF00), 0.62, 0, 0));
    g.add(rotor);
    return {
      g, cuerpo, luces, altura: 4.7,
      anima(t, dt, activo, elev) {
        if (!reduce) rotor.rotation.y += dt * (0.7 + activo * 4.5 + elev * 2);
      },
    };
  }

  function construirPluma() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const m1 = mat(0xE8FF00), mTecho = mat(0x2b2b2b);
    cuerpo.push(m1);
    g.add(caja(2.6, 1.6, 2.2, m1, 0, 0.8, 0));
    const techo = sombras(new THREE.Mesh(new THREE.ConeGeometry(1, 1.1, 4), mTecho));
    techo.geometry.rotateY(Math.PI / 4);
    techo.scale.set(2.0, 1, 1.72);
    techo.position.set(0, 2.15, 0);
    g.add(techo);
    g.add(caja(0.5, 0.8, 0.06, mat(0x6b7300), -0.75, 0.4, 1.11));
    ventanasFrente(g, luces, 2.6, 2.2, 1.05, [0.1, 0.9], [-0.5, 0.5]);
    g.add(caja(0.8, 0.12, 0.6, mat(0xf5f0e6), 1.95, 0.06, 1.0));
    g.add(caja(0.8, 0.04, 0.6, mat(0xff6b6b), 1.95, 0.14, 1.0));
    const pluma = new THREE.Group();
    pluma.position.set(0, 3.45, 0);
    const cana = sombras(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 6), mat(0xff6b6b)));
    const punta = sombras(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 6), mat(0x2b2b2b)));
    punta.position.y = -0.7;
    punta.rotation.x = Math.PI;
    pluma.add(cana, punta);
    pluma.rotation.z = 0.45;
    g.add(pluma);
    return {
      g, cuerpo, luces, altura: 4.2,
      anima(t, dt, activo, elev) {
        pluma.rotation.z = 0.45 + (reduce ? 0 : Math.sin(t * (2 + activo * 9)) * 0.13 * (0.25 + activo + elev * 0.3));
        pluma.position.y = 3.45 + (reduce ? 0 : Math.sin(t * 1.4) * 0.05);
      },
    };
  }

  function construirAbaco() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const m1 = mat(0xf472b6), m2 = mat(0xf9a8d4), mTecho = mat(0x9d174d);
    cuerpo.push(m1, m2);
    g.add(caja(2.6, 1.5, 2.2, m1, 0, 0.75, 0));
    g.add(caja(2.0, 0.14, 1.8, mTecho, 0, 1.57, 0));
    g.add(caja(0.5, 0.8, 0.06, mat(0x831843), -0.75, 0.4, 1.11));
    ventanasFrente(g, luces, 2.6, 2.2, 0.95, [0.1, 0.9], [-0.5, 0.5]);

    /* El ábaco de la azotea: las cuentas se deslizan por las varillas */
    const marco = new THREE.Group();
    marco.position.set(0, 2.45, 0);
    marco.rotation.y = Math.PI / 4;
    const madera = mat(0xfff1f7);
    marco.add(caja(1.9, 0.08, 0.12, madera, 0, 0.58, 0), caja(1.9, 0.08, 0.12, madera, 0, -0.58, 0));
    marco.add(caja(0.08, 1.24, 0.12, madera, -0.91, 0, 0), caja(0.08, 1.24, 0.12, madera, 0.91, 0, 0));
    marco.add(caja(1.2, 0.22, 0.4, mTecho, 0, -0.78, 0));
    const cuentas = [];
    const geoCuenta = new THREE.IcosahedronGeometry(0.11, 0);
    const colCuentas = [0xf472b6, 0xE8FF00, 0x14b8a6];
    [0.3, 0, -0.3].forEach((y, fila) => {
      const varilla = cilindro(0.025, 0.025, 1.76, 5, mat(0x9d174d), 0, y, 0);
      varilla.rotation.z = Math.PI / 2;
      marco.add(varilla);
      for (let i = 0; i < 4; i++) {
        const c = sombras(new THREE.Mesh(geoCuenta, mat(colCuentas[fila])));
        c.userData = { fila, i, base: -0.62 + i * 0.24 };
        c.position.set(c.userData.base, y, 0);
        marco.add(c);
        cuentas.push(c);
      }
    });
    g.add(marco);
    return {
      g, cuerpo, luces, altura: 3.7,
      anima(t, dt, activo, elev) {
        const vel = 1.2 + activo * 3 + elev * 1.5;
        for (const c of cuentas) {
          const { fila, i, base } = c.userData;
          const desliz = reduce ? 0 : (Math.sin(t * vel + fila * 1.7 + i * 0.35) * 0.5 + 0.5) * 0.45;
          c.position.x = base + desliz;
        }
      },
    };
  }

  function construirFaro() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const crema = mat(0xf5f0e6), rojo = mat(0xff5a5a);
    cuerpo.push(crema, rojo);
    g.add(caja(2.6, 0.5, 2.2, mat(0xcbd5e1), 0, 0.25, 0));
    g.add(caja(1.1, 0.9, 1.0, crema, 0.75, 0.95, 0.4));
    g.add(caja(1.3, 0.12, 1.2, rojo, 0.75, 1.46, 0.4));
    for (let i = 0; i < 4; i++) {
      g.add(cilindro(0.95 - 0.07 * (i + 1), 0.95 - 0.07 * i, 0.75, 8, i % 2 ? crema : rojo, -0.5, 0.5 + 0.375 + i * 0.75, -0.1));
    }
    g.add(cilindro(0.82, 0.82, 0.12, 8, mat(0x475569), -0.5, 3.56, -0.1));
    const lampara = new THREE.MeshLambertMaterial({ color: 0xfff2b0, emissive: 0xffe58a, emissiveIntensity: 0.7 });
    luces.push(lampara);
    g.add(cilindro(0.42, 0.42, 0.55, 8, lampara, -0.5, 3.92, -0.1));
    g.add(cilindro(0.0, 0.62, 0.5, 8, rojo, -0.5, 4.45, -0.1));

    const haz = new THREE.Group();
    haz.position.set(-0.5, 3.92, -0.1);
    const matHaz = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const lado of [1, -1]) {
      const rayo = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.1, 0.34), matHaz);
      rayo.position.x = lado * 1.7;
      haz.add(rayo);
    }
    g.add(haz);
    return {
      g, cuerpo, luces, luzBase: 0.7, altura: 4.9,
      anima(t, dt, activo, elev) {
        if (!reduce) haz.rotation.y += dt * (0.9 + activo * 3 + elev * 2);
        matHaz.opacity = 0.35 + activo * 0.3 + elev * 0.15;
      },
    };
  }

  function construirPrisma() {
    const g = new THREE.Group();
    const cuerpo = [], luces = [];
    const mPrisma = mat(0x38bdf8), mBase = mat(0x0c4a6e);
    cuerpo.push(mPrisma);
    g.add(caja(2.6, 0.3, 2.2, mBase, 0, 0.15, 0));
    const prisma = sombras(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.5, 3), mPrisma));
    prisma.geometry.rotateY(Math.PI / 4);
    prisma.position.y = 1.55;
    g.add(prisma);
    const franja = new THREE.MeshLambertMaterial({ color: 0xe0f2fe, emissive: 0xe0f2fe, emissiveIntensity: 0.12 });
    luces.push(franja);
    const banda = sombras(new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.16, 3), franja));
    banda.geometry.rotateY(Math.PI / 4);
    banda.position.y = 1.5;
    g.add(banda);

    /* Espectro sobre la azotea: la luz blanca se descompone en colores */
    const barras = new THREE.Group();
    barras.position.set(0, 2.85, 0);
    barras.rotation.y = Math.PI / 4;
    const lista = [];
    [0xef4444, 0xf59e0b, 0xE8FF00, 0x22c55e, 0x3b82f6].forEach((c, i) => {
      const b = sombras(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.2), mat(c)));
      b.position.x = (i - 2) * 0.32;
      barras.add(b);
      lista.push(b);
    });
    g.add(barras);
    return {
      g, cuerpo, luces, altura: 4.2,
      anima(t, dt, activo, elev) {
        const vel = 1.8 + activo * 5 + elev * 3;
        lista.forEach((b, i) => {
          const h = 0.35 + (reduce ? 0.3 : (Math.sin(t * vel + i * 0.9) * 0.5 + 0.5) * 0.9);
          b.scale.y = h;
          b.position.y = h / 2;
        });
      },
    };
  }

  function crearEtiqueta(nombre, color) {
    const cv = document.createElement('canvas');
    cv.width = 320; cv.height = 96;
    const ctx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pintar = () => {
      ctx.clearRect(0, 0, 320, 96);
      ctx.fillStyle = 'rgba(12,12,12,0.9)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(8, 12, 304, 72, 36); else ctx.rect(8, 12, 304, 72);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = hex(color);
      ctx.stroke();
      ctx.font = '700 42px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(nombre, 160, 50);
      tex.needsUpdate = true;
    };
    pintar();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(pintar);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(2.3, 0.69, 1);
    sp.renderOrder = 10;
    return sp;
  }

  const constructores = {
    octo: construirOcto, lupa: construirLupa, sonda: construirSonda, radar: construirRadar,
    pluma: construirPluma, abaco: construirAbaco, faro: construirFaro, prisma: construirPrisma,
  };
  const edificios = [];
  const porClave = {};
  for (const clave of Object.keys(AGENTES)) {
    const b = constructores[clave]();
    b.clave = clave;
    b.activo = 0;
    b.elev = 0;
    b.g.position.set(SITIO[clave][0], 0, SITIO[clave][1]);
    b.g.userData.clave = clave;
    const etiqueta = crearEtiqueta(AGENTES[clave].nombre, AGENTES[clave].color);
    etiqueta.position.set(0, b.altura + 0.75, 0);
    b.g.add(etiqueta);
    escena.add(b.g);
    edificios.push(b);
    porClave[clave] = b;
  }

  /* ---------- Edificios de relleno: varios por manzana, alrededor de los agentes ---------- */
  const PASTEL = [0xcfd8dc, 0xd7ccc8, 0xc5cae9, 0xb2dfdb, 0xffe0b2, 0xf0f4c3, 0xf8bbd0, 0xbbdefb];
  const posVentanas = [];
  let colorearVentanas = () => {};
  const casas = [];
  const TOLDOS = [0xef4444, 0x22c55e, 0x3b82f6, 0xf59e0b];
  let nToldo = 0;
  function relleno(x, z, w, d, h, color, tipo) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(caja(w, h, d, mat(color), 0, h / 2, 0));
    if (tipo === 'casa') {
      const techo = sombras(new THREE.Mesh(new THREE.ConeGeometry(1, 0.9, 4), mat(0xc2410c)));
      techo.geometry.rotateY(Math.PI / 4);
      techo.scale.set((w + 0.2) / 1.414, 1, (d + 0.2) / 1.414);
      techo.position.y = h + 0.45;
      g.add(techo);
    } else {
      g.add(caja(w + 0.12, 0.12, d + 0.12, mat(0x546e7a), 0, h + 0.06, 0));
      if (tipo === 'torre') {
        g.add(caja(w * 0.55, 0.9, d * 0.55, mat(color), 0, h + 0.57, 0));
        g.add(cilindro(0.04, 0.04, 0.8, 5, mat(0x546e7a), 0, h + 1.5, 0));
      }
    }
    /* Detalles: puerta, toldo en comercios, equipo en azoteas, chimenea en casas */
    g.add(caja(Math.min(0.42, w * 0.4), 0.62, 0.05, mat(0x546e7a), 0, 0.31, d / 2 + 0.03));
    if (tipo === 'plano') {
      const toldo = caja(w * 0.8, 0.06, 0.45, mat(TOLDOS[nToldo++ % TOLDOS.length]), 0, 0.9, d / 2 + 0.22);
      toldo.rotation.x = 0.28;
      g.add(toldo);
      g.add(caja(0.5, 0.3, 0.4, mat(0x9ca3af), w * 0.2, h + 0.27, -d * 0.15));
    }
    if (tipo === 'casa') {
      g.add(caja(0.2, 0.55, 0.2, mat(0x7c2d12), w * 0.25, h + 0.5, -d * 0.18));
      casas.push([x + w * 0.25, h + 0.85, z - d * 0.18]);
    }
    escena.add(g);
    /* Ventanas: se acumulan y se dibujan juntas en una sola malla instanciada */
    const colsZ = Math.max(1, Math.floor((w - 0.3) / 0.75));
    const colsX = Math.max(1, Math.floor((d - 0.3) / 0.75));
    for (let y = 0.95; y + 0.3 < h; y += 0.85) {
      for (let c = 0; c < colsZ; c++) posVentanas.push([x - w / 2 + (w / colsZ) * (c + 0.5), y, z + d / 2 + 0.02, 0.32, 0.42, 0.05]);
      for (let c = 0; c < colsX; c++) posVentanas.push([x + w / 2 + 0.02, y, z - d / 2 + (d / colsX) * (c + 0.5), 0.05, 0.42, 0.32]);
    }
  }

  /* Azar con semilla fija: la ciudad es siempre la misma */
  let semillaCiudad = 20261123;
  const azarCiudad = () => {
    semillaCiudad = (semillaCiudad + 0x6D2B79F5) | 0;
    let t = Math.imul(semillaCiudad ^ (semillaCiudad >>> 15), 1 | semillaCiudad);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* Parte un tramo de fachada en lotes de ancho variable */
  const partir = (xa, xb) => {
    const lotes = [];
    let x = xa;
    while (xb - x > 0.9) {
      const resto = xb - x;
      let w = 1.3 + azarCiudad() * 1.0;
      if (resto - w < 1.2) w = resto;          // el sobrante se absorbe en el último lote
      w = Math.min(w, 2.9);
      lotes.push([x + w / 2, w - 0.15]);
      x += w;
    }
    return lotes;
  };
  const lote = (cx, w, zc, d, hMin, hMax) => {
    const h = hMin + azarCiudad() * (hMax - hMin);
    const r = azarCiudad();
    let tipo = 'plano';
    if (h >= 3.4 && r < 0.45) tipo = 'torre';
    else if (h <= 2.5 && w <= 2.5 && r < 0.4) tipo = 'casa';
    relleno(cx, zc, w, d, h, PASTEL[Math.floor(azarCiudad() * PASTEL.length)], tipo);
  };

  /* Cada manzana tiene dos filas de edificios (delantera y trasera) y, detrás, una fila de skyline.
     En cada fila un lote de 2,6 m queda reservado para un agente; el resto se llena de edificios. */
  const BLOQUES = [[-13.65, -7.65], [-6.55, -0.55], [0.55, 6.55], [7.65, 13.65]];
  const LADOS = [['i', 'd'], ['d', 'i'], ['i', 'd'], ['d', 'i']]; // lado del agente: [fila delantera, fila trasera]
  BLOQUES.forEach(([x0, x1], k) => {
    [[0, -1.2, 1.5, 2.8], [1, -3.8, 2.2, 4.2]].forEach(([fila, zc, hMin, hMax]) => {
      const libre = LADOS[k][fila] === 'i' ? [x0 + 3.1, x1 - 0.3] : [x0 + 0.3, x1 - 3.1];
      partir(libre[0], libre[1]).forEach(([cx, w]) => lote(cx, w, zc, 2.2, hMin, hMax));
    });
    partir(x0 + 0.3, x1 - 0.3).forEach(([cx, w]) => lote(cx, w, -8.2, 2.2, 3.4, 6.0)); // fila del fondo
  });
  /* Frente sur de la avenida: casas y comercios bajos, para no tapar a los agentes */
  [[-13.65 + 0.3, -7.65 - 0.3], [-6.55 + 0.3, -3.9], [3.9, 6.55 - 0.3], [7.65 + 0.3, 13.65 - 0.3]].forEach(([xa, xb]) => {
    partir(xa, xb).forEach(([cx, w]) => lote(cx, w, 6.2, 1.8, 1.3, 2.4));
  });

  {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), posVentanas.length);
    const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), esc = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Color();
    let semilla = 7;
    const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    const COL_OSC = [0x2a3944, 0x24323b, 0x33444f], COL_NOCHE = [0x131a21, 0x10161c, 0x18212a], COL_LUZ = [0xffe29a, 0xfff3c4, 0xffd36e];
    const sorteo = [];
    posVentanas.forEach((v, i) => {
      pos.set(v[0], v[1], v[2]); esc.set(v[3], v[4], v[5]);
      im.setMatrixAt(i, m4.compose(pos, q, esc));
      sorteo.push([azar(), Math.floor(azar() * 3)]);
    });
    /* De día casi todas apagadas; al caer la noche se van encendiendo una a una */
    colorearVentanas = (n) => {
      const umbral = 0.04 + 0.66 * n;
      sorteo.forEach(([r, k], i) => {
        const c = r < umbral ? COL_LUZ[k] : (n > 0.5 ? COL_NOCHE[k] : COL_OSC[k]);
        im.setColorAt(i, col.setHex(c));
      });
      im.instanceColor.needsUpdate = true;
    };
    colorearVentanas(0);
    escena.add(im);
  }

  /* ---------- Plaza con fuente, árboles y camellón ---------- */
  const tronco = mat(0x8a5a3c);
  function arbol(x, z, s = 1, color = 0x2fbf71) {
    const g = new THREE.Group();
    g.add(cilindro(0.09 * s, 0.12 * s, 0.45 * s, 5, tronco, 0, 0.22 * s, 0));
    const c1 = sombras(new THREE.Mesh(new THREE.ConeGeometry(0.55 * s, 1.0 * s, 6), mat(color)));
    c1.position.y = 0.9 * s;
    const c2 = sombras(new THREE.Mesh(new THREE.ConeGeometry(0.4 * s, 0.8 * s, 6), mat(color)));
    c2.position.y = 1.5 * s;
    g.add(c1, c2);
    g.position.set(x, 0.05, z);
    escena.add(g);
  }
  function arbusto(x, z, s = 1, color = 0xff8fab) {
    const m = sombras(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 * s, 0), mat(color)));
    m.position.set(x, 0.3 * s + 0.05, z);
    escena.add(m);
  }
  let chorro;
  {
    const plaza = caja(7.0, 0.05, 2.6, mat(0xe9e0cc), 0, 0.12, 6.4);
    plaza.castShadow = false;
    escena.add(plaza);
    escena.add(cilindro(0.95, 1.05, 0.3, 10, mat(0xf5f0e6), 0, 0.2, 6.4));
    escena.add(cilindro(0.8, 0.8, 0.1, 10, mat(0x38bdf8), 0, 0.37, 6.4));
    escena.add(cilindro(0.1, 0.1, 0.75, 6, mat(0xf5f0e6), 0, 0.7, 6.4));
    chorro = sombras(new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), mat(0x7dd3fc)));
    chorro.position.set(0, 1.15, 6.4);
    escena.add(chorro);
  }
  for (let x = -12; x <= 12.1; x += 3) arbol(x, (ZA + ZB) / 2, 0.5, 0x2fbf71);        // camellón
  [[-3.2, 5.6, 0.9], [3.2, 5.6, 0.9, 0x7bd88f], [-3.2, 7.2, 0.8, 0x7bd88f], [3.2, 7.2, 0.8]]
    .forEach(([x, z, s, c]) => arbol(x, z, s, c));
  /* patios traseros de la fila del fondo y callejones entre filas */
  [[-11.2, -9.6, 0.7], [-5.6, -9.6, 0.7, 0x7bd88f], [-1.9, -9.6, 0.7], [3.6, -9.6, 0.7, 0x7bd88f], [9.8, -9.6, 0.7]]
    .forEach(([x, z, s, c]) => arbol(x, z, s, c));
  [[-2.4, 7.4, 0.7, 0xffd166], [2.4, 7.4, 0.7], [-2.4, 5.4, 0.6], [2.4, 5.4, 0.6, 0xffd166],
    [-10.4, -2.5, 0.5, 0xffd166], [-1.3, -2.5, 0.5], [3.9, -2.5, 0.5, 0xffd166], [10.0, -2.5, 0.5],
    [-8.6, -9.6, 0.6], [1.0, -9.6, 0.6, 0xffd166], [7.0, -9.6, 0.6]]
    .forEach(([x, z, s, c]) => arbusto(x, z, s, c));

  /* Buzón = la Bandeja por donde entra el CV */
  {
    const g = new THREE.Group();
    g.add(caja(0.1, 0.7, 0.1, mat(0x4b5563), 0, 0.35, 0));
    g.add(caja(0.55, 0.36, 0.38, mat(0x3b82f6), 0, 0.85, 0));
    g.add(caja(0.06, 0.3, 0.06, mat(0xff6b6b), 0.32, 1.0, 0.1));
    g.position.set(-13.3, 0.1, 0.4);
    g.rotation.y = Math.PI / 4;
    escena.add(g);
  }

  /* ---------- Vehículos y rutas ---------- */
  const matFaro = new THREE.MeshLambertMaterial({ color: 0xfff6c8, emissive: 0xfff0a0, emissiveIntensity: 0.2 });
  const matHazCoche = new THREE.MeshBasicMaterial({
    map: gradiente(128, 64, (c, w, h) => {
      const gx = c.createLinearGradient(0, 0, w, 0);
      gx.addColorStop(0, 'rgba(255,255,255,0.9)');
      gx.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gx; c.fillRect(0, 0, w, h);
      const gy = c.createLinearGradient(0, 0, 0, h);
      gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.5, 'rgba(0,0,0,1)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = gy; c.fillRect(0, 0, w, h);
    }),
    color: 0xfff2b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  function construirCoche(color, escala = 1, faros = false) {
    const g = new THREE.Group();
    g.add(caja(1.0, 0.4, 0.58, mat(color), -0.1, 0.4, 0));
    g.add(caja(0.42, 0.34, 0.54, mat(0xf5f0e6), 0.5, 0.37, 0));
    g.add(caja(0.04, 0.2, 0.44, mat(0x1b2a33), 0.72, 0.43, 0));
    const rueda = mat(0x1f2937);
    for (const [x, z] of [[-0.4, 0.3], [-0.4, -0.3], [0.45, 0.3], [0.45, -0.3]]) {
      const r = cilindro(0.14, 0.14, 0.1, 8, rueda, x, 0.14, z);
      r.rotation.x = Math.PI / 2;
      g.add(r);
    }
    if (faros) {
      for (const z of [-0.18, 0.18]) g.add(caja(0.04, 0.07, 0.1, matFaro, 0.74, 0.33, z));
      const haz = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.9), matHazCoche);
      haz.rotation.x = -Math.PI / 2;
      haz.position.set(1.75, 0.03, 0);
      g.add(haz);
    }
    g.scale.setScalar(escala);
    return g;
  }

  /* Ruta cerrada (polilínea) parametrizada por distancia recorrida */
  function crearRuta(puntos) {
    const tramos = [];
    let largo = 0;
    puntos.forEach((a, i) => {
      const b = puntos[(i + 1) % puntos.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      tramos.push({ a, len, ini: largo, tx: (b[0] - a[0]) / len, tz: (b[1] - a[1]) / len });
      largo += len;
    });
    const muestrear = (d) => {
      d = ((d % largo) + largo) % largo;
      const t = tramos.find((q) => d <= q.ini + q.len) || tramos[tramos.length - 1];
      const s = d - t.ini;
      return { x: t.a[0] + t.tx * s, z: t.a[1] + t.tz * s, tx: t.tx, tz: t.tz };
    };
    return { largo, muestrear };
  }

  /* Gira el vehículo hacia donde avanza, con suavizado en las esquinas */
  function orientar(obj, p, dt, forzar) {
    const objetivo = Math.atan2(-p.tz, p.tx);
    if (forzar) { obj.rotation.y = objetivo; return; }
    const dif = ((objetivo - obj.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    obj.rotation.y += dif * Math.min(1, dt * 9);
  }

  /* La camioneta del CV: su paquete cambia de color con cada agente */
  const van = construirCoche(0xff6b6b, 1, true);
  const COLORES_PAQUETE = [0xf5f0e6, ...RECORRIDO.map((c) => AGENTES[c].color)];
  const paquete = caja(0.46, 0.3, 0.42, new THREE.MeshLambertMaterial({ color: COLORES_PAQUETE[0] }), -0.25, 0.77, 0);
  van.add(paquete);
  escena.add(van);

  const rutaVan = crearRuta([[-XE, ZA], [XE, ZA], [XE, ZB], [-XE, ZB]]);
  const PARADAS = RECORRIDO.map((c) => SITIO[c][0] + XE); // distancia desde x = -XE sobre el carril de ida
  const VELOCIDAD = 3.6;

  let d = 0;
  let vel = 0;
  let parado = null;
  let espera = 0;
  let etapa = 0;
  const colorPaquete = () => paquete.material.color.setHex(COLORES_PAQUETE[etapa]);

  function colocarVan(dt, forzar) {
    const p = rutaVan.muestrear(d);
    van.position.set(p.x, 0.06, p.z);
    orientar(van, p, dt, forzar);
  }

  function pasoVan(dt) {
    if (parado !== null) {
      espera -= dt;
      if (espera <= 0) {
        etapa = parado + 1;
        colorPaquete();
        parado = null;
      }
      return;
    }
    let objetivo = VELOCIDAD;
    if (etapa < PARADAS.length) {
      const falta = PARADAS[etapa] - d;
      objetivo = VELOCIDAD * Math.min(1, Math.max(0.22, falta / 1.6));
    }
    vel += (objetivo - vel) * Math.min(1, dt * 4);
    d += vel * dt;
    if (etapa < PARADAS.length && d >= PARADAS[etapa] - 0.03) {
      d = PARADAS[etapa];
      parado = etapa;
      espera = 2.2;
      vel = 0;
    }
    if (d >= rutaVan.largo) {
      d -= rutaVan.largo;
      etapa = 0;
      colorPaquete();
    }
  }

  /* Tráfico ambiente: coches que circulan por las calles entre las manzanas */
  const trafico = [
    { coche: construirCoche(0x3b82f6, 0.85, true), ruta: crearRuta([[-7.1, ZM], [-0.25, ZM], [-0.25, ZF], [-7.1, ZF]]), d: 1.0, v: 1.9 },
    { coche: construirCoche(0xf59e0b, 0.85, true), ruta: crearRuta([[7.1, ZF], [0.25, ZF], [0.25, ZM], [7.1, ZM]]), d: 3.5, v: 2.2 },
  ];
  trafico.forEach((c) => escena.add(c.coche));
  function colocarTrafico(dt, forzar) {
    for (const c of trafico) {
      if (!forzar) c.d += c.v * dt;
      const p = c.ruta.muestrear(c.d);
      c.coche.position.set(p.x, 0.06, p.z);
      orientar(c.coche, p, dt, forzar);
    }
  }

  /* En reduce-motion la camioneta queda quieta frente a Lupa y el tráfico no se mueve */
  if (reduce) d = PARADAS[0];
  colocarVan(0, true);
  colocarTrafico(0, true);

  /* ---------- Aceras (manzanas elevadas), cebras y mobiliario urbano ---------- */
  const PAD = 0.1;
  const mAcera = mat(0xd6d3cc);
  const pad = (x0, x1, z0, z1) => {
    const m = caja(x1 - x0, PAD, z1 - z0, mAcera, (x0 + x1) / 2, PAD / 2, (z0 + z1) / 2);
    m.castShadow = false;
    escena.add(m);
  };
  const COLS = [[-13.65, -7.65], [-6.55, -0.55], [0.55, 6.55], [7.65, 13.65]];
  for (const [x0, x1] of COLS) for (const [z0, z1] of [[-9.9, -6.7], [-5.5, 0.9]]) pad(x0, x1, z0, z1);
  for (const [x0, x1] of [[-13.65, -7.65], [-6.55, 6.55], [7.65, 13.65]]) pad(x0, x1, 4.5, 8.0);

  /* Cebras sobre la avenida, en los cruces */
  const blanco = mat(0xf5f0e6);
  for (const cx of [-7.1, 0, 7.1]) {
    for (let z = 1.15; z <= 4.3; z += 0.42) {
      const b = caja(0.9, 0.02, 0.24, blanco, cx, 0.07, z);
      b.castShadow = false; b.receiveShadow = false;
      escena.add(b);
    }
  }

  const texHalo = gradiente(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const halos = [];
  const metal = mat(0x374151);
  const madera = mat(0x92400e);
  const lampara = new THREE.MeshLambertMaterial({ color: 0xfff3b0, emissive: 0xffd166, emissiveIntensity: 0.9 });
  function farola(x, z, giro) {
    const g = new THREE.Group();
    g.add(cilindro(0.035, 0.05, 1.3, 6, metal, 0, 0.75, 0));
    g.add(caja(0.34, 0.04, 0.04, metal, 0.15, 1.4, 0));
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), lampara);
    f.position.set(0.3, 1.35, 0);
    g.add(f);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo, color: 0xffd166, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(1.7, 1.7, 1);
    halo.position.set(0.3, 1.35, 0);
    g.add(halo);
    halos.push(halo);
    g.position.set(x, PAD, z);
    g.rotation.y = giro;
    escena.add(g);
  }
  [-12.6, -9.4, -5.4, -2.4, 2.4, 5.4, 9.4, 12.6].forEach((x) => farola(x, 0.78, -Math.PI / 2));   // acera norte, brazo hacia la avenida
  [-12.6, -9.4, -4.8, 4.8, 9.4, 12.6].forEach((x) => farola(x, 4.72, Math.PI / 2));              // acera sur

  function banco(x, z, giro) {
    const g = new THREE.Group();
    g.add(caja(0.7, 0.07, 0.24, madera, 0, 0.28, 0), caja(0.7, 0.2, 0.04, madera, 0, 0.42, -0.1));
    g.add(caja(0.05, 0.26, 0.2, metal, -0.3, 0.13, 0), caja(0.05, 0.26, 0.2, metal, 0.3, 0.13, 0));
    g.position.set(x, PAD, z);
    g.rotation.y = giro;
    escena.add(g);
  }
  banco(-2.5, 6.4, Math.PI / 2); banco(2.5, 6.4, -Math.PI / 2); banco(0, 5.3, 0); banco(0, 7.5, Math.PI);
  banco(-10.9, 0.42, 0); banco(10.9, 4.95, Math.PI); banco(5.0, 0.42, 0);

  const verde = mat(0x15803d);
  [[-11.4, 0.7], [1.6, 0.7], [11.4, 0.7], [-5.6, 4.9], [6.2, 4.9]].forEach(([x, z]) => {
    escena.add(cilindro(0.1, 0.09, 0.3, 6, verde, x, PAD + 0.15, z));
    escena.add(cilindro(0.11, 0.11, 0.04, 6, metal, x, PAD + 0.32, z));
  });
  const rojoHid = mat(0xdc2626);
  [[-8.4, 0.75], [8.6, 4.75], [-11.0, 4.75]].forEach(([x, z]) => {
    escena.add(cilindro(0.07, 0.08, 0.22, 6, rojoHid, x, PAD + 0.11, z));
    escena.add(cilindro(0.04, 0.04, 0.08, 6, rojoHid, x, PAD + 0.26, z));
  });

  /* Parada de autobús en la acera norte */
  {
    const g = new THREE.Group();
    const cristal = new THREE.MeshLambertMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.35 });
    g.add(caja(1.5, 0.06, 0.55, mat(0x2563eb), 0, 1.15, 0));
    g.add(cilindro(0.025, 0.025, 1.1, 5, metal, -0.7, 0.6, 0.2), cilindro(0.025, 0.025, 1.1, 5, metal, 0.7, 0.6, 0.2));
    g.add(cilindro(0.025, 0.025, 1.1, 5, metal, -0.7, 0.6, -0.2), cilindro(0.025, 0.025, 1.1, 5, metal, 0.7, 0.6, -0.2));
    const panel = caja(1.4, 0.75, 0.03, cristal, 0, 0.75, -0.22);
    panel.castShadow = false;
    g.add(panel);
    g.add(caja(0.9, 0.06, 0.2, madera, 0, 0.3, -0.12));
    g.position.set(-4.0, PAD, 0.45);
    escena.add(g);
    const senal = new THREE.Group();
    senal.add(cilindro(0.025, 0.025, 1.3, 5, metal, 0, 0.65, 0), caja(0.26, 0.26, 0.03, mat(0x2563eb), 0, 1.35, 0));
    senal.position.set(-3.0, PAD, 0.75);
    escena.add(senal);
  }

  /* Coches estacionados junto a las aceras */
  [[-11.0, 1.08, 0xa855f7, 0], [6.0, 1.08, 0xef4444, 0], [-9.0, 4.28, 0x14b8a6, Math.PI], [1.5, 4.28, 0xe5e7eb, Math.PI], [10.2, 4.28, 0x3b82f6, Math.PI]]
    .forEach(([x, z, c, giro]) => {
      const coche = construirCoche(c, 0.78);
      coche.position.set(x, 0.06, z);
      coche.rotation.y = giro;
      escena.add(coche);
    });

  /* ---------- Personas ---------- */
  const PIEL = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const CAMISA = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0xec4899, 0x14b8a6, 0xf5f0e6];
  const PANTALON = [0x1f2937, 0x374151, 0x1e3a8a, 0x78350f];
  const geoCabeza = new THREE.IcosahedronGeometry(0.075, 0);
  const geoTorso = new THREE.CylinderGeometry(0.085, 0.1, 0.22, 6);
  const geoPierna = new THREE.BoxGeometry(0.06, 0.17, 0.06);
  const geoBrazo = new THREE.BoxGeometry(0.05, 0.15, 0.05);
  function persona(i) {
    const g = new THREE.Group();
    const camisa = mat(CAMISA[i % CAMISA.length]), pant = mat(PANTALON[(i * 3) % PANTALON.length]), piel = mat(PIEL[(i * 2) % PIEL.length]);
    const torso = sombras(new THREE.Mesh(geoTorso, camisa));
    torso.position.y = 0.31;
    const cabeza = sombras(new THREE.Mesh(geoCabeza, piel));
    cabeza.position.y = 0.51;
    g.add(torso, cabeza);
    const piernas = [], brazos = [];
    for (const z of [-0.05, 0.05]) {
      const p = new THREE.Group();
      p.position.set(0, 0.2, z);
      const m = sombras(new THREE.Mesh(geoPierna, pant));
      m.position.y = -0.085;
      p.add(m); g.add(p); piernas.push(p);
    }
    for (const z of [-0.125, 0.125]) {
      const p = new THREE.Group();
      p.position.set(0, 0.39, z);
      const m = sombras(new THREE.Mesh(geoBrazo, camisa));
      m.position.y = -0.07;
      p.add(m); g.add(p); brazos.push(p);
    }
    g.userData.piernas = piernas;
    g.userData.brazos = brazos;
    g.scale.setScalar(1.3);
    escena.add(g);
    return g;
  }
  const pose = (o, fase, mov) => {
    const [p0, p1] = o.userData.piernas, [b0, b1] = o.userData.brazos;
    const s = Math.sin(fase) * 0.6 * mov;
    p0.rotation.z = s; p1.rotation.z = -s;
    b0.rotation.z = -s * 0.8; b1.rotation.z = s * 0.8;
  };

  const gente = [];   // van y vienen por una acera
  const rondas = [];  // dan vueltas a la fuente
  const quietos = []; // esperan, conversan
  const camina = (i, x0, z0, x1, z1, vel, fase) => gente.push({ o: persona(i), x0, z0, x1, z1, vel, fase, largo: Math.hypot(x1 - x0, z1 - z0) });
  /* acera norte, acera sur, cebras */
  camina(0, -13, 0.35, 13, 0.35, 0.7, 0.0);
  camina(3, 13, 0.62, -13, 0.62, 0.55, 0.3);
  camina(5, -12, 0.48, -6, 0.48, 0.45, 0.6);
  camina(1, 1, 0.5, 12, 0.5, 0.6, 0.1);
  camina(6, -13, 4.85, -8, 4.85, 0.5, 0.2);
  camina(2, 8, 4.85, 13, 4.85, 0.65, 0.5);
  camina(4, -6, 5.0, -4, 5.0, 0.4, 0.0);
  camina(7, -7.1, 1.0, -7.1, 4.45, 0.6, 0.2);
  camina(1, 7.1, 4.45, 7.1, 1.0, 0.5, 0.7);
  camina(3, 0, 1.0, 0, 4.45, 0.55, 0.9);
  camina(5, 10, 4.9, 12.5, 4.9, 0.45, 0.4);
  /* plaza */
  [[0, 1.55, 0.35], [2.1, 1.55, 0.35], [4.2, 1.9, -0.3]].forEach(([a0, r, w], k) => rondas.push({ o: persona(k + 2), a0, r, w }));
  /* parada de autobús y plaza: personas esperando */
  [[-4.3, 0.3, 2], [-3.75, 0.45, 5], [-1.1, 5.55, 0], [1.2, 7.35, 3], [-3.0, 7.2, 6]].forEach(([x, z, i], k) => {
    const o = persona(i + k);
    o.position.set(x, PAD, z);
    o.rotation.y = k < 2 ? -Math.PI / 2 : (k === 2 ? -Math.PI / 2 : Math.PI);
    pose(o, 0, 0);
    quietos.push(o);
  });

  /* ---------- Pájaros, humo de chimeneas y fuente ---------- */
  const pajaros = [];
  const matPajaro = mat(0xfafafa);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    g.add(caja(0.3, 0.06, 0.1, matPajaro));
    const alas = [];
    for (const z of [-1, 1]) {
      const a = new THREE.Group();
      a.position.set(0, 0.02, z * 0.04);
      const m = caja(0.16, 0.015, 0.17, matPajaro, 0, 0, z * 0.085);
      a.add(m); g.add(a); alas.push(a);
    }
    g.traverse((o) => { o.castShadow = false; });
    escena.add(g);
    pajaros.push({ g, alas, r: 11 + (i % 3) * 2.6, y: 7.2 + (i % 2) * 1.3, w: (0.14 + (i % 3) * 0.04) * (i % 2 ? 1 : -1), a0: i * 1.05 });
  }
  const humo = [];
  const geoHumo = new THREE.IcosahedronGeometry(0.12, 0);
  casas.forEach(([x, y, z], k) => {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geoHumo, new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
      escena.add(m);
      humo.push({ m, x, y, z, fase: i / 3 + k * 0.17 });
    }
  });

  function vidaUrbana(t) {
    for (const w of gente) {
      const u = (t * w.vel + w.fase * w.largo) % (2 * w.largo);
      const dist = u < w.largo ? u : 2 * w.largo - u;
      const dir = u < w.largo ? 1 : -1;
      const s = dist / w.largo;
      w.o.position.set(w.x0 + (w.x1 - w.x0) * s, PAD + Math.abs(Math.sin(dist * 7)) * 0.012, w.z0 + (w.z1 - w.z0) * s);
      w.o.rotation.y = Math.atan2(-(w.z1 - w.z0) * dir, (w.x1 - w.x0) * dir);
      pose(w.o, dist * 7, 1);
    }
    for (const r of rondas) {
      const a = r.a0 + t * r.w;
      r.o.position.set(Math.cos(a) * r.r, PAD + Math.abs(Math.sin(a * 9)) * 0.012, 6.4 + Math.sin(a) * r.r * 0.9);
      const sg = Math.sign(r.w);
      r.o.rotation.y = Math.atan2(-Math.cos(a) * sg, -Math.sin(a) * sg);
      pose(r.o, a * 9, 1);
    }
    for (const p of pajaros) {
      const a = p.a0 + t * p.w;
      p.g.position.set(Math.cos(a) * p.r, p.y + Math.sin(t * 0.8 + p.a0) * 0.3, -1.6 + Math.sin(a) * p.r * 0.8);
      const sg = Math.sign(p.w);
      p.g.rotation.y = Math.atan2(-Math.cos(a) * 0.8 * sg, -Math.sin(a) * sg);
      const aleteo = Math.sin(t * 9 + p.a0 * 3) * 0.7;
      p.alas[0].rotation.x = aleteo;
      p.alas[1].rotation.x = -aleteo;
    }
    for (const h of humo) {
      const p = (t * 0.28 + h.fase) % 1;
      h.m.position.set(h.x + p * 0.5, h.y + p * 1.4, h.z);
      h.m.scale.setScalar(0.5 + p * 1.1);
      h.m.material.opacity = (1 - p) * 0.55;
    }
    if (chorro) {
      chorro.position.y = 1.15 + Math.sin(t * 3) * 0.05;
      chorro.scale.setScalar(1 + Math.sin(t * 6) * 0.1);
    }
  }
  vidaUrbana(0);

  /* ---------- Ciclo de día y noche ---------- */
  const elAstro = raiz.querySelector('[data-ciudad-astro]');
  const elEstrellas = raiz.querySelector('[data-ciudad-estrellas]');
  const elHora = raiz.querySelector('[data-ciudad-hora]');
  const botonesHora = [...raiz.querySelectorAll('[data-hora]')];
  const CICLO = 90;                                          // segundos que dura un día completo
  const OBJETIVO_HORA = { dia: 0.25, atardecer: 0.49, noche: 0.75 }; // 0 = amanecer, 0.25 = mediodía, 0.5 = ocaso
  let hora = reduce ? 0.25 : 0.2;
  let modoHora = reduce ? 'dia' : 'auto';
  let noche = 0;
  let nUlt = -1;
  let nombreHora = '';
  const smooth = (a, b, x) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };
  const C = (h) => new THREE.Color(h);
  /* Paletas: [día, hora dorada, noche] */
  const PAL = {
    cieloA: [C(0x6bb7e8), C(0xe9835a), C(0x070b1d)],
    cieloB: [C(0xcfeaff), C(0xffd2a0), C(0x1b2a55)],
    sol: [C(0xffffff), C(0xffb26b), C(0x8fa8ff)],
    hemiC: [C(0xffffff), C(0xffd9b0), C(0x5b6cff)],
    hemiG: [C(0xc9d3b8), C(0xb89a7a), C(0x1a2040)],
  };
  const tmpColor = new THREE.Color();
  const mezcla = (arr, g, n, out) => out.copy(arr[0]).lerp(arr[1], g).lerp(arr[2], n);

  function avanzarHora(dt) {
    if (modoHora === 'auto') { if (!reduce) hora = (hora + dt / CICLO) % 1; return; }
    const meta = OBJETIVO_HORA[modoHora];
    const falta = (meta - hora + 1) % 1;
    if (reduce || falta < 0.0015 || falta > 0.9985) { hora = meta; return; }
    hora = (hora + Math.min(falta, dt * 0.2)) % 1;
  }

  function aplicarHora() {
    const ang = hora * Math.PI * 2;
    const s = Math.sin(ang);
    const n = 1 - smooth(-0.18, 0.12, s);              // cuánta noche hay
    const g = 1 - smooth(0, 0.4, Math.abs(s + 0.05));   // cuánta hora dorada hay
    noche = n;

    /* El sol y la luna recorren el mismo arco; cerca del horizonte su luz se apaga para que el cambio no se note */
    const psi = ang % Math.PI;
    const sp = Math.sin(psi);
    sol.position.set(28 * Math.cos(psi), 28 * sp + 4, 12);
    mezcla(PAL.sol, g, n, sol.color);
    sol.intensity = ((2.6 * (1 - g) + 1.8 * g) * (1 - n) + 0.6 * n) * smooth(0, 0.1, sp);
    mezcla(PAL.hemiC, g, n, hemi.color);
    mezcla(PAL.hemiG, g, n, hemi.groundColor);
    hemi.intensity = (1.5 * (1 - g) + 1.2 * g) * (1 - n) + 0.5 * n;

    /* Cielo, estrellas y astro (HTML detrás del lienzo transparente) */
    escena3d.style.setProperty('--cielo-a', '#' + mezcla(PAL.cieloA, g, n, tmpColor).getHexString());
    escena3d.style.setProperty('--cielo-b', '#' + mezcla(PAL.cieloB, g, n, tmpColor).getHexString());
    elEstrellas.style.opacity = (n * n).toFixed(3);
    const esDia = hora < 0.5;
    const prog = (esDia ? hora : hora - 0.5) / 0.5;
    elAstro.classList.toggle('is-luna', !esDia);
    elAstro.style.left = (8 + 84 * prog).toFixed(2) + '%';
    elAstro.style.top = (82 - 64 * Math.sin(Math.PI * prog)).toFixed(2) + '%';
    elAstro.style.opacity = Math.min(1, Math.sin(Math.PI * prog) * 3).toFixed(3);

    /* La ciudad se enciende de noche */
    lampara.emissiveIntensity = 0.15 + n * 1.5;
    for (const h of halos) h.material.opacity = n * 0.75;
    matFaro.emissiveIntensity = 0.2 + n * 1.6;
    matHazCoche.opacity = n * 0.55;
    for (const pj of pajaros) pj.g.visible = n < 0.55;
    if (Math.abs(n - nUlt) > 0.01) { colorearVentanas(n); nUlt = n; }

    const nombre = n > 0.55 ? 'Noche' : (g > 0.45 ? (hora > 0.75 || hora < 0.25 ? 'Amanecer' : 'Atardecer') : 'Día');
    if (nombre !== nombreHora) { nombreHora = nombre; elHora.textContent = nombre; }
  }

  const sincronizarHora = () => botonesHora.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hora === modoHora)));
  botonesHora.forEach((b) => b.addEventListener('click', () => {
    modoHora = b.dataset.hora;
    sincronizarHora();
    if (!corriendo) frame(0.016);
  }));
  sincronizarHora();
  aplicarHora();

  /* ---------- Popover e interacción ---------- */
  let hover = null;
  let fijado = null;
  let mostrado = null;
  let anchoPx = 1, altoPx = 1, popW = 280, popH = 200;
  const v3 = new THREE.Vector3();
  const aPantalla = (x, y, z) => {
    v3.set(x, y, z).project(camara);
    return { x: (v3.x * 0.5 + 0.5) * anchoPx, y: (-v3.y * 0.5 + 0.5) * altoPx };
  };
  const limitar = (v, a, b) => Math.min(Math.max(v, a), b);

  function rellenarPopover(clave) {
    pop.classList.toggle('is-vacio', !clave);
    if (clave) {
      const a = AGENTES[clave];
      popUi.rol.textContent = a.rol;
      popUi.nombre.textContent = a.nombre;
      popUi.que.textContent = a.que;
      popUi.porque.textContent = a.porque;
      pop.style.setProperty('--c', hex(a.color));
    } else {
      popUi.rol.textContent = 'Ciudad de agentes';
      popUi.nombre.textContent = 'Toca un edificio';
      pop.style.setProperty('--c', '#E8FF00');
    }
    popW = pop.offsetWidth;
    popH = pop.offsetHeight;
  }

  function posicionarPopover(b) {
    if (pop.classList.contains('is-dock')) return;
    /* Caja del edificio en pantalla: se proyectan las 8 esquinas de su volumen */
    const bx = b.g.position.x, bz = b.g.position.z, alto = b.altura + b.g.position.y;
    let xL = Infinity, xR = -Infinity, yT = Infinity, yB = -Infinity;
    for (const dx of [-1.3, 1.3]) for (const dz of [-1.1, 1.1]) for (const y of [0, alto]) {
      const p = aPantalla(bx + dx, y, bz + dz);
      xL = Math.min(xL, p.x); xR = Math.max(xR, p.x);
      yT = Math.min(yT, p.y); yB = Math.max(yB, p.y);
    }
    pop.classList.remove('is-der', 'is-izq', 'is-abajo');
    let left, top, lado = null;
    if (xR + 16 + popW <= anchoPx - 8) { lado = 'is-der'; left = xR + 16; }
    else if (xL - 16 - popW >= 8) { lado = 'is-izq'; left = xL - 16 - popW; }
    if (lado) {
      /* al costado, centrado en altura con el edificio */
      const cy = (yT + yB) / 2;
      top = limitar(cy - popH / 2, 8, Math.max(8, altoPx - popH - 8));
      pop.style.setProperty('--ay', limitar(cy - top, 22, popH - 22).toFixed(1) + 'px');
      pop.classList.add(lado);
    } else {
      /* sin espacio lateral: arriba del edificio o, si no cabe, debajo */
      const cx = (xL + xR) / 2;
      let abajo = false;
      top = yT - popH - 18;
      if (top < 8) { top = yB + 14; abajo = true; }
      top = limitar(top, 8, Math.max(8, altoPx - popH - 8));
      left = limitar(cx - popW / 2, 8, Math.max(8, anchoPx - popW - 8));
      pop.style.setProperty('--ax', limitar(cx - left, 20, popW - 20).toFixed(1) + 'px');
      pop.classList.toggle('is-abajo', abajo);
    }
    pop.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  }

  function actualizarPopover() {
    const clave = hover || fijado;
    if (clave !== mostrado) {
      mostrado = clave;
      pop.classList.toggle('is-on', !!clave);
      pop.setAttribute('aria-hidden', String(!clave && !pop.classList.contains('is-dock')));
      /* acoplado (pantallas chicas) siempre hay contenido: el agente o una invitación */
      if (clave || pop.classList.contains('is-dock')) rellenarPopover(clave);
      if (clave) dica.classList.add('is-off');
    }
    if (clave) posicionarPopover(porClave[clave]);
  }

  const sincronizarBotones = () => botones.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.agente === fijado)));

  const rayo = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const grupos = edificios.map((b) => b.g);
  const claveDe = (o) => { while (o && !o.userData.clave) o = o.parent; return o ? o.userData.clave : null; };
  function bajoPuntero(e) {
    const r = lienzo.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(ndc, camara);
    const hit = rayo.intersectObjects(grupos, true)[0];
    return hit ? claveDe(hit.object) : null;
  }

  const refrescar = () => { actualizarPopover(); if (!corriendo) frame(0.016); };

  lienzo.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    hover = bajoPuntero(e);
    lienzo.style.cursor = hover ? 'pointer' : 'default';
    refrescar();
  });
  lienzo.addEventListener('pointerleave', () => { hover = null; lienzo.style.cursor = 'default'; refrescar(); });
  lienzo.addEventListener('click', (e) => {
    const c = bajoPuntero(e);
    fijado = c && c !== fijado ? c : null;
    sincronizarBotones();
    refrescar();
  });
  botones.forEach((b) => {
    const c = b.dataset.agente;
    b.addEventListener('mouseenter', () => { hover = c; refrescar(); });
    b.addEventListener('mouseleave', () => { hover = null; refrescar(); });
    b.addEventListener('focus', () => { hover = c; refrescar(); });
    b.addEventListener('blur', () => { hover = null; refrescar(); });
    b.addEventListener('click', () => { fijado = fijado === c ? null : c; sincronizarBotones(); refrescar(); });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (fijado || hover)) { fijado = null; hover = null; sincronizarBotones(); refrescar(); }
  });

  /* ---------- Cuadro a cuadro ---------- */
  let t = 0;
  function frame(dt) {
    t += dt;
    avanzarHora(dt);
    aplicarHora();
    const k = reduce ? 1 : 1 - Math.exp(-dt * 10);
    if (!reduce) pasoVan(dt);
    colocarVan(dt, reduce);
    colocarTrafico(dt, reduce);
    if (!reduce) vidaUrbana(t);
    paquete.position.y = 0.77 + (reduce || parado !== null ? 0 : Math.sin(t * 5) * 0.012);

    const claveParada = parado !== null ? RECORRIDO[parado] : null;
    for (const b of edificios) {
      const activoMeta = claveParada === b.clave ? 1 : 0;
      const resaltado = hover === b.clave || fijado === b.clave ? 1 : 0;
      b.activo += (activoMeta - b.activo) * k;
      b.elev += (resaltado - b.elev) * k;
      b.g.position.y = b.elev * 0.2;
      const brillo = 0.1 * b.elev + 0.22 * b.activo;
      for (const m of b.cuerpo) m.emissiveIntensity = brillo;
      const base = (b.luzBase !== undefined ? b.luzBase : 0.12) + noche * 0.9;
      for (const m of b.luces) m.emissiveIntensity = base + b.activo * 1.0 + b.elev * 0.35;
      b.anima(t, dt, b.activo, b.elev);
    }

    actualizarPopover();
    renderer.render(escena, camara);
  }

  /* ---------- Tamaño y ciclo de vida ---------- */
  function ajustar() {
    const w = escena3d.clientWidth, h = escena3d.clientHeight;
    if (!w || !h) return;
    anchoPx = w; altoPx = h;
    renderer.setSize(w, h, false);
    const asp = w / h;
    let hh = 12.8, hw = hh * asp;
    if (hw < 18.6) { hw = 18.6; hh = hw / asp; }
    Object.assign(camara, { left: -hw, right: hw, top: hh, bottom: -hh });
    camara.updateProjectionMatrix();
    /* En pantallas chicas el popover no flota: se acopla debajo del lienzo */
    const dock = w < 760;
    if (dock !== pop.classList.contains('is-dock')) {
      pop.classList.toggle('is-dock', dock);
      if (dock) { escena3d.after(pop); pop.style.transform = ''; dica.hidden = true; }
      else { escena3d.appendChild(pop); dica.hidden = false; }
      mostrado = undefined; // fuerza a rellenar de nuevo
    }
    popW = pop.offsetWidth; popH = pop.offsetHeight;
    frame(0);
  }

  let corriendo = false;
  let visible = false;
  let raf = 0;
  const reloj = new THREE.Clock();
  function bucle() {
    if (!corriendo) return;
    frame(Math.min(reloj.getDelta(), 0.05));
    raf = requestAnimationFrame(bucle);
  }
  function evaluar() {
    const debe = visible && !document.hidden && !reduce;
    if (debe && !corriendo) { corriendo = true; reloj.getDelta(); raf = requestAnimationFrame(bucle); }
    if (!debe && corriendo) { corriendo = false; cancelAnimationFrame(raf); }
  }

  new ResizeObserver(ajustar).observe(escena3d);
  new IntersectionObserver((entradas) => { visible = entradas[0].isIntersecting; evaluar(); }, { threshold: 0.15 }).observe(escena3d);
  document.addEventListener('visibilitychange', evaluar);
  ajustar();
}
