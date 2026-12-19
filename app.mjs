const $ = (s) => document.querySelector(s),
  panel = $("aside"),
  dlg = $("dialog"),
  intro = $("#intro"),
  tools = $("#tools"),
  nav = $("nav");
import { dispatch, forget } from "./classroom.mjs";
import { start, stop, live, remote } from "./live.mjs";
const match = location.hash.match(
  /^#join=(fv2-[0-9a-f]{36})[.]([0-9a-f]{36})$/,
);
const teacher = !match,
  peerID = match?.[1],
  door = match?.[2];
let invite = "",
  dirty = false;
let key = teacher ? "local" : sessionStorage.getItem("key" + door),
  s,
  rev,
  world,
  sel = 0,
  idx = 0,
  muted = true,
  track,
  oldTrack,
  loading = false,
  timer,
  err;
const scenes = {
  home: "광장",
  quiz: "골든벨",
  post: "편지 쓰기",
  tree: "편지 나무",
  book: "설명서",
  award: "시상식",
  wish: "소원 등불",
  end: "피날레",
};
const icons = ["❄", "🔔", "📮", "🌳", "📖", "🏆", "🏮", "🎆"];
const topics = [
  "선생님은 어떤 분이야?",
  "선생님이 자주 하시는 말씀은?",
  "함께 웃었거나 고마웠던 순간은?",
  "선생님과 친해지는 팁은?",
  "추천하고 싶은 우리 반 활동은?",
  "처음 만날 후배에게 해 주고 싶은 말은?",
];
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (v, a, c = "") =>
  `<button class="${c}" data-a="${a}">${v}</button>`;
const row = (v) => '<div class="row">' + v + "</div>";
const opt = (v, i, b) =>
  '<option value="' +
  i +
  '" ' +
  (b ? "selected" : "") +
  ">" +
  esc(v) +
  "</option>";
const me = () => s.players[teacher ? sel : s.id];
const roster = () =>
  teacher && s.players.length
    ? '<label>교실 화면에서 대신 참여할 학생<select id="actor">' +
      s.players.map((p, i) => opt(p.name, i, i === sel)).join("") +
      "</select></label>"
    : "";
function toast(msg) {
  const o = $("output");
  clearTimeout(timer);
  (dlg.open ? dlg : document.body).append(o);
  o.hidden = false;
  o.textContent = msg;
  timer = setTimeout(() => (o.hidden = true), 3000);
}
function modal(html, fixed = false) {
  document.body.append($("output"));
  dlg.innerHTML = (fixed ? "" : btn("✕", "close", "close")) + html;
  dlg.oncancel = (e) => {
    if (fixed) e.preventDefault();
  };
  if (!dlg.open) dlg.showModal();
}
function fx(file) {
  if (muted) return;
  const a = new Audio("sound/" + file);
  a.volume = 0.45;
  a.play().catch(() => {});
}
function music() {
  let f = {
    home: "01-welcome",
    post: "post",
    quiz: "01-thinking",
    tree: "tree",
    book: "tree",
    award: "01-welcome",
    wish: "01-twilight",
    end: "04-memory",
  }[s.phase];
  if (muted) {
    track?.pause();
    return;
  }
  if (oldTrack !== f) {
    track?.pause();
    track = new Audio("sound/" + f + ".mp3");
    track.loop = true;
    track.volume = 0.21;
    oldTrack = f;
  }
  track.play().catch(() => {});
}
async function api(type, extra = {}) {
  const a = { type, ...extra };
  const data = teacher ? dispatch(a, true) : await remote(peerID, door, key, a);
  if (teacher && type !== "state") {
    dirty = !["save", "restore", "new"].includes(type);
    if (type === "restore" || type === "new") {
      stop();
      invite = "";
    }
  }
  if (data.expired && !teacher) {
    sessionStorage.removeItem("key" + door);
    key = null;
    s = null;
    rev = undefined;
    join();
    throw Error("다시 입장해 주세요");
  }
  return data;
}
async function send(type, extra = {}) {
  await api(type, { id: sel, ...extra });
  while (loading) await new Promise((r) => setTimeout(r, 40));
  await refresh();
}
function join() {
  panel.hidden = true;
  nav.innerHTML = tools.innerHTML = "";
  modal(
    '<h2>마무리 마을에 온 걸 환영해!</h2><p>선생님이 공유한 방에 별명으로 참여해요. 연결에 시간이 걸릴 수 있어요.</p><label>우리 반에서 부르는 이름<input id="nickname" maxlength="15" placeholder="이름 또는 별명"></label><details><summary>이전 기록으로 재입장할 때</summary><input id="pin" placeholder="선생님께 받은 재입장 번호" inputmode=numeric></details><label>겨울 코트 색상<select id="color">' +
      ["딸기", "청록", "보라", "노랑", "파랑", "분홍"]
        .map((v, i) => opt(v, i))
        .join("") +
      "</select></label>" +
      btn("마을 입장하기", "join", "primary wide"),
    true,
  );
}
let signature = "";
async function refresh() {
  if (!key || loading) return;
  loading = true;
  try {
    const next = await api("state", { rev });
    if (!next.rev) {
      if (err) {
        err = false;
        render();
        toast("다시 연결됐어요");
      }
      return;
    }
    if (
      teacher &&
      s &&
      next.rev !== s.rev &&
      next.players.length &&
      JSON.stringify(next.players) !== JSON.stringify(s.players)
    )
      dirty = true;
    const old = s;
    s = next;
    rev = s.rev;
    if (!s.players[sel]) sel = 0;
    if (
      old &&
      JSON.stringify(old.letters) !== JSON.stringify(s.letters) &&
      dlg.open &&
      dlg.querySelector("h2")?.textContent === "선배가 보낸 편지"
    )
      dlg.close();
    if (old?.phase !== s.phase) {
      idx = 0;
      dlg.close();
      music();
    }
    if (old) {
      if (!old.rang && s.rang) fx("05-golden-bell.mp3");
      if (
        old.index !== s.index ||
        (old.phase !== s.phase && s.phase === "quiz")
      )
        fx("02-question.mp3");
      if (!old.reveal && s.reveal)
        fx(
          !teacher && me()?.myAnswer !== s.question[3]
            ? "04-try-again.mp3"
            : "03-correct.mp3",
        );
      if (old.award !== s.award && s.award >= 0) {
        fx("02-reveal.mp3");
        setTimeout(() => {
          if (s?.phase === "award") fx("03-trophy.mp3");
        }, 850);
      }
      if (!old.flying && s.flying) fx("02-liftoff.mp3");
    }
    world?.update({ ...s, chapter: idx });
    const sig = JSON.stringify({
      ...s,
      rev: 0,
      players: s.players.map(({ x, z, ...p }) => p),
    });
    if (sig !== signature) {
      signature = sig;
      render();
    }
    if (err) {
      err = false;
      render();
      toast("다시 연결됐어요");
    }
  } catch (e) {
    if (!err) toast(e.message);
    if (!teacher)
      $("#class").textContent = "연결 확인 중 · 선생님 화면을 확인하세요";
    err = true;
  } finally {
    loading = false;
  }
}
const text = (a) =>
  a
    .map(
      ([i, v]) =>
        "<article><small>" + topics[i] + "</small><br>" + esc(v) + "</article>",
    )
    .join("");
function render() {
  if (!s) return;
  const p = s.phase,
    v = me(),
    n = s.players.length;
  if (p === "book") world?.update({ ...s, chapter: idx });
  $("#class").textContent = s.name + " · " + n + "명";
  tools.innerHTML =
    btn(muted ? "소리 켜기" : "음소거", "sound") +
    (teacher
      ? btn("학급 설정", "setup") +
        btn(live() ? "학생 QR" : "학생 초대", "qr", "primary")
      : "");
  nav.innerHTML = teacher
    ? Object.entries(scenes)
        .map(([k, t], i) =>
          btn(icons[i] + " " + t, "phase:" + k, k === p ? "active" : ""),
        )
        .join("")
    : btn(
        icons[Object.keys(scenes).indexOf(p)] + " " + scenes[p],
        "info",
        "active",
      ) + btn("내 위치 바꾸기", "move");
  intro.innerHTML =
    p === "home"
      ? "<span>✦　우리 반 마지막 축제　✦</span><strong>한 해의 끝, 우리들의 마을</strong>" +
        (teacher ? "" : "눈밭을 눌러 내 자리를 골라 봐!")
      : p === "end"
        ? "<strong>" +
          esc(s.name) +
          ", 함께여서 빛났어!</strong>" +
          btn("📷 단체사진 저장", "photo", "primary")
        : "";
  intro.style.pointerEvents = p === "end" ? "auto" : "none";
  panel.hidden = ["home", "end"].includes(p);
  $("#launch").hidden = !(teacher && p === "home" && !n);
  $("#launch").innerHTML =
    btn("교실 화면으로 시작", "setup", "dark") +
    btn("학생과 함께하기", "qr", "primary") +
    btn("체험하기", "demo");
  if (teacher && p === "home" && n)
    intro.innerHTML += "<em>아래에서 진행할 행사를 골라 주세요</em>";
  const ask =
    teacher && !n ? btn("먼저 학생 등록하기", "setup", "primary wide") : "";
  let h = "";
  if (p === "quiz") {
    const q = s.question;
    h =
      "<small>모두 함께 도전 · " + (s.index + 1) + " / " + s.total + "</small>";
    if (s.finished)
      h +=
        "<h2>골든벨의 주인공</h2><article>" +
        s.players
          .filter((x) => x.won)
          .map((x) => esc(x.name) + " · " + x.score + "개")
          .join("<br>") +
        "</article>" +
        (s.rang
          ? "🔔 축하합니다!"
          : teacher || v?.won
            ? btn("🔔 골든벨 울리기", "ring", "primary wide")
            : "우승자가 종을 울릴 차례예요") +
        (teacher ? btn("다시 시작", "resetQuiz", "wide") : "");
    else
      h +=
        "<h2>" +
        esc(q[0]) +
        "</h2>" +
        roster() +
        [1, 2]
          .map((i) =>
            btn(
              (q[3] === i ? "✓ " : "") + i + ". " + esc(q[i]),
              "answer:" + i,
              "wide " +
                (q[3] === i
                  ? "primary"
                  : (v?.myAnswer || v?.answers?.[s.index]) === i
                    ? "dark"
                    : ""),
            ),
          )
          .join("") +
        "<article>" +
        s.players.filter((x) => x.answered).length +
        " / " +
        n +
        "명 제출" +
        (v ? " · " + v.score + "개 정답" : "") +
        "</article>" +
        (teacher
          ? btn(
              s.reveal
                ? s.index + 1 === s.total
                  ? "우승자 발표"
                  : "다음 문제"
                : "정답 공개",
              s.reveal ? "next" : "reveal",
              "primary wide",
            )
          : "");
  }
  if (p === "post")
    h =
      "<h2>추억의 우체국</h2>" +
      roster() +
      "<p>후배들에게 들려주고 싶은 이야기를 세 가지 골라 주세요.</p>" +
      (v
        ? btn(
            v.letter ? "내 편지 수정하기" : "편지 쓰기",
            "write",
            "primary wide",
          ) + (v.letter ? (v.ok ? "공개됨" : "검토 대기 중") : "")
        : "") +
      (teacher
        ? btn(
            "편지 검토 · 공개 관리 (" +
              s.players.filter((x) => x.letter && !x.ok).length +
              ")",
            "review",
            "wide dark",
          )
        : "");
  if (p === "tree")
    h =
      "<h2>선배들의 편지 나무</h2>" +
      (s.letters.length
        ? row(
            s.letters
              .map((a, i) => btn("💌 " + (i + 1) + "통", "read:" + i))
              .join(""),
          )
        : "아직 공개된 편지가 없어요.");
  if (p === "book")
    h =
      "<small>선생님 사용 설명서 · " +
      (idx + 1) +
      " / 6장</small><h2>" +
      topics[idx] +
      '</h2><select id="chapter">' +
      topics.map((t, i) => opt(t, i, idx === i)).join("") +
      "</select>" +
      (s.letters
        .flat()
        .filter((a) => a[0] === idx)
        .map((a) => "<article>" + esc(a[1]) + "</article>")
        .join("") || "이 질문에는 아직 답변이 없어요.") +
      row(btn("← 이전 장", "page:-1") + btn("다음 장 →", "page:1"));
  if (p === "award") {
    const a = s.players[s.award];
    h =
      "<small>우리 반 시상식</small><h2>" +
      (a ? esc(a.award) : "오늘의 주인공은?") +
      "</h2>" +
      (a ? "<article>🏆 " + esc(a.name) + " · 축하해요!</article>" : "") +
      (teacher
        ? s.players
            .map((x, i) =>
              btn(
                esc(x.name) + " · " + esc(x.award),
                "present:" + i,
                "wide " + (i === s.award ? "primary" : ""),
              ),
            )
            .join("")
        : "");
  }
  if (p === "wish")
    h =
      "<h2>소원의 언덕</h2>" +
      (s.flying
        ? s.players
            .filter((x) => x.wish)
            .map((x) => "<article>🏮 " + esc(x.wish) + "</article>")
            .join("")
        : roster() +
          (v
            ? btn(v.wish ? "내 소원 바꾸기" : "내 소원 담기", "wish", "wide")
            : "") +
          (teacher
            ? "<p>" +
              s.players.filter((x) => x.wish).length +
              "명이 소원을 담았어요.</p>"
            : "")) +
      (teacher
        ? btn(
            s.flying ? "다시 준비하기" : "함께 등불 날리기",
            "fly",
            "primary wide",
          )
        : "");
  panel.innerHTML = h + ask;
  if (p === "quiz" && (s.reveal || v?.answered))
    panel
      .querySelectorAll('[data-a^="answer:"]')
      .forEach((b) => (b.disabled = true));
}
function setup() {
  modal(
    '<h2>우리 반 준비하기</h2><p class="hint">전자칠판만 쓸 때는 아래에 별명을 등록해 주세요. 학생이 직접 들어오면 명단을 비워 둬도 돼요. 실명과 개인 정보는 적지 마세요.</p><label>학급 이름<input id="room" maxlength=30 value="' +
      esc(s.name) +
      '"></label><label>이름 | 상 이름　·　한 줄에 한 명<textarea id="list" rows=4 placeholder="하늘 | 다정한 친구상">' +
      esc(s.players.map((x) => x.name + " | " + x.award).join("\n")) +
      '</textarea></label><small>기존 학생은 순서를 유지하고 끝에 추가해 주세요.</small><label>문제 | 보기 1 | 보기 2 | 정답 번호<textarea id="quiz" rows=5>' +
      esc(s.quiz.map((a) => a.join(" | ")).join("\n")) +
      "</textarea></label><small>문제를 바꾸면 골든벨 점수가 초기화돼요.</small>" +
      btn("설정 적용", "apply", "primary wide") +
      '<hr><h3>학급 보관함</h3><p class="hint">저장 버튼을 누르면 이 브라우저의 저장본 하나를 교체합니다. 공용 기기에서는 수업 후 저장본을 삭제하세요.</p>' +
      row(
        btn("현재 기록 저장", "save", "dark") +
          btn("저장본 불러오기", "restore") +
          btn("새 학급", "new") +
          btn("저장본 삭제", "forget"),
      ) +
      "<hr><h3>다음 학급에 전달하기</h3>" +
      btn("올해 승인 편지 내보내기", "export", "wide") +
      '<label>선배 편지 불러오기 · 기존 선배 묶음 교체<input type=file accept=".json" id="import"></label>' +
      btn("선배 편지 비우기", "empty", "wide"),
  );
}
function qr() {
  if (!live()) {
    modal(
      "<h2>학생과 함께하기</h2><p>선생님 화면을 열어 둔 채 초대 링크를 학생에게 보내세요. 학급마다 새로운 방이 열립니다.</p><article>실시간 입장은 PeerJS 연결 서비스와 WebRTC를 사용합니다. 별명으로 참여하고 초대 링크는 반 안에서만 공유하세요. 학교망에서 연결이 안 되면 교실 화면으로 진행할 수 있어요.</article>" +
        btn("우리 반 QR 만들기", "host", "wide primary") +
        btn("교실 화면으로 진행", "setup", "wide dark") +
        '<p id="connecting"></p>',
    );
    return;
  }
  modal(
    "<h2>학생 입장</h2><p>학생 기기로 QR을 찍거나 아래 링크를 전송하세요. 새로고침하면 실시간 방이 닫힙니다.</p>" +
      '<div id="code"></div>' +
      btn(s.open ? "학생 입장 잠그기" : "입장 허용하기", "lock", "wide dark") +
      "<details><summary>교사용 · 연결 해제 및 재입장 번호</summary><p>화면 공유를 끄고 개별 번호를 알려 주세요.</p>" +
      s.players
        .map((p, i) =>
          p.claimed
            ? btn(esc(p.name) + " 연결 해제", "release:" + i)
            : p.pin
              ? "<article>" + esc(p.name) + " · " + p.pin + "</article>"
              : "",
        )
        .join("") +
      "</details>",
  );
  code();
}
function code() {
  const q = qrcode(0, "M");
  q.addData(invite);
  q.make();
  $("#code").innerHTML = s.open
    ? q.createSvgTag(5, 4) +
      '<input id="link" aria-label="학생 입장 링크" readonly value="' +
      esc(invite) +
      '">' +
      btn("학생 링크 복사", "copy", "wide primary")
    : "신규 입장이 잠겨 있어요.";
}
function review() {
  modal(
    "<h2>편지 검토</h2><p>승인하면 익명으로 나무와 책에 함께 공개돼요. 개인 정보가 없는지 확인해 주세요.</p>" +
      s.players
        .map((p, i) =>
          p.letter
            ? "<hr><b>" +
              esc(p.name) +
              "</b>" +
              text(p.letter) +
              btn(
                p.ok ? "공개 취소" : "승인하고 공개",
                "approve:" + i,
                "wide dark",
              )
            : "",
        )
        .join(""),
  );
  dlg
    .querySelectorAll('[data-a^="approve:"]')
    .forEach(
      (el) =>
        (el.dataset.letter = JSON.stringify(
          s.players[+el.dataset.a.split(":")[1]].letter,
        )),
    );
}
let draftId;
const lines = (id) =>
  $(id)
    .value.split("\n")
    .filter((x) => x.trim())
    .map((x) => x.split("|").map((v) => v.trim()));
async function act(a) {
  const [t, k] = a.split(":"),
    i = +k;
  if (t === "close") return dlg.close();
  if (t === "join") {
    toast("선생님 화면에 연결하고 있어요…");
    const res = await api("join", {
      key: door,
      name: $("#nickname").value,
      pin: $("#pin").value,
      color: +$("#color").value,
    });
    key = res.key;
    sessionStorage.setItem("key" + door, key);
    $("output").hidden = true;
    muted = false;
    dlg.close();
    await refresh();
    return;
  }
  if (t === "sound") {
    muted = !muted;
    music();
    render();
    return;
  }
  if (t === "info") return toast("선생님이 다음 행사를 시작하면 함께 이동해요");
  if (t === "phase") return send("phase", { value: k });
  if (t === "photo") return world?.photo();
  if (t === "move")
    return send("move", {
      x: Math.random() * 19 - 9.5,
      z: 4.3 + Math.random() * 5,
    });
  if (t === "setup") return setup();
  if (t === "apply") {
    const quiz = lines("#quiz"),
      roster = lines("#list");
    if (quiz.some((a) => a.length !== 4) || roster.some((a) => a.length > 2))
      throw Error("각 줄의 | 표시와 항목 수를 확인해 주세요.");
    await send("config", { name: $("#room").value, quiz, roster });
    dlg.close();
    return toast("설정을 적용했어요. 필요한 기록은 설정에서 저장하세요.");
  }
  if (["new", "restore", "save"].includes(t)) {
    if (
      !confirm(
        t === "save"
          ? "이 브라우저에 현재 학급을 저장할까요? 기존 저장본은 교체됩니다."
          : "저장하지 않은 변경이 사라지고 학생 연결이 끊어져요. 계속할까요?",
      )
    )
      return;
    await send(t);
    dirty = false;
    dlg.close();
    return toast("완료했어요");
  }
  if (t === "export") {
    const list = s.players
      .filter((x) => x.ok)
      .sort((a, b) => a.order.localeCompare(b.order))
      .map((x) => x.letter);
    if (!list.length) return toast("승인한 편지가 없어요");
    const a = document.createElement("a");
    a.download = "선배편지.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(list)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return;
  }
  if (t === "empty") {
    if (confirm("이전 학급에서 가져온 편지를 비울까요?")) {
      await send("album", { value: [] });
      dlg.close();
    }
    return;
  }
  if (t === "demo") {
    if (s.players.length) return;
    await send("config", {
      name: "별빛 체험반",
      quiz: s.quiz,
      roster: ["하늘", "바다", "노을", "새봄", "다솜", "단비"].map((n, j) => [
        n,
        ["미소상", "우정상", "노력상", "배려상", "도전상", "창의상"][j],
      ]),
    });
    toast(
      "행사를 눌러 체험하세요. 학급 설정에서 새 학급으로 초기화할 수 있어요.",
    );
    return;
  }
  if (t === "forget") {
    if (
      confirm(
        "이 브라우저에 저장한 학급 기록을 지울까요? 현재 화면은 유지됩니다.",
      )
    ) {
      forget();
      toast("저장본을 삭제했어요");
    }
    return;
  }
  if (t === "host") {
    const status = $("#connecting");
    status.textContent = "초대 링크를 만드는 중이에요…";
    try {
      invite = await start();
      render();
      if (status.isConnected && dlg.open) qr();
    } catch (e) {
      status.textContent =
        e.message + " 교실 화면은 그대로 사용하실 수 있어요.";
    }
    return;
  }
  if (t === "copy") {
    try {
      await navigator.clipboard.writeText(invite);
      toast("학생 링크를 복사했어요");
    } catch {
      $("#link").select();
      toast("선택된 주소를 복사해 주세요");
    }
    return;
  }
  if (t === "qr") return qr();
  if (t === "lock" || t === "release") {
    await send(t, { id: i });
    return qr();
  }
  if (t === "answer" && s.reveal) return;
  if (t === "answer") return send(t, { value: i, index: s.index });
  if (t === "ring") {
    const id = teacher ? s.players.findIndex((x) => x.won) : s.id;
    return send(t, { id });
  }
  if (t === "present") return send(t, { id: i });
  if (t === "review") return review();
  if (t === "approve") {
    await send(t, {
      id: i,
      expected: JSON.parse($('[data-a="approve:' + i + '"]').dataset.letter),
    });
    return review();
  }
  if (t === "read") {
    fx("open.wav");
    return modal("<h2>선배가 보낸 편지</h2>" + text(s.letters[i]));
  }
  if (t === "page") {
    if (idx + i >= 0 && idx + i < 6) {
      idx += i;
      fx("page.wav");
      render();
      panel.scrollTop = 0;
    }
    return;
  }
  if (t === "write") {
    draftId = sel;
    modal(
      "<h2>다음 학년 친구들에게</h2><p>세 가지에만 답해 주세요. 이름이나 개인 정보는 쓰지 마세요. 선생님이 확인한 뒤 우리 반과 다음 학급에 익명으로 공개돼요.</p>" +
        topics
          .map(
            (q, j) =>
              "<label>" +
              q +
              '<textarea class="reply" maxlength=90 rows=2>' +
              esc(me().letter?.find((a) => a[0] === j)?.[1]) +
              "</textarea></label>",
          )
          .join("") +
        btn("공개에 동의하고 편지 보내기", "submit", "primary wide"),
    );
    return;
  }
  if (t === "submit") {
    const value = Array.from(document.querySelectorAll(".reply"), (el, j) => [
      j,
      el.value.trim(),
    ]).filter((a) => a[1]);
    if (value.length !== 3) return toast("세 가지 질문에 답해 주세요");
    await send("letter", { value, id: draftId });
    dlg.close();
    fx("send.wav");
    return toast("편지를 보냈어요!");
  }
  if (t === "wish") {
    draftId = sel;
    return modal(
      '<h2>새 학년의 소원</h2><select id="wishes">' +
        [
          "친구들과 사이좋게 지내기",
          "새로운 일에 도전하기",
          "건강하고 즐겁게 지내기",
          "기타 · 직접 쓰기",
        ]
          .map((a, j) => opt(a, j, j === 3 && me().wish))
          .join("") +
        '</select><input id="custom" maxlength=45 placeholder="기타 소원을 입력해 주세요" value="' +
        esc(me().wish) +
        '"><p>날아오른 소원은 반 친구들에게 보여요.</p>' +
        btn("등불에 담기", "submitWish", "primary wide"),
    );
  }
  if (t === "submitWish") {
    let el = $("#wishes");
    await send("wish", {
      id: draftId,
      value: el.value === "3" ? $("#custom").value : el.selectedOptions[0].text,
    });
    dlg.close();
    return toast("소원을 담았어요");
  }
  await send(t);
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  b.disabled = true;
  try {
    await act(b.dataset.a);
  } catch (e) {
    toast(e.message);
  } finally {
    b.disabled = false;
  }
});
document.addEventListener("change", async (e) => {
  const a = e.target;

  if (a.id === "actor") {
    sel = +a.value;
    render();
  }
  if (a.id === "chapter") {
    idx = +a.value;
    fx("page.wav");
    render();
  }
  if (a.id === "custom" && a.value) $("#wishes").value = "3";
  if (a.id === "import" && a.files[0])
    try {
      await send("album", { value: JSON.parse(await a.files[0].text()) });
      dlg.close();
      toast("선배 편지를 불러왔어요");
    } catch (e) {
      toast("편지 파일 형식을 확인해 주세요");
    }
});
$("canvas").onclick = (e) => {
  if (s?.phase === "tree") {
    const i = world?.choose(e);
    if (i != null) act("read:" + i);
    return;
  }
  if (!teacher && s?.phase === "home")
    send("move", {
      x: (e.clientX / innerWidth - 0.5) * 32,
      z: Math.max(3, Math.min(10, (e.clientY / innerHeight - 0.53) * 24)),
    }).catch((e) => toast(e.message));
};
window.addEventListener("hashchange", () => location.reload());
window.addEventListener("beforeunload", (e) => {
  if (teacher && (dirty || live())) {
    e.preventDefault();
    e.returnValue = true;
  }
});
if (key) refresh();
else join();
setInterval(refresh, 900);
import("./world.mjs")
  .then((w) => {
    world = w;
    if (s) w.update(s);
  })
  .catch((e) => {
    console.error(e);
    toast("3D 화면을 열지 못했어요. 행사 메뉴는 계속 사용할 수 있어요.");
  });
