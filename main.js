(() => {
'use strict';
const $ = s => document.querySelector(s);
const { PI, sin, cos, min, max, abs, hypot, random } = Math;
const TAU = PI * 2;
const rnd = (a, b) => a + random() * (b - a);
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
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

// Mặt tuyết gợn sóng, phẳng dần ở giữa
const cao = (x, z) => {
  const r = hypot(x, z);
  return (sin(x * .11 + 1) * cos(z * .09) * .9 + sin(x * .23 + z * .17) * .3) * smooth(5, 22, r) + smooth(38, 90, r) * 7;
};

/* Bầu trời: đêm có cực quang và sao, sáng ra thì ửng hồng */
const sky = new THREE.Mesh(new THREE.SphereGeometry(250, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { uTime, uDay },
  vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    varying vec3 v; uniform float uTime, uDay;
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
      gl_FragColor = vec4(mix(dem + cq, sang, uDay), 1.);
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
  vA = .85*(1. - uDay*.35); size *= step(1.6, distance(p, cameraPosition));`, {}, THREE.NormalBlending);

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
  blob(1.2, g);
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
  let pha = 0, bien = 0;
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
  const d = mat(0xc8303b, { roughness: .5 }), v = mat(0xf0c265, { roughness: .35, metalness: .25 });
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
  doc = clamp(doc + dy * .004, .04, .95);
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
const quay = (a, b, k, dt) => a + Math.atan2(sin(b - a), cos(b - a)) * (1 - Math.exp(-k * dt));
// Không cho đi xuyên cây thông, hộp quà hay ra khỏi cánh đồng
function giuTrong(p, lui = .4) {
  const r = hypot(p.x, p.z) || 1, m = R_CAY + lui;
  if (r < m) { p.x *= m / r; p.z *= m / r; }
  else if (r > 33) { p.x *= 33 / r; p.z *= 33 / r; }
  if (qua.visible) {
    const dx = p.x - QX, dz = p.z - QZ, d = hypot(dx, dz);
    if (d < 1.25) { p.x = QX + (d ? dx / d : 0) * 1.25; p.z = QZ + (d ? dz / d : 1) * 1.25; }
  }
}

function capNhat(dt) {
  const t = uTime.value += dt, P = em.position;
  const dangDi = ['di', 'cho', 'qua', 'sang'].includes(tt) && !thu.open && !xem.open;

  /* đi */
  let ix = 0, iz = 0;
  if (dangDi) {
    ix = phim.has('p') - phim.has('t') + can.x;
    iz = phim.has('x') - phim.has('l') + can.y;
    const l = hypot(ix, iz);
    if (l > 1) { ix /= l; iz /= l; }
  }
  const V0 = 4.3;
  vt.x = damp(vt.x, (ix * cos(goc) + iz * sin(goc)) * V0, 9, dt);
  vt.z = damp(vt.z, (-ix * sin(goc) + iz * cos(goc)) * V0, 9, dt);
  const v = hypot(vt.x, vt.z);
  P.x += vt.x * dt;
  P.z += vt.z * dt;
  giuTrong(P);
  P.y = cao(P.x, P.z);
  if (v > .3) {
    em.rotation.y = quay(em.rotation.y, Math.atan2(vt.x, vt.z), 10, dt);
    if (t - lucKeo > 1.2 && !keo) goc -= ix * .75 * dt;
  }
  em.userData.di(v, dt);
  uPlayer.value.copy(P);
  if ((buoc += v * dt) > .62) { buoc = 0; ben = -ben; inDau(P.x, P.z, em.rotation.y, ben); }
  denNguoi.position.set(P.x + sin(goc) * 1.3, P.y + 1.9, P.z + cos(goc) * 1.3);   // rọi từ phía máy quay

  /* người đồng hành đi cạnh */
  if (tt === 'sang') {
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
  dan.visible = (tt === 'di' && !!moi) || (tt === 'qua' && t - tTT > 2);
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
  denCay.intensity = (16 + 110 * uSang.value) * (1 - ngay * .6);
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
    quangQua.material.opacity = (tt === 'mo' ? .9 : .45 + .12 * sin(t * 2.5)) * (1 - ngay * .7);
  }

  /* nút hành động */
  const dq = hypot(P.x - QX, P.z - QZ);
  if (tt === 'qua' && t - tTT > 2 && dq < 3) { if (hanhDong !== moQua) datHD('Mở quà', moQua); }
  else if (dangDi && gan && dGan < 3.6) {
    if (!hanhDong || hanhDong.k !== gan) { const k = gan, f = () => phongTo(k); f.k = k; datHD('Xem ảnh lớn', f); }
  } else if (hanhDong) datHD();

  /* trời sáng */
  if (tt === 'sang' && ngay < 1) {
    ngay = min(1, ngay + dt / 8);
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
    const k = tt === 'di' && t - tTT < 2.5 ? 1.8 : 7;
    camera.position.lerp(vCam, 1 - Math.exp(-k * dt));
    nhin.lerp(vNhin.set(P.x, P.y + 1.6, P.z), 1 - Math.exp(-(k + 2) * dt));
  }
  camera.lookAt(nhin);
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
    V.y += ngang ? 1.45 : -.12;
    V.project(camera);
    oLoi.className = ngang ? (phai ? 'phai' : 'trai') : 'duoi';
    const w = oLoi.offsetWidth / 2 + 10, lech = ngang ? (phai ? 1 : -1) * (w + innerHeight * .085) : 0;
    oLoi.style.transform = `translate(${clamp((V.x + 1) / 2 * innerWidth + lech, w, innerWidth - w)}px,${clamp((1 - V.y) / 2 * innerHeight, 140, innerHeight - 20)}px) translate(-50%,${ngang ? -50 : 0}%)`;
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
window.noel = { em, khung, camera, renderer, capNhat, get trangThai() { return tt; }, set goc(v) { goc = v; } };   // tiện kiểm tra trong console
})();
