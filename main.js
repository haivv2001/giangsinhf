(() => {
'use strict';
const $ = s => document.querySelector(s);
const { PI, sin, cos, min, max, abs, hypot, random } = Math;
const TAU = PI * 2;
const rnd = (a, b) => a + random() * (b - a);
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const quay = (a, b, k, dt) => a + Math.atan2(sin(b - a), cos(b - a)) * (1 - Math.exp(-k * dt));   // xoay theo đường ngắn nhất
const hien = (el, on) => el.classList.toggle('an', !on);
const mobile = matchMedia('(pointer: coarse)').matches;
const itChuyenDong = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Dựng cảnh ---------- */
const canvas = $('#canh');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
catch (e) {
  $('#mo-dau h1').textContent = NOEL.tieuDe;
  $('#mo-dau p').textContent = 'Trình duyệt này không bật được đồ hoạ 3D. Bạn mở thử bằng Chrome hoặc Edge bản mới nhé.';
  $('#bat-dau').remove();
  return;
}
renderer.setPixelRatio(min(devicePixelRatio, mobile ? 1.6 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x101c40, 0.016);
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 66 : 52;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const C = h => new THREE.Color(h);
const uTime = { value: 0 }, uDay = { value: 0 };
const uFog = { value: scene.fog.color }, uFogD = { value: 0.016 };
const uPlayer = { value: new THREE.Vector3(0, 0, 22) };
const uPx = { value: 1 };
const V0 = new THREE.Vector3(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();

// Mặt tuyết gợn sóng, phẳng dần ở giữa
const caoGoc = (x, z) => {
  const r = hypot(x, z);
  return (sin(x * .11 + 1) * cos(z * .09) * .9 + sin(x * .23 + z * .17) * .3) * smooth(5, 22, r) + smooth(38, 90, r) * 7;
};
// Ngôi nhà leo được: tâm, góc xoay, nền san phẳng quanh nhà
const NX = 15, NZ = 17, NR = .3, NY = caoGoc(NX, NZ);
const cao = (x, z) => NY + (caoGoc(x, z) - NY) * smooth(4.5, 9, hypot(x - NX, z - NZ));
const raNgoai = (x, y, z) => [NX + x * cos(NR) + z * sin(NR), NY + y, NZ - x * sin(NR) + z * cos(NR)];
const vaoTrong = (x, z) => { const a = x - NX, b = z - NZ; return [a * cos(NR) - b * sin(NR), a * sin(NR) + b * cos(NR)]; };
const uNgam = { value: 0 };                                          // 1 khi đang ngồi trên mái ngắm sao
// Dải Ngân Hà: vòng tròn lớn đi qua hai hướng này
const NH1 = new THREE.Vector3(.3, .12, -.94).normalize(), NH2 = new THREE.Vector3(-.5, .86, .1).normalize();
const NHN = NH1.clone().cross(NH2).normalize();
NH2.copy(NHN).cross(NH1);

/* Bầu trời: đêm có cực quang và sao, sáng ra thì ửng hồng */
const sky = new THREE.Mesh(new THREE.SphereGeometry(250, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { uTime, uDay, uNgam, uN: { value: NHN } },
  vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    varying vec3 v; uniform float uTime, uDay, uNgam; uniform vec3 uN;
    float hs(vec3 p){ p = fract(p*.3183 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
      return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){
      vec3 d = normalize(v); float h = max(d.y, 0.);
      vec3 dem = mix(vec3(.018,.042,.135), vec3(.003,.007,.034), smoothstep(0.,.65,h));
      vec3 sang = mix(vec3(1.,.56,.40), vec3(.16,.40,.80), smoothstep(0.,.5,h));
      float a = atan(d.x, -d.z);
      float dai = .30 + .07*sin(a*2.3 + uTime*.05) + .035*sin(a*5.1 - uTime*.09);
      float m = exp(-pow(abs(h - dai)*(h > dai ? 6. : 17.), 2.));
      m *= .55 + .45*sin(a*38. + 3.*sin(a*7. + uTime*.2));
      m *= 1. - smoothstep(.3, 1.9, abs(a - .25));
      vec3 cq = mix(vec3(.05,.50,.36), vec3(.22,.16,.58), smoothstep(dai, dai+.22, h)) * m * .34;
      float nb = dot(d, uN), mm = ns(d*5.)*.6 + ns(d*11.)*.3 + ns(d*24.)*.15;
      float nh = exp(-nb*nb*26.) * smoothstep(.25, .85, mm) + exp(-nb*nb*130.)*.35*mm;
      nh *= 1. - .75*exp(-pow(abs(nb + (mm - .5)*.12)*22., 2.));
      vec3 cn = mix(vec3(.20,.22,.52), vec3(.62,.40,.50), smoothstep(.4,.9,mm)) * nh * (.10 + .42*uNgam) * smoothstep(0.,.25,h);
      gl_FragColor = vec4(mix(dem + cq + cn, sang, uDay), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
sky.renderOrder = -3;
sky.frustumCulled = false;
scene.add(sky);

// Đốm sáng tròn dùng chung cho các quầng sáng
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(.22, 'rgba(255,255,255,.42)');
  r.addColorStop(.55, 'rgba(255,255,255,.1)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
function glow(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size);
  return s;
}

// Hệ điểm sáng: fill trả về vị trí p, màu c, cỡ s, pha k
function points(n, fill, frag, vert, extra = {}, blending = THREE.AdditiveBlending) {
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const o = fill(i, n);
    p.set(o.p, i * 3);
    c.set(o.c.toArray(), i * 3);
    s.set([o.s, o.k ?? random()], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aC', new THREE.BufferAttribute(c, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending, uniforms: { uTime, uDay, uPx, uPlayer, ...extra },
    vertexShader: `attribute vec3 aC; attribute vec2 aS; varying vec3 vC; varying float vA;
      uniform float uTime, uDay, uPx; uniform vec3 uPlayer; ${Object.keys(extra).map(k => `uniform float ${k};`).join('')}
      void main(){ vC = aC; vA = 1.; vec3 p = position; float size = aS.x; ${vert}
        vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = min(size * uPx / -mv.z, 90.); }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - .5) * 2.; float a = ${frag};
        if (a * vA < .004) discard;
        gl_FragColor = vec4(vC, a * vA);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
const MEM = '1. - smoothstep(.35, 1., d)';
const SANG = 'pow(max(1. - d, 0.), 2.2) + (1. - smoothstep(.12,.3,d))';

// Sao: nằm ở rất xa nên cỡ tính theo đơn vị lớn
points(1100, () => {
  const a = random() * TAU, y = rnd(.03, 1), r = Math.sqrt(1 - y * y);
  return { p: [cos(a) * r * 230, y * 230, sin(a) * r * 230], s: random() < .05 ? rnd(1.6, 2.2) : rnd(.6, 1.2), c: C(['#ffffff', '#cfe0ff', '#ffe9c9'][random() * 3 | 0]) };
}, MEM, 'vA = (.6 + .4*sin(uTime*(1.+aS.y*2.) + aS.y*40.)) * (1. - uDay);').renderOrder = -2;

// Bụi sao Ngân Hà và sao nhỏ, hiện rõ dần khi ngồi trên mái
points(mobile ? 1800 : 3600, i => {
  let x, y, z;
  if (i % 3) {
    const a = rnd(-.15, PI + .15), l = (random() + random() + random() - 1.5) * .26;
    V0.copy(NH1).multiplyScalar(cos(a)).addScaledVector(NH2, sin(a)).addScaledVector(NHN, l).normalize();
    [x, y, z] = V0.toArray();
  } else { const a = random() * TAU; y = rnd(.03, 1); const r = Math.sqrt(1 - y * y); x = cos(a) * r; z = sin(a) * r; }
  return { p: [x * 232, y * 232, z * 232], s: random() < .03 ? rnd(1.5, 2.3) : rnd(.45, .95), c: C(['#ffffff', '#bcd2ff', '#ffdcc0', '#d9c8ff'][random() * 4 | 0]) };
}, MEM, 'vA = uNgam * (.6 + .4*sin(uTime*(1.+aS.y*2.5) + aS.y*70.)) * (1. - uDay) * smoothstep(0., 25., position.y);', { uNgam }).renderOrder = -2;

/* Sao băng */
const vetSao = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 16;
  const g = c.getContext('2d'), im = g.createImageData(256, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 256; x++) {
    const u = x / 255, k = abs(y - 7.5) / 7.5, a = u ** 1.7 * max(0, 1 - k / (.15 + .85 * u)) * smooth(1, .97, u), i = (y * 256 + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
    im.data[i + 3] = a * 255;
  }
  g.putImageData(im, 0, 0);
  return new THREE.CanvasTexture(c);
})();
const bang = Array.from({ length: 110 }, () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(-.5, 0, 0), new THREE.MeshBasicMaterial({ map: vetSao, color: 0xe6efff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  m.matrixAutoUpdate = false;
  m.frustumCulled = false;
  m.visible = false;
  scene.add(m);
  return { m, s: 9, p: new THREE.Vector3(), d: new THREE.Vector3(), dai: 1, v: 1, to: 1.5 };
});
let choBang = 6;
// Dải sao băng: một dòng chảy từ góc phải trên xuống góc trái dưới, hướng theo chỗ đang nhìn lúc bắt đầu đợt
const huongTroi = (ngang, len) => new THREE.Vector3(sin(ngang) * cos(len), sin(len), -cos(ngang) * cos(len)).multiplyScalar(190);
const DAI_A = huongTroi(.85, .56), DAI_B = huongTroi(-.85, .12), DAI_N = DAI_A.clone().cross(DAI_B).normalize(), TRUC_Y = new THREE.Vector3(0, 1, 0);
const chum = () => (random() + random() + random() - 1.5) / 1.5;     // dồn vào giữa dải
const uDai = { value: 0 }, gl = v => `vec3(${v.toArray().map(x => x.toFixed(3)).join()})`;
let gocMua = 0;
const buiDai = points(mobile ? 700 : 1500, () => ({ p: DAI_N.clone().multiplyScalar(chum() * 17).toArray(), s: random() < .06 ? rnd(1.5, 2.4) : rnd(.45, 1.1), c: C(['#ffffff', '#bfe0ff', '#ffe6bd', '#e0ccff'][random() * 4 | 0]) }), MEM, `
  float u = fract(aS.y*97.3 + uTime*(.07 + .07*fract(aS.y*31.7)));
  p += mix(${gl(DAI_A)}, ${gl(DAI_B)}, u); vA = uDai * sin(u*3.1416) * (.55 + .45*sin(uTime*4. + aS.y*300.)) * (1. - uDay);`, { uDai });
buiDai.renderOrder = -2;
const quangDai = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x7f9dff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
{
  const x = DAI_B.clone().sub(DAI_A), l = x.length();
  x.normalize();
  quangDai.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, DAI_N, x.clone().cross(DAI_N)));
  quangDai.position.copy(DAI_A).add(DAI_B).multiplyScalar(.5);
  quangDai.scale.set(l * 1.15, 62, 1);
  quangDai.renderOrder = -2;
  buiDai.add(quangDai);
}
const mauBang = ['#e6efff', '#e6efff', '#bfe0ff', '#ffe6bd', '#e0ccff'].map(C);
// mua = true: thuộc trận mưa sao băng, mọi vệt bay trong cùng một dải
function saoBang(tam, mua = false) {
  const b = bang.find(b => b.s > 1.3);
  if (!b) return;
  const lon = mua && random() < .1, a = tam + rnd(-.6, .6), h = rnd(.5, .95), t = random() < .75 ? -1 : 1;
  b.p.set(-sin(a) * cos(h), sin(h), -cos(a) * cos(h)).multiplyScalar(190);
  b.d.set(cos(a) * t, rnd(-.75, -.35), -sin(a) * t).normalize();
  if (mua) {                                                         // nằm trong dải và bay dọc theo dải
    b.p.lerpVectors(DAI_A, DAI_B, rnd(-.05, .78)).addScaledVector(DAI_N, chum() * 20).applyAxisAngle(TRUC_Y, gocMua);
    b.d.copy(DAI_B).sub(DAI_A).addScaledVector(DAI_N, rnd(-7, 7)).normalize().applyAxisAngle(TRUC_Y, gocMua);
  }
  b.s = 0; b.dai = lon ? rnd(60, 85) : rnd(24, 48); b.v = lon ? rnd(95, 120) : rnd(75, 115); b.to = lon ? 3 : rnd(1.1, 1.8);
  b.m.material.color.copy(mauBang[random() * 5 | 0]);
}
function bayBang(dt) {
  for (const b of bang) {
    b.m.visible = b.s < 1.3;
    if (!b.m.visible) continue;
    b.s += dt;
    b.p.addScaledVector(b.d, b.v * dt);
    b.m.material.opacity = smooth(0, .2, b.s) * (1 - smooth(.7, 1.3, b.s)) * (1 - uDay.value);
    V0.copy(b.d).cross(b.p).normalize();
    V1.copy(b.d).cross(V0);
    b.m.matrix.makeBasis(b.d, V0, V1).scale(V2.set(b.dai * smooth(0, .5, b.s) + 1, b.to, 1)).setPosition(b.p.x + camera.position.x, b.p.y + camera.position.y, b.p.z + camera.position.z);
  }
}

// Trăng, rồi mặt trời
const trang = new THREE.Group();
trang.position.set(50, 56, -170);
const matTrang = new THREE.MeshBasicMaterial({ color: 0xfff3d6, fog: false, transparent: true });
trang.add(new THREE.Mesh(new THREE.SphereGeometry(8, 32, 20), matTrang));
const quangTrang = glow(0xbfd0ff, 66, .55);
quangTrang.position.copy(trang.position).multiplyScalar(.08);   // nằm sau mặt trăng
trang.add(quangTrang);
scene.add(trang);
const matTroi = glow(0xffc98a, 120, 0);
matTroi.position.set(-70, 16, -190);
scene.add(matTroi);

// Ánh sáng
const hemi = new THREE.HemisphereLight(0x6486e0, 0x1c2850, .55);
const sun = new THREE.DirectionalLight(0x9db8ff, .75);
sun.position.set(40, 60, -30);
const front = new THREE.DirectionalLight(0xaebcf0, .22);
front.position.set(-20, 18, 40);
const denCay = new THREE.PointLight(0xffa850, 30, 40, 1.5);
denCay.position.set(0, 4, 3.6);
const denNguoi = new THREE.PointLight(0xffc27a, 7, 9, 1.6);
scene.add(hemi, sun, front, denCay, denNguoi);

/* Mặt đất */
{
  const g = new THREE.PlaneGeometry(240, 240, 150, 150);
  g.rotateX(-PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, cao(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xdfe8ff, roughness: .95 })));
}

/* Cỏ phủ sương: nghiêng theo gió và rẽ ra khi nhân vật đi qua */
const R_CAY = 3.1;
let luoiCo;
{
  const n = mobile ? 26000 : 64000;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -.72, .45, 0, .72, .45, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const o = new Float32Array(n * 3), k = new Float32Array(n * 3);
  for (let i = 0; i < n;) {
    const a = random() * TAU, r = 4.4 + Math.pow(random(), .7) * 33, x = cos(a) * r, z = sin(a) * r;
    const [nx, nz] = vaoTrong(x, z);
    if (abs(nx) < 3.1 && nz > -2.5 && nz < 4.4) continue;            // chừa chỗ ngôi nhà và chân thang
    const cum = sin(x * .55 + sin(z * .4) * 2) * cos(z * .5 + x * .2);   // mọc thành từng đám, chừa khoảng tuyết trắng
    if (random() > smooth(-.75, .2, cum) * .88 + .12) continue;
    o.set([x, cao(x, z) - .03, z], i * 3);
    k.set([random() * PI, rnd(.35, .9) * (.8 + .3 * cum), random()], i * 3);
    i++;
  }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 3));
  g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 3));
  g.instanceCount = n;
  luoiCo = g;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime, uDay, uPlayer, uFog, uFogD },
    vertexShader: `attribute vec3 aO, aK; uniform float uTime; uniform vec3 uPlayer; varying float vH, vR, vD, vL;
      void main(){
        float h = position.y; vec3 p = vec3(position.x*.034*cos(aK.x), h*aK.y, position.x*.034*sin(aK.x));
        float w = sin(uTime*1.5 + aO.x*.35 + aO.z*.22)*.5 + sin(uTime*2.9 + aO.x*.9 + aK.z*6.)*.2;
        p.xz += vec2(w + .35*cos(aK.z*40.), w*.4 + .35*sin(aK.z*40.)) * h*h*aK.y*.6;
        vec2 d = aO.xz - uPlayer.xz; float l = length(d), q = 1. - smoothstep(.15, 1.15, l);
        p.xz += d/max(l,.05) * q * h * .5; p.y *= 1. - q*.62;
        vec4 mv = modelViewMatrix * vec4(p + aO, 1.); vH = h; vR = aK.z; vD = -mv.z;
        vL = 1./(1. + dot(aO.xz,aO.xz)*.022) + .6*(1. - smoothstep(0., 4.5, l));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uDay, uFogD; uniform vec3 uFog; varying float vH, vR, vD, vL;
      void main(){
        vec3 dem = mix(vec3(.035,.10,.16), mix(vec3(.12,.36,.40), vec3(.46,.62,.86), vR), vH*vH*.85);
        vec3 sang = mix(vec3(.15,.33,.24), mix(vec3(.42,.66,.46), vec3(.95,.95,.98), vR), vH);
        vec3 c = mix(dem, sang, uDay) + vec3(.60,.30,.09) * vL * (.2 + vH*.8) * (1. - uDay*.8);
        gl_FragColor = vec4(mix(c, uFog, 1. - exp(-uFogD*uFogD*vD*vD)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  scene.add(m);
}

/* Tuyết rơi, cuốn quanh nhân vật */
points(mobile ? 1300 : 2600, () => ({ p: [rnd(0, 46), rnd(0, 22), rnd(0, 46)], s: rnd(.05, .13), c: C('#eef4ff') }), MEM, `
  p.y -= uTime*(.8 + aS.y*.9); p.x += uTime*.35 + sin(uTime*.7 + aS.y*30.)*.5; p.z += cos(uTime*.5 + aS.y*50.)*.5;
  vec3 box = vec3(46.,22.,46.); vec3 o = uPlayer + vec3(-23.,-1.,-23.); p = mod(p - o, box) + o;
  vA = .85*(1. - uDay*.35)*(1. - uNgam*.65); size *= step(1.6, distance(p, cameraPosition));`, { uNgam }, THREE.NormalBlending);

// Đốm sáng ấm trôi trên cỏ
points(120, () => {
  const a = random() * TAU, r = rnd(5, 34), x = cos(a) * r, z = sin(a) * r;
  return { p: [x, cao(x, z) + rnd(.5, 3), z], s: rnd(.2, .42), c: C(['#ffc56b', '#ffdf9e', '#ff9d7a'][random() * 3 | 0]) };
}, SANG, 'p += vec3(sin(uTime*.4+aS.y*60.), sin(uTime*.6+aS.y*90.)*.5, cos(uTime*.35+aS.y*70.))*1.1; vA = (.45+.45*sin(uTime*1.6+aS.y*50.))*(1.-uDay*.6);');

/* ---------- Vật thể ---------- */
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}
const bong = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x060c22, transparent: true, opacity: .6, depthWrite: false });
function blob(size, parent) {
  const b = mesh(new THREE.PlaneGeometry(size, size), bong, 0, .05, 0, parent);
  b.rotation.x = -PI / 2;
  return b;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E3 = new THREE.Euler();
const TUYET = mat(0xeef4ff);

/* Cây thông lớn */
const uSang = { value: 0 }, uSao = { value: 0 };
const CAO = 9.6, banKinh = t => (1 - t) * 3.15 * (.8 + .2 * abs(cos(t * PI * 6.5))) + .06;
const cay = new THREE.Group();
scene.add(cay);
{
  mesh(new THREE.CylinderGeometry(.3, .46, 1.6, 10), mat(0x5a3826), 0, .7, 0, cay);
  mesh(new THREE.ConeGeometry(2.1, CAO - 1.2, 16), mat(0x0d2c24), 0, 1.2 + (CAO - 1.2) / 2, 0, cay);
  const n = 1900, g = new THREE.ConeGeometry(.2, 1, 5);
  g.translate(0, .5, 0);
  const la = new THREE.InstancedMesh(g, mat(0xffffff, { flatShading: true }), n), up = new THREE.Vector3(0, 1, 0);
  const xanh = ['#1b5340', '#24664a', '#143f35', '#2f7a58'].map(C), phuTuyet = C('#e6f0ff');
  for (let i = 0; i < n; i++) {
    const t = 1 - Math.sqrt(1 - (i + .5) / n * .995), a = i * 2.39996 + rnd(-.2, .2), r = banKinh(t) * rnd(.48, .74);
    V.set(cos(a), rnd(-.5, -.18), sin(a)).normalize();
    Q.setFromUnitVectors(up, V);
    const l = (.55 + (1 - t) * .75) * rnd(.8, 1.15), d = 1 + (1 - t) * .5;
    M4.compose(V.set(cos(a) * r, 1.25 + t * (CAO - 1.4) + .2, sin(a) * r), Q, S.set(d, l, d));
    la.setMatrixAt(i, M4);
    la.setColorAt(i, random() < .17 ? phuTuyet : xanh[random() * 4 | 0]);
  }
  cay.add(la);
  // quả châu
  [[0xc8303b, .35], [0xe9b44c, .6], [0xf3efe6, .4]].forEach(([c, me], j) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(.15, 16, 12), new THREE.MeshStandardMaterial({ color: c, roughness: .22, metalness: me, emissive: c, emissiveIntensity: .22 }), 26);
    for (let i = 0; i < 26; i++) {
      const t = .03 + (i + j / 3) / 26 * .86, a = (i * 3 + j) * 2.39996, r = banKinh(t) * .98 + .12;
      M4.makeScale(1, 1, 1).setPosition(cos(a) * r, 1.15 + t * (CAO - 1.5), sin(a) * r);
      m.setMatrixAt(i, M4);
    }
    cay.add(m);
  });
  const mau = ['#ffcf6b', '#ffcf6b', '#ff6f61', '#7fe0b0', '#ffe9bd'].map(C);
  points(460, (i, n) => {
    const t = i / n, a = t * TAU * 9.5, r = banKinh(t) + .16;
    return { p: [cos(a) * r, 1.05 + t * (CAO - 1.3), sin(a) * r], s: .52, k: t, c: mau[i % 5] };
  }, SANG, 'float on = smoothstep(aS.y - .03, aS.y + .01, uSang*1.04); vA = on*(.72 + .28*sin(uTime*2.6 + aS.y*900.)); size *= .55 + .45*on;', { uSang });
}
// Ngôi sao
const sao = new THREE.Group();
sao.position.y = CAO + .42;
cay.add(sao);
const matSao = new THREE.MeshStandardMaterial({ color: 0xc9a45a, emissive: 0xffc04d, emissiveIntensity: .05, roughness: .4, metalness: .3 });
{
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i * PI / 5 + PI / 2, r = i % 2 ? .27 : .64;
    s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: .12, bevelSize: .06, bevelThickness: .08, bevelSegments: 2 });
  g.translate(0, 0, -.06);
  sao.add(new THREE.Mesh(g, matSao));
}
const quangSao = glow(0xffc766, 7, 0);
sao.add(quangSao);
const quangCay = glow(0xff9a45, 17, .12);
quangCay.position.y = 4.2;
cay.add(quangCay);

/* Rừng thông và nhà nhỏ phía xa */
{
  const n = 150, tang = [[1.5, 2.4, 1.7], [1.15, 2, 3], [.75, 1.7, 4.2]], cho = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rnd(-.03, .03), r = rnd(37, 66), x = cos(a) * r, z = sin(a) * r;
    cho.push([x, cao(x, z), z, rnd(1.1, 2.5), random() * TAU]);
  }
  for (const [r, h, y] of tang) for (const phu of [0, 1]) {
    const g = new THREE.ConeGeometry(phu ? r * .78 : r, phu ? h * .74 : h, 8);
    g.translate(0, y + (phu ? h * .17 : 0), 0);
    const m = new THREE.InstancedMesh(g, phu ? TUYET : mat(0x1d4a45), n);
    cho.forEach((c, i) => {
      M4.compose(V.set(c[0], c[1], c[2]), Q.setFromEuler(E3.set(0, c[4], 0)), S.setScalar(c[3]));
      m.setMatrixAt(i, M4);
    });
    m.frustumCulled = false;
    scene.add(m);
  }
  const kinh = new THREE.MeshBasicMaterial({ color: 0xffc56a });
  for (const [x, z, ry, s] of [[-25, -22, .75, 1.3], [-31, -11, 1.2, 1], [27, -20, -.85, 1.2]]) {
    const h = new THREE.Group();
    h.position.set(x, cao(x, z) - .1, z);
    h.rotation.y = ry;
    h.scale.setScalar(s);
    scene.add(h);
    mesh(new THREE.BoxGeometry(4.4, 2.6, 3.6), mat(0x7a4a35), 0, 1.3, 0, h);
    const t = new THREE.Shape([new THREE.Vector2(-2.9, 0), new THREE.Vector2(2.9, 0), new THREE.Vector2(0, 2.3)]);
    const mai = new THREE.ExtrudeGeometry(t, { depth: 4.3, bevelEnabled: true, bevelSize: .12, bevelThickness: .12 });
    mai.translate(0, 2.55, -2.15);
    h.add(new THREE.Mesh(mai, TUYET));
    mesh(new THREE.BoxGeometry(.6, 1.7, .6), mat(0x8a5546), 1.3, 4.2, -.6, h);
    mesh(new THREE.BoxGeometry(.9, 1.65, .1), mat(0xb5313b), 0, .85, 1.82, h);
    for (const wx of [-1.4, 1.4]) mesh(new THREE.BoxGeometry(.85, .85, .1), kinh, wx, 1.45, 1.82, h);
    const q = glow(0xffa94d, 7, .5);
    q.position.set(0, 1.4, 2.6);
    h.add(q);
  }
}

/* Ngôi nhà có thang lên mái. Trục nóc nằm theo x, thang ở phía +z */
const mai = z => 4.66 - .905 * abs(z);                               // độ cao mặt mái
const THANG = 1.5;
{
  const h = new THREE.Group();
  h.position.set(NX, NY, NZ);
  h.rotation.y = NR;
  scene.add(h);
  const go = mat(0x84503a, { emissive: 0x4a2212, emissiveIntensity: .55 }), goDam = mat(0x5d3528, { emissive: 0x2c140a, emissiveIntensity: .5 }), kem = mat(0xf3e2c4, { emissive: 0x6a4a28, emissiveIntensity: .5 }), kinh = new THREE.MeshBasicMaterial({ color: 0xffc56a });
  mesh(new THREE.BoxGeometry(5.8, .5, 4.4), mat(0x6f7690), 0, .02, 0, h);
  mesh(new THREE.BoxGeometry(5.6, 2.4, 4.2), go, 0, 1.2, 0, h);
  for (let y = .5; y < 2.3; y += .34) mesh(new THREE.BoxGeometry(5.66, .035, 4.26), goDam, 0, y, 0, h);
  const lang = (diem, dai, m, vat) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(diem.map(d => new THREE.Vector2(...d))), { depth: dai, bevelEnabled: vat > 0, bevelSize: vat, bevelThickness: vat, bevelSegments: 3 });
    g.translate(0, 0, -dai / 2).rotateY(PI / 2);
    return mesh(g, m, 0, 0, 0, h);
  };
  lang([[-2.1, 2.4], [2.1, 2.4], [0, 4.3]], 5.6, go, 0);
  lang([[-2.65, 1.9], [0, 4.3], [2.65, 1.9], [2.65, 2.14], [0, 4.54], [-2.65, 2.14]], 6.3, TUYET, .08);
  // chăn đỏ vắt trên nóc để ngồi
  for (const [r, c, y] of [[2.1, 0xb5313b, .015], [.12, 0xf0c265, .03]]) for (const x of r > 1 ? [0] : [-.8, .8])
    lang([[-.62, mai(.62) - .05], [0, 4.6], [.62, mai(.62) - .05], [.62, mai(.62) + y], [0, 4.665 + y], [-.62, mai(.62) + y]], r, mat(c), 0).position.x = x;
  mesh(new THREE.BoxGeometry(.6, 1.5, .6), mat(0x8a5546), -2.2, 4.15, 1.1, h);
  mesh(new THREE.BoxGeometry(.76, .16, .76), TUYET, -2.2, 4.95, 1.1, h);
  // cửa, vòng nguyệt quế, cửa sổ
  mesh(new THREE.BoxGeometry(1.14, 1.78, .1), kem, -.4, .95, 2.11, h);
  mesh(new THREE.BoxGeometry(.96, 1.66, .12), mat(0xb5313b, { emissive: 0x5a0d14, emissiveIntensity: .6 }), -.4, .93, 2.14, h);
  mesh(new THREE.TorusGeometry(.2, .07, 8, 20), mat(0x2f7a58), -.4, 1.35, 2.23, h);
  mesh(new THREE.SphereGeometry(.06, 10, 8), mat(0xc8303b), -.4, 1.16, 2.3, h);
  const cuaSo = (x, y, z, ry) => {
    const w = new THREE.Group();
    w.position.set(x, y, z);
    w.rotation.y = ry;
    h.add(w);
    mesh(new THREE.BoxGeometry(1.04, .98, .08), kem, 0, 0, 0, w);
    mesh(new THREE.BoxGeometry(.86, .8, .1), kinh, 0, 0, .01, w);
    mesh(new THREE.BoxGeometry(.05, .8, .12), kem, 0, 0, .02, w);
    mesh(new THREE.BoxGeometry(.86, .05, .12), kem, 0, 0, .02, w);
    mesh(new THREE.BoxGeometry(1.16, .1, .24), TUYET, 0, -.5, .08, w);
    const q = glow(0xffa94d, 3.4, .42);
    q.position.z = .5;
    w.add(q);
  };
  cuaSo(-1.9, 1.3, 2.11, 0); cuaSo(-2.81, 1.3, 0, -PI / 2); cuaSo(2.81, 1.3, 0, PI / 2); cuaSo(-1.2, 1.3, -2.11, PI); cuaSo(1.2, 1.3, -2.11, PI);
  // thang tựa vào mép mái
  const thang = new THREE.Group(), goSang = mat(0xc99a62, { emissive: 0x6b4420, emissiveIntensity: .6 });
  thang.position.set(THANG, 0, 3.72);
  thang.rotation.x = -Math.atan2(.94, 2.35);
  h.add(thang);
  for (const x of [-.3, .3]) mesh(new THREE.BoxGeometry(.075, 3.1, .09), goSang, x, 1.5, 0, thang);
  for (let y = .3; y < 2.9; y += .33) mesh(new THREE.BoxGeometry(.56, .06, .07), goSang, 0, y, 0, thang);
  // đèn lồng ở chân thang
  mesh(new THREE.CylinderGeometry(.035, .035, 1.3, 8), goDam, 2.35, .65, 3.5, h);
  mesh(new THREE.BoxGeometry(.22, .28, .22), kinh, 2.35, 1.42, 3.5, h);
  mesh(new THREE.ConeGeometry(.2, .16, 4), goDam, 2.35, 1.63, 3.5, h).rotation.y = PI / 4;
  const q = glow(0xffb55a, 3.2, .75);
  q.position.set(2.35, 1.42, 3.5);
  h.add(q);
  // dây đèn chạy dọc mép mái và viền hồi nhà
  const day = [];
  for (let i = 0; i <= 26; i++) for (const z of [-2.78, 2.78]) day.push([-3.2 + i / 26 * 6.4, 1.96 - .09 * abs(sin(i * PI / 3.25)), z]);
  for (let i = 1; i < 11; i++) for (const x of [-3.27, 3.27]) for (const e of [-1, 1]) day.push([x, 4.42 - i / 11 * 2.4, e * i / 11 * 2.65]);
  const mau = ['#ffcf6b', '#ff6f61', '#7fe0b0', '#8fc4ff'].map(C);
  points(day.length, i => ({ p: raNgoai(...day[i]), s: .42, c: mau[(i >> 1) % 4] }), SANG, 'vA = (.7 + .3*sin(uTime*2. + aS.y*50.))*(1. - uDay*.4);');
}
// Đường leo: chân thang → mép mái → chỗ ngồi trên nóc. s là quãng đường đã đi
const CHO_EM = -.4, CHO_ANH = .4;
function duongLeo(cho) {
  const d = [[THANG, 0, 4.1], [THANG, 2.2, 3.08], [THANG, mai(2.45), 2.45], [cho, mai(.5), .5], [cho, mai(0) + .02, 0]].map(p => new THREE.Vector3(...raNgoai(...p)));
  const l = d.slice(1).map((p, i) => p.distanceTo(d[i]));
  return { d, l, dai: l.reduce((a, b) => a + b), den(s, ra) {
    let i = 0;
    while (i < l.length - 1 && s > l[i]) s -= l[i++];
    return ra.lerpVectors(d[i], d[i + 1], clamp(s / l[i], 0, 1));
  } };
}
const LEO_EM = duongLeo(CHO_EM), LEO_ANH = duongLeo(CHO_ANH), CHAN = LEO_EM.d[0];

/* Người tuyết */
for (const [x, z, s] of [[-5.6, 5.6, 1], [6.2, 3.4, .8]]) {
  const g = new THREE.Group();
  g.position.set(x, cao(x, z), z);
  g.rotation.y = Math.atan2(-x * .2, 14);
  g.scale.setScalar(s);
  scene.add(g);
  blob(2.2, g);
  const den = mat(0x1c1c28), cau = (r, m, px, y, pz) => mesh(new THREE.SphereGeometry(r, 24, 18), m, px, y, pz, g);
  cau(.62, TUYET, 0, .52, 0); cau(.44, TUYET, 0, 1.32, 0); cau(.32, TUYET, 0, 1.93, 0);
  for (const e of [-.11, .11]) cau(.036, den, e, 2, .29);
  for (const y of [1.18, 1.36]) cau(.042, den, 0, y, .43);
  mesh(new THREE.ConeGeometry(.055, .3, 10), mat(0xf08a3c), 0, 1.92, .44, g).rotation.x = PI / 2;
  mesh(new THREE.TorusGeometry(.31, .085, 10, 24), mat(0xc8303b), 0, 1.66, 0, g).rotation.x = PI / 2;
  mesh(new THREE.CylinderGeometry(.24, .24, .32, 20), den, 0, 2.36, 0, g);
  mesh(new THREE.CylinderGeometry(.38, .38, .04, 20), den, 0, 2.2, 0, g);
}

/* Nhân vật */
function nguoi({ ao, vien, toc, quan, vay, mu }) {
  const g = new THREE.Group(), than = new THREE.Group();
  g.add(than);
  const bongChan = blob(1.2, g);
  const da = mat(0xffdcc4), mAo = mat(ao), mVien = mat(vien), mToc = mat(toc, { roughness: .6 }), mQuan = mat(quan), giay = mat(0x5d3528);
  const chi = (x, y, r, dai, m, dau) => {
    const p = new THREE.Group();
    p.position.set(x, y, 0);
    than.add(p);
    mesh(new THREE.CapsuleGeometry(r, dai, 4, 10), m, 0, -dai / 2 - r * .4, 0, p);
    mesh(new THREE.SphereGeometry(r * 1.3, 12, 10), dau, 0, -dai - r * .9, r * .2, p);
    return p;
  };
  const chanT = chi(-.11, .46, .075, .26, mQuan, giay), chanP = chi(.11, .46, .075, .26, mQuan, giay);
  if (vay) {
    mesh(new THREE.CylinderGeometry(.15, .37, .62, 20), mAo, 0, .68, 0, than);
    mesh(new THREE.TorusGeometry(.36, .055, 8, 24), mVien, 0, .38, 0, than).rotation.x = PI / 2;
  } else mesh(new THREE.CapsuleGeometry(.2, .3, 6, 16), mAo, 0, .7, 0, than);
  const tayT = chi(-.21, .94, .06, .24, mAo, da), tayP = chi(.21, .94, .06, .24, mAo, da);
  tayT.rotation.z = -.3;
  tayP.rotation.z = .3;
  mesh(new THREE.TorusGeometry(.15, .065, 8, 20), mVien, 0, .99, 0, than).rotation.x = PI / 2;
  const dau = new THREE.Group();
  dau.position.y = 1.3;
  than.add(dau);
  mesh(new THREE.SphereGeometry(.3, 28, 22), da, 0, 0, 0, dau);
  mesh(new THREE.SphereGeometry(.325, 28, 18, 0, TAU, 0, PI * .56), mToc, 0, .015, -.035, dau).rotation.x = -.42;
  if (vay) mesh(new THREE.CapsuleGeometry(.2, .38, 6, 16), mToc, 0, -.25, -.17, dau).scale.set(1.25, 1, .62);
  const den = new THREE.MeshBasicMaterial({ color: 0x2a1a1e }), hong = new THREE.MeshBasicMaterial({ color: 0xff9d94, transparent: true, opacity: .65 });
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(.036, 10, 10), den, s * .105, -.02, .278, dau).scale.set(1, 1.35, .5);
    mesh(new THREE.SphereGeometry(.045, 10, 8), hong, s * .175, -.1, .238, dau).scale.set(1, .6, .4);
  }
  if (mu) {
    const m = new THREE.Group(), mDo = mat(0xc8303b), mTrang = mat(0xffffff);
    m.position.set(0, .2, -.06);
    m.rotation.x = -.2;
    dau.add(m);
    mesh(new THREE.TorusGeometry(.265, .07, 10, 26), mTrang, 0, 0, 0, m).rotation.x = PI / 2;
    mesh(new THREE.ConeGeometry(.26, .42, 20), mDo, 0, .2, 0, m);
    const chop = new THREE.Group();
    chop.position.set(0, .3, 0);
    chop.rotation.z = -1;
    m.add(chop);
    mesh(new THREE.ConeGeometry(.135, .36, 16), mDo, 0, .13, 0, chop);
    mesh(new THREE.SphereGeometry(.078, 12, 10), mTrang, 0, .33, 0, chop);
  }
  let pha = 0, bien = 0, ngoi = 0;
  g.userData.di = (v, dt) => {
    pha += v * dt * 2.7;
    bien = damp(bien, min(v / 3, 1), 10, dt);
    const s = sin(pha) * bien;
    chanT.rotation.x = s * .85; chanP.rotation.x = -s * .85;
    tayT.rotation.x = -s * .7; tayP.rotation.x = s * .7;
    const n = g.userData.nam || 0;                                   // nắm tay: âm là tay trái, dương là tay phải
    tayT.rotation.z = damp(tayT.rotation.z, n < 0 ? n : -.3, 6, dt);
    tayP.rotation.z = damp(tayP.rotation.z, n > 0 ? n : .3, 6, dt);
    if (n) (n < 0 ? tayT : tayP).rotation.x = 0;
    than.position.y = abs(cos(pha)) * .06 * bien + sin(uTime.value * 2) * .008;
    than.rotation.x = bien * .07;
    dau.rotation.z = sin(pha) * .03 * bien;
    const tu = g.userData.tu;                                        // 'leo' hoặc 'ngoi'
    bongChan.visible = !tu;
    ngoi = damp(ngoi, tu === 'ngoi' ? 1 : 0, 7, dt);
    if (tu === 'leo') {
      const c = sin(pha * 1.5);
      tayT.rotation.x = -2.35 + c * .45; tayP.rotation.x = -2.35 - c * .45;
      chanT.rotation.x = -.5 - c * .5; chanP.rotation.x = -.5 + c * .5;
    }
    if (ngoi > .01) {
      than.position.y -= .33 * ngoi;
      chanT.rotation.x -= (.86 + .1 * sin(uTime.value * 1.4)) * ngoi;
      chanP.rotation.x -= (.86 - .1 * sin(uTime.value * 1.4)) * ngoi;
      than.rotation.x -= .1 * ngoi;
    }
    dau.rotation.x = -.3 * ngoi;                                     // ngửa mặt nhìn trời
  };
  scene.add(g);
  return g;
}
const em = nguoi({ ao: 0xc8303b, vien: 0xffffff, toc: 0x6b3d2c, quan: 0xf3e9e0, vay: true, mu: true });
const anh = nguoi({ ao: 0x2c6b55, vien: 0xe9b44c, toc: 0x43302c, quan: 0x38405f });
anh.scale.setScalar(1.13);
anh.visible = false;
em.position.set(0, cao(0, 22), 22);
em.rotation.y = PI;

// Dấu chân trên tuyết
const NV = 160;
const vet = new THREE.InstancedMesh(new THREE.CircleGeometry(.1, 10).rotateX(-PI / 2).scale(.8, 1, 1.35), new THREE.MeshBasicMaterial({ color: 0x2c3c74, transparent: true, opacity: .45, depthWrite: false }), NV);
vet.frustumCulled = false;
M4.makeScale(0, 0, 0);
for (let i = 0; i < NV; i++) vet.setMatrixAt(i, M4);
scene.add(vet);
let iVet = 0;
function inDau(x, z, ry, ben) {
  const px = x + cos(ry) * .12 * ben, pz = z - sin(ry) * .12 * ben;
  M4.compose(V.set(px, cao(px, pz) + .035, pz), Q.setFromEuler(E3.set(0, ry, 0)), S.set(1, 1, 1));
  vet.setMatrixAt(iVet++ % NV, M4);
  vet.instanceMatrix.needsUpdate = true;
}

/* ---------- Khung ảnh ---------- */
const khung = [];
function vePolaroid(img, ten) {
  const W = 600, tl = clamp(img.height / img.width, .75, 1.3), ph = Math.round((W - 56) * tl), H = ph + 136;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fffdf8';
  g.fillRect(0, 0, W, H);
  const k = max((W - 56) / img.width, ph / img.height), sw = (W - 56) / k, sh = ph / k;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * .35, sw, sh, 28, 28, W - 56, ph);
  g.fillStyle = '#43222a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let f = 41;
  do g.font = `600 ${--f}px Mali, "Segoe UI", sans-serif`; while (g.measureText(ten).width > W - 60 && f > 18);
  g.fillText(ten, W / 2, ph + 82);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return { t, tl: H / W };
}
async function dungAnh() {
  const phong = Promise.all(['Đêm ảnh', 'abc'].map(s => document.fonts.load('600 40px Mali', s))).catch(() => 0);
  await Promise.race([phong, new Promise(r => setTimeout(r, 2500))]);
  const taiAnh = p => new Promise(r => {
    const i = new Image();
    i.onload = () => r({ i, p });
    i.onerror = () => r(null);
    i.src = p.src;
  });
  const ds = (await Promise.all(PHOTOS.map(taiAnh))).filter(Boolean), n = ds.length;
  ds.forEach(({ i, p }, j) => {
    const chu = { ...NOEL.anhMacDinh, ...NOEL.anh[p.file] }, { t, tl } = vePolaroid(i, chu.ten);
    const a = PI / 2 + (j + .5) / n * TAU, r = j % 2 ? 16.5 : 12, x = cos(a) * r, z = sin(a) * r, w = tl > 1.2 ? 2.2 : 2.5;
    const g = new THREE.Group();
    g.position.set(x, cao(x, z) + w * tl / 2 + 1.1, z);
    scene.add(g);
    const b = mesh(new THREE.PlaneGeometry(w, w * tl), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false, fog: false, transparent: true }), 0, 0, 0, g);
    const q = glow(0xffd9a0, 6.4, .4);
    q.position.z = -.3;
    g.add(q);
    blob(2.6, scene).position.set(x, cao(x, z) + .06, z);
    khung.push({ g, b, q, x, z, y: g.position.y, p, chu, xem: false, mo: 1, pha: random() * TAU });
  });
  capNhatDem();
  $('#bat-dau').disabled = false;
}

// Đốm dẫn đường tới ảnh gần nhất chưa xem
const dan = new THREE.Group();
dan.add(glow(0xffa63d, 1.5, .8), glow(0xffe6b0, .4, 1));
dan.visible = false;
dan.position.set(0, 2, 20);
scene.add(dan);

/* ---------- Hộp quà ---------- */
const QX = 0, QZ = 5.6, qua = new THREE.Group(), nap = new THREE.Group();
qua.position.set(QX, 14, QZ);
qua.visible = false;
scene.add(qua);
nap.position.y = 1.05;
qua.add(nap);
{
  const d = mat(0xc8303b, { roughness: .5, emissive: 0xc01c2a, emissiveIntensity: .3 }), v = mat(0xf0c265, { roughness: .35, metalness: .25, emissive: 0xffa63a, emissiveIntensity: .75 });
  const hop = (x, y, z, m, py, cha) => mesh(new THREE.BoxGeometry(x, y, z), m, 0, py, 0, cha);
  hop(1.4, 1.05, 1.4, d, .525, qua); hop(.26, 1.06, 1.43, v, .53, qua); hop(1.43, 1.06, .26, v, .53, qua);
  hop(1.56, .26, 1.56, d, .13, nap); hop(.28, .28, 1.59, v, .13, nap); hop(1.59, .28, .28, v, .13, nap);
  for (const s of [-1, 1]) {
    const n = mesh(new THREE.TorusGeometry(.24, .075, 10, 24), v, s * .25, .42, 0, nap);
    n.rotation.z = s * .5;
    n.scale.y = .72;
  }
  mesh(new THREE.SphereGeometry(.12, 12, 10), v, 0, .33, 0, nap);
}
const quangQua = glow(0xffcf7a, 6, .5);
quangQua.position.y = 1;
qua.add(quangQua);
// Hào quang: hai lớp tia xoay ngược nhau, cột sáng, vòng sáng trên tuyết, bụi vàng xoáy lên
const uQua = { value: 0 };
const tia = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256);
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * TAU + rnd(-.09, .09), w = rnd(.04, .11), l = rnd(170, 256), r = g.createRadialGradient(0, 0, 0, 0, 0, l);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(.45, 'rgba(255,255,255,.4)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, l, a - w, a + w);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  return [[0xffb040, 9.5], [0xffe2a0, 6.5]].map(([color, size]) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, opacity: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.scale.setScalar(size);
    s.position.y = .95;
    qua.add(s);
    return s;
  });
})();
const cotSang = new THREE.Mesh(new THREE.CylinderGeometry(1.5, .75, 8, 40, 1, true).translate(0, 4.5, 0), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime, uQua },
  vertexShader: 'varying vec2 u; varying float f; void main(){ u = uv; vec4 mv = modelViewMatrix*vec4(position,1.); f = abs(dot(normalize(normalMatrix*normal), normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }',
  fragmentShader: `varying vec2 u; varying float f; uniform float uTime, uQua;
    void main(){ float s = .6 + .25*sin(u.x*43.982 + uTime*.8) + .15*sin(u.x*100.531 - uTime*1.3);
      gl_FragColor = vec4(vec3(1.,.72,.32), pow(1. - u.y, 1.7)*smoothstep(0.,.08,u.y)*f*f*s*.85*uQua);
      #include <colorspace_fragment>
    }`,
}));
qua.add(cotSang);
const vongSang = mesh(new THREE.PlaneGeometry(7.5, 7.5), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb347, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 0, .07, 0, qua);
vongSang.rotation.x = -PI / 2;
const denQua = new THREE.PointLight(0xffb44d, 0, 14, 1.5);
denQua.position.set(QX, cao(QX, QZ) + 1.5, QZ + 1.9);
scene.add(denQua);
points(150, () => ({ p: [QX, cao(QX, QZ), QZ], s: rnd(.12, .34), c: C(['#ffd27a', '#fff1cf', '#ffb0a0'][random() * 3 | 0]) }), SANG, `
  float k = fract(aS.y*7.13 + uTime*(.1 + .12*fract(aS.y*31.))), g = aS.y*251. + uTime*(.9 + fract(aS.y*17.));
  float r = mix(1.65, .5, k) + .3*sin(aS.y*90.); p += vec3(cos(g)*r, k*5.2, sin(g)*r);
  vA = uQua * sin(k*3.1416) * (.65 + .35*sin(uTime*7. + aS.y*200.));`, { uQua });

/* ---------- Đàn bướm phát sáng ---------- */
const SO_BUOM = mobile ? 34 : 60, buom = [];
const bmP = new Float32Array(SO_BUOM * 3), bmK = new Float32Array(SO_BUOM * 4), bmC = new Float32Array(SO_BUOM * 3);
let luoiBuom, quangBuom;
{
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), canh = ve => {                       // một bên cánh, thân bướm ở mép trái, đầu ở trên
    const r = g.createRadialGradient(4, 128, 6, 4, 128, 235);
    r.addColorStop(0, '#fff'); r.addColorStop(.3, '#ddd'); r.addColorStop(.72, '#999'); r.addColorStop(1, '#555');
    g.fillStyle = r;
    g.beginPath(); ve(); g.fill();
    g.lineWidth = 7; g.strokeStyle = '#3c3c3c'; g.stroke();
  };
  canh(() => { g.moveTo(3, 132); g.bezierCurveTo(60, 135, 110, 170, 150, 190); g.bezierCurveTo(165, 235, 105, 258, 72, 232); g.bezierCurveTo(40, 210, 18, 165, 3, 140); });
  canh(() => { g.moveTo(3, 126); g.bezierCurveTo(30, 60, 110, 2, 222, 14); g.bezierCurveTo(262, 22, 236, 96, 196, 130); g.bezierCurveTo(150, 166, 60, 150, 3, 132); });
  g.strokeStyle = 'rgba(60,60,60,.55)'; g.lineWidth = 2.5;
  for (const [x, y] of [[214, 30], [222, 66], [200, 108], [140, 138], [132, 204], [92, 226]]) { g.beginPath(); g.moveTo(6, 128); g.quadraticCurveTo(x * .5, 128 + (y - 128) * .3, x, y); g.stroke(); }
  g.fillStyle = '#fff';
  for (const [x, y, r] of [[208, 34, 7], [219, 56, 5.5], [214, 78, 4.5], [128, 206, 5], [108, 222, 4]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  const o = luoiBuom = new THREE.InstancedBufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1, 0, 1, 0, 0, -1, 1, 0, -1, 0, 0, 1, -1, 0, 1, 0, 0, -1, -1, 0, -1]), 3));
  o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0]), 2));
  o.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  const mau = ['#7cc8ff', '#b79bff', '#ffd06a', '#ff9fc4', '#86f0d0'].map(C);
  for (let i = 0; i < SO_BUOM; i++) {
    // 12 con bay theo em, 10 con quấn quanh hộp quà, 5 con quanh mái nhà, còn lại ở đồng cỏ
    const loai = i < 12 ? 'em' : i < 22 ? 'qua' : i < 27 ? 'nha' : 'co', a = random() * TAU, r = rnd(5, 25);
    const n = loai === 'nha' ? raNgoai(rnd(-2, 2), 5.2, rnd(-1, 1)) : [cos(a) * r, 0, sin(a) * r];
    if (loai !== 'nha') n[1] = cao(n[0], n[2]) + rnd(1, 2);
    buom.push({ loai, nha: new THREE.Vector3(...n), r: loai === 'em' ? rnd(.95, 2.1) : loai === 'qua' ? rnd(1.5, 2.6) : rnd(1, 2.6), w: rnd(.35, .8) * (random() < .5 ? -1 : 1), k: rnd(1.2, 2.6), cao: rnd(.7, 2.1), pha: random() * 99, dap: rnd(9, 14), h: 0 });
    bmP.set(n, i * 3);
    bmK.set([0, 0, rnd(.12, .2), 0], i * 4);
    bmC.set(mau[i % 5].toArray(), i * 3);
  }
  o.setAttribute('aP', new THREE.InstancedBufferAttribute(bmP, 3));
  o.setAttribute('aK', new THREE.InstancedBufferAttribute(bmK, 4));
  o.setAttribute('aC', new THREE.InstancedBufferAttribute(bmC, 3));
  o.instanceCount = SO_BUOM;
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  const m = new THREE.Mesh(o, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { map: { value: t } },
    // aK: hướng bay, góc đập cánh, cỡ, nghiêng
    vertexShader: `attribute vec3 aP, aC; attribute vec4 aK; varying vec2 u; varying vec3 c;
      void main(){ u = uv; c = aC; vec3 p = vec3(position.x*cos(aK.y), abs(position.x)*sin(aK.y), position.z*.95) * aK.z;
        float a = -.55, b = aK.w; p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz; p.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.xy;
        p.xz = mat2(cos(aK.x), -sin(aK.x), sin(aK.x), cos(aK.x)) * p.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + aP, 1.); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 c;
      void main(){ vec4 t = texture2D(map, u); if (t.a < .35) discard; float l = t.r;
        gl_FragColor = vec4(c*l*1.5 + vec3(pow(l, 5.))*.55, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  scene.add(m);
  quangBuom = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: glowTex, size: .95, vertexColors: true, opacity: .34, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  quangBuom.geometry.setAttribute('position', new THREE.BufferAttribute(bmP, 3));
  quangBuom.geometry.setAttribute('color', new THREE.BufferAttribute(bmC, 3));
  quangBuom.frustumCulled = false;
  scene.add(quangBuom);
}
function bayBuom(t, dt) {
  buom.forEach((b, i) => {
    if (b.loai === 'em') { V0.copy(em.position); V0.y += b.cao; b.nha.lerp(V0, 1 - Math.exp(-b.k * dt)); }
    else if (b.loai === 'qua' && qua.visible) { V0.set(QX, cao(QX, QZ) + b.cao + .3, QZ); b.nha.lerp(V0, 1 - Math.exp(-.7 * dt)); }
    const a = b.pha + t * b.w, r = b.r * (1 + .25 * sin(t * .7 + b.pha * 3));
    const x = b.nha.x + cos(a) * r + sin(t * 1.9 + b.pha) * .22, z = b.nha.z + sin(a) * r + cos(t * 1.6 + b.pha * 2) * .22, y = b.nha.y + sin(t * 1.3 + b.pha) * .3 + sin(t * 3.1 + b.pha * 5) * .09;
    const dx = x - bmP[i * 3], dz = z - bmP[i * 3 + 2], cu = b.h;
    if (hypot(dx, dz) > .0005) b.h = quay(b.h, Math.atan2(dx, dz), 5, dt);
    const re = dt ? clamp((b.h - cu) / dt, -2, 2) : 0;
    bmP[i * 3] = x; bmP[i * 3 + 1] = y; bmP[i * 3 + 2] = z;
    bmK[i * 4] = b.h;
    // đập cánh từng hồi, thỉnh thoảng xoè cánh lượn
    bmK[i * 4 + 1] = .35 + sin(t * b.dap + b.pha * 7) * .95 * (.35 + .65 * smooth(-.6, .1, sin(t * .9 + b.pha * 2)));
    bmK[i * 4 + 3] = damp(bmK[i * 4 + 3], -re * .22, 4, dt);
  });
  luoiBuom.attributes.aP.needsUpdate = luoiBuom.attributes.aK.needsUpdate = quangBuom.geometry.attributes.position.needsUpdate = true;
}

/* Tia sáng bung ra */
const NB = 700, bp = new Float32Array(NB * 3).fill(-99), bc = new Float32Array(NB * 4), bl = new Float32Array(NB);
const bv = Array.from({ length: NB }, () => [0, 0, 0]);
const bg = new THREE.BufferGeometry();
bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
bg.setAttribute('color', new THREE.BufferAttribute(bc, 4));
const bung = new THREE.Points(bg, new THREE.PointsMaterial({ map: glowTex, size: .5, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
bung.frustumCulled = false;
scene.add(bung);
let iB = 0;
const mauB = ['#ffd27a', '#ff8076', '#fff1cf', '#8fe3bd'].map(C);
function no(x, y, z, n, v, len = 2) {
  for (let k = 0; k < n; k++) {
    const i = iB++ % NB, a = random() * TAU, u = rnd(-1, 1), r = Math.sqrt(1 - u * u), s = v * rnd(.4, 1), c = mauB[random() * 4 | 0];
    bp.set([x, y, z], i * 3);
    bc.set([c.r, c.g, c.b, 1], i * 4);
    bv[i] = [cos(a) * r * s, u * s + v * .18 * len, sin(a) * r * s];
    bl[i] = rnd(1, len);
  }
}

/* ---------- Âm thanh: hộp nhạc "Đêm thánh vô cùng" ---------- */
let ac, loa, batNhac = true;
const note = m => 440 * 2 ** ((m - 69) / 12);
function chuong(m, t, v = .16, dai = 2.2) {
  for (const [h, a] of [[1, 1], [2, .28], [4, .12]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = note(m) * h;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v * a, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dai / Math.sqrt(h));
    o.connect(g).connect(loa);
    o.start(t);
    o.stop(t + dai);
  }
}
// [nốt MIDI, số phách]
const MO = [[67, 1.5], [69, .5], [67, 1], [64, 3]];
const GIUA = [[69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], ...MO];
const BAI = [...MO, ...MO, [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], ...GIUA, ...GIUA,
  [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1.5], [67, .5], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]];
const HOP = { C: [48, 55, 64], G: [43, 55, 62], F: [41, 57, 60] };
let hetBai = 0;
function choiNhac() {
  const b = .62, t0 = max(ac.currentTime + .3, hetBai + .8);
  let t = t0;
  for (const [m, d] of BAI) { chuong(m + 12, t, .13); t += d * b; }
  [...'CCCCGGCCFFCCFFCCGGCCCGCC'].forEach((h, i) => HOP[h].forEach((m, j) => chuong(m, t0 + (i * 3 + j) * b, j ? .045 : .075, 2.6)));
  hetBai = t;
}
function moTieng() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A || ac) return;
  ac = new A();
  const ra = ac.createGain(), d = ac.createDelay(1), f = ac.createGain();
  loa = ac.createGain();
  ra.gain.value = .8; d.delayTime.value = .31; f.gain.value = .3;
  loa.connect(ra).connect(ac.destination);
  loa.connect(d).connect(f).connect(d);
  f.connect(ra);
  ac.resume();
  choiNhac();
  setInterval(() => { if (ac.currentTime > hetBai - 2) choiNhac(); }, 1000);
}
$('#nhac').onclick = () => {
  batNhac = !batNhac;
  if (ac) batNhac ? ac.resume() : ac.suspend();
  $('#nhac').textContent = batNhac ? 'Tắt nhạc' : 'Bật nhạc';
  $('#nhac').setAttribute('aria-pressed', batNhac);
  canvas.focus();
};
document.addEventListener('visibilitychange', () => { if (ac && batNhac) document.hidden ? ac.suspend() : ac.resume(); });
const keng = (...ms) => { if (ac && batNhac) ms.forEach((m, i) => chuong(m, ac.currentTime + i * .09, .12, 1.6)); };

/* ---------- Giao diện ---------- */
$('#mo-dau h1').textContent = document.title = NOEL.tieuDe;
$('#mo-dau p').textContent = NOEL.moTa;
$('#bat-dau').textContent = NOEL.nutBatDau;
$('#bat-dau').disabled = true;
$('#cach-choi').textContent = mobile ? 'Kéo nút tròn để đi, vuốt màn hình để nhìn quanh' : 'Đi bằng W A S D hoặc phím mũi tên, kéo chuột để nhìn quanh';
const thu = $('#thu'), xem = $('#xem');
$('#thu h2').textContent = NOEL.thu.tieuDe;
$('#thu .ky').textContent = NOEL.thu.ky;
$('#thu .nut').textContent = NOEL.thu.nut;
for (const d of NOEL.thu.doan) {
  const p = document.createElement('p');
  p.textContent = d;
  $('#doan').append(p);
}
const oLoi = $('#loi');
let hetLoi = 0, loiCua = em;
function noi(s, ai = em, giay = 4.5) { oLoi.textContent = s; loiCua = ai; hetLoi = uTime.value + giay; }
const daXem = () => khung.filter(k => k.xem).length;
function capNhatDem() { $('#dem').textContent = `Kỷ niệm ${daXem()}/${khung.length}`; }

// Trạng thái: mo-dau → di → cho (đợi quà) → qua (hộp quà rơi) → mo (đang mở) → sang
let tt = 'mo-dau', tTT = 0;
const doi = s => { tt = s; tTT = uTime.value; };
$('#bat-dau').onclick = () => {
  if (tt !== 'mo-dau') return;
  moTieng();
  doi(khung.length ? 'di' : 'cho');
  canvas.focus();
  hien($('#mo-dau'), false);
  hien($('#nhac'), true);
  hien($('#dem'), khung.length > 0);
  hien($('#can'), true);
  if (khung.length) setTimeout(() => { if (!daXem()) noi('Đi theo đốm sáng kia xem sao.', em, 5); }, 1800);
  else thaQua();
};
function thaQua() {
  noi(NOEL.duAnh, em, 6);
  doi('qua');
  qua.visible = true;
  keng(72, 76, 79, 84, 88);
}
const nutHD = $('#hanh-dong');
let hanhDong = null;
function datHD(chu, fn = null) { hanhDong = fn; if (chu) nutHD.textContent = chu; hien(nutHD, !!fn); }
nutHD.onclick = () => { if (hanhDong) hanhDong(); };
function phongTo(k) {
  $('#xem img').src = k.p.src;
  $('#xem img').alt = $('#xem figcaption').textContent = k.chu.ten;
  thaPhim();
  xem.showModal();
}
$('#xem .nut').onclick = () => xem.close();
xem.addEventListener('click', e => { if (e.target === xem) xem.close(); });
xem.addEventListener('close', () => canvas.focus());
function moQua() {
  doi('mo');
  datHD();
  thaPhim();
  no(QX, qua.position.y + 1.2, QZ, 260, 6, 2.6);
  keng(67, 72, 76, 79, 84);
  setTimeout(() => thu.showModal(), 1700);
}
$('#thu .nut').onclick = () => thu.close();
thu.addEventListener('close', () => {
  canvas.focus();
  doi('sang');
  keng(72, 79, 84);
  anh.visible = true;
  const a = em.rotation.y - PI / 2;
  anh.position.set(em.position.x + sin(a) * 9, 0, em.position.z + cos(a) * 9);
  NOEL.chaoSang.forEach((s, i) => setTimeout(() => noi(s, anh, 3.8), 3200 + i * 4300));
});

/* ---------- Leo mái nhà ---------- */
// leo: dat (dưới đất) → len → ngoi → xuong → dat
let muaConLai = 0, choMua = 0, choVet = 0;                           // mưa sao băng: từng đợt, giữa các đợt có khoảng lặng
let leo = 'dat', sEm = 0, sAnh = -1, choAnh = 0, ngua = .27, lucNgoi = 0, daGoiY = false, daUoc = false;
function leoLen() {
  leo = 'len';
  sEm = choAnh = 0;
  datHD();
  thaPhim();
}
function leoXuong() { leo = 'xuong'; datHD(); thaPhim(); }
function capNhatLeo(t, dt) {
  if (leo === 'len' || leo === 'xuong') {
    const cu = sEm;
    sEm = clamp(sEm + (leo === 'len' ? 1.75 : -2.1) * dt, 0, LEO_EM.dai);
    em.position.lerp(LEO_EM.den(sEm, V1), 1 - Math.exp(-14 * dt));
    em.userData.tu = sEm < LEO_EM.l[0] + .3 ? 'leo' : undefined;
    em.rotation.y = quay(em.rotation.y, NR + PI, 9, dt);
    if (leo === 'len') goc = quay(goc, NR, 2.6, dt);
    em.userData.di(abs(sEm - cu) / (dt || 1), dt);
    if (leo === 'len' && sEm === LEO_EM.dai) {
      leo = 'ngoi';
      lucNgoi = t;
      ngua = .27;
      choBang = 1.5;
      choMua = 5;
      muaConLai = 0;
      noi(anh.visible ? NOEL.maiNha.cungAnh : NOEL.maiNha.ngoi, anh.visible ? anh : em, 5);
      keng(76, 83, 88);
    } else if (leo === 'xuong' && sEm === 0) { leo = 'dat'; em.userData.tu = undefined; vt.x = vt.z = 0; }
  } else if (leo === 'ngoi') {
    em.userData.tu = 'ngoi';
    LEO_EM.den(LEO_EM.dai, em.position);
    em.rotation.y = quay(em.rotation.y, NR + PI, 6, dt);
    em.userData.di(0, dt);
    goc -= (phim.has('p') - phim.has('t') + can.x) * 1.1 * dt;       // trên mái, phím đi dùng để nhìn quanh
    ngua = clamp(ngua + (phim.has('l') - phim.has('x') - can.y) * .8 * dt, -.35, 1.3);
    if (t - lucNgoi > 1.5 && !hanhDong) datHD('Leo xuống', leoXuong);
  }
  // sao băng: trên mái thì rơi thường xuyên, dưới đất thì thỉnh thoảng
  if ((choBang -= dt) < 0 && ngay < .3 && tt !== 'mo-dau') {
    const tren = leo === 'ngoi';
    choBang = tren ? rnd(1.2, 4) : rnd(9, 18);
    saoBang(goc);
  }
  if (leo === 'ngoi' && ngay < .3) {
    if (muaConLai > 0) {
      muaConLai -= dt;
      const day = sin(PI * clamp(muaConLai / 16, 0, 1));             // thưa → dày → thưa
      for (choVet -= dt * (3 + 45 * day) * (itChuyenDong ? .3 : 1); choVet < 0; choVet += rnd(.5, 1.5)) saoBang(goc, true);
      if (muaConLai <= 0) choMua = rnd(6, 10);
    } else if ((choMua -= dt) < 0) {
      muaConLai = 16;
      gocMua = goc;
      keng(84, 88, 91, 96);
      if (!daUoc) { daUoc = true; noi(NOEL.maiNha.saoBang, anh.visible ? anh : em, 6); }
    }
  }
  uDai.value = damp(uDai.value, leo === 'ngoi' && muaConLai > 1.5 ? 1 : 0, 1.4, dt);
  buiDai.visible = uDai.value > .01;
  buiDai.position.copy(camera.position);
  buiDai.rotation.y = gocMua;
  quangDai.material.opacity = .3 * uDai.value * (1 - uDay.value);
  bayBang(dt);
  nutHD.classList.toggle('goc', leo === 'ngoi');                     // dời nút ra góc cho khỏi che người
  uNgam.value = damp(uNgam.value, leo === 'ngoi' ? 1 : 0, 1.3, dt);
}
// Người đồng hành: trả về true khi đang lo việc leo, không đi cạnh như bình thường
function anhLeo(dt) {
  const len = leo === 'len' || leo === 'ngoi', A = anh.position;
  if (!len && sAnh < 0) return false;
  em.userData.nam = anh.userData.nam = 0;
  if (sAnh < 0) {                                                    // đi tới chân thang, đợi em lên trước
    choAnh += dt;
    const dx = CHAN.x - A.x, dz = CHAN.z - A.z, d = hypot(dx, dz), b = min(d, 3.6 * dt), xong = d < .12 || choAnh > 5;
    if (!xong) {
      A.x += dx / d * b; A.z += dz / d * b;
      giuTrong(A, .2);
      A.y = cao(A.x, A.z);
      anh.rotation.y = quay(anh.rotation.y, Math.atan2(dx, dz), 8, dt);
    }
    anh.userData.di(xong ? 0 : 3.6, dt);
    if (xong && sEm > 2.2) sAnh = 0;
    return true;
  }
  const cu = sAnh;
  if (len) sAnh = min(LEO_ANH.dai, sAnh + 1.9 * dt);
  else if (sEm < LEO_EM.dai - 2.4) sAnh = max(0, sAnh - 2.1 * dt);   // nhường em xuống trước
  const toi = sAnh === LEO_ANH.dai;
  LEO_ANH.den(sAnh, A);
  anh.userData.tu = toi ? 'ngoi' : sAnh < LEO_ANH.l[0] + .3 ? 'leo' : undefined;
  anh.rotation.y = quay(anh.rotation.y, NR + PI, 9, dt);
  if (toi && leo === 'ngoi') { em.userData.nam = -.78; anh.userData.nam = .43; }
  anh.userData.di(abs(sAnh - cu) / (dt || 1), dt);
  if (!len && sAnh === 0) { sAnh = -1; anh.userData.tu = undefined; }
  return true;
}

/* ---------- Điều khiển ---------- */
const MAP = { KeyW: 'l', ArrowUp: 'l', KeyS: 'x', ArrowDown: 'x', KeyA: 't', ArrowLeft: 't', KeyD: 'p', ArrowRight: 'p' };
const phim = new Set(), can = { x: 0, y: 0 }, oCan = $('#can'), num = $('#can i');
function datCan(x, y) { can.x = x; can.y = y; num.style.transform = `translate(${x * 42}px,${y * 42}px)`; }
function thaPhim() { phim.clear(); datCan(0, 0); }
addEventListener('keydown', e => {
  if (thu.open || xem.open || tt === 'mo-dau') return;
  if (MAP[e.code]) { phim.add(MAP[e.code]); e.preventDefault(); }
  else if ((e.code === 'Enter' || e.code === 'Space') && hanhDong && !e.repeat && e.target.tagName !== 'BUTTON') { e.preventDefault(); hanhDong(); }
});
addEventListener('keyup', e => phim.delete(MAP[e.code]));
addEventListener('blur', thaPhim);
function keoCan(e) {
  const r = oCan.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 42, y = (e.clientY - r.top - r.height / 2) / 42, l = max(1, hypot(x, y));
  datCan(x / l, y / l);
}
oCan.onpointerdown = e => { oCan.setPointerCapture(e.pointerId); keoCan(e); };
oCan.onpointermove = e => { if (oCan.hasPointerCapture(e.pointerId)) keoCan(e); };
oCan.onpointerup = oCan.onpointercancel = () => datCan(0, 0);

let goc = 0, doc = .2, keo = null, lucKeo = -9;
const ray = new THREE.Raycaster();
canvas.onpointerdown = e => {
  if (keo) return;
  canvas.setPointerCapture(e.pointerId);
  keo = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0 };
};
canvas.onpointermove = e => {
  if (!keo || keo.id !== e.pointerId || tt === 'mo-dau') return;
  const dx = e.clientX - keo.x, dy = e.clientY - keo.y;
  keo.x = e.clientX; keo.y = e.clientY; keo.d += abs(dx) + abs(dy);
  goc -= dx * .0055;
  if (leo === 'ngoi') ngua = clamp(ngua - dy * .004, -.35, 1.3);
  else doc = clamp(doc + dy * .004, .04, .95);
  lucKeo = uTime.value;
};
canvas.onpointerup = e => {
  if (!keo || keo.id !== e.pointerId) return;
  if (keo.d < 8 && tt !== 'mo-dau') {
    ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
    const h = ray.intersectObjects(khung.filter(k => k.mo > .5).map(k => k.b))[0];
    if (h && h.distance < 14) phongTo(khung.find(k => k.b === h.object));
    else if (hanhDong === moQua && ray.intersectObject(qua, true).length) moQua();
  }
  keo = null;
};
canvas.onpointercancel = () => { keo = null; };

/* ---------- Vòng lặp ---------- */
const DEM = { fog: C(0x101c40), hemi: C(0x6486e0), dat: C(0x1c2850), sun: C(0x9db8ff), vet: C(0x2c3c74) };
const NGAY = { fog: C(0xf0b9a2), hemi: C(0xcfe2ff), dat: C(0xb59a9c), sun: C(0xffd3a3), vet: C(0x9fa6c8) };
const nhin = new THREE.Vector3(0, 4, 0), vCam = new THREE.Vector3(), vNhin = new THREE.Vector3(), vt = { x: 0, z: 0 };
let xa = 5.6, buoc = 0, ben = 1, ngay = 0;
// Không cho đi xuyên cây thông, hộp quà hay ra khỏi cánh đồng
function giuTrong(p, lui = .4) {
  const r = hypot(p.x, p.z) || 1, m = R_CAY + lui;
  if (r < m) { p.x *= m / r; p.z *= m / r; }
  else if (r > 33) { p.x *= 33 / r; p.z *= 33 / r; }
  if (qua.visible) {
    const dx = p.x - QX, dz = p.z - QZ, d = hypot(dx, dz);
    if (d < 1.25) { p.x = QX + (d ? dx / d : 0) * 1.25; p.z = QZ + (d ? dz / d : 1) * 1.25; }
  }
  let [x, z] = vaoTrong(p.x, p.z);                                   // tường nhà: đẩy ra cạnh gần nhất
  const a = 2.85 + lui * .8, b = 2.2 + lui * .8;
  if (abs(x) < a && abs(z) < b) {
    if (a - abs(x) < b - abs(z)) x = x < 0 ? -a : a; else z = z < 0 ? -b : b;
    const w = raNgoai(x, 0, z);
    p.x = w[0]; p.z = w[2];
  }
}

function capNhat(dt) {
  const t = uTime.value += dt, P = em.position;
  const dangDi = ['di', 'cho', 'qua', 'sang'].includes(tt) && leo === 'dat' && !thu.open && !xem.open;

  /* đi */
  let ix = 0, iz = 0;
  if (dangDi) {
    ix = phim.has('p') - phim.has('t') + can.x;
    iz = phim.has('x') - phim.has('l') + can.y;
    const l = hypot(ix, iz);
    if (l > 1) { ix /= l; iz /= l; }
  }
  const VDI = 4.3;
  vt.x = damp(vt.x, (ix * cos(goc) + iz * sin(goc)) * VDI, 9, dt);
  vt.z = damp(vt.z, (-ix * sin(goc) + iz * cos(goc)) * VDI, 9, dt);
  const v = hypot(vt.x, vt.z);
  if (leo === 'dat') {
    P.x += vt.x * dt;
    P.z += vt.z * dt;
    giuTrong(P);
    P.y = cao(P.x, P.z);
  }
  capNhatLeo(t, dt);
  if (leo === 'dat' && v > .3) {
    em.rotation.y = quay(em.rotation.y, Math.atan2(vt.x, vt.z), 10, dt);
    if (t - lucKeo > 1.2 && !keo) goc -= ix * .75 * dt;
  }
  if (leo === 'dat') em.userData.di(v, dt);
  uPlayer.value.copy(P);
  if (leo === 'dat' && (buoc += v * dt) > .62) { buoc = 0; ben = -ben; inDau(P.x, P.z, em.rotation.y, ben); }
  denNguoi.position.set(P.x + sin(goc) * 1.3, P.y + 1.9, P.z + cos(goc) * 1.3);   // rọi từ phía máy quay

  /* người đồng hành đi cạnh */
  if (tt === 'sang' && !anhLeo(dt)) {
    const a = em.rotation.y, A = anh.position, dx = P.x - cos(a) * .8 - A.x, dz = P.z + sin(a) * .8 - A.z, d = hypot(dx, dz), va = min(d * 3.4, 5.4);
    if (d > .03) { A.x += dx / d * va * dt; A.z += dz / d * va * dt; }
    giuTrong(A, .2);
    em.userData.nam = d < .35 ? -.78 : 0;
    anh.userData.nam = d < .35 ? .43 : 0;
    A.y = cao(A.x, A.z);
    anh.rotation.y = quay(anh.rotation.y, d > .5 ? Math.atan2(dx, dz) : a, 8, dt);
    anh.userData.di(d > .05 ? va : 0, dt);
  }

  /* ảnh */
  let gan = null, dGan = 1e9, moi = null, dMoi = 1e9;
  for (const k of khung) {
    const d = hypot(k.x - P.x, k.z - P.z);
    const dCam = camera.position.distanceTo(k.g.position), che = dCam < camera.position.distanceTo(P) + .6;
    k.mo = damp(k.mo, che ? smooth(4, 7, dCam) : 1, 9, dt);          // ảnh đứng giữa máy quay và nhân vật thì mờ đi
    k.b.material.opacity = k.mo;
    k.g.visible = tt !== 'mo-dau' && k.mo > .02;
    k.g.position.y = k.y + sin(t * .9 + k.pha) * .09;
    k.g.rotation.y = Math.atan2(camera.position.x - k.x, camera.position.z - k.z);
    k.g.rotation.z = sin(t * .7 + k.pha) * .025;
    k.q.material.opacity = damp(k.q.material.opacity, (k.xem ? .2 : .42 + .14 * sin(t * 2 + k.pha)) * (1 - ngay * .6) * k.mo, 4, dt);
    if (d < dGan) { dGan = d; gan = k; }
    if (!k.xem && d < dMoi) { dMoi = d; moi = k; }
  }
  if (tt === 'di' && moi && dMoi < 3.4) {
    moi.xem = true;
    capNhatDem();
    noi(moi.chu.loi);
    const s = daXem();
    no(moi.x, moi.y, moi.z, 50, 2.4, 1.8);
    keng(72 + [0, 2, 4, 7, 9, 12, 14][s % 7], 79);
    if (s === khung.length) { doi('cho'); setTimeout(thaQua, 4200); }
  }
  dan.visible = leo === 'dat' && ((tt === 'di' && !!moi) || (tt === 'qua' && t - tTT > 2));
  if (dan.visible) {
    const dx = (tt === 'qua' ? QX : moi.x) - P.x, dz = (tt === 'qua' ? QZ : moi.z) - P.z, d = hypot(dx, dz) || 1, b = min(3.2, max(d - 1, .3));
    let x = P.x + dx / d * b, z = P.z + dz / d * b;
    const r = hypot(x, z) || 1, D = dan.position;
    if (r < 4) { x *= 4 / r; z *= 4 / r; }
    D.x = damp(D.x, x, 3, dt);
    D.z = damp(D.z, z, 3, dt);
    D.y = cao(D.x, D.z) + 1.35 + sin(t * 2.4) * .2;
  }

  /* cây thông sáng dần theo số ảnh đã xem */
  const tl = khung.length ? daXem() / khung.length : 1;
  uSang.value = damp(uSang.value, tt === 'mo-dau' ? 1 : .1 + .9 * tl, 1.6, dt);
  uSao.value = damp(uSao.value, tt === 'mo-dau' || tl === 1 ? 1 : 0, 1.2, dt);
  matSao.emissiveIntensity = .05 + uSao.value * 1.9;
  quangSao.material.opacity = uSao.value * (.75 + .15 * sin(t * 3)) * (1 - ngay * .5);
  if (!itChuyenDong) sao.rotation.y = t * .5;
  denCay.intensity = (16 + 110 * uSang.value) * (1 - ngay * .6) * (1 - .75 * min(1, uQua.value));   // nhường sáng cho hộp quà
  quangCay.material.opacity = (.04 + .15 * uSang.value) * (1 - ngay * .8);

  /* hộp quà */
  if (qua.visible) {
    const s = t - tTT;
    if (tt === 'qua') {
      const y = s < 1.1 ? 13 * (1 - (s / 1.1) ** 2) : abs(sin((s - 1.1) * 7)) * Math.exp(-(s - 1.1) * 3.4) * 1.1;
      qua.position.y = cao(QX, QZ) + y;
      qua.rotation.y = .5 + max(0, 1.1 - s) * 2;
    } else {                                                        // nắp bay lên, lộn một vòng rồi rơi xuống cạnh hộp
      const m = tt === 'mo' ? min(s, 1.1) : 1.1;
      nap.position.set(m * 1.45, max(1.05 + 4.6 * m - 5.1 * m * m, .02), m * .3);
      nap.rotation.z = -TAU * m / 1.1;
    }
    const thoi = tt === 'mo' ? 1.5 : tt === 'sang' ? .55 : .9 + .1 * sin(t * 2.5), n = 1 - ngay * .7;
    uQua.value = damp(uQua.value, (tt === 'qua' && s < 1.1 ? .35 : thoi) * n, 2.5, dt);
    const q = uQua.value;
    quangQua.material.opacity = min(.9, .34 * q);
    quangQua.scale.setScalar(6 + 1.5 * q);
    tia[0].material.opacity = min(1, .85 * q); tia[1].material.opacity = min(1, .6 * q);
    if (!itChuyenDong) { tia[0].material.rotation = t * .16; tia[1].material.rotation = -t * .23; }
    tia[0].scale.setScalar(9.5 * (.9 + .12 * q + .04 * sin(t * 1.7)));
    vongSang.material.opacity = .42 * q * smooth(4, 0, qua.position.y - cao(QX, QZ));
    denQua.intensity = 13 * q;
  }
  bayBuom(t, dt);
  quangBuom.material.opacity = .34 * (1 - ngay * .7);

  /* nút hành động */
  const dThang = hypot(P.x - CHAN.x, P.z - CHAN.z);
  if (dangDi && !daGoiY && tt !== 'sang' && dThang < 7 && t > hetLoi) { daGoiY = true; noi(NOEL.maiNha.goiY, em, 4.5); }
  const dq = hypot(P.x - QX, P.z - QZ);
  if (tt === 'qua' && t - tTT > 2 && dq < 3) { if (hanhDong !== moQua) datHD('Mở quà', moQua); }
  else if (dangDi && gan && dGan < 3.6) {
    if (!hanhDong || hanhDong.k !== gan) { const k = gan, f = () => phongTo(k); f.k = k; datHD('Xem ảnh lớn', f); }
  } else if (dangDi && dThang < 1.9) { if (hanhDong !== leoLen) datHD('Leo lên mái nhà', leoLen); }
  else if (hanhDong && hanhDong !== leoXuong) datHD();

  /* trời sáng; lên mái thì đêm quay lại để còn ngắm sao */
  const dich = tt === 'sang' && (leo === 'dat' || leo === 'xuong') ? 1 : 0;
  if (ngay !== dich) {
    ngay = dich ? min(1, ngay + dt / 8) : max(0, ngay - dt / 4);
    const k = uDay.value = smooth(0, 1, ngay), l = (c, a) => c.copy(DEM[a]).lerp(NGAY[a], k);
    l(scene.fog.color, 'fog'); l(hemi.color, 'hemi'); l(hemi.groundColor, 'dat'); l(sun.color, 'sun'); l(vet.material.color, 'vet');
    hemi.intensity = .55 + 1.35 * k;
    sun.intensity = .75 + 1.15 * k;
    sun.position.set(40 - 90 * k, 60 - 28 * k, -30);
    denNguoi.intensity = 7 * (1 - k);
    matTrang.opacity = 1 - k;
    quangTrang.material.opacity = .55 * (1 - k);
    matTroi.material.opacity = k * .9;
    bong.opacity = .6 - .25 * k;
  }
  if (tt === 'sang' && t - tTT < 16 && random() < dt * 1.5) {
    const a = random() * TAU;
    no(cos(a) * rnd(4, 9), rnd(8, 13), sin(a) * rnd(4, 9), 60, 4, 2);
  }

  /* tia sáng */
  const h = Math.exp(-1.1 * dt);
  for (let i = 0; i < NB; i++) {
    if (bl[i] <= 0) continue;
    const w = bv[i];
    bl[i] -= dt;
    w[0] *= h; w[2] *= h; w[1] = w[1] * h - 2.6 * dt;
    for (let j = 0; j < 3; j++) bp[i * 3 + j] += w[j] * dt;
    bc[i * 4 + 3] = clamp(bl[i], 0, 1);
    if (bl[i] <= 0) bp[i * 3 + 1] = -99;
  }
  bg.attributes.position.needsUpdate = bg.attributes.color.needsUpdate = true;

  /* máy quay */
  const doc9 = camera.aspect < .8;
  if (tt === 'mo-dau') {
    const a = itChuyenDong ? .35 : .35 + sin(t * .09) * .35, r = doc9 ? 25 : 20;
    camera.position.set(sin(a) * r, 3.2, cos(a) * r);
    nhin.set(0, doc9 ? 2.2 : 2.6, 0);
  } else {
    xa = damp(xa, tt === 'mo' ? 6.4 : tt === 'sang' && t - tTT < 5 ? 7 : 5.6, 2, dt);
    vCam.set(P.x + sin(goc) * cos(doc) * xa, P.y + 1.35 + sin(doc) * xa, P.z + cos(goc) * cos(doc) * xa);
    const r = hypot(vCam.x, vCam.z) || 1;
    if (r < 4.2) { vCam.x *= 4.2 / r; vCam.z *= 4.2 / r; vCam.y += (4.2 - r) * .8; }
    vCam.y = max(vCam.y, cao(vCam.x, vCam.z) + .7);
    vNhin.set(P.x, P.y + 1.6, P.z);
    if (leo === 'dat') {                                             // máy quay không chui vào nhà
      for (let i = 1; i <= 16; i++) {
        V0.lerpVectors(vNhin, vCam, i / 16);
        const [x, z] = vaoTrong(V0.x, V0.z);
        if (abs(x) < 3.4 && abs(z) < 2.9 && V0.y < NY + mai(z) + .35) { vCam.lerpVectors(vNhin, vCam, max(.12, (i - 1) / 16)); break; }
      }
    } else if (leo === 'ngoi') {                                     // đứng sau lưng, nhìn ra trời
      const l = anh.visible ? CHO_ANH : 0, x = P.x + l * cos(NR), z = P.z - l * sin(NR);
      const lui = camera.aspect < .8 ? 5.6 : 4.7;
      vCam.set(x + sin(goc) * lui, P.y + 1.75, z + cos(goc) * lui);
      vNhin.set(vCam.x - sin(goc) * cos(ngua) * 9, vCam.y + sin(ngua) * 9, vCam.z - cos(goc) * cos(ngua) * 9);
    }
    const k = leo === 'ngoi' ? 3.2 : tt === 'di' && t - tTT < 2.5 ? 1.8 : 7;
    camera.position.lerp(vCam, 1 - Math.exp(-k * dt));
    nhin.lerp(vNhin, 1 - Math.exp(-(k + 2) * dt));
  }
  camera.lookAt(nhin);
  const fov = (camera.aspect < .8 ? 66 : 52) + 10 * uNgam.value;     // mở rộng góc nhìn khi ngắm trời
  if (abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position);
  uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * PI / 360));

  /* bong bóng lời thoại */
  const coLoi = t < hetLoi && !thu.open && !xem.open;
  hien(oLoi, coLoi);
  if (coLoi) {
    camera.updateMatrixWorld();
    V.copy(loiCua.position);
    const ngang = camera.aspect > 1;                                 // màn ngang: đặt cạnh đầu, màn dọc: đặt dưới chân, để không che ảnh
    let phai = false;
    if (anh.visible) {                                               // quay ra phía không có người kia
      const kia = (loiCua === anh ? em : anh).position;
      phai = (loiCua.position.x - kia.x) * cos(goc) - (loiCua.position.z - kia.z) * sin(goc) > 0;
    }
    const tren = !ngang && leo === 'ngoi';                           // màn dọc trên mái: đặt trên đầu
    V.y += ngang ? (leo === 'ngoi' ? 1.1 : 1.45) : tren ? 1.75 : -.12;
    V.project(camera);
    oLoi.className = ngang ? (phai ? 'phai' : 'trai') : tren ? '' : 'duoi';
    const w = oLoi.offsetWidth / 2 + 10, lech = ngang ? (phai ? 1 : -1) * (w + innerHeight * .085) : 0;
    oLoi.style.transform = `translate(${clamp((V.x + 1) / 2 * innerWidth + lech, w, innerWidth - w)}px,${clamp((1 - V.y) / 2 * innerHeight, 140, innerHeight - 20)}px) translate(-50%,${ngang ? -50 : tren ? -100 : 0}%)`;
  }
}

// Máy yếu: đo mỗi 2 giây, dưới 32 khung hình/giây thì bớt độ nét và bớt cỏ (tối đa 4 lần)
let truoc = performance.now(), dem = 0, moc = truoc, lanGiam = 0;
function tuGiam(bay) {
  dem++;
  if (bay - moc < 2000) return;
  const fps = dem * 1000 / (bay - moc);
  dem = 0;
  moc = bay;
  if (fps < 32 && lanGiam < 4 && !document.hidden && bay > 4000) {
    lanGiam++;
    renderer.setPixelRatio(max(.7, renderer.getPixelRatio() * .8));
    resize();
    luoiCo.instanceCount = luoiCo.instanceCount * .75 | 0;
  }
}
renderer.setAnimationLoop(bay => {
  const dt = clamp((bay - truoc) / 1000, 0, .05);
  truoc = bay;
  tuGiam(bay);
  capNhat(dt);
  renderer.render(scene, camera);
});
dungAnh();
window.noel = { em, khung, scene, camera, renderer, capNhat, get trangThai() { return tt; }, get leo() { return leo; }, set goc(v) { goc = v; } };   // tiện kiểm tra trong console
})();
