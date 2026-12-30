// Load the classic Three.js build from index.html so this page also works from file://.
const THREE = window.THREE;

const canvas = document.querySelector('#garden');
const root = document.querySelector('#experience');
const opening = document.querySelector('#opening');
const gift = document.querySelector('#gift');
const openButton = document.querySelector('#open-gift');
const dedication = document.querySelector('#dedication');
const hint = document.querySelector('#scene-hint');
const fallback = document.querySelector('#fallback');

// Attach the gift action before building the optional WebGL scene. If a renderer
// or later scene setup fails, the button still completes the gift reveal.
let revealAction = () => {
  root.classList.add('is-open');
  opening.classList.add('is-opening');
  gift.setAttribute('aria-hidden', 'true');
  openButton.disabled = true;
  window.setTimeout(() => opening.classList.add('is-leaving'), 500);
  window.setTimeout(() => {
    dedication.classList.add('is-visible');
    hint.classList.add('is-visible');
  }, 1400);
};
openButton.addEventListener('click', () => revealAction());
window.__bloomAppReady = true;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
} catch (error) {
  fallback.hidden = false;
  console.warn('WebGL is unavailable; showing the compatibility message.', error);
}

if (!renderer) {
  fallback.hidden = false;
} else {
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x150811, 0.027);
const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 100);
camera.position.set(0, 2.3, 18.5);
camera.lookAt(0, 2.1, 0);
const world = new THREE.Group();
scene.add(world);

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

scene.add(new THREE.HemisphereLight(0xffdce4, 0x10200f, 1.7));
const keyLight = new THREE.DirectionalLight(0xffd2df, 3.4);
keyLight.position.set(-5, 10, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -10; keyLight.shadow.camera.right = 10;
keyLight.shadow.camera.top = 12; keyLight.shadow.camera.bottom = -8;
keyLight.shadow.bias = -0.0007;
scene.add(keyLight);
const rim = new THREE.PointLight(0xff6f9d, 34, 20, 2);
rim.position.set(4, 6, -4); scene.add(rim);
const fill = new THREE.PointLight(0xffb5c7, 14, 18, 2);
fill.position.set(-5, 2, 7); scene.add(fill);

const petalMatCache = new Map();
function createPetalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const pigment = ctx.createLinearGradient(0,0,0,512);
  pigment.addColorStop(0,'#fff9f5'); pigment.addColorStop(.48,'#f7e8e5'); pigment.addColorStop(.82,'#f0d5d5'); pigment.addColorStop(1,'#d9a1ac');
  ctx.fillStyle=pigment; ctx.fillRect(0,0,256,512);
  const centerGlow=ctx.createRadialGradient(128,255,18,128,255,175);
  centerGlow.addColorStop(0,'rgba(255,255,255,.22)'); centerGlow.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=centerGlow; ctx.fillRect(0,0,256,512);
  for(let i=-13;i<=13;i++) {
    const endX=128+i*8.2;
    ctx.beginPath(); ctx.moveTo(128+(i%3-1)*2,506);
    ctx.bezierCurveTo(128+i*2,370,endX-i*10,120,endX,18);
    ctx.strokeStyle=i%3===0?'rgba(168,82,101,.12)':'rgba(255,255,255,.14)';
    ctx.lineWidth=i%3===0?1.1:.8; ctx.stroke();
  }
  let seed=4817;
  const random=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  for(let i=0;i<1250;i++) {
    const x=random()*256, y=random()*512, r=.25+random()*.65;
    ctx.fillStyle=random()>.5?'rgba(122,60,73,.035)':'rgba(255,255,255,.08)';
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
  return texture;
}
const petalTexture=createPetalTexture();
function petalMaterial(hex) {
  if (!petalMatCache.has(hex)) petalMatCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, map:petalTexture, roughness: .67, metalness: 0, side: THREE.DoubleSide }));
  return petalMatCache.get(hex);
}
const green = new THREE.MeshStandardMaterial({ color: 0x173d25, roughness: .78 });
const leafGreen = new THREE.MeshStandardMaterial({ color: 0x285b35, roughness: .68, side: THREE.DoubleSide });
const veinMat = new THREE.LineBasicMaterial({ color: 0x6e9a57, transparent:true, opacity:.78 });
const gold = new THREE.MeshStandardMaterial({ color: 0x9b6470, roughness: .6 });
const flowers = [];
const stemSegments = 10;
const stemInstances = new THREE.InstancedMesh(new THREE.CylinderGeometry(.032,.047,1,7), green, 27 * stemSegments);
stemInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
stemInstances.castShadow = true; stemInstances.receiveShadow = true; world.add(stemInstances);
const tempObject = new THREE.Object3D();
let isOpen = false;
let elapsed = 0;
let gust = 0;
let gustTarget = 0;
let lastGust = 0;
let pointerX = 0, pointerY = 0, dragX = 0, dragY = 0;
let dragging = false, pointerStartX = 0, pointerStartY = 0;
const clock = new THREE.Clock();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const motionFactor = reducedMotion ? 0 : 1;
let mobileLayout = window.innerWidth <= 900;
let portraitLayout = mobileLayout && window.innerHeight > window.innerWidth * 1.08;
let landscapeLayout = mobileLayout && window.innerWidth > window.innerHeight && window.innerHeight <= 500;

function makePetalGeometry(length, width, cup) {
  const cacheKey = `${length.toFixed(3)}|${width.toFixed(3)}|${cup.toFixed(3)}`;
  if (geometryCache.has(cacheKey)) return geometryCache.get(cacheKey);
  const rows = 16, cols = 12;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    const silhouette = Math.pow(Math.sin(Math.PI * (.06 + .88 * u)), .56) * (.68 + .36 * u);
    for (let j = 0; j <= cols; j++) {
      const v = j / cols * 2 - 1;
      const x = v * width * silhouette;
      const y = u * length;
      const z = cup * (Math.sin(Math.PI * u) * (1 - v * v) + .12 * Math.sin(2 * Math.PI * u) * Math.abs(v)) + .045 * v * v;
      const thickness = (.007 + .013 * Math.sin(Math.PI * u)) * (1 - .58 * Math.abs(v));
      positions.push(x,y,z); uvs.push(j/cols,u);
      positions.push(x,y,z-thickness); uvs.push(j/cols,u);
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j, b = a + cols + 1;
        const topA=a*2,topB=b*2,bottomA=topA+1,bottomB=topB+1;
        indices.push(topA,topB,topA+2,topB,topB+2,topA+2);
        indices.push(bottomA,bottomA+2,bottomB,bottomB,bottomA+2,bottomB+2);
      }
    }
  }
  // Close the delicate perimeter so the rolled edges catch a thin line of light.
  const edgePairs=[];
  for(let i=0;i<rows;i++){ edgePairs.push([i*(cols+1), (i+1)*(cols+1)]); edgePairs.push([i*(cols+1)+cols,(i+1)*(cols+1)+cols]); }
  for(let j=0;j<cols;j++){ edgePairs.push([j,j+1]); edgePairs.push([rows*(cols+1)+j,rows*(cols+1)+j+1]); }
  for(const [a,b] of edgePairs){ const ta=a*2,tb=b*2,ba=ta+1,bb=tb+1; indices.push(ta,tb,ba,tb,bb,ba); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices); geo.computeVertexNormals();
  geometryCache.set(cacheKey, geo);
  return geo;
}

const geometryCache = new Map();
function buildLeaf(parent, angle, length, flutterSeed) {
  const group = new THREE.Group();
  parent.add(group);
  const geo = new THREE.BufferGeometry();
  const verts = [], indices = [];
  const rows = 14, cols = 8;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, width = Math.sin(Math.PI * t) * length * .28;
    for (let j = 0; j <= cols; j++) {
      const v = j / cols * 2 - 1;
      verts.push(v * width, t * length, (1 - v * v) * .095 * Math.sin(Math.PI * t));
      if (i < rows && j < cols) { const a = i * (cols + 1) + j, b = a + cols + 1; indices.push(a,b,a+1,b,b+1,a+1); }
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(indices); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, leafGreen); mesh.castShadow = true; group.add(mesh);
  const veinPositions = [0,0,.06, 0,length*.83,.06];
  for (let i = 1; i < 5; i++) {
    const y = length * i / 6;
    for (const side of [-1, 1]) {
      veinPositions.push(0,y,.055, side*length*.19,y+length*.1,.045);
    }
  }
  const veinGeo = new THREE.BufferGeometry(); veinGeo.setAttribute('position',new THREE.Float32BufferAttribute(veinPositions,3));
  group.add(new THREE.LineSegments(veinGeo,veinMat));
  group.rotation.z = angle;
  group.userData.flutterSeed = flutterSeed;
  return group;
}

function createRose(data, index) {
  const { x, y, z, scale, bloom, openAmount, color, phase } = data;
  const rig = new THREE.Group();
  world.add(rig);
  const stemOffset = flowers.length * stemSegments;

  const leafPivots = [];
  for (let i = 0; i < 3; i++) {
    const t = .42 + i * .16;
    const pivot = new THREE.Group(); rig.add(pivot);
    const side = i % 2 ? -1 : 1;
    const leaf = buildLeaf(pivot, side * (.45 + .12 * (i % 2)), .82 + .14 * (i % 3), phase + i * 1.7);
    leaf.rotation.y = side * -.36;
    leafPivots.push({ pivot, t, side, phase: phase + i * 1.7 });
  }

  const head = new THREE.Group();
  head.position.set(x, y, z);
  // Turn the bloom face toward the viewer; each rose keeps its own relaxed cant.
  head.rotation.set(Math.PI/2 + Math.sin(phase*1.73)*.075, .045*Math.cos(phase*.87), Math.sin(phase*1.31)*.13);
  rig.add(head);
  const outerColor = new THREE.Color(color);
  const palette = [outerColor.clone().multiplyScalar(.79), outerColor, outerColor.clone().lerp(new THREE.Color(0xffc3d1), .23), outerColor.clone().lerp(new THREE.Color(0xffd8df), .37)];
  const petalGroup = new THREE.Group(); head.add(petalGroup);
  const petalPivots = [];
  const petalMeshes = [];
  const layers = [
    { count: 10, radius: .23, height: -.04, len: .92, width: .39, tilt: 42, color: 0 },
    { count: 9, radius: .16, height: .025, len: .77, width: .36, tilt: 28, color: 1 },
    { count: 8, radius: .09, height: .075, len: .61, width: .31, tilt: 14, color: 2 },
    { count: 6, radius: .035, height: .11, len: .42, width: .23, tilt: -9, color: 3 },
  ];
  layers.forEach((layer, layerIndex) => {
    const petalGeo = makePetalGeometry(layer.len, layer.width, .16 + layerIndex * .025);
    const instance = new THREE.InstancedMesh(petalGeo,petalMaterial(palette[layer.color].getHex()),layer.count);
    instance.castShadow = true; instance.receiveShadow = true; petalGroup.add(instance); petalMeshes.push(instance);
    for (let j = 0; j < layer.count; j++) {
      const angle = (j / layer.count) * Math.PI * 2 + layerIndex * 1.03 + phase;
      const position = new THREE.Vector3(Math.cos(angle) * layer.radius, layer.height, Math.sin(angle) * layer.radius);
      const rotationY = -angle + Math.PI / 2;
      const rotationX = THREE.MathUtils.degToRad(layer.tilt + (j % 3 - 1) * 4);
      const rotationZ = (j % 2 ? 1 : -1) * .055;
      tempObject.position.copy(position); tempObject.rotation.set(rotationX,rotationY,rotationZ); tempObject.updateMatrix(); instance.setMatrixAt(j,tempObject.matrix);
      petalPivots.push({ instance, instanceIndex:j, position, rotationX, rotationY, rotationZ, phase:phase+j*.9+layerIndex*1.4, strength:.4+layerIndex*.18 });
    }
    instance.instanceMatrix.needsUpdate = true;
  });
  const center = new THREE.Mesh(new THREE.SphereGeometry(.19, 20, 16), petalMaterial(palette[3].getHex()));
  center.position.y = .16; center.scale.set(.82, .7, .78); center.castShadow = true; petalGroup.add(center);
  // Fine folded inner petals spiral into the heart of each bloom.
  const foldGeometry = makePetalGeometry(.27,.15,.12);
  const folded = new THREE.InstancedMesh(foldGeometry,petalMaterial(palette[3].getHex()),7);
  folded.castShadow = true; folded.receiveShadow = true; petalGroup.add(folded);
  for (let k = 0; k < 7; k++) {
    const angle = k * 2.4 + phase;
    tempObject.position.set(Math.cos(angle)*.055,.16+k*.016,Math.sin(angle)*.055);
    tempObject.rotation.set(-.38+(k%2)*.21,-angle+Math.PI/2,(k%2?1:-1)*.11); tempObject.scale.setScalar(.48); tempObject.updateMatrix(); folded.setMatrixAt(k,tempObject.matrix);
  }
  folded.instanceMatrix.needsUpdate = true;
  // The green calyx cups the flower head; pointed sepals peek between the petals.
  const calyx = new THREE.Mesh(new THREE.SphereGeometry(.23, 9, 7), green);
  calyx.position.y = -.12; calyx.scale.set(.88,.45,.88); head.add(calyx);
  const sepals = new THREE.InstancedMesh(makePetalGeometry(.48,.095,.025),green,5);
  sepals.castShadow=true; head.add(sepals);
  for (let s = 0; s < 5; s++) {
    const angle = s * Math.PI * 2 / 5;
    tempObject.position.set(Math.cos(angle)*.1,-.19,Math.sin(angle)*.1);
    tempObject.rotation.set(2.58,-angle+Math.PI/2,0); tempObject.scale.setScalar(.75); tempObject.updateMatrix(); sepals.setMatrixAt(s,tempObject.matrix);
  }
  sepals.instanceMatrix.needsUpdate=true;
  const stemBase = new THREE.Vector3(x * .14 + Math.sin(phase*1.31)*.1, portraitLayout ? -2.6 : -2.9, z * .15 + Math.cos(phase*.83)*.16);
  const flower = { rig, head, petalGroup, stemOffset, leafPivots, petalPivots, petalMeshes, stemBase, curveX:Math.sin(phase*1.17)*.22, curveZ:Math.cos(phase*.91)*.18, layoutScaleX:portraitLayout ? Math.min(1,window.innerWidth/window.innerHeight*.95) : 1, x,y,z,scale,bloom,openAmount,phase, index, growth: 0, swayX: 0, swayZ: 0, velocityX: 0, velocityZ: 0 };
  head.scale.setScalar(.001); head.scale.multiplyScalar(scale);
  rig.scale.setScalar(1);
  flowers.push(flower);
}

const roseColors = [0xe58ca5,0xf0a9bb,0xd66e91,0xf4bdca,0xc94f78,0xe895ad,0xfaafc1,0xb94770];
const roseLayout = [];
// A layered, hand-arranged dome: back rows sit higher and deeper, foreground heads frame the scene.
for (let row = 0; row < 5; row++) {
  const count = [3,5,7,7,5][row];
  const width = [1.72,2.98,3.86,3.82,2.92][row];
  for (let col = 0; col < count; col++) {
    const ratio = count === 1 ? 0 : col / (count - 1) - .5;
    const jitter = Math.sin(row * 9.1 + col * 4.7) * .30 + Math.cos(row*2.3+col*1.9)*.09;
    const x = ratio * width * 2 + jitter;
    const y = [5.25,4.0,2.66,1.15,-.45][row] + Math.cos(col * 3.3 + row) * .34;
    const z = [-1.7,-.85,.0,.85,1.65][row] + Math.cos(col * 5 + row) * .4;
    const scale = [1.02,.87,.78,.81,.92][row] * (.82 + ((col * 7 + row * 3) % 5) * .075) * 1.42;
    const openAmount = .72 + ((col * 11 + row * 7) % 8) * .04;
    roseLayout.push({ x,y,z,scale,openAmount,bloom: 120 + ((col * 67 + row * 53) % 380),color: roseColors[(col * 3 + row * 5) % roseColors.length],phase: col * 1.71 + row * 2.13 });
  }
}
roseLayout.forEach(createRose);

// Procedural florist paper: a softly pleated cone with a folded rim and tied satin.
const paperBottomY = -2.9;
const paperTopY = -.92;
const paperBottomRadius = .72;
const paperTopRadius = 2.32;
function paperPoint(theta, t, outward = 0) {
  const baseRadius = THREE.MathUtils.lerp(paperBottomRadius, paperTopRadius, Math.pow(t, .9));
  const fold = Math.cos(theta * 8 + Math.sin(t * 2.1) * .32);
  const pleat = Math.cos(theta * 15 - t * 1.4);
  const radius = baseRadius + fold * .052 * Math.sin(Math.PI * t) + pleat * .018 * Math.sin(Math.PI * t) + outward;
  const y = THREE.MathUtils.lerp(paperBottomY, paperTopY, t) + Math.sin(theta * 8) * .025 * t * t;
  return new THREE.Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
}

function buildPaperSurface() {
  const rings = 24, slices = 96;
  const positions = [], colors = [], indices = [];
  const base = new THREE.Color(0xc87889);
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s <= slices; s++) {
      const theta = s / slices * Math.PI * 2;
      const point = paperPoint(theta, t);
      const fold = Math.cos(theta * 8 + Math.sin(t * 2.1) * .32);
      const shade = .88 + .11 * (fold * .5 + .5) + .025 * Math.sin(theta * 3 + t * 4);
      const color = base.clone().multiplyScalar(shade);
      positions.push(point.x, point.y, point.z); colors.push(color.r, color.g, color.b);
      if (r < rings && s < slices) {
        const a = r * (slices + 1) + s, b = a + slices + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function buildPaperRim() {
  const slices = 96, positions = [], colors = [], indices = [];
  const base = new THREE.Color(0xe3a1aa);
  for (let row = 0; row < 3; row++) {
    const u = row / 2;
    for (let s = 0; s <= slices; s++) {
      const theta = s / slices * Math.PI * 2;
      const wave = Math.sin(theta * 8) * .035;
      const radius = paperTopRadius - .13 + u * .24 + wave * u;
      const y = paperTopY - .14 + u * .17 + wave;
      const shade = .9 + .1 * Math.cos(theta * 8 + .3) ** 2 + u * .035;
      const color = base.clone().multiplyScalar(shade);
      positions.push(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
      colors.push(color.r, color.g, color.b);
      if (row < 2 && s < slices) {
        const a = row * (slices + 1) + s, b = a + slices + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function buildBouquetWrap() {
  const wrap = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .91, metalness: 0, side: THREE.DoubleSide });
  const body = new THREE.Mesh(buildPaperSurface(), paper);
  body.castShadow = true; body.receiveShadow = true; wrap.add(body);
  const rim = new THREE.Mesh(buildPaperRim(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .86, side: THREE.DoubleSide }));
  rim.castShadow = true; rim.receiveShadow = true; wrap.add(rim);

  // Fine raised and recessed lines make the paper feel folded rather than smooth plastic.
  const foldLight = new THREE.MeshStandardMaterial({ color: 0xe6abb4, roughness: .95, transparent: true, opacity: .46, depthWrite: false });
  const foldShade = new THREE.MeshStandardMaterial({ color: 0x914656, roughness: .95, transparent: true, opacity: .24, depthWrite: false });
  for (let i = 0; i < 7; i++) {
    const angle = .18 + i * .44;
    const points = [];
    for (let step = 0; step <= 12; step++) {
      const t = .06 + step / 12 * .88;
      points.push(paperPoint(angle + Math.sin(t * Math.PI) * .025, t, .018));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const crease = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, i % 2 ? .009 : .012, 5, false), i % 2 ? foldShade : foldLight);
    crease.renderOrder = 1; wrap.add(crease);
  }

  const ribbonY = -2.48;
  const ribbonT = (ribbonY - paperBottomY) / (paperTopY - paperBottomY);
  const ribbonRadius = THREE.MathUtils.lerp(paperBottomRadius, paperTopRadius, Math.pow(ribbonT, .9));
  const satin = new THREE.MeshStandardMaterial({ color: 0xd98c9d, roughness: .44, metalness: .025, side: THREE.DoubleSide });
  const band = new THREE.Mesh(new THREE.TorusGeometry(ribbonRadius + .015, .065, 10, 80), satin);
  band.rotation.x = Math.PI / 2; band.position.y = ribbonY; wrap.add(band);
  const bowZ = ribbonRadius + .12;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.14, 18, 12), satin);
  knot.scale.set(1.08, .78, .72); knot.position.set(0, ribbonY + .08, bowZ); wrap.add(knot);
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(.205, .043, 9, 32), satin);
    loop.position.set(side * .2, ribbonY + .1, bowZ - .015);
    loop.rotation.z = side * -.5; loop.scale.set(.92, 1.34, .8); wrap.add(loop);
  }
  const tailShape = (side) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, .02);
    shape.bezierCurveTo(side * .1, -.13, side * .29, -.27, side * .31, -.48);
    shape.lineTo(side * .02, -.39);
    shape.bezierCurveTo(side * -.05, -.22, side * -.08, -.08, 0, .02);
    return shape;
  };
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.ExtrudeGeometry(tailShape(side), { depth: .035, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2 }), satin);
    tail.position.set(0, ribbonY + .03, bowZ - .025); tail.rotation.z = side * -.1; wrap.add(tail);
  }
  return wrap;
}
const bouquetWrap = buildBouquetWrap();
world.add(bouquetWrap);

function stemPoint(flower, t, dx, dz) {
  const ease = t * t * (3 - 2 * t);
  const bend = Math.sin(t * Math.PI * .92);
  const organic = Math.sin(t * Math.PI);
  const sx=flower.layoutScaleX;
  return new THREE.Vector3(
    THREE.MathUtils.lerp(flower.stemBase.x*sx, flower.x*sx, ease) + flower.curveX*sx*organic + dx*sx*bend,
    THREE.MathUtils.lerp(flower.stemBase.y, flower.y - .17, ease),
    THREE.MathUtils.lerp(flower.stemBase.z, flower.z, ease) + flower.curveZ * organic + dz * bend,
  );
}
function alignBetween(mesh, index, a, b) {
  tempObject.position.copy(a).add(b).multiplyScalar(.5);
  const d = new THREE.Vector3().subVectors(b,a);
  tempObject.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
  tempObject.scale.set(1,d.length(),1); tempObject.updateMatrix(); mesh.setMatrixAt(index,tempObject.matrix);
}
function updateFlower(flower, dt, time) {
  const windX = pointerX * 1.2 + Math.sin(time * .42 + flower.phase) * .32 + gust * .38;
  const windZ = pointerY * .52 + Math.cos(time * .31 + flower.phase * 1.7) * .14;
  const targetX = windX * (.32 + flower.scale * .15) * motionFactor;
  const targetZ = windZ * (.16 + flower.scale * .08) * motionFactor;
  const spring = 3.4, damping = 2.7;
  flower.velocityX += (targetX - flower.swayX) * spring * dt;
  flower.velocityX *= Math.exp(-damping * dt);
  flower.swayX += flower.velocityX * dt;
  flower.velocityZ += (targetZ - flower.swayZ) * spring * dt;
  flower.velocityZ *= Math.exp(-damping * dt);
  flower.swayZ += flower.velocityZ * dt;
  for (let i = 0; i < stemSegments; i++) {
    const a = stemPoint(flower, i / stemSegments, flower.swayX, flower.swayZ);
    const b = stemPoint(flower, (i + 1) / stemSegments, flower.swayX, flower.swayZ);
    alignBetween(stemInstances, flower.stemOffset+i, a, b);
  }
  stemInstances.instanceMatrix.needsUpdate=true;
  flower.head.position.set((flower.x + flower.swayX)*flower.layoutScaleX, flower.y + Math.sin(time * .48 + flower.phase) * .035 * motionFactor, flower.z + flower.swayZ);
  const bloomT = isOpen ? (reducedMotion ? flower.openAmount : THREE.MathUtils.smoothstep(elapsed - flower.bloom * .001, 0, 1.75) * flower.openAmount) : 0;
  if (reducedMotion) flower.growth = bloomT;
  else flower.growth += (bloomT - flower.growth) * (1 - Math.exp(-dt * 2.3));
  const spread = Math.max(.001, flower.growth) * flower.scale;
  flower.head.scale.setScalar(spread);
  flower.petalGroup.rotation.y = Math.sin(time * .34 + flower.phase) * .025 * motionFactor;
  for (const petal of flower.petalPivots) {
    const micro = Math.sin(time * .8 + petal.phase) * .018 * petal.strength * motionFactor;
    tempObject.position.copy(petal.position); tempObject.rotation.set(petal.rotationX+micro,petal.rotationY,petal.rotationZ); tempObject.updateMatrix();
    petal.instance.setMatrixAt(petal.instanceIndex,tempObject.matrix);
  }
  flower.petalMeshes.forEach(mesh=>mesh.instanceMatrix.needsUpdate=true);
  for (const leaf of flower.leafPivots) {
    const point = stemPoint(flower, leaf.t, flower.swayX, flower.swayZ);
    leaf.pivot.position.copy(point);
    leaf.pivot.rotation.y = leaf.side * (.28 + flower.swayX * .11);
    leaf.pivot.rotation.z = leaf.side * (.45 + Math.sin(time * .9 + leaf.phase) * .09 * motionFactor + flower.swayX * .13);
  }
}

// Fine motes and drifting petals give the dark air a soft, lit depth.
const moteCount = 440;
const motePositions = new Float32Array(moteCount * 3);
const moteSpeeds = new Float32Array(moteCount);
for (let i = 0; i < moteCount; i++) {
  motePositions[i*3] = (Math.random() - .5) * 19;
  motePositions[i*3+1] = (Math.random() - .25) * 13;
  motePositions[i*3+2] = (Math.random() - .5) * 12 - 1;
  moteSpeeds[i] = .15 + Math.random() * .45;
}
const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xffc3d4, size: .035, transparent: true, opacity: .62, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(motes);

const fallingPetals = [];
const fallingGeo = makePetalGeometry(.32, .14, .06);
for (let i = 0; i < 26; i++) {
  const petal = new THREE.Mesh(fallingGeo, petalMaterial(roseColors[i % roseColors.length]));
  petal.material = petal.material.clone(); petal.material.transparent = true; petal.material.opacity = .72; petal.material.depthWrite = false;
  petal.position.set((Math.random()-.5)*12, Math.random()*13-4, (Math.random()-.5)*8 + 2);
  petal.rotation.set(Math.random()*Math.PI,Math.random()*Math.PI,Math.random()*Math.PI);
  petal.scale.setScalar(.55 + Math.random()*.9); scene.add(petal);
  fallingPetals.push({ mesh:petal, vx:(Math.random()-.5)*.16, vy:-.12-Math.random()*.28, vz:(Math.random()-.5)*.1, phase:Math.random()*Math.PI*2, spinX:.28+Math.random()*.7, spinY:(Math.random()-.5)*.8, spinZ:(Math.random()-.5)*.65 });
}

// Delicate butterfly silhouettes are built from shaded 3D wings and follow loose looping paths.
const butterflies = [];
const wingMat = new THREE.MeshStandardMaterial({ color:0xf6cad5, roughness:.38, side:THREE.DoubleSide, transparent:true, opacity:.86, emissive:0x52182d, emissiveIntensity:.5 });
for (let i = 0; i < 3; i++) {
  const group = new THREE.Group(); scene.add(group);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.018,.13,3,5), gold); group.add(body);
  for (const side of [-1,1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(.11,10,8), wingMat);
    wing.scale.set(1.45,.74,.17); wing.position.set(side*.105,.035,0); group.add(wing);
    wing.userData.side = side; group.userData.wings ??= []; group.userData.wings.push(wing);
  }
  butterflies.push({ group, phase:i*2.3, radius:4.2+i*.35 });
}

function resize() {
  const bounds = root.getBoundingClientRect();
  const w = Math.max(1, Math.round(bounds.width)), h = Math.max(1, Math.round(bounds.height));
  mobileLayout = w <= 900;
  portraitLayout = mobileLayout && h > w * 1.08;
  landscapeLayout = mobileLayout && w > h && h <= 500;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileLayout ? 1.3 : 1.65));
  renderer.setSize(w,h,false);
  camera.aspect = w/h;
  camera.fov = mobileLayout ? 42 : 37;
  camera.position.z = landscapeLayout ? 16.1 : portraitLayout ? 19.8 : mobileLayout ? 19.5 : 20.2;
  const portraitScale = portraitLayout ? Math.min(1,(w/h)*.95) : 1;
  const wrapperScaleY = portraitLayout ? .9 : landscapeLayout ? .85 : 1;
  bouquetWrap.scale.set(1, wrapperScaleY, 1);
  world.scale.setScalar(landscapeLayout ? 1.04 : mobileLayout ? 1 : 1.1);
  world.position.x = 0;
  flowers.forEach(flower=>{ flower.stemBase.y=paperBottomY * wrapperScaleY; flower.layoutScaleX=portraitScale; });
  keyLight.shadow.mapSize.set(mobileLayout ? 512 : 1024,mobileLayout ? 512 : 1024);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize, { passive:true });
window.visualViewport?.addEventListener('resize', resize, { passive:true });
const resizeObserver = window.ResizeObserver ? new ResizeObserver(resize) : null;
resizeObserver?.observe(root);
resize();

function onPointerMove(event) {
  const nx = event.clientX / window.innerWidth * 2 - 1;
  const ny = event.clientY / window.innerHeight * 2 - 1;
  pointerX = THREE.MathUtils.lerp(pointerX, nx, .2);
  pointerY = THREE.MathUtils.lerp(pointerY, ny, .2);
  if (dragging) {
    dragX += (event.clientX - pointerStartX) * .0025;
    dragY += (event.clientY - pointerStartY) * .0017;
    pointerStartX = event.clientX; pointerStartY = event.clientY;
    dragY = THREE.MathUtils.clamp(dragY, -.28, .28);
  }
}
canvas.addEventListener('pointerdown', event => { dragging = true; pointerStartX = event.clientX; pointerStartY = event.clientY; canvas.setPointerCapture?.(event.pointerId); });
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });
window.addEventListener('pointermove', onPointerMove, { passive:true });

function reveal() {
  if (isOpen) return;
  root.scrollTop = 0;
  document.documentElement.scrollTop = 0;
  isOpen = true; elapsed = 0;
  root.classList.add('is-open');
  opening.classList.add('is-opening');
  gift.setAttribute('aria-hidden','true');
  openButton.disabled = true;
  if (!reducedMotion) {
    for (const p of fallingPetals) {
      p.mesh.position.set((Math.random()-.5)*.65,1.1+Math.random()*1.2,3+Math.random()*1.4);
      p.vx=(Math.random()-.5)*6.5; p.vy=2+Math.random()*5.5; p.vz=(Math.random()-.5)*2.8; p.burst=1.65;
    }
    window.setTimeout(() => opening.classList.add('is-leaving'), 500);
    window.setTimeout(() => { dedication.classList.add('is-visible'); hint.classList.add('is-visible'); }, 2300);
  } else {
    opening.classList.add('is-leaving');
    dedication.classList.add('is-visible');
    hint.classList.add('is-visible');
  }
}
revealAction = reveal;
window.__bloomReveal = reveal;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .04);
  const time = clock.elapsedTime;
  elapsed += dt;
  if (time - lastGust > 8 + Math.sin(time*.13)*2) { gustTarget = Math.random() > .45 ? (Math.random()-.5)*1.2 : 0; lastGust = time; }
  gust += (gustTarget - gust) * (1 - Math.exp(-dt * 1.15));
  const startReveal = isOpen ? (reducedMotion ? 1 : THREE.MathUtils.smoothstep(elapsed,0,1.4)) : 0;
  root.style.setProperty('--reveal', String(startReveal));
  keyLight.intensity = 2.1 + startReveal * 1.3 + Math.sin(time*.35)*.08*motionFactor;
  rim.intensity = 15 + startReveal * 19;
  world.rotation.y += ((pointerX*.08*motionFactor + dragX) - world.rotation.y) * Math.min(1,dt*1.5);
  world.rotation.x += ((-pointerY*.025*motionFactor + dragY) - world.rotation.x) * Math.min(1,dt*1.25);
  world.position.y = Math.sin(time*.24)*.09*motionFactor;
  const zoomTarget = landscapeLayout ? (isOpen ? 15.8 : 16.1) : portraitLayout ? (isOpen ? 19.1 : 19.8) : mobileLayout ? (isOpen ? 18.9 : 19.5) : (isOpen ? 18.8 : 20.2);
  if (reducedMotion) camera.position.z = zoomTarget;
  else camera.position.z += (zoomTarget - camera.position.z) * (1-Math.exp(-dt*.32));
  camera.position.x += (pointerX*.34*motionFactor - camera.position.x) * Math.min(1,dt*.7);
  const cameraY=landscapeLayout ? 2.9 : portraitLayout ? 3.65 : mobileLayout ? 2.8 : 3.0;
  if (reducedMotion) camera.position.y = cameraY;
  else camera.position.y += (cameraY - pointerY*.12*motionFactor - camera.position.y) * Math.min(1,dt*.65);
  camera.lookAt(0,cameraY,0);
  flowers.forEach(flower => updateFlower(flower,dt,time));
  const positions = moteGeo.attributes.position.array;
  if (!reducedMotion) {
    for (let i = 0; i < moteCount; i++) {
      positions[i*3] += (pointerX*.12 + Math.sin(time*.23+i)*.012) * dt;
      positions[i*3+1] += moteSpeeds[i] * dt * .28;
      if (positions[i*3+1] > 8) positions[i*3+1] = -5.5;
      if (positions[i*3] > 10) positions[i*3] = -10;
      if (positions[i*3] < -10) positions[i*3] = 10;
    }
    moteGeo.attributes.position.needsUpdate = true;
  }
  for (const p of fallingPetals) {
    p.mesh.visible = !reducedMotion;
    if (reducedMotion) continue;
    const mesh = p.mesh;
    if (p.burst > 0) {
      mesh.position.x += p.vx * dt; mesh.position.y += p.vy * dt; mesh.position.z += p.vz * dt;
      p.vy -= 3.8 * dt; p.vx *= Math.exp(-.8*dt); p.vz *= Math.exp(-.8*dt); p.burst -= dt;
    } else {
      p.vy -= .2 * dt;
      p.vx += (Math.sin(time*.5+p.phase)*.35 + pointerX*.3 + gust*.2) * dt * .16;
      p.vx *= Math.exp(-.24*dt); p.vz *= Math.exp(-.18*dt);
      mesh.position.y += p.vy * dt;
      mesh.position.x += p.vx * dt;
      mesh.position.z += p.vz * dt;
    }
    mesh.rotation.x += dt*p.spinX; mesh.rotation.y += dt*p.spinY; mesh.rotation.z += dt*p.spinZ;
    if (mesh.position.y < -6) { mesh.position.y=7+Math.random()*3; mesh.position.x=(Math.random()-.5)*13; mesh.vy=-.12-Math.random()*.3; mesh.vx=(Math.random()-.5)*.15; mesh.vz=(Math.random()-.5)*.1; }
  }
  for (const b of butterflies) {
    b.group.visible = isOpen && !reducedMotion;
    if (reducedMotion) continue;
    const t = time*.23 + b.phase;
    b.group.position.set(Math.sin(t)*b.radius, 1.1+Math.sin(t*1.8)*2.2, Math.cos(t*.8)*2.8+2.5);
    b.group.rotation.y = Math.atan2(Math.cos(t)*b.radius, -Math.sin(t*.8)*2.2);
    b.group.scale.setScalar(.75 + .1*Math.sin(t*2));
    for (const wing of b.group.userData.wings) wing.rotation.y = wing.userData.side * (.5 + Math.sin(time*9+b.phase)*.48);
  }
  renderer.render(scene,camera);
}
animate();
}
