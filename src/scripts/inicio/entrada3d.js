// Escena 3D de la entrada: la Tierra, un avión comercial y una corona de oro (modelos propios).
// Unidades: las mismas del isotipo (291,52 x 301,76), con el origen en el centro del mundo y +y hacia arriba.
// Para regenerar kyng3d.js:
//   npm i three esbuild && npx esbuild kyng3d.src.js --bundle --minify --format=iife --global-name=Kyng3D --outfile=kyng3d.js
import * as T from 'three';
import { crearAvion } from './avion.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const G = Math.PI / 180, R = 115.5, D = 1100;
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const suave = (t) => t * t * (3 - 2 * t);
const tramo = (t, a, b) => lim((t - a) / (b - a));
const freno = (t, n = 3) => 1 - (1 - t) ** n;
const PUNTAS = [90, 0, -90].map((g) => -g * G); // izquierda, frente y derecha de la corona


/* ---------- Corona de oro: eje +y, frente +z, apoyada sobre la esfera ---------- */
function crearCorona() {
  const g = new T.Group(), r0 = 84, y0 = Math.sqrt((R + 1) ** 2 - r0 * r0), alto = [82, 54], valle = 27;
  const oro = new T.MeshStandardMaterial({ color: 0xffcb52, metalness: 1, roughness: .2, side: T.DoubleSide, envMapIntensity: 1.7 });
  const mate = new T.MeshStandardMaterial({ color: 0xeaa638, metalness: 1, roughness: .4, side: T.DoubleSide, envMapIntensity: 1.4 });
  const add = (geo, m) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const radio = (h) => r0 + 22 * (h / 82) ** 1.7;
  const borde = (a) => { const p = ((a / (Math.PI / 4)) % 8 + 8) % 8, n = Math.round(p) % 8, d = Math.abs(p - Math.round(p)); return valle + (alto[n % 2] - valle) * (1 - 2 * d) ** 2.1; };
  const punto = (a, h, extra = 0) => new T.Vector3((radio(h) + extra) * Math.sin(a), y0 + h, (radio(h) + extra) * Math.cos(a));
  // pared con el borde en picos
  const A = 384, V = 16, pos = [], idx = [];
  for (let i = 0; i <= A; i++) for (let j = 0; j <= V; j++) { const a = i / A * Math.PI * 2; pos.push(...punto(a, borde(a) * j / V)); }
  for (let i = 0; i < A; i++) for (let j = 0; j < V; j++) { const p = i * (V + 1) + j; idx.push(p, p + V + 1, p + 1, p + 1, p + V + 1, p + V + 2); }
  const pared = new T.BufferGeometry(); pared.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); pared.setIndex(idx); pared.computeVertexNormals(); add(pared, oro);
  class Filo extends T.Curve { constructor(k, e) { super(); this.k = k; this.e = e; } getPoint(t) { const a = t * Math.PI * 2; return punto(a, valle * .82 + (borde(a) - valle * .82) * this.k, this.e); } }
  add(new T.TubeGeometry(new Filo(1, 0), 640, 1.5, 10, true), oro);
  add(new T.TubeGeometry(new Filo(.72, .9), 640, .7, 8, true), mate); // filete interior
  // aro de la base
  const aro = (h, grueso, m) => { const o = add(new T.TorusGeometry(radio(h) + .8, grueso, 16, 160), m); o.rotation.x = Math.PI / 2; o.position.y = y0 + h; };
  aro(1, 3, oro); aro(18, 2.2, oro);
  { const c = add(new T.CylinderGeometry(radio(17) + .8, radio(2) + .8, 15, 160, 1, true), mate); c.position.y = y0 + 9.5; }
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, o = add(new T.SphereGeometry(1.15, 10, 8), oro); o.position.copy(punto(a, 22, 1.6)); }
  // piedras: esmeralda menta y rubí fucsia, con engaste
  const piedra = (c) => new T.MeshPhysicalMaterial({ color: c, roughness: .06, metalness: .1, clearcoat: 1, emissive: c, emissiveIntensity: .16, flatShading: true });
  const joyas = [piedra(0x02c9a8), piedra(0xff0066)];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, p = punto(a, 9.5, 1.6), k = i % 2 ? .72 : 1;
    const e = add(new T.TorusGeometry(4.7 * k, 1, 10, 28), oro); e.position.copy(p); e.rotation.y = a; e.scale.x = 1.25;
    const o = add(new T.IcosahedronGeometry(4.5 * k, 1), joyas[i % 2]); o.position.copy(p); o.rotation.y = a; o.scale.set(1.2, .95, .55);
  }
  // remates de los picos; los tres del frente los ponen los puntos del logo
  const remates = [];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, menor = i % 2, p = punto(a, alto[menor] + (menor ? 4 : 9.5));
    if (!menor && i !== 4) { remates[[1, 2, 0][[0, 2, 6].indexOf(i)]] = p; continue; }
    add(new T.SphereGeometry(menor ? 5 : 10, 32, 24), oro).position.copy(p);
  }
  for (let i = 0; i < 8; i += 2) { const a = i * Math.PI / 4, o = add(new T.SphereGeometry(4.2, 24, 16), joyas[1]); o.position.copy(punto(a, 45, .8)); o.scale.set(.75, 1.15, .75); }
  g.userData.remates = remates; return g;
}

export function crear(canvas, foto, marcas) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = .95; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const escena = new T.Scene(), pm = new T.PMREMGenerator(r); escena.environment = pm.fromScene(new RoomEnvironment(), .03).texture; escena.environmentIntensity = .7;
  const camara = new T.PerspectiveCamera(30, 1, 50, 3000); camara.position.z = D;
  const sol = new T.DirectionalLight(0xfff3e0, 2.3); sol.position.set(-330, 420, 520); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .8; sol.shadow.radius = 5;
  Object.assign(sol.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 100, far: 1500 }); escena.add(sol);

  /* La Tierra */
  const mapa = new T.Texture(foto); mapa.colorSpace = T.SRGBColorSpace; mapa.anisotropy = 8; mapa.needsUpdate = true;
  const tierra = new T.Group(), bola = new T.Mesh(new T.SphereGeometry(R, 96, 64), new T.MeshStandardMaterial({ map: mapa, color: 0xd2d8dc, roughness: .78, metalness: 0, envMapIntensity: .5 })); bola.receiveShadow = true; tierra.add(bola); escena.add(tierra);
  const aire = (k, lado, codigo) => new T.Mesh(new T.SphereGeometry(R * k, 64, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: lado, blending: T.AdditiveBlending, uniforms: { o: { value: 1 } },
    vertexShader: 'varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: `uniform float o;varying vec3 n;varying vec3 v;void main(){${codigo}}` }));
  const borde = aire(1.004, T.FrontSide, 'float f=pow(1.-max(dot(n,v),0.),3.);gl_FragColor=vec4(.35,.72,1.,f*.75*o);'), halo = aire(1.14, T.BackSide, 'float f=pow(max(-dot(n,v),0.)*2.0,3.2);gl_FragColor=vec4(.3,.68,1.,min(f,.55)*o);');
  tierra.add(borde, halo);

  const avion = new T.Group(), corona = crearCorona(); corona.rotation.order = 'ZXY'; avion.rotation.order = 'ZYX'; escena.add(avion, corona);
  { const a = crearAvion(marcas, false); a.scale.setScalar(91 / 40); a.rotation.x = Math.PI / 2; avion.add(a); }
  const esmalte = new T.MeshPhysicalMaterial({ color: 0x02c9a8, roughness: .18, clearcoat: 1, clearcoatRoughness: .08 });
  const puntos = PUNTAS.map(() => { const o = new T.Mesh(new T.SphereGeometry(11.5, 40, 28), esmalte); o.castShadow = true; escena.add(o); return o; });

  /* Encaje con el isotipo: u = píxeles por unidad; (cx, cy) = centro del mundo en la pantalla */
  let W = 0, H = 0;
  const medir = (w, h, u, cx, cy) => { W = w; H = h; r.setSize(w, h, false); camara.aspect = w / h; camara.fov = 2 * Math.atan(h / u / 2 / D) / G; camara.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); camara.updateProjectionMatrix(); };

  const fin = new T.Vector3(29.7, 29.2, 0).multiplyScalar((D - 122) / D).setZ(122);
  const vuelo = new T.CubicBezierCurve3(new T.Vector3(-520, -330, 640), new T.Vector3(-250, -190, 420), new T.Vector3(-70, -60, 190), fin);
  const v = new T.Vector3(), w = new T.Vector3();
  const pintar = (t) => { // t en ms
    const m = freno(tramo(t, 1150, 1950)); tierra.visible = t > 1150; tierra.scale.setScalar(mix(.5, 1, m)); borde.material.uniforms.o.value = halo.material.uniforms.o.value = m;
    const lon = -94 + 250 * (1 - tramo(t, 1100, 4300)) ** 2.6; bola.rotation.set(-13 * G, -(lon + 90) * G, 0);

    const a = tramo(t, 2000, 4400), k = freno(a, 2.6), q = 1 - k; avion.visible = a > 0;
    vuelo.getPoint(k, avion.position); avion.position.y += Math.sin(t / 260) * 1.2 * q;
    avion.scale.setScalar((D - 122) / D);
    avion.rotation.set((-34 * q + Math.sin(k * Math.PI) * 16) * G, (30 * q) * G, (45 - 14 * q) * G);

    const c = tramo(t, 2850, 4250), b = suave(c), cae = 1 - freno(c, 2.4); corona.visible = c > 0;
    corona.rotation.set((9 + 16 * cae) * G, 110 * (1 - b) * G, (36 - 26 * cae - Math.sin(tramo(t, 3950, 4350) * Math.PI * 2) * 1.4) * G);
    v.set(0, 1, 0).applyEuler(corona.rotation); corona.position.copy(v).multiplyScalar(270 * cae); corona.scale.setScalar(1 + .5 * cae); corona.updateMatrixWorld();

    puntos.forEach((p, i) => {
      const s = freno(tramo(t, i * 140, i * 140 + 320)), g = 360 * suave(tramo(t, 500, 1750)) + 300 * suave(tramo(t, 1900, 3400)) + i * 120, sube = suave(tramo(t, 3150 + i * 90, 3950 + i * 90));
      p.scale.setScalar(Math.max(.001, s)); v.set(R * Math.cos(g * G), -R * Math.sin(g * G), 0);
      w.copy(corona.userData.remates[i]).applyMatrix4(corona.matrixWorld); p.position.lerpVectors(v, w, sube);
    });
    r.render(escena, camara);
  };
  // dónde quedan los tres puntos, en unidades del isotipo
  const puntas = () => puntos.map((p) => { const f = D / (D - p.position.z); return [175.5 + p.position.x * f, 186 - p.position.y * f]; });
  return { medir, pintar, puntas, listo: () => r.compileAsync(escena, camara), cerrar: () => { r.dispose(); r.forceContextLoss(); } };
}
