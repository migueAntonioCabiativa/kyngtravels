// El recorrido de la página: el avión, el cielo y las nubes, movidos por el scroll.
import * as T from 'three';
import { crearAvion, VENTANA, VENTANA_Y, R } from './avion.js';
import { crearCabina, crearMapa } from './cabina.js';

const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10), G = Math.PI / 180;

/* p = pantallas recorridas. c: cámara; m: a dónde mira; e: lugar del avión en la pantalla (computador);
   k: cuánto se aleja en celular; a: posición del avión; s: vaivén; r: inclinación lateral */
// l: hasta el siguiente paso se mueve parejo (la parada). dentro: en la cabina
export const DENTRO = [8.3, 12.75], REGION = [9.3, 10.6, 11.9]; // pantallas en que se está en la cabina, y parada de cada región del mapa
const CAB = [17.3, .55, 0]; // lugar de la pantalla del mapa dentro del avión
const PASOS = (vx, vz) => [
  { p: 0, c: [50, 9, 70], m: [0, .5, 0], e: [.715, .54], ec: [.5, .34], k: 1.75, s: 1, r: -6, l: 1 },
  { p: .6, c: [56, 5, 60], m: [0, .5, 0], e: [.715, .54], ec: [.5, .34], k: 1.75, s: 1, r: -2 },
  { p: 1.5, c: [-29, 4.5, 16.5], m: [-15.6, 3.9, 0], e: [.32, .5], ec: [.5, .27], k: 1.2, s: .25, r: 0, l: 1 },
  { p: 2.4, c: [-24, 6.5, 21], m: [-15.6, 3.7, 0], e: [.32, .5], ec: [.5, .27], k: 1.2, s: .25, r: 0 },
  { p: 3.4, c: [-24, 19, 38], m: [-2, -.5, 6.5], e: [.3, .5], ec: [.5, .27], k: 1.55, s: .6, r: 9, l: 1 },
  { p: 4.3, c: [-17, 22, 41], m: [-2, -.5, 6.5], e: [.3, .5], ec: [.5, .27], k: 1.55, s: .6, r: 5 },
  { p: 5.2, c: [vx - .1, .56, R + 1.75], m: [vx, VENTANA_Y, R], e: [.7, .5], ec: [.5, .27], k: 1.15, s: 0, r: 0, l: 1 },
  { p: 5.75, c: [vx + .2, .5, R + 1.6], m: [vx, VENTANA_Y, R], e: [.7, .5], ec: [.5, .27], k: 1.15, s: 0, r: 0 },
  { p: 6.15, c: [vz - .1, .56, R + 1.75], m: [vz, VENTANA_Y, R], e: [.7, .5], ec: [.5, .27], k: 1.15, s: 0, r: 0, l: 1 },
  { p: 6.7, c: [vz + .2, .5, R + 1.6], m: [vz, VENTANA_Y, R], e: [.7, .5], ec: [.5, .27], k: 1.15, s: 0, r: 0 },
  { p: 7.5, c: [32, 3.6, 13], m: [15.5, .5, 0], e: [.5, .5], ec: [.5, .4], k: 1.3, s: .15, r: 0 },
  { p: 8.3, c: [20.2, 1.75, .95], m: [17.2, .85, .38], e: [.5, .5], ec: [.5, .5], k: 1, s: 0, r: 0 },
  { p: 8.3, c: [CAB[0] - 4.5, CAB[1] + .8, .12], m: [CAB[0], CAB[1] + .38, 0], e: [.5, .5], ec: [.5, .42], k: 1.2, s: 0, r: 0, l: 1 },
  { p: 8.7, c: [CAB[0] - 4.1, CAB[1] + .7, .05], m: [CAB[0], CAB[1] + .32, 0], e: [.5, .5], ec: [.5, .42], k: 1.2, s: 0, r: 0 },
  { p: 9.15, c: [CAB[0] - 2.75, CAB[1] + .02, 0], m: [CAB[0], CAB[1] - .01, 0], e: [.69, .53], ec: [.5, .34], k: 1.78, s: 0, r: 0, l: 1 },
  { p: 12.15, c: [CAB[0] - 2.65, CAB[1] + .05, 0], m: [CAB[0], CAB[1] - .01, 0], e: [.69, .53], ec: [.5, .34], k: 1.85, s: 0, r: 0 },
  { p: 12.75, c: [CAB[0] - 4.2, CAB[1] + .75, 0], m: [CAB[0], CAB[1] + .45, 0], e: [.5, .5], ec: [.5, .42], k: 1.35, s: 0, r: 0 },
  { p: 12.75, c: [27, 1, 24], m: [6, -1, 5], e: [.6, .5], ec: [.5, .3], k: 1.3, s: .15, r: 0 },
  { p: 13.5, c: [15.5, -1.2, 13.5], m: [4, -2.1, 5.9], e: [.7, .48], ec: [.5, .25], k: 1.2, s: .15, r: 0, l: 1 },
  { p: 15, c: [12.4, -2.6, 10.2], m: [4, -2.3, 5.9], e: [.7, .48], ec: [.5, .25], k: 1.2, s: .15, r: 0 },
  { p: 15.55, c: [-14, 6, 40], m: [-3, 1, 2], e: [.5, .42], ec: [.5, .32], k: 1.25, s: .4, r: -5 },
  { p: 16.1, c: [-52, 5, 9], m: [0, 4, 0], e: [.5, .3], ec: [.5, .3], k: 1.5, s: 1, r: 4, l: 1 },
  { p: 16.7, c: [-52, 3, 6], m: [40, 14, 0], e: [.5, .3], ec: [.5, .3], k: 1.5, s: 1, r: -5, a: [52, 14, 0] },
];
/* cielo: alto, medio, horizonte, nube con luz, nube con sombra, color del sol, fuerza, dirección del resplandor */
const CIELO = [
  [0, 0x0a1f2b, 0x14566a, 0xffa27d, 0xffd2bd, 0x7d6f80, 0xffd9b8, 2.6, [-.75, .04, -.8]],
  [1.6, 0x0b5077, 0x2f8fb3, 0xbfe6ee, 0xffffff, 0x86b4c8, 0xfff4e2, 2.9, [-.75, .3, -.8]],
  [8.3, 0x0b5077, 0x2f8fb3, 0xc9eaf0, 0xffffff, 0x86b4c8, 0xfff4e2, 2.9, [-.4, .3, -1]],
  [13.3, 0x0f4a68, 0x3f8ea6, 0xffd9a8, 0xffeeda, 0x7ba0b0, 0xffe6bf, 2.9, [-1, .12, -.5]],
  [15.3, 0x142f4a, 0x7a5f7d, 0xff9a62, 0xffc09a, 0x5a4d6b, 0xffc791, 3, [.8, .05, -1]],
  [16.7, 0x0a1f2b, 0x2b3a56, 0xff6a6f, 0xd98a94, 0x22344a, 0xffa58c, 2.2, [1, .03, -.1]],
].map(([p, ...x]) => [p, ...x.map((v, i) => i === 7 ? new T.Vector3(...v).normalize() : i === 6 ? v : new T.Color(v))]);

// ruido suave que se repite, para nubes
function ruido(n, semilla) {
  let s = semilla; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, f = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let c = 4; c <= n / 4; c *= 2) {
    const g = Float32Array.from({ length: c * c }, az), q = c / n;
    for (let y = 0; y < n; y++) { const v = y * q, y0 = v | 0, b = v - y0, sb = b * b * (3 - 2 * b), y1 = (y0 + 1) % c; for (let x = 0; x < n; x++) { const u = x * q, x0 = u | 0, a = u - x0, sa = a * a * (3 - 2 * a), x1 = (x0 + 1) % c; f[y * n + x] += amp * mix(mix(g[y0 * c + x0], g[y0 * c + x1], sa), mix(g[y1 * c + x0], g[y1 * c + x1], sa), sb); } }
    tot += amp; amp *= .52;
  }
  for (let i = 0; i < f.length; i++) f[i] /= tot; return f;
}
function texNube(n, semilla) { // rojo: luz; alfa: densidad
  const r = ruido(n, semilla), d = new Uint8Array(n * n * 4); let s = semilla * 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const bolas = Array.from({ length: 11 }, () => { const x = az() * 1.24 - .62; return [x, -.12 + az() * .34 * (1 - Math.abs(x)), .16 + .24 * (1 - Math.abs(x)) * (.6 + az() * .5)]; });
  const dens = (x, y) => { let m = 0; for (const [a, b, c] of bolas) m = Math.max(m, 1 - Math.hypot(x - a, (y - b) * 1.25) / c); return m; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * 2 - 1, Y = 1 - y / n * 2, i = y * n + x, q = r[i] - .5, a = lim((dens(X, Y) + q * 1.5) * 2.4) * lim((Y + .42) * 5) * lim((1 - Math.max(Math.abs(X), Math.abs(Y))) * 8), l = lim(.52 + Y * 1.1 + q * 1.3 + (dens(X - .06, Y + .1) - dens(X + .06, Y - .1)) * -.5); d[i * 4] = l * 255; d[i * 4 + 3] = a * a * (3 - 2 * a) * 255; }
  const t = new T.DataTexture(d, n, n); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.flipY = true; t.needsUpdate = true; return t;
}

// estelas de condensación detrás de los motores
function estelas(nave) { const grupo = new T.Group(); nave.add(grupo);
  const [w, h] = [512, 32], n = ruido(256, 23), d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.abs(y / h * 2 - 1), k = x / w, a = lim((1 - v) * 1.7 - .5 + (n[(y * 3 % 256) * 256 + (x * 2 % 256)] - .5) * 2.2 * k) * lim((k - .05) * 9) * (1 - k) ** 1.4, i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 150; }
  const t = new T.DataTexture(d, w, h); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; const m = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false });
  for (const s of [-1, 1]) for (const g of [0, Math.PI / 2]) { const f = new T.PlaneGeometry(150, 1, 40, 1), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const k = .5 - p.getX(i) / 150; p.setX(i, -4 - k * 150); p.setY(i, p.getY(i) * (.7 + k * 5)); f.attributes.uv.setX(i, k); } const e = new T.Mesh(f, m); e.rotation.x = g; e.position.set(0, -2.5, s * 5.95); grupo.add(e); }
  return grupo;
}

export function crear(canvas, marcas, { quieto = false } = {}) {
  const movil = Math.min(innerWidth, innerHeight) < 600;
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.75 : 2)); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .94; r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = T.PCFShadowMap;
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(30, 1, .2, 2400);

  /* Cielo */
  const uc = { alto: { value: new T.Color() }, medio: { value: new T.Color() }, hor: { value: new T.Color() }, sol: { value: new T.Vector3() }, csol: { value: new T.Color() } };
  const domo = new T.Mesh(new T.SphereGeometry(1500, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: uc,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 alto,medio,hor,sol,csol;varying vec3 d;void main(){vec3 n=normalize(d);float y=max(n.y,0.),g=max(dot(n,sol),0.);
      vec3 c=mix(hor,medio,smoothstep(0.,.2,y));c=mix(c,alto,smoothstep(.12,.62,y));c=mix(c,csol,min(1.,pow(g,12.)*.4+pow(g,200.)*.6));c=mix(c,vec3(1.,.97,.9),min(1.,pow(g,1800.)*1.6));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` })); domo.renderOrder = -10; escena.add(domo);

  /* Reflejos: la pintura refleja el mismo cielo que se ve, y se actualiza al cambiar la hora */
  const ur = { alto: uc.alto, medio: uc.medio, hor: uc.hor, luz: { value: new T.Color() }, sol: { value: new T.Vector3(.4, .75, .6).normalize() }, csol: uc.csol }, cieloR = new T.Scene(), pm = new T.PMREMGenerator(r);
  cieloR.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), new T.ShaderMaterial({ side: T.BackSide, uniforms: ur, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 alto,medio,hor,luz,sol,csol;varying vec3 d;float azar(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 n=normalize(d);vec3 c=n.y>0.?mix(mix(hor,medio,smoothstep(0.,.3,n.y)),alto,smoothstep(.25,.95,n.y))*1.15+.05:mix(hor,luz*.62,smoothstep(0.,.35,-n.y));{vec2 q=n.y>0.?n.xz/(n.y+.22)*1.5:n.xz/(.25-n.y)*2.4;float f=0.,a=.55;for(int i=0;i<5;i++){vec2 e=floor(q),w=fract(q);w=w*w*(3.-2.*w);f+=a*mix(mix(azar(e),azar(e+vec2(1.,0.)),w.x),mix(azar(e+vec2(0.,1.)),azar(e+1.),w.x),w.y);q=q*2.1+3.7;a*=.5;}
      float m=smoothstep(.44,.72,f);c=n.y>0.?mix(c*.8,luz*1.25,m*.8*smoothstep(.02,.2,n.y)):mix(medio*.4,luz*.8,m);c*=mix(1.,.5,smoothstep(.1,.0,abs(n.y+.05)));}
      float g=max(dot(n,sol),0.);c+=csol*(pow(g,24.)*1.1+pow(g,400.)*22.);gl_FragColor=vec4(c,1.);}` })));
  const dif = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
  // un juego de reflejos por cada color de cielo; se preparan antes de empezar (listo) para no crear nada durante el scroll
  const reflejos = []; const reflejar = (nuevo) => { const h = uc.hor.value, m = uc.medio.value; let mejor = null, d = 9; for (const x of reflejos) { const e = dif(x.h, h) + dif(x.m, m); if (e < d) { d = e; mejor = x; } }
    if (!mejor || (nuevo && d > .09)) { mejor = { h: h.clone(), m: m.clone(), t: pm.fromScene(cieloR, .004).texture }; reflejos.push(mejor); } escena.environment = mejor.t; };
  const sol = new T.DirectionalLight(0xffffff, 3); sol.position.set(22, 42, 34); sol.castShadow = true; sol.shadow.mapSize.setScalar(movil ? 1024 : 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .14; sol.shadow.radius = 2.5;
  Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 110 });
  const contra = new T.DirectionalLight(0xffffff, 1.2); escena.add(sol, sol.target, contra, contra.target);

  /* Mar de nubes */
  const baldosa = (() => { const n = 256, f = ruido(n, 91), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = lim((f[i] - .22) / .56) * 255; d[i * 4 + 3] = 255; } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; })();
  const um = { t: { value: baldosa }, x: { value: 0 }, luz: { value: new T.Color() }, som: { value: new T.Color() }, hor: uc.hor, mar: uc.medio, ojo: { value: new T.Vector3() } };
  const mar = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: um, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D t;uniform float x;uniform vec3 luz,som,hor,mar,ojo;varying vec3 w;
      float h(vec2 p){return texture2D(t,p*.0021).r*.62+texture2D(t,p*.0083+.37).r*.38;}
      void main(){vec2 p=w.xz+vec2(x,0.);float a=h(p),b=h(p+vec2(9.,9.));float m=smoothstep(.36,.6,a);vec3 c=mix(som,luz,clamp(.45+(a-b)*4.+(a-.5)*1.1,0.,1.));c=mix(mar*.72,c,m);
      float d=length(w.xz-ojo.xz);c=mix(c,hor,smoothstep(120.,900.,d)*.8);gl_FragColor=vec4(c,1.-smoothstep(250.,1150.,d));
      #include <colorspace_fragment>
      }` })); mar.rotation.x = -Math.PI / 2; mar.position.y = -46; mar.renderOrder = -9; escena.add(mar);

  /* Nubes sueltas en capas: cada una pasa a su velocidad */
  const tex = [3, 17, 29, 58].map((s) => texNube(movil ? 128 : 256, s)); let semilla = 11; const az = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const nubes = Array.from({ length: movil ? 34 : 52 }, (_, i) => {
    const frente = i % 9 === 0, z = frente ? 22 + az() * 14 : -35 - az() ** 1.5 * 230, w = frente ? 15 + az() * 12 : 28 + az() * 46;
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex[i % 4] }, luz: um.luz, som: um.som, o: { value: 1 }, hor: uc.hor, f: { value: lim((-z - 40) / 330) * .75 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D t;uniform vec3 luz,som,hor;uniform float o,f;varying vec2 u;void main(){vec4 q=texture2D(t,u);gl_FragColor=vec4(mix(mix(som,luz,q.r),hor,f),q.a*o);
      #include <colorspace_fragment>
      }` });
    const e = new T.Mesh(new T.PlaneGeometry(w, w * .62), m); e.userData = { x: az() * 420 - 210, frente, ancho: 420 }; e.position.set(0, frente ? (az() < .5 ? -13 - az() * 5 : 13 + az() * 6) : -26 + az() * (z < -120 ? 62 : 44), z); escena.add(e); return e;
  });

  const avion = crearAvion(marcas, !movil); const nave = new T.Group(); nave.add(avion); escena.add(nave);
  const mapaN = crearMapa(movil), cabina = crearCabina(mapaN.textura, movil); cabina.grupo.position.set(...CAB); escena.add(cabina.grupo); for (const [i, l] of cabina.luces.entries()) { l.position.add(cabina.grupo.position); l.intensity = 0; escena.add(l); }
  document.fonts?.load?.('700 30px Outfit').then(() => mapaN.pintar(.0001, -1, 0, 0, true));
  const estela = estelas(nave);
  const [santa, cartagena] = avion.userData.miradores, pasos = PASOS(VENTANA.santa, VENTANA.cartagena);

  let W = 1, H = 1, alto = false;
  const medir = (w, h) => { W = w; H = h; alto = w / h < .95; r.setSize(w, h, false); camara.aspect = w / h; };
  /* Ritmo: nunca hay más de dos cuadros en espera en la tarjeta de video (si no, se acumulan y la página se traba).
     Si va lenta, baja la resolución mientras hay movimiento y vuelve a la nitidez completa al parar. */
  const gl = r.getContext(), PR = r.getPixelRatio(), NIVELES = [1, .8, .66, .55]; const vallas = []; let esperas = 0, nivel = 0, suma = 0, cuadros = 0, actual = 1, calma = 0, par = 0;
  const nitidez = (x) => { if (x === actual) return; actual = x; r.setPixelRatio(PR * x); };
  const libre = (dt, vel) => {
    calma = Math.abs(vel) > .02 ? 0 : calma + dt;
    while (vallas.length && gl.clientWaitSync(vallas[0], 0, 0) !== gl.TIMEOUT_EXPIRED) gl.deleteSync(vallas.shift());
    if (vallas.length > 1) { if (esperas++ < 40) return false; gl.deleteSync(vallas.shift()); }
    if (calma < .1) { suma += esperas; if (++cuadros === 14) { if (suma / cuadros > .85 && nivel < NIVELES.length - 1 && W * H * (PR * NIVELES[nivel + 1]) ** 2 > 4.5e5) nivel++; suma = cuadros = 0; } }
    esperas = 0; nitidez(calma > .35 ? 1 : NIVELES[nivel]); return true;
  };
  const v3 = () => new T.Vector3(), C = v3(), M = v3(), A = v3(), der = v3(), tmp = v3(), e = [0, 0]; let avance = 0, giroMano = 0;
  const PUNTOS = [[VENTANA.santa, .5, R], [-3.6, .3, 13.5], [5.2, -2.4, 6.6], [-16, 5, .3], [17.4, 1, 1]].map((p) => new T.Vector3(...p));

  // p: pantallas recorridas; t: segundos; dt; px, py: puntero (-1 a 1); llega: 0 a 1, entrada del avión; mano: giro al arrastrar
  const pintar = ({ prepara, p, t, dt, px, py, llega, mano, vel, destino = -1 }) => {
    let i = 0; while (i < pasos.length - 2 && p >= pasos[i + 1].p) i++; const a = pasos[i], b = pasos[i + 1], u = lim((p - a.p) / (b.p - a.p || 1)), q = a.l ? u : suave(u), dentro = p >= DENTRO[0] && p < DENTRO[1];
    const L = (o, k) => o.set(...a[k].map((x, j) => mix(x, b[k][j], q)));
    L(C, 'c'); L(M, 'm'); const ek = alto ? 'ec' : 'e'; e[0] = mix(a[ek][0], b[ek][0], q); e[1] = mix(a[ek][1], b[ek][1], q); const s = quieto ? 0 : mix(a.s, b.s, q);
    A.fromArray(a.a || [0, 0, 0]).lerp(tmp.fromArray(b.a || [0, 0, 0]), q);
    const lejos = mix(a.k, b.k, q), ancho = lim(1.5 / camara.aspect, 1, 1.35); C.sub(M).multiplyScalar(alto ? lejos : ancho).add(M);
    // el puntero mueve el punto de vista, no el texto
    const dist = C.distanceTo(M); der.subVectors(M, C).cross(camara.up).normalize(); C.addScaledVector(der, px * dist * .055); C.y -= py * dist * .035;
    if (dentro) { C.y = Math.min(C.y, CAB[1] + 1.1); C.z = lim(C.z, -.5, .5); }
    // la sombra se concentra en lo que se está mirando: de cerca sale más nítida
    if (!dentro) { const z = lim(dist * .62, 5, 26), k = sol.shadow.camera, X = z > 24 ? 0 : M.x, Y = z > 24 ? 0 : M.y, Z = z > 24 ? 0 : M.z; sol.target.position.set(X, Y, Z); sol.position.set(X + 22, Y + 42, Z + 34); if (Math.abs(k.right - z) > .01) { k.left = k.bottom = -z; k.right = k.top = z; k.updateProjectionMatrix(); sol.shadow.normalBias = .02 + z * .0046; } }
    camara.near = dentro ? .05 : dist < 6 ? .15 : .6; camara.position.copy(C); camara.lookAt(M); camara.setViewOffset(W, H, W * (.5 - e[0]), H * (.5 - e[1]), W, H);

    const f = 1 - (1 - llega) ** 3; giroMano = mano;
    nave.position.set(A.x - 95 * (1 - f), A.y - 16 * (1 - f) + Math.sin(t * .9) * .35 * s, A.z + 26 * (1 - f));
    nave.rotation.set((mix(a.r, b.r, q) + Math.sin(t * .7) * 1.1 * s - 20 * (1 - f)) * G, mano * (p < 1 ? 1 : 0), (2.2 * s + Math.sin(t * 1.1) * .5 * s) * G);
    for (const g of avion.userData.giros) g.rotation.x -= dt * (quieto ? 0 : 7 + 5 * lim((p - 13) / 2));
    { const f = 1 - lim((p - 7) / .4); santa.material.uniforms.luz.value = lim((p - 4.6) / .4) * f; cartagena.material.uniforms.luz.value = lim((p - 5.2) / .5) * f; }
    nave.visible = !dentro; estela.visible = p < 4.9; cabina.grupo.visible = dentro; cabina.sillas.visible = !alto;
    if (dentro) { const x = lim((p - REGION[0]) / (REGION[2] - REGION[0])) * 2, n = Math.min(1, Math.floor(x)); mapaN.pintar(n + suave(lim((x - n - .1) / .8)), destino, px, py, quieto); }
    { const b = quieto ? 0 : Math.max(0, 1 - Math.abs((t % 1.3) - .08) / .08); for (const e of avion.userData.balizas) e.scale.setScalar(.8 + b * 1.6); }

    let j = 0; while (j < CIELO.length - 2 && p > CIELO[j + 1][0]) j++; const x = CIELO[j], y = CIELO[j + 1], k = suave(lim((p - x[0]) / (y[0] - x[0])));
    uc.alto.value.lerpColors(x[1], y[1], k); uc.medio.value.lerpColors(x[2], y[2], k); uc.hor.value.lerpColors(x[3], y[3], k); um.luz.value.lerpColors(x[4], y[4], k); um.som.value.lerpColors(x[5], y[5], k);
    uc.csol.value.lerpColors(x[6], y[6], k); sol.color.copy(uc.csol.value); sol.intensity = mix(x[7], y[7], k) * (dentro ? .4 : 1); for (const [i, l] of cabina.luces.entries()) l.intensity = dentro ? [1.5, 5][i] : 0; contra.intensity = dentro ? .3 : 1.2; uc.sol.value.lerpVectors(x[8], y[8], k).normalize();
    contra.color.copy(uc.hor.value); contra.position.copy(uc.sol.value).multiplyScalar(60); contra.position.y += 6;
    ur.luz.value.copy(um.luz.value); reflejar(prepara); escena.environmentIntensity = dentro ? .6 : .74;

    avance += dt * (quieto ? 0 : 5 + Math.min(60, Math.abs(vel) * 26)); um.x.value = avance; um.ojo.value.copy(C); domo.position.copy(C); mar.position.x = C.x; mar.position.z = C.z;
    const base = C.x * .25;
    for (const n of nubes) {
      const d = n.userData, w = d.ancho; let X = (d.x - avance * (d.frente ? 2.4 : 1.25)) % w; if (X < -w / 2) X += w; if (X < -w / 2) X += w; n.position.x = X + base; n.quaternion.copy(camara.quaternion);
      const borde = lim((w / 2 - Math.abs(X)) / 40); n.material.uniforms.o.value = borde * (d.frente ? .55 * lim((n.position.distanceTo(C) - 14) / 12) * (p < 1 || p > 13.2 ? 1 : 0) : .95);
    }
    avion.updateWorldMatrix(true, false); if (!prepara && !libre(dt, vel)) return;
    r.shadowMap.needsUpdate = prepara || par++ % 2 === 0; r.render(escena, camara); if (!prepara) { vallas.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush(); }
  };
  // destino del mapa que hay bajo un punto de la pantalla, o -1
  const rayo = new T.Raycaster(), vidrio = []; cabina.grupo.traverse((o) => { if ([o.material].flat().some((m) => m && (m.map === mapaN.textura || m.emissiveMap === mapaN.textura))) vidrio.push(o); });
  const tocado = (x, y) => { if (!cabina.grupo.visible) return -1; rayo.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), camara); const h = rayo.intersectObjects(vidrio, false)[0]; return h?.uv ? mapaN.tocado(h.uv.x, 1 - h.uv.y) : -1; };
  // lugar en la pantalla de las partes del avión, para los botones
  const partes = () => PUNTOS.map((q) => { tmp.copy(q).applyMatrix4(avion.matrixWorld).project(camara); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H]; });
  return { medir, pintar, partes, tocado, listo: async () => { // todo se compila y se sube a la tarjeta de video antes de empezar, para que el scroll no se trabe
    nave.visible = cabina.grupo.visible = true; escena.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const k of ['map', 'bumpMap']) if (m[k]) r.initTexture(m[k]); if (o.material?.uniforms?.t?.value) r.initTexture(o.material.uniforms.t.value); });
    await r.compileAsync(escena, camara); r.setPixelRatio(PR * .1); /* en pequeño: solo es para preparar */ for (const p of [...Array(18).keys()].map((i) => 17 - i)) pintar({ prepara: true, p, t: 0, dt: 0, px: 0, py: 0, llega: 1, mano: 0, vel: 0 }); r.setPixelRatio(PR);
  } };
}
