const slot = "finale-village.v2.class";
export const token = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(18)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
let door = token();
export function renew() {
  door = token();
  return door;
}
const pin = () => String((parseInt(token().slice(0, 8), 16) % 900000) + 100000);
const users = new Map(),
  claimed = new Set();
let rev = 1;
const blank = () => ({
  name: "우리 반",
  phase: "home",
  open: true,
  players: [],
  quiz: [
    ["한 해의 마지막 달은?", "11월", "12월", 2],
    ["눈 결정의 기본 모양은?", "육각형", "오각형", 1],
    ["1시간은 몇 초일까요?", "360초", "3600초", 2],
  ],
  index: 0,
  reveal: false,
  finished: false,
  rang: false,
  award: -1,
  flying: false,
  album: [],
  event: 0,
});
let d = blank();
const check = (x, msg = "요청을 확인해 주세요") => {
  if (!x) throw Error(msg);
};
function str(x, n = 50) {
  check(
    typeof x === "string" && x.trim() && x.length <= n,
    "글자 수와 빈칸을 확인해 주세요",
  );
  return x.trim();
}
function letter(a) {
  check(
    Array.isArray(a) &&
      a.length === 3 &&
      new Set(a.map((x) => x[0])).size === 3,
  );
  return a.map(([i, v, c, year]) => {
    check(Number.isInteger(i) && i >= 0 && i < 6);
    return [
      i,
      str(v, 90),
      ["y", "p", "b", "v", "g"].includes(c) ? c : "y",
      Number.isInteger(year) && year >= 2000 && year < 2200 ? year : null,
    ];
  });
}
function person(name, color = 0) {
  check(Number.isInteger(color) && color >= 0 && color < 6);
  return {
    name: str(name, 15),
    color,
    answers: [],
    award: "반짝이는 별상",
    wish: "",
    letter: null,
    ok: false,
    order: token(),
    x: null,
    z: null,
  };
}
function score(p) {
  return p.answers.reduce(
    (s, a, i) => s + Number(a === d.quiz[i]?.[3] && (i < d.index || d.reveal)),
    0,
  );
}
function winner(p) {
  return d.finished && score(p) === Math.max(...d.players.map(score));
}
function change(a, teacher, id) {
  const t = a.type;
  if (t === "join") {
    check(a.key === door && d.open, "입장이 닫혔거나 주소가 바뀌었어요");
    const name = str(a.name, 15);
    check(!name.includes("|"), "이름에서 | 기호를 빼 주세요");
    let k = d.players.findIndex((x) => x.name === name);
    if (k < 0) {
      check(
        d.players.length < 50 && d.phase === "home",
        "광장에서만 새 이름으로 입장할 수 있어요",
      );
      k = d.players.push(person(name, a.color)) - 1;
    }
    check(
      !d.players[k].pin || a.pin === d.players[k].pin,
      "선생님께 재입장 번호를 확인하세요",
    );
    check(!claimed.has(k), "이미 사용 중인 이름이에요");
    check(Number.isInteger(a.color) && a.color >= 0 && a.color < 6);
    d.players[k].color = a.color;
    const key = token();
    claimed.add(k);
    users.set(key, k);
    return { key };
  }
  if (
    teacher &&
    [
      "save",
      "restore",
      "new",
      "lock",
      "config",
      "phase",
      "release",
      "approve",
      "revise",
      "album",
      "reveal",
      "next",
      "resetQuiz",
      "present",
      "fly",
    ].includes(t)
  ) {
    if (t === "save") {
      localStorage.setItem(slot, JSON.stringify(d));
    }
    if (t === "restore" || t === "new") {
      const copy =
        t === "new" ? blank() : JSON.parse(localStorage.getItem(slot));
      check(copy && Array.isArray(copy.players), "저장한 학급이 없어요");
      d = copy;
      users.clear();
      claimed.clear();
      d.open = false;
      d.players.forEach((p) => (p.pin = pin()));
    }
    if (t === "lock") d.open = !d.open;
    if (t === "release") {
      for (const [key, k] of users) if (k === a.id) users.delete(key);
      claimed.delete(a.id);
      d.players[a.id].pin = pin();
    }
    if (t === "config") {
      const name = str(a.name, 30);
      check(
        Array.isArray(a.quiz) && a.quiz.length && a.quiz.length <= 100,
        "문제 1~100개를 입력해 주세요",
      );
      const quiz = a.quiz.map(([q, b, c, r]) => {
        check([1, 2].includes(+r), "정답은 1 또는 2예요");
        return [str(q, 100), str(b), str(c), +r];
      });
      const roster = a.roster.map(([n, title], i) => {
        const p = d.players[i] || person(n, i % 6);
        check(p.name === n, "기존 명단 순서를 유지해 주세요");
        return { ...p, award: str(title || "반짝이는 별상") };
      });
      check(
        roster.length >= d.players.length &&
          roster.length <= 50 &&
          new Set(roster.map((x) => x.name)).size === roster.length,
        "명단은 서로 다른 이름으로 최대 50명까지 가능해요",
      );
      if (JSON.stringify(quiz) !== JSON.stringify(d.quiz)) {
        roster.forEach((p) => (p.answers = []));
        Object.assign(d, {
          index: 0,
          reveal: false,
          finished: false,
          rang: false,
        });
      }
      Object.assign(d, { name, players: roster, quiz });
    }
    if (t === "phase") {
      check(
        [
          "home",
          "quiz",
          "post",
          "tree",
          "book",
          "award",
          "wish",
          "end",
        ].includes(a.value),
      );
      d.phase = a.value;
    }
    if (t === "approve" || t === "revise") {
      const p = d.players[a.id];
      check(
        p?.letter && JSON.stringify(p.letter) === JSON.stringify(a.expected),
        "편지가 수정됐어요. 다시 열어 주세요",
      );
      if (t === "revise") {
        p.note = str(a.note, 80);
        p.ok = false;
      } else {
        p.ok = !p.ok;
        p.note = "";
      }
    }
    if (t === "album") {
      check(Array.isArray(a.value) && a.value.length <= 50);
      d.album = a.value.map(letter);
    }
    if (t === "present") {
      check(d.players[a.id]);
      d.award = a.id;
    }
    if (t === "fly") d.flying = !d.flying;
    if (t === "resetQuiz") {
      Object.assign(d, {
        index: 0,
        reveal: false,
        finished: false,
        rang: false,
      });
      d.players.forEach((p) => (p.answers = []));
    }
    if (t === "reveal") {
      check(d.players.length, "참여할 학생을 먼저 등록해 주세요");
      d.reveal = true;
    }
    if (t === "next") {
      check(d.reveal);
      if (d.index + 1 === d.quiz.length) d.finished = true;
      else {
        d.index++;
        d.reveal = false;
      }
    }
    d.event++;
    return {};
  }
  const p = d.players[teacher ? a.id : id];
  check(p, "참여할 학생을 먼저 선택해 주세요");
  if (t === "move") {
    check(Number.isFinite(a.x) && Number.isFinite(a.z));
    p.x = Math.max(-18, Math.min(18, a.x));
    p.z = Math.max(0, Math.min(10, a.z));
  } else if (t === "answer") {
    check(
      d.phase === "quiz" &&
        !d.reveal &&
        a.index === d.index &&
        [1, 2].includes(a.value) &&
        !p.answers[d.index],
      "이미 제출했거나 마감됐어요",
    );
    p.answers[d.index] = a.value;
  } else if (t === "ring") {
    check(d.phase === "quiz" && winner(p) && !d.rang);
    d.rang = true;
    d.event++;
  } else if (t === "wish") {
    check(d.phase === "wish" && !d.flying);
    p.wish = str(a.value, 45);
  } else if (t === "removeLetter") {
    check(d.phase === "post");
    p.letter = null;
    p.note = "";
    p.ok = false;
  } else if (t === "letter") {
    check(d.phase === "post");
    p.letter = letter(a.value);
    p.note = "";
    p.ok = false;
  } else check(false);
  return {};
}
function state(teacher, id) {
  const { quiz, players, album, ...rest } = d;
  return {
    ...rest,
    id,
    question: quiz[d.index].slice(0, d.reveal ? 4 : 3),
    total: quiz.length,
    players: players.map((p, i) => ({
      name: p.name,
      color: p.color,
      x: p.x,
      z: p.z,
      score: score(p),
      won: winner(p),
      answered: !!p.answers[d.index],
      award: d.award === i || d.phase === "end" ? p.award : "",
      wish: d.flying ? p.wish : undefined,
      ...(teacher
        ? { ...p, claimed: claimed.has(i) }
        : id === i
          ? {
              myAnswer: p.answers[d.index],
              letter: p.letter,
              note: p.note,
              ok: p.ok,
              wish: p.wish,
            }
          : {}),
    })),
    letters: [
      ...album,
      ...players
        .filter((p) => p.ok)
        .sort((a, b) => a.order.localeCompare(b.order))
        .map((p) => p.letter),
    ],
    ...(teacher
      ? {
          quiz,
          album,
        }
      : {}),
  };
}

export function dispatch(a, teacher = false, key) {
  const id = teacher ? undefined : users.get(key);
  if (!teacher && id === undefined && a.type !== "join")
    return { expired: true };
  if (a.type === "state")
    return a.rev === rev ? {} : structuredClone({ rev, ...state(teacher, id) });
  const result = change(a, teacher, id);
  rev++;
  return result;
}
export function forget() {
  localStorage.removeItem(slot);
}
