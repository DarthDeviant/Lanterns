import * as T from './assets/three.js?v=5';
const pi = Math.PI,
  tau = 2 * pi;
const V = (x, y, z) => new T.Vector3(x, y, z);
const vertexShader = `
uniform float quilt,flexion,inside;
varying vec3 pos, eye, n;
void main(){
  pos=position;
  vec3 p=position;
  vec3 normalDir=normal;
  if(quilt>0. && flexion>.001){
    if(quilt<1.5){
      // Roll the finger pocket around the knuckle line. Rotate the surface
      // normals with the fabric so the highlights follow the moving fold.
      float t=max(0.,p.y-.055);
      float k=inside*flexion*3.72;
      float theta=k*t;
      float c=cos(theta),s=sin(theta);
      p.y+=s/k-t-s*p.z;
      p.z=(1.-c)/k+c*p.z;
      normalDir.yz=mat2(c,s,-s,c)*normalDir.yz;
      p.x*=1.+.074*flexion*smoothstep(-.3,.15,p.y);
    }else{
      // Wrap the thumb across the folded fingers, leaving its base fixed.
      float u=clamp((p.y+.27)/.617,0.,1.);
      float mid=mix(-.118,-.237,min(u/.217,1.));
      mid=mix(mid,-.396,clamp((u-.217)/.407,0.,1.));
      mid=mix(mid,-.433,clamp((u-.624)/.22,0.,1.));
      float a=-flexion*1.52*smoothstep(.22,.62,u);
      float r=p.x-mid;
      float arc=sin(u*3.14159);
      p.x=mix(mid,-.18-.305*arc+.38*u,flexion)+r*cos(a);
      p.y=mix(p.y,-.27+.17*u+.055*arc,flexion)+r*sin(a);
      p.z+=inside*.55*flexion*smoothstep(.08,.72,u);
      normalDir.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*normalDir.xy;
    }
  }
  eye=(modelViewMatrix*vec4(p,1.)).xyz;
  n=normalMatrix*normalDir;
  gl_Position=projectionMatrix*vec4(eye,1.);
}`;
const fragmentShader = `
uniform sampler2D grain;
uniform vec2 origin;
uniform float clock,fill,release,variant,shell,pane,quilt;
varying vec3 pos, eye, n;
float noise(vec2 p){return texture2D(grain,p/128.).r;}
float cloud(vec2 p){
 return noise(p)*.49+noise(p*2.15)*.29+noise(p*4.4)*.14+noise(p*9.2)*.08;
}
void main(){
 vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
 vec2 uv=eye.xy;
 vec2 drift=vec2(.29,-.41)*clock;
 float wave=cloud(uv*4.+drift);
 float ch=cloud(uv*7.+wave*3.6-drift);
 float edge=cloud(uv*13.+ch*3.+clock*.12);
 float detail=cloud(uv*23.+wave*3.+drift);
 float h=variant==1.? length(uv)*.74 : length(uv-origin)*.584;
 float spread=fill*1.48-h-.22*edge-.12*detail+.06;
 float tear=length(uv)-release*1.58+(edge-.4)*.31+detail*.082;
 float mask=release>0.?min(spread,tear):spread;
 if(mask<0.)discard;
 float front=1.-smoothstep(0.,.072,mask);
 float fresnel=pow(1.-abs(N.z),1.8);
 vec3 R=reflect(vec3(0.,0.,-1.),N);
 vec3 sun=normalize(vec3(-.55,.64,.62));
 float key=max(0.,dot(N,sun));
 float back=max(0.,dot(N,normalize(vec3(.85,.36,-.14))));
 float strip=exp(-pow(abs(R.y-.34+.18*R.x)*12.,2.));
 float seam=1.;
 if(quilt>0.){
   vec2 m=abs(sin(vec2(pos.x+pos.y,pos.x-pos.y)*15.));
   seam=.67+.33*smoothstep(.0,.29,min(m.x,m.y));
 }
 float t=wave*.21+ch*.37+edge*.27+detail*.15;
 float glass=smoothstep(.27,.79,t+.16*N.x+.085*R.y);
 vec3 color=mix(vec3(.003,.18,.19),vec3(.01,.89,.45),glass);
 color=mix(color,vec3(.06,1.,.82),smoothstep(.48,.76,t)*.73);
 color*=.57+.57*key+.37*back;
 color+=vec3(.08,.38,.26)*fresnel;
 color+=vec3(.66,1.,.92)*(pow(key,38.)*.91+.58*pow(back,18.)+strip*.35*glass);
 color+=vec3(.31,.84,.56)*pow(max(0.,1.-abs(ch-.61)*14.),3.)*(.17+.18*wave);
 color*=seam;
 float a=.90+fresnel*.08;
 if(pane>0.){
    color=mix(vec3(.0,.64,.44),vec3(.67,1.,.87),glass*.77);
    color+=.37*strip+pow(key,15.)*.55;
    a=.135+fresnel*.27+glass*.08+.21*pow(key,20.);
    if(variant>.5 && abs(N.z)<.995){
     float ripple=sin(30.*length(uv)-3.*clock+15.*wave+6.*ch);
     color+=vec3(.01,.05,.035)*ripple+.1*edge;
     a+=.32*fresnel;
    }
 }
 if(shell>0.)color=color*.76+vec3(.0,.23,.09);
 if(fill<.999||release>0.){
    color+=vec3(.59,1.,.76)*front;
    a=mix(a,.96,front);
 }
 gl_FragColor=vec4(color,a);
}`;
function makeGrain() {
  const a = new Uint8Array(128 * 128 * 4);
  let seed = 37;
  for (let i = 0; i < a.length; i++) a[i] = (seed = (seed * 16807) % 2147483647) % 256;
  const tex = new T.DataTexture(a, 128, 128, T.RGBAFormat);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
const shared = {
  flexion: { value: 0 },
  inside: { value: 1 },
  origin: { value: new T.Vector2() },
  clock: { value: 0 },
  grain: { value: makeGrain() },
  fill: { value: 1 },
  release: { value: 0 },
  variant: { value: 0 },
};
function jade(shell = 0, pane = 0, quilt = 0) {
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: !pane,
    side: T.DoubleSide,
    uniforms: { ...shared, shell: { value: shell }, pane: { value: pane }, quilt: { value: quilt } },
  });
}
const green = jade(),
  rim = jade(1),
  glass = jade(0, 1),
  stitched = jade(0, 0, 1),
  thumbFabric = jade(0, 0, 2);
function add(parent, g, m = green, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function box(parent, x, y, z, w, h, d, r = 0.02, m = green) {
  return add(parent, new T.RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
}
function oval(parent, x, y, z, w, h, d, m = green) {
  const o = add(parent, new T.SphereGeometry(1, 24, 16), m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function circle(parent, y, r, w, m = rim) {
  const o = add(parent, new T.TorusGeometry(r, w, 8, 64), m, 0, y, 0);
  o.rotation.x = pi / 2;
  return o;
}
function spun(parent, pts, m = green) {
  return add(
    parent,
    new T.LatheGeometry(
      pts.map((a) => new T.Vector2(...a)),
      72,
    ),
    m,
  );
}
function tube(parent, path, r, m = green) {
  return add(
    parent,
    new T.TubeGeometry(new T.CatmullRomCurve3(path.map((a) => V(...a))), 28, r, 9, false),
    m,
  );
}
function horn(root) {
  const g = group(root);
  g.rotation.set(0.72, 0, -0.75, 'ZXY');
  spun(g, [
    [0.02, -0.7],
    [0.137, -0.71],
    [0.18, -0.62],
    [0.15, -0.52],
    [0.182, -0.38],
    [0.253, -0.1],
    [0.35, 0.121],
    [0.484, 0.302],
    [0.66, 0.433],
    [0.756, 0.465],
    [0.754, 0.512],
    [0.65, 0.498],
    [0.465, 0.38],
    [0.316, 0.22],
    [0.191, 0.033],
    [0.13, -0.12],
    [0.02, -0.14],
  ]);
  circle(g, 0.49, 0.75, 0.032);
  circle(g, -0.54, 0.164, 0.029);
  spun(
    g,
    [
      [0.01, -0.21],
      [0.14, -0.2],
      [0.162, 0.056],
      [0.098, 0.35],
      [0.099, 0.489],
      [0.08, 0.515],
      [0, 0.517],
    ],
    rim,
  );
  circle(g, 0.07, 0.158, 0.018);
  circle(g, 0.465, 0.099, 0.013);
  box(g, 0, -0.47, -0.26, 0.123, 0.19, 0.36, 0.05).rotation.x = 0.35;
  g.position.set(-0.071, -0.084, 0);
}
function cube(g) {
  const r = 0.567;
  box(g, 0, 0, 0, 2 * r, 2 * r, 2 * r, 0.018, glass).renderOrder = 4;
  for (let a of [-r, r])
    for (let b of [-r, r]) {
      box(g, 0, a, b, 2 * r + 0.014, 0.016, 0.016, 0.006, rim);
      box(g, a, 0, b, 0.016, 2 * r + 0.014, 0.016, 0.006, rim);
      box(g, a, b, 0, 0.016, 0.016, 2 * r + 0.014, 0.006, rim);
    }
  g.rotation.set(0.37, -0.52, 0.02);
}
function claw(root) {
  const g = group(root);
  g.rotation.set(0.41, 0, -0.77, 'ZXY');
  spun(g, [
    [0, -0.926],
    [0.16, -0.922],
    [0.165, -0.872],
    [0.086, -0.835],
    [0.078, -0.37],
    [0.24, -0.34],
    [0.261, -0.298],
    [0.25, -0.21],
    [0.155, -0.154],
    [0, -0.15],
  ]);
  circle(g, -0.29, 0.26, 0.03);
  for (let i = 0; i < 4; i++) {
    const leg = group(g);
    leg.rotation.y = (i * pi) / 2 + 0.3;
    const hinge = group(leg, 0, -0.212, 0.144);
    hinge.userData.jaw = true;
    box(hinge, 0, 0.29, 0.174, 0.117, 0.727, 0.084, 0.016).rotation.x = 0.548;
    box(hinge, 0, 0.79, 0.303, 0.106, 0.413, 0.066, 0.014).rotation.x = -0.259;
    box(hinge, 0, 0.996, 0.182, 0.117, 0.052, 0.174, 0.016).rotation.x = 0.21;
    for (const [y, z] of [
      [0, 0],
      [0.6, 0.352],
    ]) {
      add(hinge, new T.CylinderGeometry(0.07, 0.07, 0.165, 24), rim, 0, y, z).rotation.z = pi / 2;
    }
    box(hinge, 0, 0.24, 0.053, 0.042, 0.53, 0.046).rotation.x = 0.22;
  }
}
function muzzle(g) {
  g.rotation.set(0.18, -0.35, 0.03);
  const path = (height, r, arc = 1.79) =>
    Array.from({ length: 20 }, (_, i) => {
      const u = (i / 19 - 0.5) * arc * 2;
      return [r * Math.sin(u), height + 0.055 * Math.cos(u), r * Math.cos(u)];
    });
  for (let y of [-0.24, 0.19]) tube(g, path(y, 0.674), 0.052, rim);
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.28;
    const bar = box(
      g,
      0.674 * Math.sin(a),
      0.055 * Math.cos(a),
      0.674 * Math.cos(a),
      0.053,
      0.452,
      0.06,
      0.015,
    );
    bar.rotation.y = a;
  }
  spun(g, [
    [0.0, -0.58],
    [0.29, -0.55],
    [0.518, -0.439],
    [0.674, -0.244],
    [0.665, -0.21],
    [0.57, -0.29],
    [0.33, -0.434],
    [0, -0.455],
  ]);
  for (let s of [-1, 1]) {
    tube(
      g,
      [
        [s * 0.67, -0.25, -0.12],
        [s * 0.72, 0.1, -0.18],
        [s * 0.63, 0.41, -0.24],
        [s * 0.42, 0.63, -0.27],
        [0, 0.68, -0.27],
      ],
      0.042,
    );
    tube(
      g,
      [
        [s * 0.66, 0.02, -0.16],
        [s * 0.59, 0.06, -0.49],
        [s * 0.28, 0.08, -0.68],
        [0, 0.085, -0.69],
      ],
      0.031,
    );
    oval(g, s * 0.686, 0.039, -0.16, 0.086, 0.095, 0.091, rim);
  }
}
// Reinforce the floating cage with cheek guards, a brow and a translucent
// crown. The open band between the brow and the muzzle keeps the eyes clear.
function helmet(root) {
  const guard = group(root, 0, -0.283, 0.015);
  muzzle(guard);
  guard.rotation.set(0, 0, 0);
  guard.scale.set(0.96, 0.85, 0.95);
  // The loose straps of the floating muzzle are replaced by a fitted headband.
  for (const o of guard.children.slice(16)) o.visible = false;
  const arc = (y, r, z, dy = 0) =>
    Array.from({ length: 23 }, (_, i) => {
      const a = (i / 22 - 0.5) * 3.35;
      return [r * Math.sin(a), y + dy * Math.cos(a), z * Math.cos(a)];
    });
  tube(root, arc(0.34, 0.69, 0.62, 0.056), 0.046, rim);
  tube(root, arc(0.445, 0.672, 0.58, 0.055), 0.022, green);
  const hood = new T.SphereGeometry(1, 48, 22, 0, tau, 0, 1.52);
  const dome = add(root, hood, glass, 0, 0.365, -0.035);
  dome.scale.set(0.688, 0.549, 0.674);
  for (const s of [-1, 1]) {
    const hinge = group(root, s * 0.677, 0.024, -0.06);
    hinge.rotation.y = (s * pi) / 2;
    for (const [r, z, m] of [
      [0.174, 0, green],
      [0.126, 0.049, rim],
      [0.076, 0.092, green],
    ]) {
      const disc = add(hinge, new T.CylinderGeometry(r, r, 0.06, 48), m, 0, 0, z);
      disc.rotation.x = pi / 2;
    }
    tube(
      root,
      [
        [s * 0.59, -0.47, 0.27],
        [s * 0.66, -0.24, 0.13],
        [s * 0.68, 0.01, 0],
        [s * 0.68, 0.33, 0.09],
        [s * 0.55, 0.55, 0.234],
      ],
      0.073,
    );
    tube(
      root,
      [
        [s * 0.57, -0.25, 0.39],
        [s * 0.62, -0.12, 0.34],
        [s * 0.664, 0.11, 0.2],
        [s * 0.63, 0.34, 0.25],
      ],
      0.036,
      rim,
    );
    tube(
      root,
      [
        [s * 0.61, 0.362, 0.28],
        [s * 0.52, 0.64, 0.24],
        [s * 0.295, 0.843, 0.14],
        [0, 0.91, 0],
      ],
      0.032,
      rim,
    );
    tube(
      root,
      [
        [s * 0.108, 0.41, 0.63],
        [s * 0.144, 0.592, 0.58],
        [s * 0.128, 0.797, 0.374],
        [s * 0.109, 0.916, -0.02],
      ],
      0.025,
      green,
    );
  }
  const badge = group(root, 0, 0.52, 0.62);
  badge.rotation.x = -0.2;
  add(badge, new T.TorusGeometry(0.088, 0.02, 12, 56), rim);
  for (const s of [-1, 1]) box(badge, 0, s * 0.09, 0, 0.222, 0.033, 0.04, 0.01, rim);
}

// Cross sections follow the cuff, palm, finger pads and tips. Stitch channels
// displace both surfaces of the oven mitts along a bias-cut diamond grid.
function loft(parent, rows, quilt = false) {
  const pos = [],
    idx = [],
    steps = quilt ? 102 : 44,
    sub = quilt ? 10 : 4;
  for (let j = 0; j <= (rows.length - 1) * sub; j++) {
    const k = Math.min(rows.length - 2, Math.floor(j / sub)),
      f = j / sub - k;
    const [y, x, z, w, d] = rows[k].map((v, i) => v + (rows[k + 1][i] - v) * f);
    for (let i = 0; i < steps; i++) {
      const a = (tau * i) / steps,
        xx = x + w * Math.cos(a);
      let p = 0;
      if (quilt) p = 0.025 * (Math.abs(Math.sin(15 * (xx + y)) * Math.sin(15 * (xx - y))) ** 0.5 - 0.43);
      pos.push(xx, y, z + (d + p) * Math.sin(a));
      if (j) {
        const m = j * steps + i,
          b = j * steps + ((i + 1) % steps);
        idx.push(m - steps, m, b, b, b - steps, m - steps);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return add(parent, geo, quilt === 2 ? thumbFabric : quilt ? stitched : green);
}
function mitts(root) {
  tube(
    root,
    [
      [-0.266, -0.721, 0],
      [-0.14, -0.757, -0.03],
      [0, -0.75, 0],
      [0.15, -0.705, -0.015],
      [0.29, -0.615, 0],
    ],
    0.022,
    rim,
  );
  for (let s of [-1, 1]) {
    const g = group(root, 0.415 * s, -0.03 + s * 0.074, 0);
    g.scale.set(-s * 0.77, 0.86, 0.83);
    g.rotation.set(-0.15, s * 0.36, -s * 0.13);
    mitten(g);
  }
}
function mitten(g) {
  loft(
    g,
    [
      [-0.83, 0, 0, 0.368, 0.21],
      [-0.78, 0, 0, 0.37, 0.21],
      [-0.47, 0.005, 0, 0.32, 0.236],
      [-0.2, 0.038, 0, 0.374, 0.25],
      [0.065, 0.045, 0, 0.405, 0.261],
      [0.46, 0.056, 0.01, 0.398, 0.24],
      [0.61, 0.06, 0.03, 0.357, 0.219],
      [0.734, 0.053, 0.047, 0.274, 0.185],
      [0.805, 0.05, 0.05, 0.167, 0.113],
      [0.849, 0.038, 0.06, 0, 0.012],
    ],
    true,
  );
  loft(
    g,
    [
      [-0.27, -0.118, 0, 0.1, 0.101],
      [-0.136, -0.237, 0.012, 0.192, 0.183],
      [0.115, -0.396, 0.055, 0.161, 0.146],
      [0.25, -0.43, 0.092, 0.129, 0.102],
      [0.318, -0.437, 0.11, 0.088, 0.071],
      [0.347, -0.422, 0.117, 0, 0.005],
    ],
    2,
  );
  const cuff = circle(g, -0.83, 0.37, 0.029);
  cuff.scale.y = 0.6;
  oval(g, 0, -0.827, 0, 0.364, 0.023, 0.218);
  tube(
    g,
    [
      [-0.352, -0.75, 0],
      [-0.501, -0.86, 0],
      [-0.474, -0.926, 0],
      [-0.321, -0.81, 0],
    ],
    0.023,
  );
}
// The front half of a curved wrist strap. The arm occludes the back.
function cuff(g) {
  const strip = new T.CylinderGeometry(0.745, 0.745, 0.405, 52, 1, true, -pi / 2, pi);
  const leather = add(g, strip, green);
  leather.scale.z = 0.73;
  for (const y of [-0.196, 0.196]) {
    const curve = [];
    for (let j = 0; j <= 32; j++) {
      const a = (j / 32 - 0.5) * pi;
      curve.push([0.749 * Math.sin(a), y, 0.548 * Math.cos(a)]);
    }
    tube(g, curve, 0.024, rim);
  }
  for (let i of [-2, -1, 1, 2]) {
    const a = i * 0.42;
    const loop = add(
      g,
      new T.TorusGeometry(0.038, 0.012, 8, 20),
      rim,
      0.75 * Math.sin(a),
      0,
      0.55 * Math.cos(a),
    );
    loop.rotation.y = a;
  }
  box(g, 0, 0, 0.55, 0.395, 0.453, 0.055, 0.025, rim);
  box(g, 0, 0, 0.59, 0.312, 0.346, 0.044, 0.019);
  add(g, new T.TorusGeometry(0.097, 0.019, 8, 32), rim, 0, 0, 0.626);
  for (let y of [-0.1, 0.1]) box(g, 0, y, 0.626, 0.21, 0.031, 0.023, 0.006, rim);
}

function hand(g) {
  g.rotation.set(-0.09, -0.31, -0.09);
  loft(g, [
    [-0.91, 0.018, 0, 0.259, 0.166],
    [-0.69, 0.018, 0, 0.242, 0.16],
    [-0.54, 0.01, 0, 0.305, 0.203],
    [-0.36, -0.024, 0, 0.382, 0.241],
    [-0.143, -0.023, 0.015, 0.387, 0.233],
    [0.002, -0.021, 0, 0.364, 0.21],
    [0.109, -0.047, 0, 0.255, 0.161],
    [0.145, -0.08, 0, 0.002, 0.001],
  ]);
  oval(g, 0.013, -0.906, 0, 0.259, 0.019, 0.167);
  const fingers = [
    [-0.295, 0.075],
    [-0.106, 0.11],
    [0.098, 0.062],
    [0.278, -0.018],
  ];
  for (let i = 0; i < 4; i++) {
    const [x, y] = fingers[i];
    const f = group(g, x, y, 0);
    if (i === 1) {
      f.rotation.z = 0.014;
      loft(f, [
        [-0.18, 0, 0.05, 0.131, 0.153],
        [0, 0, 0.04, 0.108, 0.117],
        [0.196, 0, 0.025, 0.097, 0.107],
        [0.277, 0, 0.013, 0.104, 0.103],
        [0.38, 0.001, 0, 0.09, 0.094],
        [0.545, 0.003, 0, 0.087, 0.095],
        [0.613, 0.005, 0, 0.092, 0.087],
        [0.711, 0.005, 0.01, 0.088, 0.082],
        [0.776, 0.003, 0.012, 0.066, 0.064],
        [0.814, 0.004, 0.016, 0.006, 0.004],
      ]);
      for (const y of [0.27, 0.585])
        tube(
          f,
          [
            [-0.07, y, 0.069],
            [0, y - 0.008, 0.096],
            [0.064, y, 0.068],
          ],
          0.006,
          rim,
        );
    } else {
      const pinky = i === 3;
      f.scale.setScalar(pinky ? 0.86 : 0.99);
      f.rotation.z = (i - 1) * 0.055;
      oval(f, 0, -0.052, 0.065, 0.114, 0.151, 0.142);
      tube(
        f,
        [
          [0, -0.123, 0.033],
          [0, -0.007, 0.136],
          [0.005, -0.031, 0.244],
          [0, -0.191, 0.271],
          [0, -0.27, 0.223],
        ],
        0.103,
      );
      oval(f, 0, -0.165, 0.347, 0.069, 0.087, 0.027, rim);
    }
  }
  tube(
    g,
    [
      [-0.272, -0.466, 0.034],
      [-0.397, -0.32, 0.141],
      [-0.362, -0.233, 0.298],
      [-0.247, -0.223, 0.37],
      [-0.105, -0.246, 0.395],
    ],
    0.116,
  );
  oval(g, -0.127, -0.23, 0.486, 0.102, 0.076, 0.026, rim).rotation.z = -0.24;
  oval(g, -0.247, -0.439, 0.13, 0.18, 0.194, 0.131);
}
function shield(g) {
  // A closed, transparent shell with layered ripples and grazing highlights.
  const shell = add(g, new T.SphereGeometry(0.924, 64, 48), glass);
  shell.renderOrder = 4;
}
function grip(g, top, w = 0.054) {
  add(g, new T.CylinderGeometry(w, w * 1.08, top + 0.865, 24), green, 0, (top - 0.865) / 2, 0);
  for (let i = 0; i < 8; i++) circle(g, -0.8 + i * 0.038, w * 1.05, 0.009);
  circle(g, -0.838, w * 1.16, 0.013);
  oval(g, 0, -0.873, 0, w * 1.46, 0.057, w * 1.46, rim);
}
// Two bevels meet at a raised central ridge on each face.
function bladeGeometry(g, sections) {
  const v = [],
    idx = [];
  for (let i = 0; i < sections.length; i++) {
    const [y, w, d] = sections[i];
    v.push(-w, y, 0, 0, y, d, w, y, 0, 0, y, -d);
    if (i)
      for (let j = 0; j < 4; j++) {
        const a = i * 4 + j,
          b = i * 4 + ((j + 1) % 4);
        idx.push(a - 4, b - 4, a, a, b - 4, b);
      }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  shape.setIndex(idx);
  const geo = shape.toNonIndexed();
  geo.computeVertexNormals();
  add(g, geo);
}
function blade(g) {
  grip(g, -0.44);
  bladeGeometry(g, [
    [-0.52, 0.102, 0.044],
    [-0.388, 0.139, 0.054],
    [0.51, 0.09, 0.037],
    [0.76, 0.057, 0.023],
    [0.965, 0.001, 0.001],
  ]);
  for (const s of [-1, 1]) {
    tube(
      g,
      [
        [s * 0.127, -0.38, 0],
        [s * 0.106, 0.01, 0],
        [s * 0.09, 0.51, 0],
        [s * 0.055, 0.76, 0],
        [0, 0.961, 0],
      ],
      0.008,
      rim,
    );
    tube(
      g,
      [
        [0, -0.475, 0],
        [s * 0.174, -0.49, 0],
        [s * 0.296, -0.437, 0],
        [s * 0.355, -0.35, 0],
      ],
      0.037,
    );
    box(g, s * 0.35, -0.351, 0, 0.072, 0.145, 0.064, 0.013, rim).rotation.z = -s * 0.45;
  }
  oval(g, 0, -0.47, 0, 0.106, 0.1, 0.107, rim);
  g.rotation.z = -0.62;
}
function hammer(g) {
  grip(g, 0.63, 0.066);
  box(g, 0, 0.548, 0, 1.04, 0.429, 0.415, 0.05);
  for (const s of [-1, 1]) {
    box(g, s * 0.487, 0.548, 0, 0.162, 0.526, 0.519, 0.026, rim);
    box(g, s * 0.622, 0.548, 0, 0.123, 0.486, 0.472, 0.048);
    box(g, s * 0.285, 0.55, 0, 0.051, 0.449, 0.438, 0.022);
  }
  box(g, 0, 0.54, 0, 0.312, 0.554, 0.484, 0.054);
  for (const z of [-0.25, 0.25]) {
    add(g, new T.TorusGeometry(0.083, 0.016, 9, 32), rim, 0, 0.55, z);
    for (const s of [-1, 1]) box(g, 0, 0.55 + s * 0.097, z, 0.22, 0.025, 0.031, 0.006, rim);
  }
  circle(g, 0.253, 0.108, 0.037);
  g.rotation.z = -0.56;
  g.scale.setScalar(0.943);
}
function lance(g) {
  grip(g, 0.446, 0.034);
  for (const y of [0.305, 0.344, 0.39]) circle(g, y, 0.062, 0.016);
  bladeGeometry(g, [
    [0.33, 0.036, 0.025],
    [0.492, 0.159, 0.065],
    [0.657, 0.087, 0.043],
    [0.98, 0, 0],
  ]);
  for (const s of [-1, 1]) {
    tube(
      g,
      [
        [0, 0.31, 0],
        [s * 0.184, 0.456, 0],
        [s * 0.232, 0.555, 0],
        [s * 0.214, 0.705, 0],
      ],
      0.021,
      rim,
    );
    const tip = add(g, new T.CylinderGeometry(0, 0.035, 0.167, 16), rim, s * 0.194, 0.778, 0);
    tip.rotation.z = s * 0.26;
  }
  g.rotation.z = -0.64;
}
function band(g) {
  // A curved, perforated watch strap with clasp and tongue.
  const path = (y) => -0.37 * y * y;
  const gap = 0.027;
  const holes = Array.from({ length: 6 }, (_, i) => -0.52 + i * 0.175);
  for (let i = 0; i < holes.length + 1; i++) {
    const lo = i ? holes[i - 1] + gap : -0.71,
      hi = i < holes.length ? holes[i] - gap : 0.628;
    const y = (lo + hi) / 2;
    box(
      g,
      0,
      y,
      path(y),
      0.186,
      Math.hypot(hi - lo, path(hi) - path(lo)) + 0.009,
      0.052,
      0.008,
    ).rotation.x = Math.atan(-0.74 * y);
  }
  for (const y of holes)
    for (const s of [-1, 1])
      box(g, s * 0.059, y, path(y), 0.066, 0.073, 0.051, 0.006).rotation.x = Math.atan(-0.74 * y);
  for (const s of [-1, 1]) {
    tube(
      g,
      [
        [s * 0.083, -0.684, -0.169],
        [s * 0.083, -0.748, -0.216],
        [s * 0.071, -0.842, -0.337],
        [s * 0.028, -0.87, -0.385],
      ],
      0.024,
    );
    tube(
      g,
      [
        [s * 0.099, 0.58, -0.13],
        [s * 0.113, 0.67, -0.169],
        [s * 0.113, 0.817, -0.263],
        [0, 0.83, -0.277],
      ],
      0.022,
      rim,
    );
    tube(
      g,
      [
        [s * 0.091, -0.681, -0.172],
        [s * 0.091, -0.245, -0.019],
        [s * 0.091, 0.156, -0.011],
        [s * 0.091, 0.62, -0.14],
      ],
      0.011,
      rim,
    );
  }
  box(g, 0, 0.61, -0.129, 0.243, 0.075, 0.095, 0.018);
  tube(
    g,
    [
      [0, 0.605, -0.118],
      [0, 0.706, -0.144],
      [0, 0.854, -0.252],
    ],
    0.013,
    rim,
  );
  g.rotation.set(-0.09, -0.42, -0.28);
}
function drill(g) {
  spun(g, [
    [0, -0.921],
    [0.134, -0.92],
    [0.135, -0.83],
    [0.092, -0.814],
    [0.095, -0.48],
    [0.273, -0.454],
    [0.309, -0.372],
    [0.31, 0.169],
    [0.239, 0.26],
    [0.206, 0.338],
    [0, 0.34],
  ]);
  for (const y of [-0.442, -0.357, 0.123, 0.18]) circle(g, y, 0.31, 0.027);
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    box(g, 0.308 * Math.cos(a), -0.116, 0.308 * Math.sin(a), 0.055, 0.41, 0.097, 0.014, rim).rotation.y =
      -a;
  }
  const bit = group(g, 0, 0.23);
  bit.userData.bit = true;
  add(bit, new T.CylinderGeometry(0.01, 0.252, 0.7, 40), green, 0, 0.35);
  for (let j = 0; j < 2; j++)
    tube(
      bit,
      Array.from({ length: 78 }, (_, i) => {
        const u = i / 78,
          a = j * pi + u * 7 * pi,
          r = 0.257 - 0.248 * u;
        return [r * Math.cos(a), 0.682 * u, r * Math.sin(a)];
      }),
      0.025,
      rim,
    );
  g.rotation.z = -0.68;
}

const build = [hand, horn, cube, mitts, claw, muzzle, shield, blade, hammer, lance, band, drill];
// Grip attachment points in each mesh's local space.
const anchor = [-0.89, -0.684, 0, -0.75, -0.88, -0.56, 0, -0.717, -0.72, -0.72, -0.688, -0.83];

export function initConstructs() {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.id = 'hardlight';
  canvas.setAttribute('aria-hidden', 'true');
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 12);
  camera.position.z = 5;
  const scene = new T.Scene(),
    cache = [];
  let current = -1,
    jaws = [],
    bit;
  function render(i, time, power, fade, yaw = 0, size = 448) {
    if (i !== current) {
      if (cache[current]) scene.remove(cache[current]);
      current = i;
      if (!cache[i]) {
        const root = new T.Group();
        build[i](group(root));
        cache[i] = root;
      }
      scene.add(cache[i]);
      bit = null;
      jaws = [];
      cache[i].traverse((m) => {
        if (m.userData.bit) bit = m;
        if (m.userData.jaw) jaws.push(m);
      });
    }
    shared.clock.value = time;
    shared.fill.value = power;
    shared.release.value = fade;
    shared.flexion.value = 0;
    shared.variant.value = i === 2 || i === 6 ? 1 : 0;
    const o = cache[i];
    o.rotation.set(
      0.052 * Math.sin(time * 1.4),
      yaw * 0.6 + Math.sin(time * 1.12) * 0.167 + 0.4 * (1 - power),
      0.029 * Math.sin(time * 1.5),
    );
    if (bit) bit.rotation.y = time * 7;
    for (const jaw of jaws) jaw.rotation.x = -0.121 + 0.125 * Math.sin(time * 3.2);
    if (canvas.width !== size || canvas.height !== size) renderer.setSize(size, size, false);
    const frame = i === 1 || i === 4 ? o.children[0].children[0] : o.children[0];
    const point = frame.localToWorld(V(0, anchor[i], i === 10 ? -0.176 : 0));
    shared.origin.value.set(point.x, point.y);
    renderer.render(scene, camera);
    if (i === 8 || i === 11) {
      const contact = frame.localToWorld(V(0, i === 8 ? 0.548 : 0.93, 0));
      canvas.contact = { x: contact.x / 2, y: -contact.y / 2 };
    }
    canvas.pivot = { x: point.x / 2, y: -point.y / 2 };
    return canvas;
  }
  // Apply each hand's independent transform in clip space, keeping the
  // lighting, seams and materialization wave in the mesh's local space.
  const wearCamera = camera.clone();
  const wearScenes = {};
  function wear(parts, w, h, time, power, fade) {
    const ratio = Math.min(1.35, 1100 / Math.max(w, h));
    const W = Math.round(w * ratio),
      H = Math.round(h * ratio);
    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    shared.clock.value = time;
    shared.fill.value = power;
    shared.release.value = fade;
    shared.variant.value = 0;
    renderer.autoClear = false;
    renderer.clear();
    for (const part of parts) {
      const { type, x, y, sx, sy, mirror, angle, tilt, yaw } = part;
      if (!wearScenes[type]) {
        const layer = new T.Scene();
        const model = group(layer);
        if (type === 'mitt') mitten(model);
        else if (type === 'helmet') helmet(model);
        else cuff(model);
        wearScenes[type] = { layer, model };
      }
      const { layer, model } = wearScenes[type];
      shared.flexion.value = part.curl || 0;
      shared.inside.value = part.palm < 0 ? -1 : 1;
      model.rotation.set(tilt, yaw * mirror, 0);
      const pivot = model.localToWorld(V(0, type === 'mitt' ? -0.64 : 0, 0));
      shared.origin.value.set(pivot.x, pivot.y);
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const xx = c * mirror * sx,
        xy = s * sy,
        yx = s * mirror * sx,
        yy = -c * sy;
      const dx = x - xx * pivot.x - xy * pivot.y,
        dy = y - yx * pivot.x - yy * pivot.y;
      const transform = camera.projectionMatrix
        .clone()
        .set(
          (2 * xx) / w,
          (2 * xy) / w,
          0,
          (2 * dx) / w - 1,
          (-2 * yx) / h,
          (-2 * yy) / h,
          0,
          1 - (2 * dy) / h,
          0,
          0,
          1,
          0,
          0,
          0,
          0,
          1,
        );
      wearCamera.projectionMatrix.copy(camera.projectionMatrix).premultiply(transform);
      wearCamera.projectionMatrixInverse.copy(wearCamera.projectionMatrix).invert();
      renderer.clearDepth();
      renderer.render(layer, wearCamera);
    }
    renderer.autoClear = true;
    return canvas;
  }
  return { render, wear, canvas };
}
