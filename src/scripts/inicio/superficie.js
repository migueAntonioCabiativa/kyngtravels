// Acabado de las superficies del avión: remaches, ondulación de la lámina, mugre fina y sombra de contacto.
import * as T from 'three';
import horneado from './sombras-datos.js';

const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const BALDOSA = [1.12, .991]; // metros que cubre la textura de detalle
export function ruidoSuave(n, semilla, desde = 4, caida = .55) { // se repite sin costuras; 0 a 1
  let s = semilla, amp = 1, tot = 0; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, f = new Float32Array(n * n);
  for (let c = desde; c <= n / 2; c *= 2) {
    const g = Float32Array.from({ length: c * c }, az), q = c / n;
    for (let y = 0; y < n; y++) { const v = y * q, y0 = v | 0, b = v - y0, sb = b * b * (3 - 2 * b), y1 = (y0 + 1) % c; for (let x = 0; x < n; x++) { const u = x * q, x0 = u | 0, a = u - x0, sa = a * a * (3 - 2 * a), x1 = (x0 + 1) % c, p = g[y0 * c + x0], r = g[y1 * c + x0]; f[y * n + x] += amp * ((p + (g[y0 * c + x1] - p) * sa) * (1 - sb) + (r + (g[y1 * c + x1] - r) * sa) * sb); } }
    tot += amp; amp *= caida;
  }
  for (let i = 0; i < f.length; i++) f[i] /= tot; return f;
}
const dato = (d, n) => { const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };

/* rojo y verde: pendiente; azul: limpieza (1 = limpio); alfa: aspereza */
function detalle(n) {
  const h = new Float32Array(n * n), sucio = new Float32Array(n * n), en = (x, y) => ((y % n + n) % n) * n + (x % n + n) % n, k = n / 1024, r1 = ruidoSuave(n, 41, 8, .72), r2 = ruidoSuave(n, 77, 2);
  // la lámina se hunde un poco entre marcos y larguerillos
  const filas = [.333, .5, .667];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, m = Math.abs(Math.sin(u * Math.PI * 2)), l = Math.min(...filas.map((q) => Math.abs(v - q))); h[y * n + x] = -5.5 * Math.pow(m, .7) * lim(l / .07 + .25) * k + (r1[y * n + x] - .5) * .55 * k + (r2[y * n + x] - .5) * 5 * k; }
  const remache = (cx, cy) => { const R = 3.4 * k, m = Math.ceil(7 * k); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j) / R; if (d < 1) h[en(cx + i, cy + j)] += .5 * k * (1 - d * d); else if (d < 1.55) { h[en(cx + i, cy + j)] -= .55 * k * Math.sin((d - 1) / .55 * Math.PI); sucio[en(cx + i, cy + j)] = Math.max(sucio[en(cx + i, cy + j)], .5); } }
    for (let i = 0; i < 26 * k; i++) for (let j = -2; j <= 2; j++) { const q = en(cx - i - (4 * k | 0), cy + j); sucio[q] = Math.max(sucio[q], .17 * (1 - i / 26 / k) * (1 - Math.abs(j) / 3)); } };
  for (const u of [0, .5]) for (let j = 0; j < 28; j++) for (const l of [-9, 9]) remache(Math.round(u * n + l * k), Math.round((j + .5) * n / 28));
  for (const v of filas) for (let i = 0; i < 32; i++) remache(Math.round((i + .5) * n / 32), Math.round(v * n));
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, q = i * 4; d[q] = lim(.5 + (h[en(x + 1, y)] - h[en(x - 1, y)]) * .9) * 255; d[q + 1] = lim(.5 + (h[en(x, y + 1)] - h[en(x, y - 1)]) * .9) * 255; d[q + 2] = lim(1 - sucio[i] - (r1[i] - .45) * .16) * 255; d[q + 3] = lim(.5 + (r1[i] - .5) * 1.5 + sucio[i] * .5) * 255; }
  return dato(d, n);
}
function manchas(n) { const a = ruidoSuave(n, 19, 4, .62), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = lim((a[i] - .28) / .46) * 255; d[i * 4 + 3] = 255; } return dato(d, n); }

/* Devuelve una función que le agrega el acabado a un material. fuerza: relieve; mugre: cuánto se ensucia */
export function acabado(fino) {
  const U = { tDet: { value: detalle(fino ? 1024 : 512) }, tMan: { value: manchas(256) } };
  return (m, { fuerza = 1, mugre = 1, det = true } = {}) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { fuerzaD: { value: fuerza }, mugreD: { value: mugre } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float oculto;varying float vOc;${det ? 'attribute vec2 det;varying vec2 vDet;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvOc=oculto;${det ? 'vDet=det;' : ''}`);
      const pon = (a, b) => { if (!s.fragmentShader.includes(a)) console.warn('acabado: falta', a); s.fragmentShader = s.fragmentShader.replace(a, a + '\n' + b); };
      pon('#include <common>', `varying float vOc;${det ? 'varying vec2 vDet;uniform sampler2D tDet,tMan;uniform float fuerzaD,mugreD;' : ''}`);
      if (det) {
        pon('#include <map_fragment>', `vec4 dD=texture2D(tDet,vDet);float mD=texture2D(tMan,vDet*vec2(.045,.13)).r*.6+texture2D(tMan,vDet*vec2(.21,.33)+.3).r*.4;
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.62,.6,.57),vec3(1.),dD.b),mugreD)*mix(1.,.86+.17*mD,mugreD);diffuseColor.rgb*=1.-vOc*.25;`);
        pon('#include <roughnessmap_fragment>', 'roughnessFactor=clamp(roughnessFactor+(dD.a-.5)*.3+(.5-mD)*.24,.04,1.);');
        pon('#include <normal_fragment_maps>', `{vec3 e0=dFdx(-vViewPosition),e1=dFdy(-vViewPosition);vec2 s0=dFdx(vDet),s1=dFdy(vDet);vec3 a1=cross(e1,normal),a0=cross(normal,e0);vec3 tD=a1*s0.x+a0*s1.x,bD=a1*s0.y+a0*s1.y;float q=max(dot(tD,tD),dot(bD,bD));float k=q==0.?0.:inversesqrt(q);vec2 g=(dD.rg-.502)*fuerzaD;normal=normalize(normal-(tD*g.x+bD*g.y)*k);}`);
        pon('#include <clearcoat_normal_fragment_maps>', '#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(mix(clearcoatNormal,normal,.75));\n#endif');
      }
      pon('#include <aomap_fragment>', `{float o=1.-vOc,oe=clamp(pow(o,1.4)*1.1,0.,1.);reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=oe;reflectedLight.directDiffuse*=mix(.62,1.,o);
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect*=oe;
        #endif
      }`);
    };
    m.customProgramCacheKey = () => 'acabado' + det;
    return m;
  };
}
/* Sombra de contacto calculada antes (sombras.mjs): un valor por vértice, en el orden en que se crean las piezas */
export function ponerSombras(piezas) {
  let i = 0; const b = horneado ? Uint8Array.from(atob(horneado), (c) => c.charCodeAt(0)) : null; const total = piezas.reduce((n, o) => n + o.geometry.attributes.position.count, 0);
  if (!b || b.length !== total) { console.warn('Faltan las sombras del avión: corre sombras.mjs', b?.length, total); return; }
  for (const o of piezas) { const n = o.geometry.attributes.position.count; o.geometry.setAttribute('oculto', new T.BufferAttribute(b.slice(i, i + n), 1, true)); i += n; }
}
