/** Three.js r160. Coordinates are local; add each returned group at its game anchor. */
export function createGoldenHall(T, interior = false) {
  const root = new T.Group();
  root.name = interior ? "GoldenHallInside" : "GoldenHallOutside";
  const stage = new T.Group();
  root.add(stage);
  if (!interior) stage.rotation.y = Math.PI;
  const navy = 0x192e58,
    blue = 0x254780,
    teal = 0x397d91,
    gold = 0xf9bb43,
    light = 0xffde84;
  const ivory = 0xffedcd,
    stone = 0xb29a8a,
    wood = 0x975537,
    dark = 0x422f3c,
    red = 0xb33445;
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
    canvas.width = 1024;
    canvas.height = Math.max(96, Math.round((1024 * h) / w));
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
      ctx.fillText(text, 512, canvas.height * at, 956);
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
  function bell(p, name, x, y, z, k) {
    const b = new T.Group();
    b.name = name;
    b.position.set(x, y, z);
    b.scale.setScalar(k);
    p.add(b);
    const profile = [
      [0, -0.1],
      [0.22, -0.1],
      [0.4, -0.19],
      [0.51, -0.34],
      [0.58, -0.57],
      [0.61, -0.93],
      [0.68, -1.18],
      [0.85, -1.37],
      [0.88, -1.47],
      [0.75, -1.47],
      [0.55, -1.28],
      [0, -1.28],
    ];
    mesh(
      b,
      new T.LatheGeometry(
        profile.map((v) => new T.Vector2(...v)),
        32,
      ),
      gold,
      0,
      0,
      0,
      0.12,
    );
    cylinder(b, 0, -1.39, 0, 0.87, 0.9, 0.085, light, 0.12);
    cylinder(b, 0, -1.12, 0, 0.67, 0.69, 0.055, 0xb6742d);
    cylinder(b, 0, -0.16, 0, 0.31, 0.38, 0.12, light);
    orb(b, 0, -1.51, 0, 0.2, 0xa56020, 0.08);
    mesh(b, new T.TorusGeometry(0.15, 0.063, 8, 20), gold, 0, 0.015, 0);
    star(b, 0, -0.7, 0.613, 0.22);
  }
  function roof(p, x, y, z, w, rise, d) {
    const profile = new T.Shape();
    profile.moveTo(-w / 2, 0);
    profile.lineTo(0, rise);
    profile.lineTo(w / 2, 0);
    profile.closePath();
    mesh(
      p,
      new T.ExtrudeGeometry(profile, { depth: d, bevelEnabled: false }),
      navy,
      x,
      y,
      z - d / 2,
    );
    const a = Math.atan2(rise, w / 2),
      len = Math.hypot(w / 2, rise);
    for (const s of [-1, 1]) {
      box(
        p,
        x + (s * w) / 4,
        y + rise / 2 + 0.06,
        z,
        len + 0.22,
        0.19,
        d + 0.2,
        blue,
      ).rotation.z = -s * a;
      box(
        p,
        x + (s * w) / 4,
        y + rise / 2 + 0.04,
        z + d / 2 + 0.13,
        len + 0.22,
        0.105,
        0.095,
        gold,
      ).rotation.z = -s * a;
    }
    box(p, x, y + rise + 0.16, z, 0.24, 0.18, d + 0.38, gold);
  }
  function windowBay(p, x, y, z, w, h) {
    const r = w / 2;
    box(p, x, y + h / 2, z, w + 0.22, h, 0.14, navy);
    mesh(
      p,
      new T.CircleGeometry(r + 0.11, 24, 0, Math.PI),
      navy,
      x,
      y + h,
      z + 0.075,
    );
    mesh(
      p,
      new T.CircleGeometry(r, 24, 0, Math.PI),
      0xffbc63,
      x,
      y + h,
      z + 0.087,
      0.55,
    );
    box(p, x, y + h / 2, z + 0.08, w, h, 0.06, 0xffd78b, 0.47);
    box(p, x, y + (h + r) / 2, z + 0.14, 0.068, h + r, 0.07, navy);
    for (const offset of [h / 2, h])
      box(p, x, y + offset, z + 0.14, w, 0.075, 0.07, navy);
    box(p, x, y - 0.04, z + 0.11, w + 0.4, 0.14, 0.34, ivory);
  }
  if (!interior) {
    box(stage, 0, 2.17, 0, 12, 4.34, 7, ivory);
    box(stage, 0, 0.34, 0, 12.1, 0.64, 7.1, stone);
    box(stage, 0, 0.73, 0, 12.16, 0.13, 7.16, ivory);
    roof(stage, 0, 4.3, 0, 12.72, 1.4, 7.72);
    box(stage, 0, 4.16, 0, 12.55, 0.32, 7.56, navy);
    box(stage, 0, 4.34, 0, 12.67, 0.11, 7.68, gold);
    for (const side of [-1, 1]) {
      for (const dx of [3.12, 4.79])
        windowBay(stage, side * dx, 1.23, 3.53, 1.12, 1.62);
      const wall = new T.Group();
      stage.add(wall);
      wall.position.x = side * 6.02;
      wall.rotation.y = (side * Math.PI) / 2;
      for (const dx of [-2.2, 0, 2.2]) windowBay(wall, dx, 1.22, 0, 1.22, 1.6);
      for (const dx of [2.06, 5.78]) {
        box(stage, side * dx, 2.27, 3.62, 0.34, 3.97, 0.44, 0xeacf9c);
        for (const y of [0.39, 3.95])
          box(stage, side * dx, y, 3.64, 0.52, 0.36, 0.55, navy);
      }
      box(stage, side * 0.68, 1.48, 3.62, 1.33, 2.83, 0.19, wood);
      box(stage, side * 0.68, 1.89, 3.73, 1, 1.63, 0.07, light, 0.5);
      box(stage, side * 0.68, 1.89, 3.78, 0.068, 1.68, 0.07, wood);
      box(stage, side * 0.68, 1.92, 3.78, 1.06, 0.08, 0.07, wood);
      box(stage, side * 0.68, 0.62, 3.75, 0.98, 0.52, 0.08, dark);
      box(stage, side * 0.18, 1.15, 3.86, 0.069, 0.43, 0.09, gold);
      box(stage, side * 1.71, 2.19, 3.81, 0.3, 0.6, 0.28, navy);
      box(stage, side * 1.71, 2.19, 3.86, 0.24, 0.42, 0.27, light, 0.9);
      box(stage, side * 1.25, 7.02, 1.9, 0.34, 3.05, 0.43, navy);
      box(stage, side * 1.25, 7.02, 0.12, 0.34, 3.05, 0.43, navy);
      box(stage, side * 1.25, 8.32, 1.9, 0.52, 0.29, 0.56, gold);
      const sx = side * 7.6;
      for (const d of [-1.08, 1.08])
        box(stage, sx + d, 1.2, 3.1, 0.16, 2.4, 0.2, navy);
      box(stage, sx, 1.65, 3.1, 2.55, 1.56, 0.2, gold);
      board(
        stage,
        side > 0 ? "Champions" : "SubmitQuestion",
        sx,
        1.65,
        3.21,
        2.4,
        1.41,
        [
          [side > 0 ? "명예의 전당" : "문제 내기", 0.38, 0.24],
          [
            side > 0 ? "골든벨 주인공" : "우리 반 1년 골든벨",
            0.69,
            0.135,
            "#ffffff",
          ],
        ],
      );
      box(stage, sx, 2.51, 3.1, 2.79, 0.18, 0.48, navy);
      star(stage, sx, 2.56, 3.37, 0.24);
    }
    box(stage, 0, 3.53, 3.9, 4.9, 1.03, 0.29, gold);
    board(stage, "HallTitle", 0, 3.53, 4.06, 4.75, 0.9, [
      ["골든벨 홀", 0.49, 0.64],
    ]);
    for (const dx of [-1.85, 1.85]) star(stage, dx, 3.55, 4.088, 0.195);
    box(stage, 0, 3.04, 3.92, 5.05, 0.13, 0.78, blue);
    for (let i = -5; i <= 5; i++) orb(stage, i * 0.42, 2.95, 4.19, 0.054);
    for (const dx of [-1.4, -0.7, 0, 0.7, 1.4])
      star(stage, dx, 4.72, 3.9, dx === 0 ? 0.285 : 0.16);
    box(stage, 0, 5.72, 1.02, 3.22, 1.06, 2.74, navy);
    box(stage, 0, 6.24, 1.02, 3.32, 0.15, 2.86, gold);
    box(stage, 0, 8.49, 1.02, 3.28, 0.29, 2.8, navy);
    roof(stage, 0, 8.64, 1.02, 3.65, 0.99, 3.18);
    star(stage, 0, 9.02, 2.7, 0.28);
    bell(stage, "RoofBell", 0, 8.32, 1.58, 1.04);
    box(stage, 0, 10.25, 1.02, 0.065, 1.14, 0.065, gold);
    box(stage, 0.5, 10.5, 1.02, 1, 0.53, 0.06, red);
    orb(stage, 0, 10.86, 1.02, 0.094, gold, 0.15);
    box(stage, 0, 0.055, 4.29, 3.58, 0.1, 1.6, stone);
    box(stage, 0, 0.111, 4.32, 2.5, 0.023, 1.55, red);
    for (const s of [-1, 1])
      box(stage, s * 1.18, 0.13, 4.32, 0.045, 0.012, 1.56, gold);
  } else {
    // Back and side walls only: the entrance side stays open for the game camera.
    box(stage, 0, -0.12, 0, 28, 0.24, 24, wood);
    for (let i = 0; i < 24; i++)
      box(
        stage,
        0,
        -0.016,
        i - 11.5,
        27.96,
        0.04,
        0.985,
        [0xd7a873, 0xe0b381, 0xd4a172][i % 3],
      );
    box(stage, 0, 4, -12, 28, 8, 0.26, navy);
    box(stage, 0, 0.018, 0.1, 20.5, 0.024, 13.5, navy);
    box(stage, 0, 0.038, 0.1, 20.12, 0.022, 13.16, gold);
    box(stage, 0, 0.056, 0.1, 19.96, 0.023, 13, 0x2e537d);
    for (const s of [-1, 1]) {
      const wall = new T.Group();
      stage.add(wall);
      wall.position.x = s * 14;
      wall.rotation.y = (-s * Math.PI) / 2;
      box(wall, 0, 3.7, 0, 24, 7.4, 0.24, ivory);
      box(wall, 0, 0.63, 0.16, 24, 1.26, 0.13, navy);
      box(wall, 0, 1.28, 0.17, 24, 0.09, 0.17, gold);
      box(wall, 0, 7.2, 0.12, 24, 0.36, 0.24, navy);
      for (const dx of [-9, -5, -1, 3, 7, 10])
        windowBay(wall, dx, 2, 0.19, 1.85, 2.43);
      for (const dx of [8.6, 12.85])
        box(stage, s * dx, 3.92, -11.65, 0.48, 7.8, 0.56, blue);
      for (const dx of [9.55, 10.5, 11.45]) {
        box(
          stage,
          s * dx,
          4.25,
          -11.48,
          0.75,
          6.54,
          0.25,
          dx === 10.5 ? red : 0x862c43,
        );
        box(stage, s * dx, 1.08, -11.3, 0.75, 0.14, 0.08, gold);
      }
      star(stage, s * 10.5, 5, -11.27, 0.82);
      for (const dz of [-4, 1, 6]) {
        box(stage, s * 11.97, 0.38, dz, 1.52, 0.75, 3.6, navy);
        box(stage, s * 11.97, 0.81, dz, 1.64, 0.2, 3.76, teal);
      }
    }
    box(stage, 0, 0.25, -10, 16, 0.5, 3.6, navy);
    box(stage, 0, 0.53, -10, 16.2, 0.06, 3.8, gold);
    box(stage, 0, 0.58, -10, 16, 0.05, 3.6, wood);
    for (const s of [-1, 1]) {
      cylinder(stage, s * 6.6, 0.92, -10.4, 1.12, 1.22, 0.65, navy);
      cylinder(stage, s * 6.6, 1.3, -10.4, 1.2, 1.2, 0.15, gold);
      bell(stage, s === 1 ? "BigBell" : "LeftBell", s * 6.6, 4.15, -10.4, 1.45);
      box(stage, s * 6.6, 4.42, -10.4, 3.08, 0.18, 0.21, gold);
      for (const dx of [-1.45, 1.45])
        box(stage, s * 6.6 + dx, 2.51, -10.54, 0.15, 3.8, 0.19, wood);
      star(stage, s * 6.6, 5.24, -11.63, 0.62);
    }
    box(stage, 0, 3.35, -11.7, 9.45, 5.55, 0.22, gold);
    board(stage, "QuizScreen", 0, 3.35, -11.56, 9, 5.27, [
      ["마무리 마을", 0.23, 0.085, "#ffffff"],
      ["우리 반 골든벨", 0.5, 0.19],
      ["마지막까지 함께 도전해요!", 0.76, 0.072, "#ffffff"],
    ]);
    for (let i = -8; i <= 8; i++) orb(stage, i * 1.54, 7.34, -11.36, 0.125);
    for (let i = -2; i <= 2; i++)
      star(stage, i * 0.85, 6.56, -11.54, i === 0 ? 0.42 : 0.21);
    const palette = [0xee8291, 0x76c7e8, 0xf5bb49, 0x6bc9ad, 0xb59ae2];
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 5; col++) {
        const px = (col - 2) * 4,
          pz = -5 + row * 3;
        const seat = new T.Group();
        seat.position.set(px, 0, pz);
        stage.add(seat);
        seat.name = "Seat_" + String(row * 5 + col + 1).padStart(2, "0");
        box(seat, 0, 0.1, 0, 1.58, 0.07, 1.48, dark);
        box(seat, 0, 0.16, 0, 1.52, 0.12, 1.42, palette[(row + col) % 5]);
        box(seat, 0, 0.205, -0.67, 1.14, 0.11, 0.32, wood);
        box(seat, 0, 0.57, -0.68, 1.09, 0.76, 0.079, navy);
        box(seat, 0, 0.57, -0.63, 0.99, 0.66, 0.03, 0xfff6dc);
        box(seat, 0.28, 0.29, -0.55, 0.32, 0.045, 0.05, red);
      }
  }
  return root;
}
