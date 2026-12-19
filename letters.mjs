/** Three.js r160. Coordinates are local; add each returned group at its game anchor. */
export function makeLetters(T, kind = "post", letterCount = 0) {
  const root = new T.Group();
  root.name = { post: "MemoryPost", tree: "LetterTree", book: "TeacherBook" }[
    kind
  ];
  if (!root.name) throw new Error("Expected post, tree or book");
  const navy = 0x173849,
    teal = 0x23746c,
    gold = 0xffbd51,
    light = 0xffdd83;
  const ivory = 0xffeed0,
    wood = 0x9c5736,
    dark = 0x542f2b,
    red = 0xd33c36;
  const materials = new Map();
  const cube = new T.BoxGeometry();
  function material(color, glow = 0) {
    const key = color + "-" + glow;
    if (!materials.has(key))
      materials.set(
        key,
        new T.MeshStandardMaterial({
          color,
          roughness: color === gold ? 0.34 : 0.78,
          metalness: color === gold ? 0.25 : 0,
          emissive: color,
          emissiveIntensity: glow,
        }),
      );
    return materials.get(key);
  }
  function mesh(parent, geo, color, x, y, z, glow = 0) {
    const item = new T.Mesh(geo, material(color, glow));
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  }
  function box(p, x, y, z, w, h, d, c, glow = 0) {
    const m = mesh(p, cube, c, x, y, z, glow);
    m.scale.set(w, h, d);
    return m;
  }
  function cylinder(p, x, y, z, top, base, h, c, glow = 0) {
    return mesh(p, new T.CylinderGeometry(top, base, h, 24), c, x, y, z, glow);
  }
  function orb(p, x, y, z, r, c = light, glow = 0.7) {
    return mesh(p, new T.SphereGeometry(r, 12, 8), c, x, y, z, glow);
  }
  function star(p, x, y, z, r) {
    const shape = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        radius = i % 2 ? r * 0.48 : r;
      const px = Math.sin(a) * radius,
        py = Math.cos(a) * radius;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    mesh(
      p,
      new T.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }),
      gold,
      x,
      y,
      z,
      0.17,
    );
  }
  function board(
    p,
    name,
    x,
    y,
    z,
    w,
    h,
    lines,
    bg = "#15294f",
    fg = "#ffdc81",
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = Math.max(96, Math.round((768 * h) / w));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const [text, at, size, color] of lines) {
      ctx.fillStyle = color || fg;
      ctx.font =
        "bold " +
        Math.round(size * canvas.height) +
        'px "Malgun Gothic",sans-serif';
      ctx.fillText(text, 384, canvas.height * at, 708);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, toneMapped: false }),
    );
    m.name = name;
    m.position.set(x, y, z);
    p.add(m);
    return m;
  }

  function group(parent, name, x, y, z) {
    const obj = new T.Group();
    obj.name = name;
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function beam(p, a, b, r, c, tip = r) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const mid = start.clone().lerp(end, 0.5);
    const obj = cylinder(
      p,
      mid.x,
      mid.y,
      mid.z,
      tip,
      r,
      start.distanceTo(end),
      c,
    );
    obj.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.sub(start).normalize(),
    );
    return obj;
  }
  function triangle(p, vertices, c, depth) {
    const shape = new T.Shape(vertices.map(([x, y]) => new T.Vector2(x, y)));
    shape.closePath();
    return mesh(
      p,
      new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }),
      c,
      0,
      0,
      0,
    );
  }
  function letter(p, name, x, y, z, w, c) {
    const env = group(p, name, x, y, z);
    env.scale.setScalar(w);
    box(env, 0, 0, 0, 1, 0.67, 0.08, c);
    const flap = triangle(
      env,
      [
        [-0.5, 0.335],
        [0.5, 0.335],
        [0, -0.06],
      ],
      ivory,
      0.012,
    );
    flap.position.z = 0.044;
    for (const side of [-1, 1])
      beam(env, [side * 0.49, 0.33, 0.065], [0, -0.06, 0.065], 0.013, 0xb07653);
    const seal = cylinder(env, 0, -0.04, 0.079, 0.076, 0.076, 0.034, red);
    seal.rotation.x = Math.PI / 2;
    return env;
  }
  function pot(p, x, z) {
    cylinder(p, x, 0.32, z, 0.48, 0.33, 0.6, 0xb76142);
    cylinder(p, x, 0.6, z, 0.52, 0.52, 0.13, 0xe69761);
    for (let i = 0; i < 3; i++) {
      const m = mesh(
        p,
        new T.DodecahedronGeometry(0.38),
        [teal, 0x4e915e, 0x83af67][i],
        x + (i - 1) * 0.22,
        0.89 + (i % 2) * 0.23,
        z,
      );
      m.scale.y = 1.2;
    }
    for (const i of [-1, 0, 1])
      orb(p, x + i * 0.22, 1.04 + (i % 2) * 0.1, z + 0.31, 0.086, red, 0.12);
  }
  if (kind === "post") {
    box(root, 0, 0.22, 0, 10.45, 0.44, 6.52, 0xb39c88);
    box(root, 0, 2.32, 0, 10, 3.8, 6, 0xe8af72);
    for (let i = 0; i < 10; i++)
      box(
        root,
        0,
        0.61 + i * 0.37,
        0,
        10.04,
        0.345,
        6.04,
        i % 2 ? 0xd99760 : 0xe3a76f,
      );
    for (const s of [-1, 1]) {
      for (const z of [-3, 3])
        box(root, s * 4.88, 2.38, z, 0.32, 4.1, 0.32, dark);
      box(root, s * 1.65, 2.33, 3.09, 0.22, 3.9, 0.23, dark);
    }
    const gable = triangle(
      root,
      [
        [-5.1, 4.15],
        [5.1, 4.15],
        [0, 6.94],
      ],
      0xfadba0,
      6.18,
    );
    gable.position.z = -3.09;
    for (const s of [-1, 1]) {
      const a = -s * Math.atan2(2.95, 5.55);
      box(root, s * 2.775, 5.54, 0, 6.36, 0.32, 7.18, teal).rotation.z = a;
      box(root, s * 2.775, 5.48, 3.61, 6.46, 0.25, 0.17, navy).rotation.z = a;
      box(root, s * 2.775, 5.62, 3.71, 6.45, 0.08, 0.1, gold).rotation.z = a;
      for (let i = -3; i <= 3; i++)
        box(root, s * 2.775, 5.715, i, 6.31, 0.063, 0.06, 0x49958a).rotation.z =
          a;
    }
    box(root, 0, 7.12, 0, 0.34, 0.26, 7.42, navy);
    box(root, 3.49, 5.87, -1.55, 0.93, 2.4, 1, 0x954539);
    box(root, 3.49, 7.06, -1.55, 1.18, 0.25, 1.25, ivory);
    for (const s of [-1, 1]) {
      const x = 3.26 * s;
      box(root, x, 2.18, 3.08, 2.53, 2.16, 0.27, dark);
      box(root, x, 2.18, 3.23, 2.28, 1.94, 0.08, 0xffc568, 0.56);
      for (const dx of [-0.39, 0.39])
        box(root, x + dx, 2.18, 3.31, 0.07, 2, 0.09, wood);
      box(root, x, 2.15, 3.31, 2.32, 0.08, 0.1, wood);
      box(root, x, 1.1, 3.25, 2.77, 0.16, 0.55, ivory);
      for (let k = -3; k <= 3; k++) {
        const c = k % 2 === 0 ? red : ivory;
        box(root, x + k * 0.385, 3.42, 3.49, 0.386, 0.095, 0.99, c).rotation.x =
          0.32;
        box(root, x + k * 0.385, 3.16, 3.94, 0.386, 0.22, 0.09, c);
      }
      const side = group(root, "SideWindow" + s, 5.035 * s, 2.28, 0);
      side.rotation.y = (s * Math.PI) / 2;
      for (const offset of [-1.25, 1.25]) {
        box(side, offset, 0, 0, 1.65, 2, 0.12, navy);
        box(side, offset, 0, 0.08, 1.43, 1.81, 0.08, light, 0.39);
        box(side, offset, 0, 0.14, 0.09, 1.86, 0.08, navy);
        box(side, offset, 0, 0.14, 1.53, 0.09, 0.08, navy);
      }
      box(root, s * 0.57, 1.85, 3.13, 1.115, 2.92, 0.2, teal);
      box(root, s * 0.57, 2.25, 3.26, 0.83, 1.52, 0.08, light, 0.38);
      box(root, s * 0.57, 2.25, 3.32, 0.055, 1.58, 0.06, navy);
      box(root, s * 0.57, 2.28, 3.32, 0.89, 0.06, 0.06, navy);
      orb(root, s * 0.18, 1.34, 3.35, 0.08, gold, 0.12);
      box(root, s * 1.42, 2.5, 3.35, 0.25, 0.63, 0.29, navy);
      box(root, s * 1.42, 2.5, 3.42, 0.27, 0.41, 0.28, light, 0.9);
    }
    box(root, 0, 3.89, 3.49, 4.32, 0.93, 0.26, gold);
    board(
      root,
      "PostTitle",
      0,
      3.89,
      3.635,
      4.2,
      0.81,
      [["추억의 우체국", 0.5, 0.61]],
      "#184547",
      "#ffebc4",
    );
    letter(root, "PostEmblem", 0, 5.34, 3.21, 1.95, 0xffc568);
    for (const s of [-1, 1]) star(root, s * 1.46, 5.24, 3.21, 0.22);
    for (let j = 0; j < 3; j++)
      box(
        root,
        0,
        0.074 + j * 0.14,
        4.24 - 0.38 * j,
        3.4 - 0.2 * j,
        0.15,
        0.48,
        0xba8761,
      );
    const mail = group(root, "Mailbox", -3.45, 0, 4.56);
    cylinder(mail, 0, 0.12, 0, 0.57, 0.63, 0.24, navy);
    cylinder(mail, 0, 0.55, 0, 0.2, 0.23, 0.9, red);
    box(mail, 0, 1.45, 0, 1.12, 1.39, 0.88, red);
    const cap = cylinder(mail, 0, 2.14, 0, 0.56, 0.56, 0.88, red);
    cap.rotation.x = Math.PI / 2;
    box(mail, 0, 1.96, 0.464, 0.82, 0.15, 0.064, dark);
    box(mail, 0, 2.07, 0.52, 0.94, 0.06, 0.25, gold);
    letter(mail, "Slot", 0, 1.45, 0.47, 0.57, ivory);
    board(
      mail,
      "PostLabel",
      0,
      0.993,
      0.453,
      0.85,
      0.25,
      [["편지 쓰기", 0.5, 0.66]],
      "#ad2d27",
      "#ffefcc",
    );
    pot(root, 4.32, 3.77);
    pot(root, 2.48, 3.85);
  }
  if (kind === "tree") {
    cylinder(root, 0, 0.145, 0, 3.28, 3.42, 0.29, 0xa78a78);
    cylinder(root, 0, 0.36, 0, 3.09, 3.18, 0.22, wood);
    cylinder(root, 0, 0.498, 0, 2.83, 2.83, 0.08, 0x70934f);
    beam(root, [0, 0.38, 0], [-0.17, 2.7, 0], 0.75, wood, 0.52);
    beam(root, [-0.17, 2.68, 0], [0.22, 6.65, -0.5], 0.53, wood, 0.18);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      beam(
        root,
        [0, 1.24, 0],
        [1.8 * Math.cos(a), 0.51, 1.8 * Math.sin(a)],
        0.36,
        wood,
        0.09,
      );
      const end = [
        3.52 * Math.cos(a),
        5.65 + (i % 3) * 0.52,
        2.45 * Math.sin(a),
      ];
      const fork = [end[0] * 0.62, 3.73 + (i % 2) * 0.56, end[2] * 0.51];
      beam(root, [-0.12, 2.1 + (i % 3) * 0.27, 0], fork, 0.36, wood, 0.24);
      beam(root, fork, end, 0.24, wood, 0.11);
    }
    const leaves = new T.DodecahedronGeometry(1);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        rad = i < 9 ? 3.15 : 1.58;
      const m = mesh(
        root,
        leaves,
        [0x2c7663, 0x3b8c67, 0x6eab69, 0x498d54, 0x86b866][i % 5],
        rad * Math.cos(a),
        i < 9 ? 5.87 + 0.39 * (i % 3) : 7.05 + (i % 2) * 0.63,
        rad * 0.72 * Math.sin(a),
      );
      m.scale.set(1.95, 1.48, 1.8);
      m.rotation.y = a;
    }
    const colors = [0xffbc63, 0xf58b8b, 0x94d7ec, 0xc9aff4, 0x99dbb0];
    let count = 0;
    for (let row = 0; row < 3; row++) {
      const radius = [4.42, 3.82, 3.27][row];
      const n = [11, 10, 9][row];
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.3;
        const x = radius * Math.sin(a),
          z = radius * 0.87 * Math.cos(a) + 0.23;
        const y = 5.85 - row * 1.27 + 0.28 * Math.cos(i * 2.1 + row);
        const pivot = group(
          root,
          "Envelope_" + String(++count).padStart(2, "0"),
          x,
          y,
          z,
        );
        pivot.rotation.y = a * 0.64;
        pivot.rotation.z = 0.12 * Math.sin(i * 5);
        const top = 6.86 - y;
        beam(pivot, [0, 0.2, 0], [0, top, -1.35], 0.014, gold);
        letter(pivot, "Paper", 0, 0, 0, 0.77, colors[(i + row * 2) % 5]);
        pivot.visible = count <= letterCount;
      }
    }
    for (let i = 0; i < 40; i++) {
      const a = i * 0.43;
      orb(
        root,
        4.51 * Math.sin(a),
        5.82 + 0.69 * Math.sin(3 * a) + 0.85 * Math.cos(i * 1.72),
        3.66 * Math.cos(a),
        0.079,
        light,
        1,
      );
    }
    for (const x of [-1.9, 1.9])
      box(root, x, 0.87, 2.92, 0.14, 1.75, 0.15, dark);
    box(root, 0, 1.39, 2.94, 4.35, 0.94, 0.24, wood);
    board(
      root,
      "TreeTitle",
      0,
      1.39,
      3.075,
      4.14,
      0.75,
      [["선배들의 편지 나무", 0.5, 0.59]],
      "#174a46",
      "#ffedbf",
    );
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const m = mesh(
        root,
        leaves,
        i % 2 ? 0x61935d : 0x85af57,
        2.45 * Math.cos(a),
        0.68,
        2.45 * Math.sin(a),
      );
      m.scale.set(0.46, 0.4, 0.5);
      orb(
        root,
        m.position.x,
        0.99,
        m.position.z,
        0.117,
        i % 2 ? ivory : 0xf48b79,
        0.08,
      );
    }
  }
  if (kind === "book") {
    cylinder(root, 0, 0.13, 0, 3.25, 3.38, 0.26, 0x917364);
    cylinder(root, 0, 0.32, 0, 3.16, 3.21, 0.14, 0xe4c095);
    cylinder(root, 0, 0.53, 0, 1.64, 1.85, 0.36, navy);
    cylinder(root, 0, 0.76, 0, 1.45, 1.59, 0.14, gold);
    for (const x of [-0.94, 0.94]) {
      box(root, x, 1.51, 0, 0.44, 1.54, 0.65, wood);
      box(root, x, 1.37, 0.35, 0.26, 1.19, 0.09, dark);
    }
    box(root, 0, 1.07, 0.52, 3.26, 0.72, 0.18, teal);
    board(
      root,
      "BookTitle",
      0,
      1.07,
      0.63,
      3.11,
      0.61,
      [["선생님 사용 설명서", 0.5, 0.64]],
      "#174a46",
      "#ffedbf",
    );
    const pages = group(root, "OpenBook", 0, 3.26, 0);
    pages.rotation.x = -0.46;
    for (const s of [-1, 1]) {
      const page = group(pages, s < 0 ? "LeftLeaf" : "RightLeaf", 0, 0, 0);
      page.rotation.y = -s * 0.115;
      box(page, s * 1.645, 0, 0, 3.34, 3.82, 0.17, teal);
      box(page, s * 1.628, 0, 0.112, 3.25, 3.71, 0.115, gold);
      for (let i = 0; i < 4; i++)
        box(
          page,
          s * 1.588,
          0,
          0.17 + i * 0.054,
          3.16 - i * 0.018,
          3.57 - i * 0.018,
          0.054,
          i % 2 ? 0xffefcd : 0xe5c591,
        );
      board(
        page,
        s < 0 ? "LeftPage" : "RightPage",
        s * 1.58,
        0,
        0.37,
        3.07,
        3.48,
        [],
        "#fffae9",
      );
      for (const y of [-1.42, 1.42]) star(page, s * 3.23, y, 0.146, 0.07);
    }
    box(pages, 0, 0, 0.24, 0.107, 3.76, 0.28, dark);
    box(pages, 2.62, -1.82, 0.48, 0.26, 0.76, 0.026, red);
    for (const x of [-2.35, 2.35]) pot(root, x, 0);
    drawSpread(root, 0);
  }
  return root;
}

export const sampleSpreads = [
  [
    "첫인상",
    "선생님은 어떤 분일까?",
    "처음엔 조용한 분인 줄 알았어.",
    "그런데 우리랑 같이 게임할 때",
    "제일 크게 웃으시더라!",
  ],
  [
    "우리 반의 추억",
    "함께 만든 마을",
    "우리가 그린 지도가 진짜 마을에",
    "생겼던 날이 기억나. 친구들이랑",
    "한참을 뛰어다녔어.",
  ],
  [
    "후배들에게",
    "먼저 손을 들어 봐!",
    "떠오른 생각이 있다면 말해 봐.",
    "작은 아이디어 하나가 우리 반의",
    "새로운 놀이가 될지도 몰라.",
  ],
];
export function drawSpread(book, index, spreads = sampleSpreads) {
  const entry = spreads[index];
  if (!entry) return;
  for (const side of ["LeftPage", "RightPage"]) {
    const tex = book.getObjectByName(side).material.map;
    const cv = tex.image,
      c = cv.getContext("2d");
    c.save();
    c.scale(cv.width / 768, cv.height / 870);
    c.fillStyle = "#fff9e9";
    c.fillRect(0, 0, 768, 870);
    function text(str, y, size, color) {
      c.font = "bold " + size + 'px "Malgun Gothic", sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = color;
      c.fillText(str, 384, y, 673);
    }
    function rect(x, y, w, h, r, color) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fillStyle = color;
      c.fill();
    }
    const ink = "#174843",
      coral = "#b44433";
    rect(56, 62, 656, 4, 2, "#d9b887");
    rect(56, 789, 656, 4, 2, "#d9b887");
    if (side === "LeftPage") {
      text("마무리 마을", 135, 36, coral);
      text("선생님 사용 설명서", 237, 67, ink);
      rect(185, 318, 398, 356, 180, "#f5d991");
      rect(270, 565, 228, 110, 36, "#233856");
      rect(280, 377, 207, 216, 45, "#fac38d");
      rect(264, 345, 240, 84, 28, "#382c30");
      rect(260, 379, 30, 99, 9, "#382c30");
      rect(475, 382, 32, 87, 10, "#382c30");
      for (const x of [337, 432]) {
        c.lineWidth = 10;
        c.strokeStyle = "#382c30";
        c.beginPath();
        c.arc(x, 482, 39, 0, Math.PI * 2);
        c.stroke();
        rect(x - 5, 471, 11, 23, 6, "#382c30");
      }
      rect(375, 477, 18, 9, 2, "#382c30");
      c.beginPath();
      c.arc(384, 533, 25, 0.1, Math.PI - 0.1);
      c.stroke();
      text("선배들이 들려주는 이야기", 731, 36, ink);
    } else {
      rect(183, 105, 402, 78, 38, ink);
      text(entry[0], 143, 38, "#fff7dd");
      text(entry[1], 265, 53, coral);
      for (let j = 0; j < 3; j++) {
        text(entry[j + 2] || "", 396 + j * 80, 39, "#3f3834");
        rect(65, 435 + j * 80, 638, 2, 1, "#e2cba1");
      }
      text("—  선배가  —", 677, 34, ink);
      text(index + 1 + " / " + spreads.length, 750, 27, coral);
    }
    c.restore();
    tex.needsUpdate = true;
  }
}
