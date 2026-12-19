import * as T from "./three.mjs";
import { makeLetters, drawSpread } from "./letters.mjs";
import { createGoldenHall } from "./golden-hall.mjs";
const canvas = document.querySelector("canvas"),
  r = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
r.setPixelRatio(Math.min(devicePixelRatio, 1.55));
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(39, 1, 0.15, 170);
scene.fog = new T.FogExp2(0x9985b1, 0.009);
const hemi = new T.HemisphereLight(0xffeeee, 0x9d9bda, 1.92),
  sun = new T.DirectionalLight(0xffdb98, 2.15);
sun.position.set(-18, 30, 12);
scene.add(hemi, sun);
let seed = 17;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function put(obj, x, y, z, p = scene) {
  obj.position.set(x, y, z);
  p.add(obj);
  return obj;
}
function group(...a) {
  return put(new T.Group(), ...a);
}
const cube = new T.BoxGeometry(),
  ball = new T.IcosahedronGeometry(1, 1),
  mats = {};
function mesh(geo, c, x, y, z, p) {
  return put(
    new T.Mesh(
      geo,
      typeof c === "object"
        ? c
        : (mats[c] ??=
            typeof c === "string"
              ? new T.MeshBasicMaterial({ color: c })
              : new T.MeshStandardMaterial({ color: c, roughness: 0.85 })),
    ),
    x,
    y,
    z,
    p,
  );
}
function box(p, c, x, y, z, w, h, d) {
  const o = mesh(cube, c, x, y, z, p);
  o.scale.set(w, h, d);
  return o;
}
function orb(p, c, x, y, z, s) {
  const o = mesh(ball, c, x, y, z, p);
  o.scale.setScalar(s);
  return o;
}
function cyl(p, c, x, y, z, a, b, h) {
  return mesh(new T.CylinderGeometry(a, b, h, 12), c, x, y, z, p);
}
function label(p, txt, x, y, z, w, h, col = "#223055", bg = "#fff3d7") {
  const can = document.createElement("canvas");
  can.width = 640;
  can.height = Math.round((640 * h) / w);
  const ctx = can.getContext("2d"),
    H = can.height;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(1, 1, 638, H - 2, H * 0.35);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold " + H * 0.58 + 'px "Malgun Gothic",sans-serif';
  ctx.fillText(txt, 320, H * 0.52, 598);
  const map = new T.CanvasTexture(can);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map }));
  sprite.scale.set(w, h, 1);
  return put(sprite, x, y, z, p);
}
const sky = document.createElement("canvas");
sky.width = 1024;
sky.height = 768;
function paint(night) {
  const g = sky.getContext("2d"),
    grad = g.createLinearGradient(0, 0, 0, 768);
  (night
    ? ["#101438", "#46316a", "#de7292"]
    : ["#35447e", "#b189b4", "#ffba86"]
  ).forEach((c, i) => grad.addColorStop(i * 0.36, c));
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 380; i++) {
    g.fillStyle = "#fff9dc";
    g.globalAlpha = rand() * 0.8 + 0.15;
    g.fillRect(rand() * 1024, rand() * 420, rand() * 2, 1.5);
  }
  g.globalAlpha = 1;
  g.fillStyle = "#fff5d5";
  g.beginPath();
  g.ellipse(768, 124, (30 * 4) / 3 / (innerWidth / innerHeight), 30, 0, 0, 7);
  g.fill();
  if (!scene.background) {
    scene.background = new T.CanvasTexture(sky);
    scene.background.colorSpace = T.SRGBColorSpace;
  }
  scene.background.needsUpdate = true;
}
paint(false);
const white = 0xe6ecff,
  red = 0xb32749,
  gold = 0xf2ab40,
  light = "#ffe299",
  wood = 0x704338,
  blue = 0x203252;
box(scene, white, 0, -0.42, 0, 145, 0.7, 130);
for (let i = 0; i < 26; i++) {
  let h = 4 + rand() * 7;
  cyl(
    scene,
    i % 2 ? 0xbabdda : 0x999fc7,
    -72 + i * 6,
    h / 2,
    -44 - rand() * 12,
    0,
    13,
    h,
  );
}
function pine(x, z, s) {
  const p = group(x, 0, z);
  p.scale.setScalar(s);
  cyl(p, wood, 0, 0.6, 0, 0.22, 0.27, 1.2);
  for (let j = 0; j < 3; j++) {
    cyl(p, 0x285267, 0, 1.6 + j * 0.94, 0, 0, 1.48 - j * 0.24, 2.5);
    cyl(p, white, 0, 1.86 + j * 0.94, 0, 0, 1.42 - j * 0.24, 2.25);
  }
}
for (let i = 0; i < 58; i++)
  pine((rand() - 0.5) * 85, -18 - rand() * 14, 0.7 + rand() * 1.8);
for (let i = 0; i < 32; i++)
  pine((i % 2 ? 1 : -1) * (24 + rand() * 6), rand() * 29 - 17, 0.7 + rand());
for (let i = 0; i < 40; i++)
  box(scene, i % 2 ? 0xc4b4ba : 0xdfc9bb, i - 19.5, 0, 3, 0.96, 0.04, 3.8);
for (let i = 0; i < 11; i++)
  box(scene, 0xe0c9bd, 0, 0.01, i + 5, 4, 0.05, 0.95);
function star(p, x, y, z, s) {
  const path = new T.Shape();
  for (let i = 0; i <= 10; i++) {
    let a = (i * Math.PI) / 5,
      d = i % 2 ? s * 0.48 : s;
    path[i ? "lineTo" : "moveTo"](Math.sin(a) * d, Math.cos(a) * d);
  }
  return mesh(
    new T.ExtrudeGeometry(path, { depth: 0.12, bevelEnabled: false }),
    light,
    x,
    y,
    z,
    p,
  );
}
const tree = group(0, 0, -1);
tree.scale.setScalar(0.79);
cyl(tree, 0xc49a87, 0, 0.1, 0, 3.8, 4, 0.3);
cyl(tree, wood, 0, 1, 0, 0.42, 0.6, 2);
for (let i = 0; i < 4; i++) {
  const a = 3.05 - i * 0.55,
    y = 2.7 + i * 1.52;
  cyl(tree, i % 2 ? 0x105548 : 0x17655c, 0, y, 0, 0.05, a, 3.85);
  cyl(tree, white, 0, y + 0.53, 0, 0, a * 0.86, 3.18);
  for (let j = 0; j < 24; j++) {
    let b = (j * Math.PI) / 12;
    orb(
      tree,
      j % 3 ? light : red,
      Math.cos(b) * a * 0.949,
      y - 1.67 + 0.16 * Math.cos(b * 4),
      Math.sin(b) * a * 0.949,
      j % 3 ? 0.093 : 0.2,
    );
  }
}
star(tree, 0, 9.45, 0, 1);
for (let i = 0; i < 14; i++) {
  const a = rand() * 6.28,
    x = 3 * Math.sin(a),
    z = 3 * Math.cos(a);
  box(tree, i % 2 ? red : blue, x, 0.62, z, 0.82, 0.72, 0.8);
  box(tree, gold, x, 0.63, z, 0.15, 0.77, 0.84);
}
const hall = put(createGoldenHall(T), -15, 0, -9);
hall.rotation.y = Math.PI + 0.33;
hall.scale.setScalar(0.89);
const post = put(makeLetters(T, "post"), 15, 0, -8);
post.rotation.y = -0.34;
const mail = put(makeLetters(T, "tree"), 17, 0, 1),
  book = put(makeLetters(T, "book"), 19, 0, 4);
mail.scale.setScalar(0.82);
book.scale.setScalar(0.73);
book.rotation.y = -0.52;
const stage = group(-2, 0, -11);
box(stage, wood, 0, 0.46, 0, 12, 1, 5);
box(stage, blue, 0, 3.65, -2, 12, 6, 0.38);
box(stage, gold, 0, 6.68, -1, 12.6, 0.28, 2.5);
for (let j of [-1, 1]) {
  for (let i = 0; i < 6; i++)
    cyl(stage, red, j * (4.34 + i * 0.31), 3.73, -0.82, 0.35, 0.36, 5.65);
  cyl(stage, gold, j * 6, 3.5, 1, 0.16, 0.18, 6.6);
  orb(stage, light, j * 6, 7, 1, 0.32);
  star(stage, j * 3.48, 4, -1.55, 0.54);
}
for (let i = 0; i < 20; i++) orb(stage, light, i * 0.6 - 5.7, 6.3, 0.23, 0.112);
label(stage, "우리 반 시상식", 0, 4.4, -1.43, 5.95, 1.12);
for (let j = 0; j < 4; j++)
  box(stage, red, 0, 0.12 + j * 0.24, 4 - j * 0.5, 3.25, 0.24, 0.56);
const hill = group(-17, 0, 1);
cyl(hill, 0x978087, 0, 0.46, 0, 3.75, 4.3, 0.86);
cyl(hill, white, 0, 0.93, 0, 3.81, 3.9, 0.16);
label(hill, "소원의 언덕", 0, 1.33, 3.44, 3.55, 0.85);
const lanternPosts = group(0, 0, 0);
function lamp(x, z) {
  cyl(lanternPosts, blue, x, 1.35, z, 0.075, 0.11, 2.7);
  box(lanternPosts, light, x, 3, z, 0.53, 0.78, 0.53);
  cyl(lanternPosts, blue, x, 3.59, z, 0, 0.56, 0.53);
  cyl(lanternPosts, gold, x, 2.58, z, 0.43, 0.32, 0.16);
}
for (const i of [-1, 1])
  for (const [x, z] of [
    [5, 1],
    [10, 5],
    [21, -2],
    [3, 10],
  ])
    lamp(i * x, z);
const lamps = [];
for (let i = 0; i < 55; i++) {
  const p = group(0, -40, 0);
  cyl(p, i % 3 ? "#ffb561" : "#ff8066", 0, 0, 0, 0.46, 0.36, 1.08);
  cyl(p, light, 0, -0.51, 0, 0.35, 0.32, 0.13);
  orb(p, light, 0, -0.6, 0, 0.14);
  lamps.push(p);
}
const snow = new T.BufferGeometry(),
  arr = Float32Array.from({ length: 3300 }, (_, i) =>
    i % 3 === 1 ? rand() * 24 : rand() * 72 - 36,
  );
snow.setAttribute("position", new T.BufferAttribute(arr, 3));
scene.add(
  new T.Points(
    snow,
    new T.PointsMaterial({
      color: 0xfff6ec,
      size: 0.085,
      transparent: true,
      opacity: 0.88,
    }),
  ),
);
const stands = group(0, 0, 0);
for (let i = 0; i < 5; i++)
  box(stands, i % 2 ? blue : wood, 0, 0.02, 2 + i * 2.1, 21, 0.05, 2.08);
const actors = [],
  palette = [0xe45355, 0x38838d, 0x8763cd, 0xf5af3d, 0x437ad6, 0xd85e96];
function clear(p) {
  p.traverse((o) => {
    if (o.isSprite) {
      o.material.map.dispose();
      o.material.dispose();
    }
  });
  p.removeFromParent();
}
function actor(v) {
  const p = group(0, 0, 0),
    c = palette[v.color];
  for (let i of [-1, 1]) {
    box(p, blue, i * 0.18, 0.26, 0, 0.29, 0.52, 0.35);
    orb(p, c, i * 0.49, 0.87, 0, 0.19);
  }
  box(p, c, 0, 0.86, 0, 0.81, 0.82, 0.59);
  box(p, 0xffdbb0, 0, 1.65, 0, 0.91, 0.83, 0.77);
  for (let i of [-1, 1]) box(p, blue, i * 0.21, 1.64, 0.393, 0.081, 0.12, 0.05);
  box(p, c, 0, 2.04, 0, 1, 0.33, 0.91);
  orb(p, white, 0, 2.33, 0, 0.21);
  box(p, white, 0, 1.24, 0, 0.92, 0.17, 0.69);
  label(p, v.name, 0, 2.9, 0, 1.89, 0.49);
  return p;
}
let state = { phase: "home", players: [] },
  stamp = "",
  start = 0,
  phase = "",
  target = new T.Vector3(),
  look = new T.Vector3(),
  goal = new T.Vector3();
const views = {
  home: [0, 4, 0, 17, 40],
  quiz: [-15, 4, -9, 10, 19],
  award: [-2, 3.5, -11, 6, 16],
  wish: [-16, 5, 1, 6, 17],
  post: [15, 3, -8, 8, 19],
  tree: [17, 3, 1, 6, 16],
  book: [19, 2, 4, 4, 8],
  end: [0, 7, 1, 15, 34],
};
function resize() {
  r.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  const [x, y, z, h, d] = views[state.phase],
    f = Math.max(
      1,
      (state.phase === "home" ? 1.62 : state.phase === "end" ? 1.2 : 0.96) /
        cam.aspect,
    );
  scene.fog.density = 0.006 / f;
  cam.far = 220;
  cam.updateProjectionMatrix();
  const off =
    innerWidth > 760 && state.phase !== "home" && state.phase !== "end"
      ? d * 0.25
      : 0;
  target.set(
    x + off,
    y + (innerWidth <= 760 && state.phase !== "home" ? -2 : 0),
    z,
  );
  goal.set(x + off + (state.phase === "book" ? -3 : 0), h * f, z + d * f);
}
window.addEventListener("resize", resize);
resize();
cam.position.copy(goal);
look.copy(target);
export function update(s) {
  state = s;
  if (phase !== s.phase) {
    phase = s.phase;
    tree.visible = phase !== "award";
    lanternPosts.visible = phase === "home";
    mail.visible = !["post", "book"].includes(phase);
    book.visible = phase !== "tree";
    hill.visible = phase !== "quiz";
    paint(["wish", "end"].includes(phase));
    resize();
  }
  const tag = JSON.stringify(s.players.map((v) => [v.name, v.color]));
  if (tag !== stamp) {
    actors.forEach(clear);
    actors.length = 0;
    s.players.forEach((v) => actors.push(actor(v)));
    stamp = tag;
  }
  const order = [
    16, 17, 26, 6, 25, 5, 7, 15, 18, 27, 24, 4, 8, 14, 19, 23, 28, 3, 9, 13, 20,
    22, 29, 2, 10, 12, 21, 30, 1, 11,
  ];
  order.forEach((n, i) => {
    const o = mail.getObjectByName("Envelope_" + String(n).padStart(2, "0"));
    o.visible = i < s.letters.length;
    o.userData.letter = i;
  });
  const line =
    s.letters.flat().find((a) => a[0] === (s.chapter || 0))?.[1] ||
    "선배들의 편지를 기다려요";
  const chapter = s.chapter || 0;
  if (book.userData.line !== line + chapter) {
    book.userData.line = line + chapter;
    drawSpread(
      book,
      chapter,
      Array(6).fill([
        "제 " + (chapter + 1) + " 장",
        [
          "선생님 소개",
          "자주 하시는 말씀",
          "우리의 추억",
          "친해지는 팁",
          "추천 활동",
          "후배에게",
        ][chapter],
        line.slice(0, 14),
        line.slice(14, 28),
        line.slice(28, 42),
      ]),
    );
  }
  const fly = s.flying || phase === "end";
  if (fly && !hill.userData.fly) start = performance.now() / 1000;
  hill.userData.fly = fly;
}
const sparks = Array.from({ length: 4 }, (_, i) => {
  const buf = new T.BufferGeometry();
  buf.setAttribute("position", new T.BufferAttribute(new Float32Array(180), 3));
  return put(
    new T.Points(
      buf,
      new T.PointsMaterial({
        color: [0xffd867, 0xff97ce, 0x73ffff, 0xffffff][i],
        size: 0.4,
        transparent: true,
      }),
    ),
    i * 9 - 14,
    13 + (i % 2) * 4,
    -9,
  );
});
let prev = 0;
function loop(ms) {
  requestAnimationFrame(loop);
  if (ms - prev < 30) return;
  prev = ms;
  const t = ms / 1000;
  cam.position.lerp(goal, 0.095);
  look.lerp(target, 0.095);
  cam.lookAt(look);
  for (let i = 1; i < arr.length; i += 3)
    arr[i] = arr[i] < 0 ? 24 : arr[i] - 0.031;
  snow.attributes.position.needsUpdate = true;
  stands.visible = phase === "end";
  stands.children.forEach((o, i) => {
    const h = (Math.ceil(actors.length / 10) - 1 - i) * 0.95;
    o.visible = h > 0;
    o.scale.y = Math.max(0.01, h);
    o.position.y = h / 2;
  });
  actors.forEach((o, i) => {
    let v = state.players[i],
      x = v.x ?? ((i % 10) - (Math.min(10, actors.length) - 1) / 2) * 2.05,
      z = v.z == null ? 5 + Math.floor(i / 10) * 1.65 : v.z,
      y = 0;
    o.visible =
      ["home", "end"].includes(phase) ||
      (phase === "award" && i === state.award) ||
      (phase === "quiz" && v.won);
    if (phase === "quiz" && v.won) {
      x = -19 + (i % 5) * 2;
      z = -3 + Math.floor(i / 5) * 1.5;
      y = 0;
    }
    if (phase === "award" && i === state.award) {
      x = -2;
      y = 1;
      z = -10;
    }
    if (phase === "end") {
      x =
        ((i % 10) -
          (Math.min(10, actors.length - Math.floor(i / 10) * 10) - 1) / 2) *
        2.02;
      z = 2 + Math.floor(i / 10) * 2.1;
    }
    if (phase === "end")
      y = Math.max(
        0,
        (Math.ceil(actors.length / 10) - 1 - Math.floor(i / 10)) * 0.95,
      );
    o.position.set(x, y + 0.042 * Math.sin(t * 3 + i), z);
  });
  const fly = hill.userData.fly,
    count = state.players.filter((v) => v.wish).length;
  lamps.forEach((o, i) => {
    o.visible =
      i < 5 ? ["home", "wish", "end"].includes(phase) : fly && i < 5 + count;
    if (i < 5)
      o.position.set(
        -19 + i * 1.5,
        3 + Math.sin(i * 3 + t) * 0.45 + (i % 2) * 1.6,
        0,
      );
    else if (o.visible) {
      let u = Math.min(1, Math.max(0, t - start - (i - 5) * 0.12) / 5);
      o.position.set(
        -16 +
          u *
            ((phase === "wish" ? 0 : 16) +
              Math.sin(7 * i) * (phase === "wish" ? 5 : 18)),
        2 +
          u * ((phase === "wish" ? 4 : 7) + (i % (phase === "wish" ? 4 : 9))) +
          Math.sin(t + i) * 0.38,
        -i % 7,
      );
    }
  });
  sparks.forEach((o, i) => {
    o.visible = phase === "end";
    if (!o.visible) return;
    let a = (t * 0.55 + i * 0.31) % 1;
    o.material.opacity = 1 - a * a;
    const pos = o.geometry.attributes.position;
    for (let j = 0; j < 60; j++) {
      let d = Math.sqrt(a) * (3 + (j % 3));
      pos.setXYZ(
        j,
        d * Math.cos(j * 2.4),
        d * Math.sin(j * 2.4) - a * a * 3,
        Math.sin(j) * a,
      );
    }
    pos.needsUpdate = true;
  });
  r.render(scene, cam);
}
requestAnimationFrame(loop);
export function photo() {
  const a = document.createElement("a");
  a.download = "마무리마을.png";
  a.href = canvas.toDataURL();
  a.click();
}
export function choose(e) {
  const ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  );
  for (const hit of ray.intersectObject(mail, true)) {
    let o = hit.object;
    while (o && o.userData.letter == null) o = o.parent;
    if (o?.visible) return o.userData.letter;
  }
}
