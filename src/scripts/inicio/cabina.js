// Cabina de los pilotos y mapa de navegación. x hacia la nariz, y hacia arriba; origen en el centro de la pantalla del mapa.
import * as T from 'three';
import datos from './mapa-datos.js';

const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, blando = (t) => t * t * (3 - 2 * t);
export const ANCHO = 1.24, ALTO = .84;
export const DESTINOS = [
  ['Santa Marta', -74.2, 11.24, '#F4FAF8'], ['Barranquilla', -74.8, 10.97, '#FF6FA5'], ['Cartagena', -75.51, 10.39, '#02C9A8'],
  ['Boyacá', -73.36, 5.54, '#7BD0FF'], ['Quindío', -75.68, 4.53, '#FFCC00'], ['Bogotá', -74.07, 4.71, '#02C9A8'], ['Villavicencio', -73.63, 4.14, '#99FF00'],
  ['Ecuador', -78.5, -.2, '#FFCC00'], ['Perú', -77.03, -12.05, '#FF6FA5'], ['Bolivia', -68.15, -16.5, '#99FF00'], ['República Dominicana', -69.9, 18.47, '#7BD0FF'],
  ['España', -3.7, 40.42, '#FFCC00'], ['Francia', 2.35, 48.86, '#7BD0FF'], ['Italia', 12.5, 41.9, '#99FF00'],
  ['Más de Europa', 9, 49, ''], // sin punto: el mapa se aleja y muestra el continente
];
const LATINOS = 7, EUROPEOS = 11, ULTIMO = DESTINOS.length - 1; // primer destino de cada región
const region = (j) => j < LATINOS ? 0 : j < EUROPEOS ? 1 : 2;
const REGIONES = [['Colombia', '7 lugares'], ['Latinoamérica', '4 países'], ['Europa', '3 países y más']];
const VISTAS = [[-74.35, 7.75, 62], [-70, 2.6, 13.8], [4.5, 47, 23]]; // centro y acercamiento de cada región
const ESPERA = [[-74.2, 11.24], [-74.2, 11.24], [-16, 47.5]]; // dónde espera el avión mientras no se elige un destino
const ESCALA = (j) => j < LATINOS ? 200 : j < EUROPEOS ? [74, 38, 42, 100][j - LATINOS] : j < ULTIMO ? 46 : 19; // acercamiento al elegir un destino
const km = (a, b) => { const g = Math.PI / 180, [, x, y] = DESTINOS[a], [, u, v] = DESTINOS[b]; return Math.round(12742 * Math.asin(Math.sqrt(Math.sin((v - y) * g / 2) ** 2 + Math.cos(y * g) * Math.cos(v * g) * Math.sin((u - x) * g / 2) ** 2))); };
const rumbo = (a, b) => (Math.atan2(DESTINOS[b][1] - DESTINOS[a][1], DESTINOS[b][2] - DESTINOS[a][2]) * 180 / Math.PI + 360) % 360;

function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return [c.getContext('2d', { willReadFrequently: true }), t]; }

/* ---------- Mapa de navegación ---------- */
export function crearMapa(movil) {
  const W = movil ? 900 : 1240, H = Math.round(W * ALTO / ANCHO), [c, t] = lienzo(W, H), u = W / 1000, Hu = H / u;
  // trazo curvo entre dos puntos
  const arco = ([x, y], [a, b], k) => { const d = (a < x ? -1 : 1) * .16, mx = (x + a) / 2 - (b - y) * d, my = (y + b) / 2 + (a - x) * d, q = 1 - k; return [q * q * x + 2 * q * k * mx + k * k * a, q * q * y + 2 * q * k * my + k * k * b]; };
  const lugar = (j) => [DESTINOS[j][1], DESTINOS[j][2]], casa = lugar(0);
  // cordilleras (eje aproximado) para dar relieve
  const sierras = [[[-77.8, 1], [-76.9, 2.6], [-76.2, 4.2], [-76, 6], [-75.7, 7.4]], [[-76.6, 2], [-75.6, 3.8], [-75.3, 5.2], [-75, 6.6]], [[-75.4, 2.4], [-74.4, 4], [-73.6, 5.2], [-72.8, 6.4], [-73, 7.8], [-73, 9.4]], [[-74, 10.75], [-73.5, 10.9]]];
  const picos = []; let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const l of sierras) for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < 1; k += .09) picos.push([mix(l[i][0], l[i + 1][0], k) + (az() - .5) * .5, mix(l[i][1], l[i + 1][1], k) + (az() - .5) * .3, .5 + az() * .7]);
  const andes = [[-78.3, .6], [-78.9, -3], [-78.6, -6.5], [-77.2, -9.8], [-75, -12.8], [-71.8, -14.4], [-69.4, -15.2], [-67.4, -18.5], [-66.8, -21.5]]; for (let i = 0; i < andes.length - 1; i++) for (let k = 0; k < 1; k += .11) picos.push([mix(andes[i][0], andes[i + 1][0], k) + (az() - .5) * .9, mix(andes[i][1], andes[i + 1][1], k) + (az() - .5) * .5, .9 + az() * .9]);
  picos.sort((a, b) => b[1] - a[1]);
  const camino = (l, paso) => { const f = new Path2D(); for (const p of l) { for (let j = 0; j < p.length; j += 2 * paso) j ? f.lineTo(p[j], p[j + 1]) : f.moveTo(p[j], p[j + 1]); f.closePath(); } return f; }, cerca = camino(datos.col, 1), lejos = camino(datos.col.slice(0, 1), 4), vecinos = camino(datos.otros, 1), mundo = camino(datos.mundo, 1), europa = camino(datos.eur, 1), latinos = camino(datos.lat, 1), visitaL = camino(datos.visl, 1), visita = camino([...datos.esp, ...datos.fra, ...datos.ita], 1);
  const log = (a, b, t) => Math.exp(mix(Math.log(a), Math.log(b), t));
  // de una vista a otra: si quedan lejos, se aleja a mitad de camino
  const entre = (a, b, t) => { const e = log(a[2], b[2], t), l = Math.hypot(a[0] - b[0], a[1] - b[1]); return [mix(a[0], b[0], t), mix(a[1], b[1], t), log(e, Math.min(e, 560 / (l || .01)), Math.sin(t * Math.PI) ** .7)]; };
  let previo = '', ultimo = 0, elegido = -1, t0 = 1, deVista = VISTAS[0], deAvion = casa, vistaHoy = VISTAS[0], avionHoy = casa, rumboHoy = -.6, marcasHoy = [];
  // r: región, de 0 (Colombia) a 2 (Europa); sel: destino elegido con clic, -1 si no hay; mx, my: puntero
  const pintar = (r, sel, mx, my, quieto) => {
    const ya = performance.now(), dt = Math.min(.1, (ya - ultimo) / 1000); if (ya - ultimo < 24) return;
    if (sel !== elegido) { deVista = vistaHoy; deAvion = avionHoy; t0 = 0; elegido = sel; }
    const clave = [r.toFixed(3), sel, t0, mx.toFixed(2), my.toFixed(2)].join(); if (clave === previo) return; previo = clave; ultimo = ya;
    t0 = quieto ? 1 : Math.min(1, t0 + dt / 1.7); const av = blando(t0), n = Math.min(1, Math.floor(r)), f = r - n, g = Math.round(r);
    const vista = sel < 0 ? entre(VISTAS[n], VISTAS[n + 1], f) : [...lugar(sel), ESCALA(sel)], meta = sel < 0 ? arco(ESPERA[n], ESPERA[n + 1], f) : lugar(sel);
    vistaHoy = t0 < 1 ? entre(deVista, vista, av) : vista; const antes = avionHoy; avionHoy = t0 < 1 ? arco(deAvion, meta, av) : meta;
    const [X0, Y0, escala] = vistaHoy, kx = Math.cos(Y0 * Math.PI / 180), peso = (j) => lim(1.6 - Math.abs(r - j) * 2.6); // peso: cuánto se ve cada región
    const cx = (sel < 0 ? 500 : 540) + mx * 7, cy = Hu * .54 + my * 7, P = (x, y) => [cx + (x - X0) * escala * kx, cy - (y - Y0) * escala];
    c.setTransform(u, 0, 0, u, 0, 0);
    const mar = c.createLinearGradient(0, 0, 0, Hu); mar.addColorStop(0, '#04202c'); mar.addColorStop(1, '#03141d'); c.fillStyle = mar; c.fillRect(0, 0, 1000, Hu);
    // cuadrícula: capa del fondo, se mueve más despacio
    c.strokeStyle = 'rgba(70,150,165,.17)'; c.lineWidth = 1; const pasoG = escala > 80 ? .5 : escala > 30 ? 2 : 6, Q = (x, y) => [cx + (x - X0) * escala * kx * .8, cy - (y - Y0) * escala * .8]; c.beginPath();
    for (let x = Math.floor((X0 - 900 / escala / kx) / pasoG) * pasoG; x < X0 + 900 / escala / kx; x += pasoG) { const q = Q(x, 0)[0]; c.moveTo(q, 0); c.lineTo(q, Hu); } for (let y = Math.floor((Y0 - 700 / escala) / pasoG) * pasoG; y < Y0 + 700 / escala; y += pasoG) { const q = Q(0, y)[1]; c.moveTo(0, q); c.lineTo(1000, q); } c.stroke();
    c.save(); c.translate(cx - X0 * escala * kx, cy + Y0 * escala); c.scale(escala * kx, -escala); c.lineJoin = 'round'; const L = (w, col, f) => { c.lineWidth = w / escala; c.strokeStyle = col; c.stroke(f); };
    const lejano = r > .02, claro = (o, f, l) => { if (o <= 0) return; c.globalAlpha = o; L(9, 'rgba(2,201,168,.18)', f); c.fillStyle = '#0f4a4d'; c.fill(f); L(l, '#02c9a8', f); c.globalAlpha = 1; };
    c.fillStyle = '#10323e'; if (lejano) { c.fill(mundo); L(1.2, 'rgba(100,150,160,.35)', mundo); if (r < 1.9) { c.fill(latinos); L(1.2, 'rgba(120,175,185,.5)', latinos); claro(peso(1), visitaL, 2); } if (r > 1.1) { const todo = sel === ULTIMO ? av : 0; c.fillStyle = `rgb(${mix(16, 13, todo)},${mix(50, 82, todo)},${mix(62, 82, todo)})`; c.fill(europa); L(1, 'rgba(120,175,185,.45)', europa); claro(peso(2), visita, 2); } } else { c.fill(vecinos); L(1.2, 'rgba(120,175,185,.5)', vecinos); }
    const pais = escala < 37 ? lejos : cerca; c.globalAlpha = 1; L(11, 'rgba(2,201,168,.2)', pais); c.fillStyle = '#0d3b40'; c.fill(pais); L(2, '#02c9a8', pais); c.restore();
    // montañas: capa que sobresale
    if (escala > 30) for (const [x, y, h] of picos) { const [q, r] = P(x, y); if (q < -40 || q > 1040 || r < -40 || r > Hu + 60) continue; const l = h * escala * .17, dx = (q - cx) * .02, dy = (r - cy) * .02 - l; c.fillStyle = lejano ? '#1d696a' : '#17575a'; c.beginPath(); c.moveTo(q - l * .8, r); c.lineTo(q + dx, r + dy); c.lineTo(q + l * .8, r); c.fill(); c.fillStyle = '#0f4448'; c.beginPath(); c.moveTo(q + dx, r + dy); c.lineTo(q + l * .8, r); c.lineTo(q + l * .1, r); c.fill(); }
    // anillos de distancia
    const [ax, ay] = P(...avionHoy); c.strokeStyle = 'rgba(244,250,248,.24)'; c.lineWidth = 1.5; c.setLineDash([3, 9]); for (const R of [130, 260, 390]) { c.beginPath(); c.arc(ax, ay, R, 0, 7); c.stroke(); } c.setLineDash([]);
    // rutas desde Santa Marta: punteadas hacia toda la región, sólida hacia el destino elegido
    c.lineCap = 'round'; const ruta = (j, h) => { for (let q = 0; q <= 30; q++) { const [x, y] = P(...arco(casa, lugar(j), h * q / 30)); q ? c.lineTo(x, y) : c.moveTo(x, y); } };
    c.strokeStyle = '#ff0066'; c.lineWidth = 4; c.setLineDash([.1, 13]); for (let j = 1; j < ULTIMO; j++) { const o = peso(region(j)) * (sel < 0 ? .75 : .35); if (o <= 0 || j === sel && t0 === 1) continue; c.globalAlpha = o; c.beginPath(); ruta(j, 1); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
    if (sel > 0 && sel < ULTIMO) { c.strokeStyle = '#ff2b80'; c.lineWidth = 5; c.beginPath(); ruta(sel, av); c.stroke(); }
    // destinos: levantados del mapa, se corren según la distancia al centro
    marcasHoy = [];
    DESTINOS.forEach(([nombre, x, y, col], j) => { const o = peso(region(j)); if (!col || o <= 0) return;
      const [q, w] = P(x, y), en = j === sel, alto = en ? 62 : 30, dx = (q - cx) * .07 + mx * 9, dy = -alto + (w - cy) * .05 + my * 6; if (q < -150 || q > 1150 || w < -80 || w > Hu + 120) return;
      c.globalAlpha = o; c.strokeStyle = en ? '#fff' : 'rgba(244,250,248,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(q, w); c.lineTo(q + dx, w + dy); c.stroke(); c.fillStyle = 'rgba(244,250,248,.9)'; c.beginPath(); c.ellipse(q, w, 6, 4, 0, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(q + dx, w + dy, en ? 13 : 10, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = en ? 3 : 2; c.stroke();
      const izq = [1, 2, 4, 7, 8, 11].includes(j), abajo = j === 6; c.font = `700 ${en ? 34 : 27}px Outfit, sans-serif`; c.textAlign = izq ? 'right' : 'left'; c.textBaseline = 'middle'; const lado = izq ? -1 : 1, tx = q + dx + lado * (en ? 24 : 18), ty = w + dy + (abajo ? 8 : 0); c.lineWidth = 7; c.strokeStyle = 'rgba(3,20,29,.85)'; c.strokeText(nombre, tx, ty); c.fillStyle = en || sel < 0 ? '#fff' : '#b4ccc9'; c.fillText(nombre, tx, ty); c.globalAlpha = 1;
      const l = c.measureText(nombre).width + 24; if (region(j) === g) marcasHoy.push([j, q + dx + lado * l / 2, w + dy, l / 2]);
    });
    // avión: apunta hacia donde se está moviendo
    { const [x1, y1] = P(...antes); if (Math.hypot(ax - x1, ay - y1) > .4 && Math.hypot(avionHoy[0] - antes[0], avionHoy[1] - antes[1]) > .001) rumboHoy = Math.atan2(ay - y1, ax - x1); c.save(); c.translate(ax, ay); c.rotate(rumboHoy); c.scale(1.7, 1.7); c.fillStyle = '#99ff00'; c.beginPath(); for (const [x, y] of [[17, 0], [13, -2.2], [5, -2.2], [-3, -14], [-7, -14], [-3, -2.2], [-10, -1.8], [-13, -5.5], [-15.5, -5.5], [-14, 0], [-15.5, 5.5], [-13, 5.5], [-10, 1.8], [-3, 2.2], [-7, 14], [-3, 14], [5, 2.2], [13, 2.2]]) c.lineTo(x, y); c.fill(); c.restore(); }
    // datos de vuelo
    c.textBaseline = 'alphabetic'; const som = c.createLinearGradient(0, 0, 0, 92); som.addColorStop(0, 'rgba(2,14,20,.95)'); som.addColorStop(1, 'rgba(2,14,20,0)'); c.fillStyle = som; c.fillRect(0, 0, 1000, 92);
    const dato = (x, e, v, col, al = 'left') => { c.textAlign = al; c.font = '600 19px Figtree, sans-serif'; c.fillStyle = '#8fb3b5'; c.fillText(e, x, 30); c.font = '700 29px Outfit, sans-serif'; c.fillStyle = col; c.fillText(v, x, 61); };
    if (sel < 0) { dato(28, 'Región', REGIONES[g][0], '#99ff00'); dato(300, 'Destinos', REGIONES[g][1], '#fff'); dato(972, 'Salimos de', 'Santa Marta', '#02e0bb', 'right'); }
    else if (sel === ULTIMO) dato(28, 'Destino', 'El que tú elijas', '#99ff00');
    else { dato(28, 'Destino', DESTINOS[sel][0], '#99ff00'); if (sel) { dato(400, 'Desde Santa Marta, en línea recta', km(0, sel).toLocaleString('es-CO') + ' km', '#fff'); dato(972, 'Rumbo', String(Math.round(rumbo(0, sel))).padStart(3, '0') + '°', '#02e0bb', 'right'); } else dato(400, 'Aquí empieza', 'Nuestra casa', '#fff'); }
    // brillo del vidrio
    const v = c.createLinearGradient(0, 0, 700, Hu); v.addColorStop(0, 'rgba(255,255,255,.07)'); v.addColorStop(.45, 'rgba(255,255,255,.015)'); v.addColorStop(.451, 'rgba(255,255,255,0)'); c.fillStyle = v; c.fillRect(0, 0, 1000, Hu);
    t.needsUpdate = true;
  };
  // destino que hay en un punto de la pantalla del mapa (x, y de 0 a 1), o -1
  const tocado = (x, y) => { let m = -1, d = 1; for (const [j, a, b, l] of marcasHoy) { const e = Math.max(0, Math.abs(x * 1000 - a) - l) / 26 + Math.abs(y * Hu - b) / 30; if (e < d) { d = e; m = j; } } return m; };
  return { textura: t, pintar, tocado };
}

/* ---------- Pantallas de los lados ---------- */
function horizonte() {
  const [c, t] = lienzo(512, 512); c.fillStyle = '#02080c'; c.fillRect(0, 0, 512, 512);
  c.save(); c.beginPath(); c.roundRect(118, 80, 270, 320, 36); c.clip(); c.fillStyle = '#1f86c9'; c.fillRect(0, 0, 512, 246); c.fillStyle = '#7a4a22'; c.fillRect(0, 246, 512, 300); c.fillStyle = '#fff'; c.fillRect(0, 244, 512, 4);
  c.strokeStyle = '#fff'; c.lineWidth = 3; for (const [y, w] of [[206, 26], [166, 60], [126, 26], [286, 26], [326, 60]]) { c.beginPath(); c.moveTo(253 - w, y); c.lineTo(253 + w, y); c.stroke(); } c.restore();
  c.fillStyle = '#ffcc00'; c.fillRect(160, 242, 60, 9); c.fillRect(286, 242, 60, 9); c.fillRect(247, 240, 12, 12);
  c.font = '600 22px Figtree, sans-serif'; c.textBaseline = 'middle'; for (const [x, al, a, p] of [[26, 'left', 420, 10], [404, 'left', 340, 5]]) { c.fillStyle = '#13222b'; c.fillRect(x - 8, 80, 88, 320); c.fillStyle = '#dbe7ea'; for (let i = -3; i <= 3; i++) c.fillText(a - i * p, x + 6, 240 + i * 46); c.fillStyle = '#000'; c.fillRect(x - 6, 222, 86, 36); c.strokeStyle = '#ffcc00'; c.lineWidth = 2; c.strokeRect(x - 6, 222, 86, 36); c.fillStyle = '#99ff00'; c.fillText(a, x + 6, 241); }
  c.strokeStyle = '#dbe7ea'; c.lineWidth = 3; c.beginPath(); c.arc(253, 560, 128, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); for (let i = 0; i < 13; i++) { const a = Math.PI * (1.15 + i * .7 / 12); c.beginPath(); c.moveTo(253 + Math.cos(a) * 128, 560 + Math.sin(a) * 128); c.lineTo(253 + Math.cos(a) * (i % 2 ? 118 : 110), 560 + Math.sin(a) * (i % 2 ? 118 : 110)); c.stroke(); }
  t.needsUpdate = true; return t;
}
function motores() {
  const [c, t] = lienzo(512, 512); c.fillStyle = '#02080c'; c.fillRect(0, 0, 512, 512); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [x, y, v, r] of [[150, 130, 84.6, 82], [362, 130, 84.5, 82], [150, 320, 612, 62], [362, 320, 610, 62]]) { c.strokeStyle = '#e8f0f2'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r, Math.PI * .85, Math.PI * 2.1); c.stroke(); c.strokeStyle = '#ff3b3b'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, r, Math.PI * 1.98, Math.PI * 2.1); c.stroke(); const a = Math.PI * 1.8; c.strokeStyle = '#99ff00'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); c.font = '700 30px Figtree, sans-serif'; c.fillStyle = '#99ff00'; c.fillText(v, x, y + 34); }
  c.font = '600 21px Figtree, sans-serif'; c.fillStyle = '#7bd0ff'; c.fillText('N1 %', 256, 110); c.fillText('EGT °C', 256, 306); c.textAlign = 'left'; c.fillStyle = '#99ff00'; ['Cinturones', 'Buen clima', 'Todo listo'].forEach((s, i) => c.fillText(s, 60 + i * 145, 450)); t.needsUpdate = true; return t;
}

export function crearCabina(texMapa, movil) {
  const g = new T.Group(), mat = (color, roughness = .7, metalness = .1, o = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const panel = mat(0x46535b, .62, .15), negro = mat(0x11171b, .55, .2), forro = mat(0x59656c, .85, .02, { side: T.DoubleSide }), aro = mat(0x1d252a, .38, .45), tecla = mat(0x2d383f, .5, .2), claro = mat(0xaab4b9, .4, .5);
  const add = (geo, m, p, r, padre = g) => { const o = new T.Mesh(geo, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); padre.add(o); return o; };
  const red = (w, h, r) => { const f = new T.Shape(), x = -w / 2, y = -h / 2; f.moveTo(x + r, y); f.lineTo(x + w - r, y); f.quadraticCurveTo(x + w, y, x + w, y + r); f.lineTo(x + w, y + h - r); f.quadraticCurveTo(x + w, y + h, x + w - r, y + h); f.lineTo(x + r, y + h); f.quadraticCurveTo(x, y + h, x, y + h - r); f.lineTo(x, y + r); f.quadraticCurveTo(x, y, x + r, y); return f; };
  const bloque = (w, h, d, r, m, p, rot, padre) => { const e = new T.ExtrudeGeometry(red(w, h, r), { depth: d, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 8 }); return add(e, m, p, rot, padre); };
  // las piezas del tablero se arman mirando hacia el piloto (-x): ancho en z
  const T0 = new T.Group(); T0.rotation.y = -Math.PI / 2; g.add(T0); // en T0: +x = derecha del piloto, +z = hacia el piloto
  bloque(4.3, 1.04, .1, .06, panel, [0, -.02, -.16], null, T0);
  bloque(4, 1.3, .06, .04, negro, [0, -1.15, -.3], [.12, 0, 0], T0); bloque(4.2, .06, 4.4, .02, negro, [0, -1.72, -.4], null, T0);
  const pantalla = (w, h, tx, x, y) => { bloque(w + .075, h + .075, .035, .035, aro, [x, y, -.055], null, T0); const o = add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tx, toneMapped: false }), [x, y, -.005], null, T0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(new T.BoxGeometry(.012, .045, .012), tecla, [x + s * (w / 2 + .024), y + (i - 2.5) * h / 7, -.004], null, T0); return o; };
  pantalla(ANCHO, ALTO, texMapa, 0, 0); const th = horizonte(), tm = motores(); pantalla(.6, .6, th, -1.02, .08); pantalla(.6, .6, tm, 1.02, .08);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const k = add(new T.CylinderGeometry(.022, .026, .035, 20), i % 2 ? claro : tecla, [s * 1.02 + (i - 2) * .11, -.36, -.03], [Math.PI / 2, 0, 0], T0); }
  // visera y panel de piloto automático
  bloque(3.5, .1, .62, .045, negro, [0, .56, -.42], [.06, 0, 0], T0); bloque(1.5, .13, .1, .03, panel, [0, .64, .02], [-.12, 0, 0], T0);
  { const [c, t] = lienzo(1024, 80); c.fillStyle = '#0a0f12'; c.fillRect(0, 0, 1024, 80); c.font = '700 46px Figtree, sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#ffb547'; ['420', '196', '34000', '0'].forEach((s, i) => { c.fillStyle = '#000'; c.fillRect(40 + i * 255, 10, 170, 60); c.fillStyle = '#ffb547'; c.fillText(s, 62 + i * 255, 43); }); t.needsUpdate = true; const o = add(new T.PlaneGeometry(1.36, .06), new T.MeshBasicMaterial({ map: t }), [0, .665, .134], [-.12, 0, 0], T0); for (let i = 0; i < 4; i++) add(new T.CylinderGeometry(.02, .024, .04, 20), claro, [-.5 + i * .34, .612, .145], [Math.PI / 2 - .12, 0, 0], T0); }
  // pedestal con palancas
  bloque(.66, .7, .9, .05, panel, [0, -.98, .0], [-.0, 0, 0], T0); for (const s of [-.07, .07]) { add(new T.BoxGeometry(.05, .3, .03), claro, [s, -.52, .42], [-.5, 0, 0], T0); add(new T.CapsuleGeometry(.032, .07, 6, 14), negro, [s, -.39, .35], [0, 0, Math.PI / 2], T0); } for (let i = 0; i < 24; i++) add(new T.BoxGeometry(.05, .014, .035), i % 7 ? tecla : new T.MeshBasicMaterial({ color: 0x02c9a8 }), [-.25 + (i % 6) * .1, -.612, .58 + (i / 6 | 0) * .07], null, T0);
  // parabrisas: parales entre el tablero y el techo
  const abajo = [], arriba = []; for (const a of [-86, -44, 0, 44, 86]) { const r = a * Math.PI / 180; abajo.push(new T.Vector3(Math.sin(r) * 1.78, .66, -.5 - Math.cos(r) * .55 + .35)); arriba.push(new T.Vector3(Math.sin(r) * 1.36, 1.5, .28 - Math.cos(r) * .5 + .1)); }
  const barra = (a, b, r1, m = forro) => { const v = new T.Vector3().subVectors(b, a), o = add(new T.CylinderGeometry(r1, r1 * 1.2, v.length(), 12), m, null, null, T0); o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); o.scale.z = .7; };
  for (let i = 0; i < 5; i++) { barra(abajo[i], arriba[i], i === 2 ? .035 : .05); if (i < 4) { barra(abajo[i], abajo[i + 1], .045, negro); barra(arriba[i], arriba[i + 1], .055); } }
  // paredes y techo
  const cara = (...p) => { const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); f.setIndex(p.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]); f.computeVertexNormals(); add(f, forro, null, null, T0); };
  const V = (v) => [v.x, v.y, v.z]; for (const s of [0, 4]) { const l = s ? 1 : -1, a = V(abajo[s]), b = V(arriba[s]); cara(a, [l * 2, .5, 3.6], [l * 2, -1.6, 3.6], [l * 1.9, -1.6, -.3]); cara(a, [l * 2, .5, 3.6], [l * 1.5, 1.72, 3.6], b); }
  cara(V(arriba[0]), V(arriba[4]), [1.5, 1.72, 3.6], [-1.5, 1.72, 3.6]); for (let i = 0; i < 4; i++) cara(V(arriba[i]), V(arriba[i + 1]), [0, 1.56, .5]);
  // panel del techo
  bloque(.95, 1.5, .05, .04, panel, [0, 1.52, 1.35], [Math.PI / 2 + .1, 0, 0], T0); { const n = 84, b = new T.InstancedMesh(new T.BoxGeometry(.06, .02, .045), new T.MeshStandardMaterial({ roughness: .5 }), n), o = new T.Object3D(), col = new T.Color(); for (let i = 0; i < n; i++) { o.position.set(-.39 + (i % 7) * .13, 1.455 - ((i / 7) | 0) * .0115, .72 + ((i / 7) | 0) * .115); o.updateMatrix(); b.setMatrixAt(i, o.matrix); b.setColorAt(i, col.set([0x222c32, 0x222c32, 0x222c32, 0x02c9a8, 0x222c32, 0xffb547][(i * 7 + (i / 5 | 0)) % 6])); } T0.add(b); }
  // sillas
  const sillas = new T.Group(); T0.add(sillas); const cuero = mat(0x4a565d, .75, 0), lana = mat(0xa9b2b5, 1, 0); for (const s of [-1, 1]) { bloque(.5, .78, .12, .1, cuero, [s * .92, -.45, 1.42], [-.12, 0, 0], sillas); bloque(.4, .62, .05, .08, lana, [s * .92, -.45, 1.37], [-.12, 0, 0], sillas); bloque(.3, .2, .09, .07, cuero, [s * .92, .12, 1.36], [-.12, 0, 0], sillas); }
  const luz = new T.PointLight(0xbfe9ff, 1.5, 5, 1.6); luz.position.set(-.9, .3, 0); const luz2 = new T.PointLight(0xffe2bd, 5, 9, 1.3); luz2.position.set(-2.6, 1.35, 0);
  return { grupo: g, sillas, luces: [luz, luz2] };
}
