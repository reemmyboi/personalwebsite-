/* Moonlit Media Tree: live night-sky scene with the social links hanging as glowing fruit.
   Sky, moon and clouds are one WebGL shader; trees are drawn procedurally on 2D canvases. */
(function(){
const root = document.getElementById('media');
if(!root) return;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sky = root.querySelector('.scene-sky');
const tc = root.querySelector('.scene-trees');
const fgc = root.querySelector('.scene-fg');
const ctx = tc.getContext('2d');
const fgx = fgc.getContext('2d');
const fruitEls = Array.from(root.querySelectorAll('.fruit'));
const small = () => Math.min(innerWidth, innerHeight) < 700;

/* ---------- sky, moon, clouds ---------- */
const gl = sky.getContext('webgl', {antialias:false, alpha:false});
const FS = `
precision highp float;
uniform vec2 R; uniform float T; uniform vec3 MO; uniform float S;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){
  vec2 f=gl_FragCoord.xy; vec2 uv=f/R.y; float y=f.y/R.y;
  vec2 d=(f-MO.xy)/MO.z; float r=length(d);
  vec3 col=mix(vec3(.045,.085,.16),vec3(.02,.045,.1),smoothstep(0.,.5,y));
  col=mix(col,vec3(.005,.011,.03),smoothstep(.5,1.,y));
  float rr=max(r,1.);
  col+=vec3(.3,.42,.6)*.13*exp(-(rr-1.)*.5);
  col+=vec3(.62,.72,.88)*.3*exp(-(rr-1.)*3.2);
  float st=0.;
  for(int i=0;i<2;i++){
    float s=i==0?26.:15.;
    vec2 g=f/(s*S); vec2 id=floor(g); vec2 fr=fract(g)-.5;
    float k=h(id+float(i)*7.31);
    if(k>.83){
      vec2 o=(vec2(h(id+3.1),h(id+5.7))-.5)*.7;
      float dd=length(fr-o)*s;
      float b=(k-.83)/.17; b=b*b*(i==0?1.:.55);
      float tw=.55+.45*sin(T*(.7+2.5*h(id+9.))+k*60.);
      st+=b*tw*smoothstep(1.6,0.,dd);
    }
  }
  st*=smoothstep(1.3,4.,r)*smoothstep(.12,.45,y);
  col+=vec3(.82,.88,1.)*st;
  if(r<1.05){
    float z=sqrt(max(0.,1.-r*r));
    vec2 sp=d*(1.25-.4*z)+vec2(3.1,7.4);
    float m=fbm(sp*2.1)*.7+fbm(sp*.9+4.)*.3;
    float mar=smoothstep(.52,.62,m);
    float det=.6*fbm(sp*6.)+.4*fbm(sp*19.);
    vec3 mc=mix(vec3(.97,.96,.92),vec3(.58,.61,.65),mar*.7);
    mc*=.78+.36*det;
    mc*=.6+.4*sqrt(z);
    float a=smoothstep(1.,1.-1.8/MO.z,r);
    col=mix(col,mc*1.06,a);
  }
  vec2 cp=vec2(uv.x*.85-T*.0065,uv.y*2.4);
  float c=fbm(cp*1.25+vec2(0.,T*.0015))*.8+fbm(cp*3.1+vec2(T*.009,1.3))*.32;
  float dens=smoothstep(.5,.82,c)*smoothstep(.18,.5,y)*(1.-.4*smoothstep(.8,1.,y));
  float lit=exp(-max(r-.7,0.)*.8);
  vec3 cc=mix(vec3(.035,.06,.11),vec3(.6,.67,.8),lit*.85);
  cc+=vec3(.45,.5,.6)*lit*(1.-smoothstep(.5,.75,c))*.6;
  col=mix(col,cc,dens*.88);
  float tl=.07+.06*fbm(vec2(uv.x*2.5,1.))+.03*fbm(vec2(uv.x*13.,3.))+.012*fbm(vec2(uv.x*38.,5.));
  float hill=smoothstep(tl+1.5/R.y,tl-1.5/R.y,y);
  col+=vec3(.13,.18,.27)*.3*exp(-max(y-tl,0.)*12.)*(1.-hill);
  col=mix(col,vec3(.014,.028,.055),hill);
  vec2 v=f/R-.5; col*=1.-.55*dot(v,v);
  col+=(h(f+fract(T*.37)*91.)-.5)*.014;
  gl_FragColor=vec4(col,1.);
}`;
let U = null, skyScale = 1;
if(gl){
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if(gl.getProgramParameter(pr, gl.LINK_STATUS)){
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = {};
    for(const k of ['R','T','MO','S']) U[k] = gl.getUniformLocation(pr, k);
  }
}

/* ---------- procedural trees ---------- */
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* Branches at depth 2-4 of the main tree are spots where a fruit can hang. */
function grow(r, len, w, depth, max, spots){
  const b = {len, w, depth, ph:r()*6.283, bend:[0,0,0].map(() => (r()-.5)*.28), kids:[], leaves:[], x:0, y:0};
  if(spots && depth >= 2 && depth <= 4) spots.push(b);
  if(depth < max){
    const n = depth === 0 ? 3 : (r() < .4 ? 3 : 2);
    for(let i = 0; i < n; i++){
      const side = (i/(n-1))*2 - 1;
      b.kids.push({t: depth === 0 ? .55+.45*r() : .4+.6*r(), a: side*(.32+.3*r()) + (r()-.5)*.3,
        b: grow(r, len*(.68+.16*r()), w*(.6+.1*r()), depth+1, max, spots)});
    }
  }
  if(depth >= max-3){
    const k = (depth === max ? 10 : depth === max-1 ? 6 : 3) + (r()*6|0);
    for(let i = 0; i < k; i++) b.leaves.push({t:.15+.85*r(), a:(r()<.5?-1:1)*(.45+.95*r()), s:.7+.65*r(), ph:r()*6.283});
  }
  return b;
}
const wind = t => .55*Math.sin(t*.45) + .3*Math.sin(t*1.07+1.3) + .22*Math.sin(t*.23+2.1) + .12*Math.sin(t*2.3);

function drawTree(b, x, y, ang, S, LS, t, br, lf, gust){
  ang += wind(t - b.depth*.2 + b.ph*.05) * gust * .011 * Math.pow(b.depth+1, 1.35) + Math.sin(t*1.8+b.ph)*.0035*b.depth;
  const L = b.len*S/3, pts = [[x, y, ang]];
  let a = ang, w = b.w*S;
  for(let s = 0; s < 3; s++){
    a += b.bend[s];
    const nx = x + Math.cos(a)*L, ny = y + Math.sin(a)*L;
    const w1 = b.w*S*(1 - .34*(s+1)/3);
    const px = -Math.sin(a), py = Math.cos(a);
    br.moveTo(x+px*w/2, y+py*w/2); br.lineTo(nx+px*w1/2, ny+py*w1/2);
    br.lineTo(nx-px*w1/2, ny-py*w1/2); br.lineTo(x-px*w/2, y-py*w/2); br.closePath();
    br.moveTo(nx+w1/2, ny); br.arc(nx, ny, w1/2, 0, 6.283, true);
    x = nx; y = ny; w = w1; pts.push([x, y, a]);
  }
  const at = u => { const f = u*3, i = Math.min(2, f|0), k = f-i, p = pts[i], q = pts[i+1];
    return [p[0]+(q[0]-p[0])*k, p[1]+(q[1]-p[1])*k, q[2]]; };
  const hang = at(.8); b.x = hang[0]; b.y = hang[1];
  for(const c of b.kids){ const p = at(c.t); drawTree(c.b, p[0], p[1], p[2]+c.a, S, LS, t, br, lf, gust); }
  for(const l of b.leaves){
    const p = at(l.t), la = p[2] + l.a + Math.sin(t*3.1+l.ph)*.14*gust, len = LS*l.s;
    const dx = Math.cos(la), dy = Math.sin(la), ex = p[0]+dx*len, ey = p[1]+dy*len;
    const mx = p[0]+dx*len*.5, my = p[1]+dy*len*.5, wx = -dy*len*.36, wy = dx*len*.36;
    lf.moveTo(p[0], p[1]);
    lf.quadraticCurveTo(mx+wx, my+wy, ex, ey);
    lf.quadraticCurveTo(mx-wx, my-wy, p[0], p[1]);
  }
}

const deep = small() ? 6 : 7;
const spots = [];
const T_MAIN = grow(rng(11), .27, .05, 0, deep, spots);
const T_FAR = grow(rng(5), .27, .045, 0, deep-1);
const T_FG = grow(rng(23), .3, .05, 1, deep-1);

/* ---------- fireflies ---------- */
const spr = document.createElement('canvas'); spr.width = spr.height = 64;
{ const g = spr.getContext('2d'), rg = g.createRadialGradient(32,32,0,32,32,32);
  rg.addColorStop(0,'rgba(240,255,200,1)'); rg.addColorStop(.12,'rgba(215,255,150,.85)');
  rg.addColorStop(.4,'rgba(170,230,110,.18)'); rg.addColorStop(1,'rgba(150,220,100,0)');
  g.fillStyle = rg; g.fillRect(0,0,64,64); }
const fr = rng(77), flies = Array.from({length: small() ? 8 : 14}, () =>
  ({x:fr(), y:.45+fr()*.5, a:.1+fr()*.25, b:.13+fr()*.3, p:fr()*99, s:.6+fr()*.7, k:.5+fr()}));

/* ---------- fruit ---------- */
const fruits = fruitEls.filter(el => !el.classList.contains('firefly')).map((el, i) => ({el, spot:null, len:0, ph:i*1.7}));

/* The TikTok link is a firefly that wanders the sky and zips away when you go for it. */
const bugEl = root.querySelector('.fruit.firefly');
const bug = {x:0, y:0, vx:0, vy:0, tx:0, ty:0, next:0, zip:0, trail:[], prev:0};
const bugSpr = document.createElement('canvas'); bugSpr.width = bugSpr.height = 64;
{ const g = bugSpr.getContext('2d'), rg = g.createRadialGradient(32,32,0,32,32,32);
  rg.addColorStop(0,'rgba(200,255,252,.9)'); rg.addColorStop(.25,'rgba(37,244,238,.45)'); rg.addColorStop(1,'rgba(37,244,238,0)');
  g.fillStyle = rg; g.fillRect(0,0,64,64); }
function bugBox(){ return [W*.1, H*(W < H ? .3 : .26), W*.9, H*.82]; }
function bugTarget(far){
  const [x0, y0, x1, y1] = bugBox();
  for(let i = 0; i < 12; i++){
    const x = x0 + Math.random()*(x1-x0), y = y0 + Math.random()*(y1-y0);
    const d = Math.hypot(x-bug.x, y-bug.y);
    if(far ? d > Math.min(W, H)*.4 : d < Math.min(W, H)*.3){ bug.tx = x; bug.ty = y; return; }
  }
  bug.tx = x0 + Math.random()*(x1-x0); bug.ty = y0 + Math.random()*(y1-y0);
}
function moveBug(t){
  if(!bugEl) return;
  const dt = Math.min(.05, Math.max(0, t - bug.prev)); bug.prev = t;
  if(t > bug.next){ bugTarget(false); bug.next = t + 1.2 + Math.random()*2; }
  const zipping = t < bug.zip, k = zipping ? 26 : 2.2, damp = zipping ? 7 : 2;
  bug.vx += ((bug.tx-bug.x)*k - bug.vx*damp)*dt + Math.sin(t*5.3)*40*dt;
  bug.vy += ((bug.ty-bug.y)*k - bug.vy*damp)*dt + Math.cos(t*4.1)*40*dt;
  bug.x += bug.vx*dt; bug.y += bug.vy*dt;
  bug.trail.push([bug.x, bug.y]);
  if(bug.trail.length > 14) bug.trail.shift();
  bugEl.style.transform = `translate3d(${bug.x.toFixed(1)}px,${bug.y.toFixed(1)}px,0)`;
}

function pickSpots(){
  const top = H*(W < H ? .36 : .26), bottom = H*.84;
  const ok = spots.filter(s => s.x > W*.07 && s.x < W*.93 && s.y > top && s.y < bottom);
  const pool = ok.length >= fruits.length ? ok : spots.slice();
  const cx = pool.reduce((a, s) => a+s.x, 0)/pool.length, cy = pool.reduce((a, s) => a+s.y, 0)/pool.length;
  const chosen = [pool.reduce((m, s) => Math.hypot(s.x-cx, s.y-cy) < Math.hypot(m.x-cx, m.y-cy) ? s : m)];
  while(chosen.length < fruits.length && chosen.length < pool.length){
    let best = null, bestD = -1;
    for(const s of pool){
      if(chosen.includes(s)) continue;
      const d = Math.min(...chosen.map(c => Math.hypot(c.x-s.x, (c.y-s.y)*1.4)));
      if(d > bestD){ bestD = d; best = s; }
    }
    chosen.push(best);
  }
  fruits.forEach((f, i) => { f.spot = chosen[i % chosen.length]; f.len = 16 + (i*7) % 18; });
  free = pool.filter(s => !chosen.includes(s));
}
let free = [];

/* ---------- layout and loop ---------- */
let W, H, dpr, lay, running = false, raf = 0, lastT = 8;
const ptr = {x:0, y:0, tx:0, ty:0};

function layout(){
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  tc.width = W*dpr; tc.height = H*dpr;
  fgc.width = Math.ceil(W*.5); fgc.height = Math.ceil(H*.5);
  skyScale = Math.min(devicePixelRatio || 1, 1.5);
  if(W*H*skyScale*skyScale > 3.2e6) skyScale = Math.sqrt(3.2e6/(W*H));
  sky.width = W*skyScale; sky.height = H*skyScale;
  const port = W < H;
  const S = port ? Math.min(H*.95, W*1.6) : Math.min(H*1.08, W*.7);
  lay = {
    moon: port ? [W*.64, H*.3, Math.min(W*.27, H*.16)] : [W*.66, H*.33, Math.min(H*.17, W*.13)],
    main: [port ? W*.14 : W*.13, H+10, -Math.PI/2+(port ? .2 : .16), S, S*.025],
    far: [port ? W*.98 : W*.88, H*.93, -Math.PI/2-.08, S*.42, S*.012],
    fg: [W+S*.03, -S*.04, Math.PI*.78, S*.75, S*.034]
  };
  ptr.x = ptr.tx = ptr.y = ptr.ty = 0;
  draw(lastT, true);
  pickSpots();
  if(bugEl){
    const [x0, y0, x1, y1] = bugBox();
    if(!bug.x || bug.x > W || bug.y > H){ bug.x = x0 + (x1-x0)*.55; bug.y = y0 + (y1-y0)*.35; }
    bug.tx = bug.x; bug.ty = bug.y; bug.trail = []; bug.prev = lastT; bug.next = lastT + 1;
    moveBug(lastT);
  }
  draw(lastT);
}

function layer(tree, L, t, color, gust, c, ox, oy){
  const br = new Path2D(), lf = new Path2D();
  drawTree(tree, L[0]+ox, L[1]+oy, L[2], L[3], L[4], t, br, lf, gust);
  c.fillStyle = color; c.fill(br); c.fill(lf);
}

function draw(t, treesOnly){
  ptr.x += (ptr.tx-ptr.x)*.04; ptr.y += (ptr.ty-ptr.y)*.04;
  const [mx, my, mr] = lay.moon, px = -ptr.x, py = -ptr.y;
  const gust = .8 + .35*Math.sin(t*.11);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  layer(T_FAR, lay.far, t*.9, '#03060d', gust*.8, ctx, px*8, py*4);
  layer(T_MAIN, lay.main, t, '#02050b', gust, ctx, px*16, py*8);
  if(treesOnly) return;

  if(U){
    gl.viewport(0, 0, sky.width, sky.height);
    gl.uniform2f(U.R, sky.width, sky.height);
    gl.uniform1f(U.T, t);
    gl.uniform1f(U.S, skyScale);
    gl.uniform3f(U.MO, (mx+px*6)*skyScale, (H-my-py*4)*skyScale, mr*skyScale);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  ctx.strokeStyle = '#02050b'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath();
  for(const f of fruits){
    if(!f.spot) continue;
    const sw = Math.sin(t*1.25+f.ph)*.16*gust + wind(t+f.ph)*.05;
    const x = f.spot.x + Math.sin(sw)*f.len, y = f.spot.y + Math.cos(sw)*f.len;
    ctx.moveTo(f.spot.x, f.spot.y); ctx.lineTo(x, y);
    f.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(-sw*40).toFixed(1)}deg)`;
  }
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  if(bugEl && bugEl.style.display !== 'none' && !bugEl.classList.contains('fall')){
    if(!reduce) moveBug(t);
    bug.trail.forEach(([x, y], i) => {
      const s = 10 + i*1.4;
      ctx.globalAlpha = (i+1)/bug.trail.length*.5;
      ctx.drawImage(bugSpr, x-s/2, y-s/2, s, s);
    });
  }
  for(const f of flies){
    const x = (f.x + Math.sin(t*f.a+f.p)*.05 + Math.sin(t*f.b*1.7+f.p*2)*.025)*W + px*20;
    const y = (f.y + Math.sin(t*f.b+f.p*3)*.04 + Math.cos(t*f.a*1.3+f.p)*.02)*H + py*10;
    const on = Math.pow(Math.max(0, Math.sin(t*f.k+f.p)), 3);
    if(on < .02) continue;
    const s = 26*f.s;
    ctx.globalAlpha = on*.9;
    ctx.drawImage(spr, x-s/2, y-s/2, s, s);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  fgx.setTransform(.5, 0, 0, .5, 0, 0);
  fgx.clearRect(0, 0, W, H);
  layer(T_FG, lay.fg, t*1.1, '#010307', gust*1.2, fgx, px*34, py*18);
}

function frame(ms){
  lastT = ms/1000;
  draw(lastT);
  if(running && !reduce) raf = requestAnimationFrame(frame);
}

addEventListener('resize', () => { if(running) layout(); });
addEventListener('pointermove', e => {
  if(e.pointerType !== 'mouse') return;
  ptr.tx = e.clientX/W*2-1; ptr.ty = e.clientY/H*2-1;
});

window.moonScene = {
  start(){
    if(running) return;
    running = true;
    document.documentElement.classList.add('scene-on');
    layout();
    if(!reduce) raf = requestAnimationFrame(frame);
  },
  stop(){
    running = false;
    cancelAnimationFrame(raf);
    document.documentElement.classList.remove('scene-on');
  },
  relocate(el){
    if(el === bugEl){
      bugTarget(true);
      bug.zip = lastT + .7; bug.next = lastT + 2;
      if(reduce){ bug.x = bug.tx; bug.y = bug.ty; draw(lastT); }
      return;
    }
    const f = fruits.find(f => f.el === el);
    if(!f || !free.length) return;
    const i = Math.floor(Math.random()*free.length);
    [f.spot, free[i]] = [free[i], f.spot];
    if(reduce) draw(lastT);
  }
};

if(root.classList.contains('active')) window.moonScene.start();
})();
