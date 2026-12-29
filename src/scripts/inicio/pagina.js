// Comportamiento de la página de inicio: menú, recorrido con scroll y entrada animada.
import { crear as crearEntrada } from './entrada3d.js';
import { crear as crearVuelo } from './vuelo.js';
import { isAuthenticated } from '../../lib/auth';

const enlace = document.getElementById('auth-nav-link');
if (enlace && isAuthenticated()) { enlace.querySelector('span').textContent = 'Mi portal'; enlace.setAttribute('href', '/dashboard'); }

const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];

const menu=$('#menu'),abrir=$('.abrir');
const cerrar=()=>{menu.classList.remove('abierto');abrir.setAttribute('aria-expanded','false')};
abrir.onclick=()=>abrir.setAttribute('aria-expanded',menu.classList.toggle('abierto'));
menu.onclick=e=>{if(e.target.closest('a'))cerrar()};
addEventListener('keydown',e=>{if(e.key==='Escape')cerrar()});

/* El vuelo: p = pantallas recorridas. Los textos y el avión salen del mismo número */
const quieto=matchMedia('(prefers-reduced-motion:reduce)'),vuelo=$('.vuelo'),escena=$('.escena'),pasosL=$$('.pasos li'),rumbo=$$('.rumbo a'),puntosA=$$('.punto-avion');
const lim=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),blando=t=>t*t*(3-2*t);
const tramos=$$('.tramo').map(e=>({e,de:+e.dataset.de,a:+e.dataset.a,velo:$('.velo.'+e.dataset.velo),partes:[...$('.texto',e).children]}));
const velos=$$('.velo:not(.arriba)'),negro=$('.negro'),ventanas=$$('.ventanas li');
// destinos del mapa: el orden y los nombres son los mismos de la pantalla de la cabina (cabina.js)
const DESTINOS=[['Santa Marta','Nuestra casa. Mar, sierra y atardeceres, con tours todos los días.','#F4FAF8'],['Barranquilla','La ciudad del Carnaval, donde el río Magdalena llega al mar.','#FF8FB8'],['Cartagena','La ciudad amurallada, con planes que salen cada día.','#02E0BB'],['Boyacá','Pueblos coloniales, artesanías y montaña fría.','#8FD8FF'],['Quindío','Café, montaña y paseo en Willys. Aquí volvemos en grupo.','#FFCC00'],['Bogotá','La capital, a 2.600 metros de altura.','#02E0BB'],['Villavicencio','La puerta del Llano: atardeceres abiertos y música llanera.','#99FF00'],['Ecuador','La mitad del mundo, volcanes y pueblos andinos.','#FFCC00'],['Perú','Cusco, Machu Picchu y una gran cocina.','#FF8FB8'],['Bolivia','El salar de Uyuni y el altiplano.','#99FF00'],['República Dominicana','Playas del Caribe y la historia de Santo Domingo.','#8FD8FF'],['España','Tapas, historia y ciudades para caminar.','#FFCC00'],['Francia','París, buena mesa y pueblos con encanto.','#8FD8FF'],['Italia','Roma, arte y pasta de verdad.','#99FF00'],['Y más de Europa','Dinos qué país sueñas y armamos la ruta contigo.','#F4FAF8']],REGIONES=[0,7,11],region=j=>j<REGIONES[1]?0:j<REGIONES[2]?1:2; // en qué destino empieza cada región
const REGION=[9.3,10.6,11.9],NOMBRES=['Colombia','Latinoamérica','Europa']; // parada de cada región
let elegido=-1,lejosAnt=0; // destino que la persona eligió con clic
const listaD=$('.destinos');listaD.innerHTML=DESTINOS.map(([n,t,c],j)=>`<li style="--c:${c}"><button type="button">${n}</button><div><p>${t}</p></div></li>`).join('');
const filasD=[...listaD.children];filasD.forEach((l,j)=>$('button',l).onclick=()=>elegir(j));
function elegir(j){elegido=elegido===j?-1:j;lejosAnt=9;irA(REGION[region(j)])}
$('.pista').textContent=(matchMedia('(pointer:coarse)').matches?'Toca':'Haz clic en')+' un destino para volar hasta allá.';
const zonas=$$('.zonas button');zonas.forEach((b,i)=>b.onclick=()=>{elegido=-1;irA(REGION[i])});
const PARADAS=[0,1.95,3.85,5.5,6.45,...REGION,13.55,14.2,14.85,16.6],ULTIMA=16.6,PASO=1.5; // PASO: cuánto scroll pide cada tramo
const PRUEBA=/[?&]p=([\d.]+)/.exec(location.search)?.[1]; // ?p=5.2 abre la página quieta en ese punto
let v3=null,alto=1,ancho=1,ps=0,ant=0,px=0,py=0,sx=0,sy=0,llega=0,volando=false,mano=0,manoV=0,agarre=null;
const bruto=()=>PRUEBA!==undefined?+PRUEBA:Math.max(0,scrollY/alto/PASO);
function medir(){alto=escena.offsetHeight;ancho=escena.offsetWidth;v3?.medir(ancho,alto)}
function textos(p){
  velos.forEach(v=>v.o=0);
  for(const t of tramos){
    const en=blando(lim((p-t.de+.35)/.35)),sa=blando(lim((p-t.a)/.3)),o=en*(1-sa);
    t.e.style.visibility=o<.01?'hidden':'visible';t.velo.o=Math.max(t.velo.o,o);
    if(o>=.01)t.partes.forEach((x,i)=>{ // cada línea viaja a su propia velocidad
      const k=quieto.matches?0:1+i*.55;x.style.transform=`translate3d(0,${((1-en)*70-sa*90)*k+(quieto.matches||t.de<0||t.a>90?0:lim((t.de+t.a)/2-p,-1,1)*(ancho<900?0:12)*k)}px,0)`;x.style.opacity=t.de<0&&!en?0:lim(o*1.2-(1-en)*i*.12)});
  }
  velos.forEach(v=>v.style.opacity=v.o);
  negro.style.opacity=Math.max(lim(1-Math.abs(p-8.3)/.26)*1.5,lim(1-Math.abs(p-12.75)/.26)*1.5,0);
  const g=p<9.95?0:p<11.25?1:2,lejos=Math.abs(p-REGION[g]);if(elegido>=0&&(region(elegido)!==g&&lejosAnt!==9||lejos>.25&&lejos>lejosAnt))elegido=-1;lejosAnt=region(elegido)===g?lejos:lejosAnt; // al seguir bajando se suelta el destino
  zonas.forEach((b,i)=>b.setAttribute('aria-pressed',i===g));filasD.forEach((l,i)=>{l.hidden=region(i)!==g;l.classList.toggle('va',i===elegido);$('button',l).setAttribute('aria-expanded',i===elegido)});$('.pista').hidden=elegido>=0;
  ventanas.forEach((l,i)=>l.classList.toggle('va',i===+(p>5.95)));
  const n=lim(Math.floor((p-13.4)/.32),0,4);pasosL.forEach((l,i)=>{l.classList.toggle('va',i===n);l.classList.toggle('hecho',i<n)});
  let q=0;rumbo.forEach((a,i)=>{if(p>=+a.dataset.p)q=i});rumbo.forEach((a,i)=>i===q?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
}
function cuadro(ms){
  requestAnimationFrame(cuadro);
  const dt=Math.min(.05,(ms-ant)/1000||.016);ant=ms;
  if(scrollY>vuelo.offsetHeight||document.hidden)return;
  avanzar(dt);guia(ms);
  let m=bruto();if(quieto.matches&&PRUEBA===undefined)m=PARADAS.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a);
  const antes=ps;ps=quieto.matches||PRUEBA!==undefined||Math.abs(m-ps)<.0004?m:ps+(m-ps)*(1-Math.exp(-dt*6.5));
  textos(ps);
  if(!v3||document.documentElement.classList.contains('entrando')&&!volando)return;
  if(volando)llega=quieto.matches||PRUEBA!==undefined?1:lim(llega+dt/2.6);
  sx+=(px-sx)*(1-Math.exp(-dt*3.5));sy+=(py-sy)*(1-Math.exp(-dt*3.5));
  if(!agarre){manoV+=(-mano*22-manoV*6)*dt;mano+=manoV*dt}
  v3.pintar({p:ps,t:ms/1000,dt,px:quieto.matches?0:sx,py:quieto.matches?0:sy,llega,mano,destino:elegido,vel:(ps-antes)/dt});
  const o=lim((llega-.85)/.15)*(1-lim((ps-.3)/.3));
  puntosA[0].parentElement.style.cssText=`opacity:${o};visibility:${o<.05?'hidden':'visible'}`;
  if(o>.01)v3.partes().forEach(([x,y],i)=>{puntosA[i].style.transform=`translate3d(${x}px,${y}px,0)`});
}
puntosA.forEach(b=>b.onclick=()=>irA(+getComputedStyle($('#'+b.dataset.ir)).getPropertyValue('--p')));
if(matchMedia('(hover:hover)').matches)addEventListener('pointermove',e=>{px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1},{passive:true});
// en la portada el avión se puede girar arrastrando
escena.addEventListener('pointerdown',e=>{if(ps<.5&&!e.target.closest('a,button'))agarre={x:e.clientX,m:mano}});
// los destinos también se pueden elegir en la pantalla del mapa
const enMapa=e=>{if(!v3||ps<9||ps>12.2||e.target.closest?.('a,button'))return -1;const c=escena.getBoundingClientRect();return v3.tocado(e.clientX-c.left,e.clientY-c.top)};
escena.addEventListener('click',e=>{const j=enMapa(e);if(j>=0)elegir(j)});
escena.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')escena.style.cursor=enMapa(e)>=0?'pointer':''},{passive:true});
addEventListener('pointermove',e=>{if(agarre){mano=lim(agarre.m+(e.clientX-agarre.x)/ancho*2.6,-1.3,1.3);manoV=0}});
for(const n of ['pointerup','pointercancel'])addEventListener(n,()=>agarre=null);

/* Scroll con paradas: cada gesto de rueda o panel táctil llega máximo a la parada siguiente, aunque el impulso sea largo */
PARADAS.forEach(p=>{const i=document.createElement('i');i.className='ancla parada';i.style.setProperty('--p',p);vuelo.prepend(i)});
let meta=null,pos=0,velo=0,gesto=null,prisa=1;const raiz0=document.documentElement;
const soltar=()=>{meta=null;velo=0;gesto=null;prisa=1;raiz0.classList.remove('solo')};
const vecina=(p,d)=>d>0?PARADAS.find(x=>x>p+.04)??ULTIMA:PARADAS.findLast(x=>x<p-.04)??0;
const llevar=p=>{prisa=1;if(meta===null){pos=bruto();velo=0}meta=p;raiz0.classList.add('solo')};
function irA(p){if(quieto.matches)scrollTo({top:p*alto*PASO,behavior:'instant'});else llevar(p)}
function avanzar(dt){
  if(gesto&&!gesto.fin&&performance.now()-gesto.t>170){gesto.fin=true;if(meta!==null&&Math.abs(meta-gesto.base)>.09)meta=gesto.tope}
  if(meta===null)return;
  const d=meta-pos,tope=Math.max(1.5,Math.abs(d)*.8)*prisa;velo+=(lim(d*3.2*prisa,-tope,tope)-velo)*(1-Math.exp(-dt*7));pos+=velo*dt;
  if(Math.abs(d)<.003){pos=meta;velo=0;if(gesto&&!gesto.llego)gesto.llego=performance.now();if(!gesto||gesto.fin)meta=null}
  scrollTo({top:Math.round(pos*alto*PASO),behavior:'instant'});if(meta===null)raiz0.classList.remove('solo');
}
addEventListener('wheel',e=>{
  if(e.ctrlKey||quieto.matches||PRUEBA!==undefined||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return;
  if(raiz0.classList.contains('entrando')){e.preventDefault();return}
  const p=bruto(),dir=Math.sign(e.deltaY),m=Math.abs(e.deltaY)*[1,33,alto][e.deltaMode],ya=performance.now(),sigue=gesto&&ya-gesto.t<170&&gesto.dir===dir;
  if(p>ULTIMA+.03||p>ULTIMA-.02&&dir>0&&!sigue){soltar();return} // después de la última parada, scroll normal hacia el pie
  e.preventDefault();
  if(!sigue||gesto.llego&&ya-gesto.llego>650&&m>=40&&m>=gesto.m){ // empieza otro gesto (una rueda que sigue girando también cuenta)
    const base=meta??p;gesto=gesto&&gesto.dir===dir&&meta!==null&&Math.abs(meta-p)>.5?{...gesto,fin:false,llego:0}:{dir,base,tope:vecina(base,dir),llego:0,fin:false};
  }
  gesto.t=ya;gesto.m=m;const q=(meta??p)+dir*Math.min(m,120)/alto*1.15;llevar(dir>0?Math.min(q,gesto.tope):Math.max(q,gesto.tope));
},{passive:false});
addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')soltar()},{passive:true});
/* Pantallas táctiles: basta un deslizamiento corto (18 px) para pasar a la parada siguiente; cada deslizamiento avanza una sola */
let toque=null;
addEventListener('touchstart',e=>{const t=e.touches[0],libre=PRUEBA!==undefined||e.touches.length>1||!vuelo.contains(e.target);toque=libre?null:{x:t.clientX,y:t.clientY,modo:''};if(libre)soltar()},{passive:true});
addEventListener('touchmove',e=>{
  if(!toque||toque.modo==='nativo')return;
  if(raiz0.classList.contains('entrando')||e.touches.length>1){toque=null;return}
  const t=e.touches[0],dx=t.clientX-toque.x,dy=toque.y-t.clientY,p=bruto();
  if(!toque.modo){
    if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
    // de lado se gira el avión; al llegar al final (o arriba del todo) sigue el scroll normal
    if(Math.abs(dx)>Math.abs(dy)||p>ULTIMA+.03||p>ULTIMA-.02&&dy>0||p<.02&&dy<0){toque.modo='nativo';if(p>ULTIMA-.02)soltar();return}
    toque.modo='paradas';agarre=null;
  }
  if(e.cancelable)e.preventDefault();
  if(toque.modo==='paradas'&&Math.abs(dy)>=18){toque.modo='listo';irA(vecina(meta??p,Math.sign(dy)));prisa=1.6}
},{passive:false});
for(const n of ['touchend','touchcancel'])addEventListener(n,()=>toque=null,{passive:true});
addEventListener('keydown',e=>{
  const d={ArrowDown:1,PageDown:1,' ':e.shiftKey?-1:1,ArrowUp:-1,PageUp:-1}[e.key],p=bruto();
  if(!d||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('a,button,input,textarea,select')&&e.key===' '||raiz0.classList.contains('entrando')){if(['Home','End','Tab'].includes(e.key))soltar();return}
  if(p>ULTIMA+.03||p>ULTIMA-.02&&d>0){soltar();return}
  e.preventDefault();if(meta===null||Math.abs(meta-p)<.5)irA(vecina(meta??p,d));
});
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const x=a.hash==='#inicio'?0:+getComputedStyle($(a.hash)).getPropertyValue('--p');e.preventDefault();irA(x);history.replaceState(null,'',a.hash)});

/* Guía para bajar: en la portada siempre; en las demás paradas, si la persona se queda quieta */
const baja=$('.baja'),dice=$('.baja b'),dedo=matchMedia('(pointer:coarse)').matches;let quieta=0,pAnt=-1;
const nombres=[...rumbo.map(a=>[+a.dataset.p,$('span',a).textContent])];
function guia(ms){
  const p=bruto();if(Math.abs(p-pAnt)>.004){pAnt=p;quieta=ms}
  const portada=p<.12,ve=volando&&p<ULTIMA-.1&&PRUEBA===undefined&&(portada||ms-quieta>2200);baja.classList.toggle('ve',ve);baja.classList.toggle('chica',!portada);baja.tabIndex=ve?0:-1;
  if(!ve)return;const s=vecina(p,1),j=REGION.indexOf(s),t=portada?(dedo?'Desliza para despegar':'Baja con el scroll para despegar'):'Sigue: '+(j>0?NOMBRES[j]:nombres.findLast(n=>n[0]<=s)[1]);if(dice.textContent!==t)dice.textContent=t;
}
baja.onclick=()=>irA(vecina(bruto(),1));

const mover=()=>$('header').classList.toggle('solido',scrollY>vuelo.offsetHeight-80||bruto()>8.9&&bruto()<12.5);
addEventListener('scroll',mover,{passive:true});addEventListener('resize',()=>{medir();mover()});
const despegar=()=>{volando=true};

/* Botón para volver al inicio: aparece al dejar la portada */
const volver=$('.volver');
const verVolver=()=>volver.classList.toggle('ve',bruto()>.5);
addEventListener('scroll',verVolver,{passive:true});verVolver();
volver.onclick=()=>{soltar();elegido=-1;ps=0;scrollTo({top:0,behavior:'instant'});history.replaceState(null,'',location.pathname)};

const cargar=u=>{const i=new Image();i.src=u;return i.decode().then(()=>i,()=>null)};
const preparado=Promise.all(['/inicio/logo3d.webp','/inicio/iso-blanco.webp','/inicio/v-santa-marta.jpg','/inicio/v-cartagena.jpg'].map(cargar)).then(async([logo,iso,santa,cartagena])=>{
  const marcas={logo,iso,santa,cartagena};
  try{const v=crearVuelo($('canvas',escena),marcas,{quieto:quieto.matches});v3=v;medir();await Promise.race([v.listo(),new Promise(r=>setTimeout(r,3000))])}
  catch(e){console.warn('Sin 3D',e);v3=null;document.documentElement.classList.add('sin3d')}
  return marcas;
});
medir();mover();requestAnimationFrame(cuadro);

/* Entrada: puntos, mundo, avión, corona, logo, nombre y encabezado */
function entrada(){
  const capa=$('#intro'),raiz=document.documentElement;
  if(quieto.matches||PRUEBA!==undefined||location.search==='?captura'||location.hash||scrollY>40){capa.remove();preparado.then(despegar);return}
  raiz.classList.add('entrando');$('.saltar',capa).onclick=()=>{capa.saltada=true};
  const foto=new Image();foto.src='/inicio/tierra.jpg';
  Promise.all([preparado,foto.decode().catch(()=>0)]).then(([marcas])=>armar(capa,raiz,foto,marcas));
}
async function armar(capa,raiz,foto,marcas){
  const armado=$('.armado',capa),simbolo=$('.simbolo',capa),letras=$('.letras',capa),puntos=$$('.punto',capa);
  const anim=(el,k,delay,duration,easing='cubic-bezier(.22,.8,.24,1)')=>el.animate(k,{delay,duration,easing,fill:'forwards'});
  let terminado=false,e3=null;const relojes=[];
  const fin=()=>{if(terminado)return;terminado=true;relojes.forEach(clearTimeout);raiz.classList.remove('entrando');capa.remove();e3?.cerrar();mover();despegar()};

  relojes.push(setTimeout(fin,14000)); // respaldo: la página nunca queda tapada
  $('.saltar',capa).onclick=fin;if(capa.saltada){fin();return}
  addEventListener('keydown',e=>{if(e.key==='Escape')fin()},{once:true});

  // el símbolo empieza grande y en el centro
  const w=armado.offsetWidth,s=simbolo.getBoundingClientRect().width,zoom=Math.min(innerWidth*.72,innerHeight*.56,480)/s;
  const centro=`translate(${(w-s)/2}px,0) scale(${zoom})`;
  simbolo.style.transform=centro;

  // 1 a 4. puntos, Tierra, avión y corona: escena 3D (entrada3d.src.js)
  const lienzo=$('.escena3d',capa);
  try{
    e3=crearEntrada(lienzo,foto,marcas);
    const c=simbolo.getBoundingClientRect(),u=c.width/291.52;
    e3.medir(innerWidth,innerHeight,u,c.left+175.5*u,c.top+186*u);
    await Promise.race([e3.listo(),new Promise(r=>setTimeout(r,2500))]);
  }catch(e){console.warn('Entrada sin 3D',e);fin();return}
  if(terminado)return;
  $('.espera',capa).style.opacity=0;
  const reloj=lienzo.animate(null,{duration:5400,fill:'forwards'});
  (function cuadro(){
    if(terminado)return;
    const t=reloj.currentTime||0;e3.pintar(t);
    if(t<5400)requestAnimationFrame(cuadro);
  })();
  anim($('.orbita',capa),[{opacity:0},{opacity:1}],600,800);
  anim($('.orbita',capa),[{opacity:1},{opacity:0}],1700,400);

  // 5. todo se vuelve el logo: el avión queda como hueco y los puntos se acomodan
  anim(lienzo,[{opacity:1},{opacity:0}],4900,500,'ease-in-out');
  anim($('.entero',capa),[{opacity:0},{opacity:1}],4750,450,'ease-in-out');
  relojes.push(setTimeout(()=>{
    const destino=[[12,136],[70.4,38],[181.5,11.7]];
    e3.puntas().forEach(([x,y],i)=>{
      const d=`translate(${x-destino[i][0]}px,${y-destino[i][1]}px)`;
      anim(puntos[i],[{opacity:0,transform:d},{opacity:1,transform:d,offset:.35},{opacity:1,transform:'none'}],0,650,'ease-in-out');
    });
  },4700));
  // 6. se hace a un lado y aparece el nombre
  anim(simbolo,[{transform:centro},{transform:'none'}],5550,600,'ease-in-out');
  const nombre=anim(letras,[{clipPath:'inset(0 100% 0 19%)'},{clipPath:'inset(0 0% 0 19%)'}],5900,650,'ease-out');
  // 7. viaja a su lugar en el encabezado
  nombre.finished.then(()=>relojes.push(setTimeout(()=>{
    if(terminado)return;
    const a=armado.getBoundingClientRect(),b=$('header .logo img').getBoundingClientRect();
    capa.classList.add('sale');despegar();
    anim(armado,[{transform:'none'},{transform:`translate(${b.left-a.left}px,${b.top-a.top}px) scale(${b.width/a.width})`}],0,800,'cubic-bezier(.65,0,.25,1)').finished.then(fin);
  },450)));
}
entrada();
