// Avión de KyngTravels, modelo propio. Metros aproximados: nariz hacia +x, techo hacia +y, ala derecha hacia +z.
// 40 de largo (x de -20 a 20) y 36 de envergadura.
import * as T from 'three';
import { acabado, ponerSombras, BALDOSA, ruidoSuave } from './superficie.js';

export const R = 2.05, VENTANA_Y = .42;
export const VENTANA = { santa: 6.2, cartagena: 9.6 }; // x de las dos ventanillas que muestran destinos
const mix = (a, b, t) => a + (b - a) * t, lim = (v) => Math.min(1, Math.max(0, v));

// sección del fuselaje a una distancia d de la nariz: radio y altura del centro
function seccion(d) {
  let r = R, y = 0;
  if (d < 6.2) { const k = 1 - d / 6.2; r = R * Math.pow(Math.max(0, 1 - k ** 2.15), .62); y = -(R - r) * .24; }
  if (d > 26) { const k = (d - 26) / 14; r = R * (1 - .87 * k ** 1.55); y = (R - r) * .66; }
  return [Math.max(r, .001), y];
}
export function piel(d, a, extra = 0) { const [r, y] = seccion(d); return [20 - d, y + (r + extra) * Math.cos(a), (r + extra) * Math.sin(a)]; }

function textura(w, h, f, aniso = 8) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; }

export function crearAvion({ logo, iso, santa, cartagena }, fino = true) {
  const g = new T.Group();
  const vestir = acabado(fino), piezas = [];
  const pintura = ({ acab, ...o }) => vestir(new T.MeshPhysicalMaterial({ roughness: .4, metalness: 0, clearcoat: .85, clearcoatRoughness: .07, ...o }), acab ?? { det: false });
  const add = (geo, m, padre = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; padre.add(o); piezas.push(o); return o; };
  const comun = (o) => vestir(new T.MeshStandardMaterial(o), { det: false });
  // coordenadas (en baldosas) del detalle: f recibe la posición del vértice y devuelve metros
  const ponDet = (geo, f) => { const p = geo.attributes.position, d = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const [a, b] = f(p.getX(i), p.getY(i), p.getZ(i), i); d[i * 2] = a / BALDOSA[0]; d[i * 2 + 1] = b / BALDOSA[1]; } geo.setAttribute('det', new T.BufferAttribute(d, 2)); return geo; };
  // manchas suaves encima de una textura pintada
  const grano = (() => { const n = 256, r = ruidoSuave(n, 63, 4, .6), c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { d.data[i * 4] = 52; d.data[i * 4 + 1] = 50; d.data[i * 4 + 2] = 46; d.data[i * 4 + 3] = Math.max(0, r[i] - .47) * 620; } x.putImageData(d, 0, 0); return c; })();
  const manchar = (c, x, y, w, h, o) => { c.save(); c.globalAlpha = o; c.imageSmoothingEnabled = true; c.drawImage(grano, x, y, w, h); c.restore(); };
  const oscuro = comun({ color: 0x161c21, roughness: .55, metalness: .5 });
  const metal = comun({ color: 0xd5dade, roughness: .2, metalness: 1, side: T.DoubleSide });
  let sem = 5; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const gris = pintura({ color: 0xaeb7bc, side: T.DoubleSide, clearcoat: .3 }), grisD = pintura({ color: 0xb4bcc1, side: T.DoubleSide, clearcoat: .3, acab: { fuerza: .5 } }), blanco = pintura({ color: 0xeef1f2, side: T.DoubleSide }), blancoD = pintura({ color: 0xe6eaec, side: T.DoubleSide, acab: { fuerza: .5, mugre: 1.3 } });

  /* ---------- Fuselaje ---------- */
  const N = 150, V = 72, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const s = i / N, d = 40 * (s < .2 ? s * s * 2.5 + s * .5 : s); for (let j = 0; j <= V; j++) { const a = j / V * Math.PI * 2; pos.push(...piel(d, a)); uv.push(1 - d / 40, j / V); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < V; j++) { const p = i * (V + 1) + j, q = p + V + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const fus = new T.BufferGeometry(); fus.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fus.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fus.setIndex(idx); fus.computeVertexNormals();
  { const V0 = Math.asin(VENTANA_Y / R) * R; ponDet(fus, (x, y, z, i) => { const a = (i % (V + 1)) / V * Math.PI * 2; return [x - 12.62, R * (a <= Math.PI ? Math.PI / 2 - a : a - Math.PI * 1.5) - V0]; }); }
  { // normales iguales en la costura superior
    const n = fus.attributes.normal; for (let i = 0; i <= N; i++) { const p = i * (V + 1), q = p + V, x = n.getX(p) + n.getX(q), y = n.getY(p) + n.getY(q), l = Math.hypot(x, y) || 1; n.setXYZ(p, x / l, y / l, 0); n.setXYZ(q, x / l, y / l, 0); } }
  const M = fino ? 102.4 : 51.2, AN = 40 * M, AL = Math.round(Math.PI * 2 * R * M);
  const costado = (c, s) => { if (s > 0) { c.translate(AN / 2, AL * .75); c.scale(M, M); } else { c.translate(AN / 2, AL * .25); c.scale(M, -M); } };
  const salidas = [.58, -.54], puertas = [[14.1, .86, 1.85], [-13.3, .8, 1.75], [salidas[0], .5, 1.02], [salidas[1], .5, 1.02]];
  // relieve: juntas de las láminas, remaches y puertas
  const relieve = textura(AN, AL, (c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, AN, AL);
    for (const s of [1, -1]) { c.save(); costado(c, s);
      c.strokeStyle = '#4a4a4a'; c.lineWidth = .016; for (let x = -17; x < 17; x += 3.24) { c.beginPath(); c.moveTo(x, -3.3); c.lineTo(x, 3.3); c.stroke(); } for (const y of [-1.5, -.6, 1.05, 2.3]) { c.beginPath(); c.moveTo(-17, y); c.lineTo(16.4, y); c.stroke(); }
      c.lineWidth = .03; c.strokeStyle = '#303030'; for (const [x, w, h] of puertas) { c.beginPath(); c.roundRect(x - w / 2, w > .6 ? -.95 : -.1, w, h, .13); c.stroke(); }
      c.strokeRect(6.2, -2.25, 1.9, 1.25); c.strokeRect(-9.4, -2.2, 1.7, 1.2); // bodegas
      c.restore(); }
  }); relieve.colorSpace = T.NoColorSpace;
  const mapa = textura(AN, AL, (c) => {
    c.fillStyle = '#eef1f2'; c.fillRect(0, 0, AN, AL);
    const lado = (s) => { // s = 1 lado derecho, -1 izquierdo; dibuja en metros: x del avión, h = arco sobre el costado
      c.save();
      costado(c, s);
      // aquí +x va hacia la nariz y +y hacia el techo
      const banda = (col, a, b) => { c.fillStyle = col; c.beginPath(); c.moveTo(a, -3.3); c.bezierCurveTo(a - 3.5, -1.5, a - 6, .6, a - 8.2, 3.3); c.lineTo(b - 8.2, 3.3); c.bezierCurveTo(b - 6, .6, b - 3.5, -1.5, b, -3.3); c.fill(); };
      banda('#99ff00', -6.2, -7); banda('#02c9a8', -7, -30); banda('#00a98f', -10.5, -30);
      // vientre
      c.fillStyle = '#c9d2d7'; c.fillRect(-6.5, -3.3, 24, .95);
      // láminas: cada una con un tono apenas distinto
      for (let x = -17; x < 17; x += 1.62) for (const [y, h] of [[-3.3, 1.8], [-1.5, .9], [-.6, 1.65], [1.05, 1.25], [2.3, 1]]) { c.fillStyle = `rgba(${az() < .5 ? '40,60,75' : '255,255,255'},${.01 + az() * .04})`; c.fillRect(x, y, 1.62, h); }
      c.strokeStyle = 'rgba(60,80,95,.28)'; c.lineWidth = .009; for (let x = -17; x < 17; x += 3.24) { c.beginPath(); c.moveTo(x, -3.3); c.lineTo(x, 3.3); c.stroke(); }
      c.strokeStyle = 'rgba(60,80,95,.16)'; for (const y of [-1.5, -.6, 1.05, 2.3]) { c.beginPath(); c.moveTo(-17, y); c.lineTo(16.4, y); c.stroke(); }
      // desgaste: el aire arrastra la suciedad hacia la cola
      for (let i = 0; i < (fino ? 260 : 90); i++) { const x = -16 + az() * 31, y = i % 3 ? -3.2 + az() * 1.9 : -1.2 + az() * 4.4, l = .4 + az() * 2.4, o = (y < -1.4 ? .16 : .07) * az(), k = c.createLinearGradient(x, 0, x - l, 0); k.addColorStop(0, 'rgba(58,52,46,0)'); k.addColorStop(.14, `rgba(58,52,46,${o})`); k.addColorStop(1, 'rgba(58,52,46,0)'); c.fillStyle = k; c.fillRect(x - l, y, l, .015 + az() * .05); }
      { const k = c.createLinearGradient(0, -3.3, 0, -1.6); k.addColorStop(0, 'rgba(62,60,56,.3)'); k.addColorStop(1, 'rgba(62,60,56,0)'); c.fillStyle = k; c.fillRect(-15, -3.3, 28, 1.7); }
      // hollín y grasa: detrás de las bodegas, bajo las puertas y en la panza
      manchar(c, -17, -3.3, 14, 2.6, .5); manchar(c, -3, -3.3, 18, 2.2, .42); manchar(c, -17, -1.5, 33, 5, .13);
      for (const [x, y, l, a] of [[6.1, -2.1, 6, .5], [-9.3, -2.1, 5, .5], [14, -.98, 3, .12], [-13.4, -.98, 3, .12], [-1, -2.6, 9, .7]]) { const k = c.createLinearGradient(x, 0, x - l, 0); k.addColorStop(0, 'rgba(46,42,38,.3)'); k.addColorStop(1, 'rgba(46,42,38,0)'); c.fillStyle = k; c.fillRect(x - l, y - a / 2, l, a); }
      // tomas y placas pequeñas, con su borde
      for (const [x, y, w, h] of [[11.4, -1.7, .32, .22], [9.2, -1.35, .2, .2], [3.9, -.95, .26, .18], [-4.6, -1.3, .42, .26], [-7.4, -1.15, .24, .24], [-15.2, -.5, .5, .34], [12.2, -1.05, .16, .3], [16.1, -.8, .22, .16], [15.6, -1.3, .3, .3]]) { c.strokeStyle = 'rgba(48,60,68,.65)'; c.lineWidth = .014; c.beginPath(); c.roundRect(x, y, w, h, .03); c.stroke(); c.fillStyle = 'rgba(48,60,68,.09)'; c.fill(); }
      // letreros técnicos
      c.fillStyle = '#3c4a52'; const letrero = (t, x, y, a, neg = false) => { c.save(); c.translate(x, y); c.scale(s, -1); c.font = `700 ${a}px Figtree, Arial, sans-serif`; c.textAlign = 'center'; c.fillText(t, 0, 0); c.restore(); };
      c.save(); letrero('KYNG-01', -10.6, .82, .34); c.fillStyle = '#b3122e'; letrero('SALIDA', salidas[0], -.24, .1); letrero('SALIDA', salidas[1], -.24, .1); c.fillStyle = '#3c4a52'; letrero('CARGA', 7.1, -.9, .1); letrero('CARGA', -8.5, -.9, .1); c.restore();
      // sombra suave donde el ala toca el fuselaje
      { c.save(); c.translate(.4, -1.35); c.scale(5.4, 1); const k = c.createRadialGradient(0, 0, .3, 0, 0, 1); k.addColorStop(0, 'rgba(25,35,42,.42)'); k.addColorStop(1, 'rgba(25,35,42,0)'); c.fillStyle = k; c.fillRect(-1, -1, 2, 2); c.restore(); }
      // puertas
      c.strokeStyle = 'rgba(70,86,97,.85)'; c.lineWidth = .02;
      for (const [x, w, h] of puertas) { const y = w > .6 ? -.95 : -.1; c.beginPath(); c.roundRect(x - w / 2, y, w, h, .13); c.stroke(); if (w > .6) { c.fillStyle = '#1b262d'; c.beginPath(); c.roundRect(x - .075, .38, .15, .22, .05); c.fill(); c.fillStyle = '#6d7b84'; c.fillRect(x - .26, -.02, .17, .04); c.fillStyle = '#5c6a73'; c.fillRect(x - .3, y - .06, .6, .025); } }
      c.lineWidth = .014; c.strokeRect(6.2, -2.25, 1.9, 1.25); c.strokeRect(-9.4, -2.2, 1.7, 1.2);
      // bandera de Colombia
      for (const [i, col] of ['#fcd116', '#fcd116', '#003893', '#ce1126'].entries()) { c.fillStyle = col; c.fillRect(-12.35, 1.02 - i * .1, .62, .1); }
      // nombre
      if (logo) { const w = 9.6, h = w * logo.naturalHeight / logo.naturalWidth; c.save(); c.translate(7.6, 1.95); c.scale(s, -1); c.drawImage(logo, -w / 2, -h / 2, w, h); c.globalCompositeOperation = 'multiply'; c.globalAlpha = .75; c.drawImage(logo, -w / 2, -h / 2, w, h); c.restore(); }
      c.restore();
    };
    lado(1); lado(-1);
  }, 16);
  add(fus, pintura({ map: mapa, bumpMap: relieve, bumpScale: fino ? 1.1 : 0, side: T.DoubleSide, acab: { fuerza: .5 } }));

  /* ---------- Cabina ---------- */
  const vidrio = new T.MeshPhysicalMaterial({ color: 0x0a1218, roughness: .05, metalness: .2, clearcoat: 1, clearcoatRoughness: .03, side: T.DoubleSide, envMapIntensity: 1.3 });
  const mascara = pintura({ color: 0x182026, roughness: .5, side: T.DoubleSide });
  const parche = (q, extra, m) => { // q: cuatro esquinas [d, ángulo en grados]
    const n = 8, p = [], ix = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n, v = j / n, d = mix(mix(q[0][0], q[1][0], u), mix(q[3][0], q[2][0], u), v), a = mix(mix(q[0][1], q[1][1], u), mix(q[3][1], q[2][1], u), v); p.push(...piel(d, a * Math.PI / 180, extra)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = i * (n + 1) + j; ix.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setIndex(ix); o.computeVertexNormals(); const e = add(o, m); e.castShadow = false;
  };
  for (const s of [-1, 1]) for (const q of [
    [[1.5, 3], [1.72, 47], [2.5, 38], [2.42, 2.5]], [[1.78, 50.5], [2.35, 71], [2.95, 58], [2.56, 41]], [[2.47, 73], [3.2, 78], [3.4, 63], [3.03, 60]]]) {
    parche(q.map(([d, a]) => [d, a * s]), .02, vidrio);
    const md = q.reduce((n, e) => n + e[0], 0) / 4, ma = q.reduce((n, e) => n + e[1], 0) / 4; parche(q.map(([d, a]) => [md + (d - md) * 1.13, (a < 4 ? 0 : ma + (a - ma) * 1.13) * s]), .009, mascara);
  }

  /* ---------- Ventanillas ---------- */
  const forma = (w, h, r) => { const f = new T.Shape(); f.moveTo(-w + r, -h); f.lineTo(w - r, -h); f.quadraticCurveTo(w, -h, w, -h + r); f.lineTo(w, h - r); f.quadraticCurveTo(w, h, w - r, h); f.lineTo(-w + r, h); f.quadraticCurveTo(-w, h, -w, h - r); f.lineTo(-w, -h + r); f.quadraticCurveTo(-w, -h, -w + r, -h); return f; };
  const aro = forma(.146, .21, .108); aro.holes.push(forma(.122, .184, .092));
  const geoAro = new T.ExtrudeGeometry(aro, { depth: .004, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 3, curveSegments: 10 }), geoVid = new T.ShapeGeometry(forma(.126, .188, .094), 10);
  const xs = []; for (let i = 0; i < 46; i++) xs.push(+(12.9 - i * .56).toFixed(2));
  const especiales = {};
  const cerca = (v) => xs.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  especiales[cerca(VENTANA.santa)] = santa; especiales[cerca(VENTANA.cartagena)] = cartagena;
  VENTANA.santa = cerca(VENTANA.santa); VENTANA.cartagena = cerca(VENTANA.cartagena);
  const aros = new T.InstancedMesh(geoAro, new T.MeshStandardMaterial({ color: 0xaab2b6, roughness: .34, metalness: .75 }), xs.length * 2), vids = new T.InstancedMesh(geoVid, vidrio, xs.length * 2);
  // refuerzo alrededor de cada ventanilla: lámina curva con doble fila de remaches, sello de caucho y chorreado
  const refT = textura(fino ? 512 : 256, fino ? 640 : 320, (c, w, h) => { const E = w / .5; c.scale(E, E); c.translate(.25, .3125);
    const o = (a, b, r) => { c.beginPath(); c.roundRect(-a, -b, a * 2, b * 2, r); };
    for (let i = 0; i < 14; i++) { o(.15 + i * .005, .214 + i * .005, .11 + i * .005); c.strokeStyle = `rgba(30,38,44,${.13 * (1 - i / 14) ** 2})`; c.lineWidth = .017; c.stroke(); }
    c.strokeStyle = 'rgba(40,50,57,.5)'; c.lineWidth = .0022; o(.214, .278, .15); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .0014; o(.2163, .2803, .152); c.stroke();
    c.strokeStyle = '#0d1215'; c.lineWidth = .008; o(.152, .216, .112); c.stroke();
    for (const [a, b, r, n] of [[.176, .24, .13, 44], [.2, .264, .142, 50]]) { const L = 2 * (2 * (a - r) + 2 * (b - r)) + 2 * Math.PI * r; for (let i = 0; i < n; i++) { let d = i / n * L, x, y; const p = [[a - r, -b, 1, 0, 2 * (a - r)], 0, [a, b - r, 0, 1, 2 * (b - r)], 0, 0]; // recorre el borde redondeado
        const rec = [[-(a - r), -b, 1, 0, 2 * (a - r)], [a - r, -(b - r), -90], [a, -(b - r), 0, 1, 2 * (b - r)], [a - r, b - r, 0], [a - r, b, -1, 0, 2 * (a - r)], [-(a - r), b - r, 90], [-a, b - r, 0, -1, 2 * (b - r)], [-(a - r), -(b - r), 180]];
        for (const q of rec) { const l = q.length === 5 ? q[4] : Math.PI / 2 * r; if (d <= l) { if (q.length === 5) { x = q[0] + q[2] * d; y = q[1] + q[3] * d; } else { const g = q[2] * Math.PI / 180 + d / r; x = q[0] + Math.cos(g) * r; y = q[1] + Math.sin(g) * r; } break; } d -= l; }
        if (x === undefined) continue; c.fillStyle = 'rgba(36,46,53,.5)'; c.beginPath(); c.arc(x, y, .0042, 0, 7); c.fill(); c.fillStyle = 'rgba(226,232,235,.95)'; c.beginPath(); c.arc(x - .0004, y - .0006, .003, 0, 7); c.fill(); } }
    for (let i = 0; i < 16; i++) { const x = -.13 + az() * .26, l = .03 + az() * .07, k = c.createLinearGradient(0, .21, 0, .21 + l), q = .1 + az() * .18; k.addColorStop(0, `rgba(58,50,42,${q})`); k.addColorStop(1, 'rgba(58,50,42,0)'); c.fillStyle = k; c.fillRect(x, .21, .002 + az() * .006, l); }
  });
  const geoRef = new T.PlaneGeometry(.5, .625, 1, 12); { const p = geoRef.attributes.position; for (let i = 0; i < p.count; i++) { const h = p.getY(i) / R; p.setY(i, Math.sin(h) * R); p.setZ(i, (Math.cos(h) - 1) * R); } geoRef.computeVertexNormals(); }
  const refs = new T.InstancedMesh(geoRef, new T.MeshPhysicalMaterial({ map: refT, transparent: true, depthWrite: false, roughness: .4, clearcoat: .8, clearcoatRoughness: .1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), xs.length * 2); refs.receiveShadow = true;
  aros.receiveShadow = true; g.add(refs, aros, vids);
  const inc = Math.asin(VENTANA_Y / R), o = new T.Object3D(), miradores = []; let k = 0;
  for (const x of xs) for (const s of [1, -1]) {
    const pon = (r) => { o.position.set(x, r * Math.sin(inc), s * r * Math.cos(inc)); o.rotation.set(0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.y = s > 0 ? 0 : Math.PI; o.rotation.x = -inc; o.scale.setScalar(1); };
    pon(R + .003); o.updateMatrix(); refs.setMatrixAt(k, o.matrix); pon(R - .004); o.updateMatrix(); aros.setMatrixAt(k, o.matrix);
    pon(R + .004); const img = s > 0 && especiales[x]; if (img) o.scale.setScalar(.001); o.updateMatrix(); vids.setMatrixAt(k, o.matrix); k++;
    if (img) { // la foto queda «detrás» del vidrio y se mueve con el punto de vista
      const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
      const m = new T.ShaderMaterial({ uniforms: { t: { value: t }, luz: { value: 0 } },
        vertexShader: 'varying vec2 p;varying vec3 v;void main(){p=position.xy;vec3 c=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;v=position-c;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform sampler2D t;uniform float luz;varying vec2 p;varying vec3 v;
          void main(){vec2 q=p+v.xy/max(-v.z,.2)*.36;vec2 u=q/vec2(.42,.58)+.5;vec3 c=texture2D(t,clamp(u,.004,.996)).rgb;
          vec2 d=abs(p)/vec2(.126,.188);float b=smoothstep(.62,1.05,max(d.x,d.y));c*=1.-.45*b;c+=.1*smoothstep(.014,.0,abs(p.x*.8+p.y*.5-.04)-.033);
          gl_FragColor=vec4(mix(vec3(.004,.008,.012),c,luz),1.);
          #include <colorspace_fragment>
          }` });
      const e = new T.Mesh(geoVid, m); pon(R + .004); e.position.copy(o.position); e.rotation.copy(o.rotation); g.add(e); miradores.push(e);
    }
  }

  /* ---------- Alas y cola: superficies con perfil aerodinámico ---------- */
  // estación: [borde de ataque x, borde de salida x, y, z, grosor, normal y, normal z]
  const superficie = (est0, m, plano) => {
    const est = est0.flatMap((e, i) => i === est0.length - 1 ? [e] : Array.from({ length: 6 }, (_, k) => e.map((v, j) => mix(v, est0[i + 1][j], k / 6)))); // más divisiones para que la sombra sea suave
    const n = 22, p = [], u = [], ix = [], F = n * 2 + 1;
    for (const [a, b, y, z, e, ny, nz] of est) for (let i = 0; i < F; i++) {
      const sup = i <= n, c = (1 - Math.cos(Math.PI * (sup ? 1 - i / n : (i - n) / n))) / 2, h = 5 * e * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4) * (sup ? 1.15 : -.75), x = mix(a, b, c);
      p.push(x, y + h * ny, z + h * nz); if (plano) u.push(...plano(x, y, z + h * nz));
    }
    for (let j = 0; j < est.length - 1; j++) for (let i = 0; i < F - 1; i++) { const q = j * F + i; ix.push(q, q + 1, q + F, q + 1, q + F + 1, q + F); }
    const q = (est.length - 1) * F; for (let i = 0; i < n; i++) ix.push(q + i, q + i + 1, q + F - 1 - i, q + i + 1, q + F - 2 - i, q + F - 1 - i);
    const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (plano) f.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); f.setIndex(ix); f.computeVertexNormals(); const de = Math.abs(est0.at(-1)[2] - est0[0][2]) > Math.abs(est0.at(-1)[3] - est0[0][3]); ponDet(f, (x, y, z) => [x, de ? y : z]); return add(f, m);
  };
  const alaTex = (w, h, relieveA) => textura(w, h, (c) => { // x de -8 a 6; z de 0 a 19
    c.scale(w / 14, h / 19); c.translate(8, 0); // ahora en metros; la nariz hacia +x
    const E = [[4.9, -3.4, 1.2], [4.2, -3.4, 2.1], [1.75, -3.5, 6.6], [-1.6, -5, 12.2], [-4.45, -6.25, 17]], borde = (z) => { let i = 0; while (i < 3 && z > E[i + 1][2]) i++; const k = lim((z - E[i][2]) / (E[i + 1][2] - E[i][2])); return [mix(E[i][0], E[i + 1][0], k), mix(E[i][1], E[i + 1][1], k)]; }, en = (z, k) => { const [a, b] = borde(z); return mix(a, b, k); };
    const franja = (k1, k2, z1, z2) => { c.beginPath(); for (let z = z1; z <= z2 + .01; z += (z2 - z1) / 12) c.lineTo(en(z, k1), z); for (let z = z2; z >= z1 - .01; z -= (z2 - z1) / 12) c.lineTo(en(z, k2), z); c.closePath(); };
    c.fillStyle = relieveA ? '#808080' : '#b9c2c7'; c.fillRect(-9, -1, 16, 21);
    if (!relieveA) { c.fillStyle = '#a3adb3'; franja(.16, .62, 1, 17); c.fill(); c.fillStyle = '#dfe4e7'; franja(-.05, .1, 1, 17.2); c.fill();
      for (let i = 0; i < (fino ? 170 : 40); i++) { const z = 2 + az() * 15, x = en(z, .1 + az() * .7), l = .3 + az() * 1.8, k = c.createLinearGradient(x, 0, x - l, 0), o = az() * .13; k.addColorStop(0, `rgba(48,46,42,${o})`); k.addColorStop(1, 'rgba(48,46,42,0)'); c.fillStyle = k; c.fillRect(x - l, z, l, .02 + az() * .07); }
      { const k = c.createLinearGradient(3, 0, -4, 0); k.addColorStop(0, 'rgba(40,38,36,0)'); k.addColorStop(1, 'rgba(40,38,36,.22)'); c.fillStyle = k; c.fillRect(-4, 5.5, 7, .9); } }
    if (!relieveA) { manchar(c, -7, 1, 13, 9, .42); manchar(c, -8, 8, 12, 10, .36); for (let z = 1.5; z < 16.6; z += 1.15) for (const [k1, k2] of [[.1, .25], [.25, .4], [.4, .5], [.5, .6]]) { c.fillStyle = `rgba(${az() < .5 ? '30,40,48' : '240,246,250'},${.02 + az() * .09})`; franja(k1, k2, z - .05, z + 1.1); c.fill(); }
      c.fillStyle = 'rgba(190,30,40,.75)'; c.lineWidth = .03; c.strokeStyle = 'rgba(190,30,40,.6)'; c.beginPath(); for (let i = 0; i <= 10; i++) c.lineTo(en(2.3 + i * .42, .13), 2.3 + i * .42); c.stroke(); // límite para caminar
      c.fillStyle = '#5b676e'; for (const [z, k] of [[4.4, .32], [5.6, .52], [8.1, .33], [9.9, .5], [12.2, .34]]) { c.beginPath(); c.ellipse(en(z, k), z, .19, .11, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(230,238,242,.5)'; c.lineWidth = .012; c.stroke(); } }
    c.strokeStyle = relieveA ? '#2c2c2c' : 'rgba(55,68,78,.75)'; c.lineWidth = .035; const raya = (k, a, b) => { c.beginPath(); for (let i = 0; i <= 12; i++) { const z = mix(a, b, i / 12); c.lineTo(en(z, k), z); } c.stroke(); };
    raya(.1, 2, 16.8); raya(.74, 2.4, 6.5); raya(.74, 6.7, 12.9); raya(.77, 13.1, 16.4); for (const z of [2.4, 6.6, 13, 16.5]) { c.beginPath(); c.moveTo(en(z, .74), z); c.lineTo(en(z, 1), z); c.stroke(); }
    c.lineWidth = .025; raya(.6, 3, 12.5); for (let z = 3; z < 12.6; z += 1.9) { c.beginPath(); c.moveTo(en(z, .6), z); c.lineTo(en(z, .74), z); c.stroke(); } for (let z = 3.3; z < 17; z += 2.6) { c.beginPath(); c.moveTo(en(z, -.05), z); c.lineTo(en(z, .1), z); c.stroke(); }
    c.lineWidth = .012; c.strokeStyle = relieveA ? '#555' : 'rgba(55,68,78,.4)'; for (const k of [.25, .4, .5]) raya(k, 2, 16.6); for (let z = 2.6; z < 16.6; z += 1.15) { c.beginPath(); c.moveTo(en(z, .1), z); c.lineTo(en(z, .6), z); c.stroke(); }
  });
  const nA = fino ? 2048 : 512, alaMat = pintura({ map: alaTex(nA, nA, false), side: T.DoubleSide, clearcoat: .2, clearcoatRoughness: .25, roughness: .44, metalness: .3, acab: { fuerza: .5 } }); if (fino) { alaMat.bumpMap = alaTex(nA, nA, true); alaMat.bumpMap.colorSpace = T.NoColorSpace; alaMat.bumpScale = 1; }
  const enAla = (x, y, z) => [(x + 8) / 14, 1 - Math.abs(z) / 19];
  const junta = new T.MeshBasicMaterial({ color: 0x75838c }), lima = pintura({ color: 0x8eea08, side: T.DoubleSide, acab: { fuerza: .4 } });
  const barra = (a, b, grueso) => { const v = new T.Vector3().subVectors(b, a), e = new T.Mesh(new T.BoxGeometry(v.length(), .012, grueso), junta); e.position.addVectors(a, b).multiplyScalar(.5); e.rotation.order = 'YZX'; e.rotation.y = -Math.atan2(v.z, v.x); e.rotation.z = Math.atan2(v.y, Math.hypot(v.x, v.z)); g.add(e); };
  const punta = (x, y, z, c) => { const e = new T.Mesh(new T.SphereGeometry(.09, 12, 8), new T.MeshBasicMaterial({ color: c })); e.position.set(x, y, z); g.add(e); };
  const gondola = pintura({ side: T.DoubleSide, acab: { fuerza: .5 }, map: textura(fino ? 2048 : 512, fino ? 1024 : 256, (c, w, h) => {
    c.fillStyle = '#edf0f1'; c.fillRect(0, 0, w, h); manchar(c, 0, 0, w, h, .3); manchar(c, 0, 0, w, h * .4, .6);
    { const k = c.createLinearGradient(0, 0, 0, h * .34); k.addColorStop(0, 'rgba(48,40,34,.72)'); k.addColorStop(.35, 'rgba(60,54,48,.25)'); k.addColorStop(1, 'rgba(60,54,48,0)'); c.fillStyle = k; c.fillRect(0, 0, w, h * .34); }
    for (let i = 0; i < 130; i++) { const x = az() * w, y = h * (.12 + az() * .85), l = h * (.05 + az() * .28), k = c.createLinearGradient(0, y, 0, y - l), o = .05 + az() * .16; k.addColorStop(0, `rgba(54,48,42,${o})`); k.addColorStop(1, 'rgba(54,48,42,0)'); c.fillStyle = k; c.fillRect(x, y - l, w * (.0006 + az() * .003), l); }
    { const k = c.createLinearGradient(w * .19, 0, w * .31, 0); k.addColorStop(0, 'rgba(50,46,42,0)'); k.addColorStop(.5, 'rgba(50,46,42,.4)'); k.addColorStop(1, 'rgba(50,46,42,0)'); c.fillStyle = k; c.fillRect(w * .19, 0, w * .12, h * .8); }
    const u = w / 2048; c.strokeStyle = 'rgba(38,48,55,.8)'; c.lineWidth = 2.4 * u; for (const x of [.25, .75]) { c.beginPath(); c.moveTo(x * w, 0); c.lineTo(x * w, h); c.stroke(); } for (const y of [.42, .72, .16]) { c.beginPath(); c.moveTo(0, y * h); c.lineTo(w, y * h); c.stroke(); }
    for (const [x, y, a, b] of [[.05, .5, .1, .15], [.4, .5, .08, .12], [.55, .52, .1, .14], [.9, .5, .07, .15], [.1, .22, .06, .1], [.6, .2, .08, .12], [.86, .76, .05, .09], [.36, .77, .05, .08]]) { c.beginPath(); c.roundRect(x * w, y * h, a * w, b * h, 10 * u); c.lineWidth = 2 * u; c.stroke(); c.fillStyle = 'rgba(70,84,92,.06)'; c.fill(); for (const [q, r] of [[.08, .12], [.92, .12], [.08, .88], [.92, .88]]) { c.fillStyle = 'rgba(48,58,65,.75)'; c.beginPath(); c.arc((x + a * q) * w, (y + b * r) * h, 3 * u, 0, 7); c.fill(); } }
    for (const y of [.5, .57, .64]) { c.fillStyle = '#8d989e'; c.fillRect(w * .243, y * h, w * .014, h * .02); c.strokeRect(w * .243, y * h, w * .014, h * .02); } // seguros del capó
  }) });
  const quemado = comun({ roughness: .33, metalness: 1, side: T.DoubleSide, map: textura(64, 256, (c, w, h) => { const k = c.createLinearGradient(0, 0, 0, h); for (const [p, q] of [[0, '#4a3b34'], [.22, '#7a5a46'], [.42, '#8a7a92'], [.58, '#6d7f9c'], [.8, '#a39a90'], [1, '#b6b8b8']]) k.addColorStop(p, q); c.fillStyle = k; c.fillRect(0, 0, w, h); }) });
  for (const s of [-1, 1]) {
    superficie([[4.9, -3.4, -1.25, s * 1.2, .95, 1, 0], [4.2, -3.4, -1.15, s * 2.1, .86, 1, 0], [1.75, -3.5, -.75, s * 6.6, .56, 1, 0], [-1.6, -5, -.2, s * 12.2, .36, 1, 0], [-4.45, -6.25, .28, s * 17, .2, 1, 0]], alaMat, enAla);
    superficie([[-4.45, -6.25, .28, s * 17, .2, 1, 0], [-4.7, -6.38, .42, s * 17.42, .17, .8, -s * .6], [-5.05, -6.6, .82, s * 17.72, .14, .35, -s * .94], [-6.1, -7.25, 2.65, s * 18.05, .08, .1, -s]], lima);
    // alerones, flaps y aerofrenos
    const L = (x1, y1, z1, x2, y2, z2) => barra(new T.Vector3(x1, y1, s * z1), new T.Vector3(x2, y2, s * z2), .03);
    L(-17.35, 1.24, .9, -19.3, 1.62, 6);
    for (const [z, x, y] of [[4.2, -3.1, -1.2], [8.6, -3.7, -.85], [11.9, -4.6, -.5]]) { const c = add(new T.CapsuleGeometry(.17, 1.9, 6, 14), gris); c.rotation.z = Math.PI / 2; c.scale.set(1.35, 1, 1); c.position.set(x + .1, y, s * z); }
    superficie([[-15.2, -18.3, 1.05, s * .3, .32, 1, 0], [-18.2, -19.9, 1.55, s * 6.3, .14, 1, 0]], grisD);
    punta(-4.75, .36, s * 17.45, s > 0 ? 0x55ff9a : 0xff4040);
    for (const z of [14, 15, 16, 16.7]) { const d = add(new T.CylinderGeometry(.008, .008, .34, 5), oscuro); d.rotation.z = Math.PI / 2; d.position.set(mix(-5.35, -6.2, (z - 13.3) / 3.7) - .22, mix(0, .27, (z - 12.2) / 4.8), s * z); } // descargadores
    for (const [d, a] of [[2.9, 104], [3.3, 112]]) { const [x, y, z] = piel(d, a * Math.PI / 180, .1), e = add(new T.CylinderGeometry(.009, .014, .24, 8), metal); e.rotation.z = Math.PI / 2; e.position.set(x + .1, y, s * z) } // tubos pitot
    motor(s);
  }
  // deriva con el isotipo
  const [x0, x1, y0, y1] = [-20.2, -10.2, 1.2, 8.4];
  const cola = textura(fino ? 1024 : 512, fino ? 737 : 369, (c, w, h) => {
    const X = (x) => (x - x0) / (x1 - x0) * w, Y = (y) => (1 - (y - y0) / (y1 - y0)) * h, l = c.createLinearGradient(0, h, 0, 0); l.addColorStop(0, '#00a98f'); l.addColorStop(.6, '#02c9a8'); l.addColorStop(1, '#11dbb9'); c.fillStyle = l; c.fillRect(0, 0, w, h);
    c.fillStyle = '#99ff00'; c.beginPath(); c.moveTo(X(-20.2), Y(7.75)); c.lineTo(X(-10), Y(7.75)); c.lineTo(X(-10), Y(9)); c.lineTo(X(-20.2), Y(9)); c.fill();
    c.strokeStyle = 'rgba(0,60,55,.45)'; c.lineWidth = w / 500; c.beginPath(); c.moveTo(X(-16.9), Y(1.5)); c.lineTo(X(-19.05), Y(8)); c.stroke();
    manchar(c, 0, 0, w, h, .22); for (let i = 0; i < 9; i++) { const y = h * (.1 + i * .1); c.strokeStyle = 'rgba(0,50,46,.2)'; c.lineWidth = w / 900; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    if (iso) { const a = 3.5, k = iso.naturalHeight / iso.naturalWidth; c.drawImage(iso, X(-17.95), Y(6.75), a / 10 * w, a * k / 7.2 * h); }
  });
  superficie([[-10.4, -17.9, 1.35, 0, .3, 0, 1], [-12.9, -18.1, 2.4, 0, .5, 0, 1], [-14.2, -18.6, 4, 0, .42, 0, 1], [-17.15, -19.9, 8.05, 0, .22, 0, 1], [-17.6, -20, 8.25, 0, .1, 0, 1]], pintura({ map: cola, side: T.DoubleSide, acab: { fuerza: .5 } }), (x, y) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)]);
  { const v = add(ponDet(new T.SphereGeometry(1, 40, 24), (x, y, z) => [x * 5.6, z * 2]), blancoD); v.scale.set(5.6, .85, 2); v.position.set(.2, -1.6, 0); } // carenado
  { const c = add(new T.ConeGeometry(.2, .5, 16), oscuro); c.rotation.z = Math.PI / 2; c.position.set(-20.05, 1.16, 0); }
  for (const [x, y] of [[7, R], [-3, R]]) { const a = add(new T.BoxGeometry(.34, .32, .03), blanco); a.position.set(x, y + .1, 0); a.rotation.z = .35; }

  for (const [x, y] of [[2, R], [1, -R - .42]]) { const e = new T.Mesh(new T.SphereGeometry(.065, 14, 10), new T.MeshBasicMaterial({ color: 0xff3020 })); e.position.set(x, y + .03, 0); g.add(e); (g.userData.balizas ||= []).push(e); }
  { const a = add(new T.SphereGeometry(1, 24, 14), blanco); a.scale.set(1.15, .17, .34); a.position.set(-6.4, R + .02, 0); } // antena de internet

  /* ---------- Motores ---------- */
  // góndola: u es el giro (.25 abajo, .75 arriba) y arriba en el lienzo es la parte de atrás
  function motor(s) {
    const m = new T.Group(); m.position.set(3.1, -2.5, s * 5.95); g.add(m);
    const torno = (p, mat, seg = 64) => { const e = add(new T.LatheGeometry(p.map((q) => new T.Vector2(q[0], q[1])), seg), mat, m); e.rotation.z = -Math.PI / 2; return e; };
    const curva = (p) => new T.SplineCurve(p.map((q) => new T.Vector2(...q))).getPoints(40).map((q) => [q.x, q.y]);
    ponDet(torno(curva([[1.09, 2.02], [1.2, 1.7], [1.29, .9], [1.27, -.3], [1.12, -1.6], [.93, -2.35]]), gondola).geometry, (x, y, z, i) => [Math.atan2(x, z) * 1.25, y]);
    torno(curva([[.93, 2.05], [.98, 2.2], [1.03, 2.22], [1.09, 2.14], [1.115, 1.98]]), metal);
    torno(curva([[.93, 2.05], [.95, 1.6], [.99, 1.1], [.98, .6]]), comun({ color: 0x59636a, roughness: .55, metalness: .4, side: T.DoubleSide }));
    torno([[.93, -2.35], [.86, -2.33], [.9, -1.2]], oscuro);
    torno(curva([[.66, -1.4], [.62, -2.2], [.46, -3]]), quemado); torno(curva([[.33, -2.5], [.26, -3.1], [.02, -3.7]]), quemado);
    { const f = add(new T.CircleGeometry(.98, 48), new T.MeshStandardMaterial({ color: 0x05080a, roughness: .9 }), m); f.rotation.y = Math.PI / 2; f.position.x = .62; }
    // juntas del capó, aleta y placa
    for (const x of [.78, -.42]) { const e = add(new T.TorusGeometry(x > 0 ? 1.302 : 1.268, .008, 6, 90), junta, m); e.rotation.y = Math.PI / 2; e.position.x = x; e.castShadow = false; }
    { const e = add(new T.BoxGeometry(.8, .24, .02), blanco, m); e.position.set(.9, .98, -s * .98); e.rotation.x = -s * -.78; }
    // banda de color en la góndola
    { const a = -1.05, e = torno(curva([[1.292, .72], [1.287, .2], [1.272, -.32]]).map(([r, y]) => [r + .022, y]), pintura({ color: 0x02c9a8, side: T.DoubleSide })); e.position.x = 0; }
    const giro = new T.Group(); giro.position.x = .98; m.add(giro); (g.userData.giros ||= []).push(giro);
    const pala = new T.PlaneGeometry(.66, .4, 10, 6), p = pala.attributes.position;
    for (let i = 0; i < p.count; i++) { const r = p.getX(i) + .33, c = p.getY(i) * (1 + .3 * Math.sin(r / .66 * Math.PI)), a = mix(.5, 1.12, r / .66), comba = .05 * (1 - (c / .18) ** 2); p.setXYZ(i, c * Math.cos(a) + comba, r + .29, c * Math.sin(a) - .1 * (r / .66) ** 2); }
    pala.computeVertexNormals();
    const palas = new T.InstancedMesh(pala, new T.MeshStandardMaterial({ color: 0x9aa6ad, roughness: .32, metalness: .8, side: T.DoubleSide }), 24), q = new T.Object3D(); for (let i = 0; i < 24; i++) { q.rotation.x = i / 24 * Math.PI * 2; q.updateMatrix(); palas.setMatrixAt(i, q.matrix); } giro.add(palas);
    const espiral = textura(256, 256, (c) => { c.fillStyle = '#1a2328'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#99ff00'; c.lineWidth = 13; c.beginPath(); c.moveTo(20, 30); c.bezierCurveTo(110, 60, 190, 120, 215, 215); c.stroke(); });
    const cono = add(new T.LatheGeometry(curva([[.001, .52], [.12, .4], [.24, .18], [.32, -.12]]).map((e) => new T.Vector2(...e)), 40), pintura({ map: espiral, side: T.DoubleSide }), giro); cono.rotation.z = -Math.PI / 2;
    // pilón
    const f = new T.Shape(); f.moveTo(1.1, 1.18); f.quadraticCurveTo(-.2, 1.95, -.6, 2.05); f.lineTo(-3.6, 1.55); f.lineTo(-3.2, .75); f.lineTo(-1.6, .7); f.lineTo(.4, 1.1); const e = add(new T.ExtrudeGeometry(f, { depth: .2, bevelEnabled: true, bevelSize: .07, bevelThickness: .08, bevelSegments: 4 }), gris, m); e.position.z = -.1;
  }
  ponerSombras(piezas); g.userData.miradores = miradores; g.userData.piezas = piezas;
  return g;
}
