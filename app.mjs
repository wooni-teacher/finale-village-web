const $ = (s) => document.querySelector(s),
  panel = $("aside"),
  dlg = $("dialog"),
  intro = $("#intro"),
  tools = $("#tools"),
  nav = $("nav");
import { dispatch, forget } from "./classroom.mjs?v=office2";
import { start, stop, live, remote } from "./live.mjs?v=office2";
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
  dlg.removeAttribute("id");
  dlg.classList.remove("mail-room");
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
    const changed = old?.phase !== s.phase;
    const lettersChanged =
      JSON.stringify(old?.letters) !== JSON.stringify(s.letters);
    if (changed) {
      idx = 0;
      dlg.close();
      ltrViewClose();
      ltrW.page = ltrW.spread = 0;
      music();
    }
    if (changed || (lettersChanged && ltrW.view)) {
      if (s.phase === "tree") openLtrList();
      if (s.phase === "book") openLtrBook();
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
          ) +
          (v.letter
            ? v.ok
              ? "공개됨"
              : v.note
                ? "수정 요청"
                : "검토 대기 중"
            : "")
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
  if (p === "tree" || p === "book") {
    h =
      "<h2>" +
      (p === "tree" ? "선배들의 편지 나무" : "선생님 사용 설명서") +
      "</h2><p>선배들이 남긴 편지 " +
      s.letters.length +
      "통</p>" +
      btn(p === "tree" ? "봉투 고르기" : "설명서 펼치기", p, "primary wide");
  }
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
const LTR_Q = [
  ["q0", "선생님 소개", "선생님은 어떤 분이야?"],
  ["q1", "자주 하시는 말", "선생님이 자주 하시는 말씀은?"],
  ["q2", "함께한 순간", "고마웠거나 함께 웃었던 순간은?"],
  ["q3", "친해지는 팁", "선생님과 친해지는 나만의 팁은?"],
  ["q4", "꼭 해 볼 활동", "우리 반에서 꼭 해 봤으면 하는 활동은?"],
  ["q5", "후배에게", "처음 만날 후배에게 해 주고 싶은 말은?"],
];
const LTR_COL = [
  ["y", "#FFBC63", "#FFF1D6", 0xffbc63],
  ["p", "#F58B8B", "#FFE7E4", 0xf58b8b],
  ["b", "#94D7EC", "#E5F6FB", 0x94d7ec],
  ["v", "#C9AFF4", "#F1EAFF", 0xc9aff4],
  ["g", "#99DBB0", "#E6F7EC", 0x99dbb0],
];
const LTR_MAX = 90,
  LTR_PICK = 3,
  LTR_BATCH = 30;
const ltrW = {
  post: null,
  tree: null,
  book: null,
  envs: [],
  page: 0,
  spread: 0,
  spreads: [],
  key: "",
  bookKey: "",
  view: null,
  open: false,
  draft: null,
  sending: false,
  zone: null,
  aud: null,
  lastMute: null,
  envMap: [],
  seen: "",
};
const ltrColOf = (c) => LTR_COL.find((x) => x[0] === c) || LTR_COL[0];

function ltrArt(stamp = false) {
  const span = el2("span", "ltr-art");
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = stamp
    ? `<svg viewBox="0 0 106 74"><path fill="#fffdf5" stroke="#cea86a" stroke-width="4" stroke-dasharray="3 3" d="M40 4H102V70H40Z"/><path fill="#96ccc5" d="M46 10H96V64H46Z"/><path fill="#fdf6d7" d="M46 57L65 32L72 41L82 26L96 51V64H46"/><circle fill="#fff4bf" cx="60" cy="23" r="7"/><path fill="#b74a38" d="M76 57V42L83 36L91 42V57Z"/><g fill="none" stroke="#316763" stroke-width="1.8" opacity=".76"><circle cx="35" cy="43" r="21"/><circle cx="35" cy="43" r="17"/><path d="M3 37q9-5 18 0t18 0t18 0t18 0M3 43q9-5 18 0t18 0t18 0t18 0M3 49q9-5 18 0t18 0t18 0t18 0"/></g></svg>`
    : `<svg viewBox="0 0 260 170"><circle fill="#f7e6c3" cx="129" cy="87" r="76"/><path fill="#9dbcb1" d="M15 139L52 62L90 139ZM155 138L197 43L239 138Z"/><path fill="#416d64" d="M32 146L68 79L101 146ZM176 143L216 80L248 143Z"/><path fill="#fffcf2" d="M39 89L52 62L65 89L52 84ZM180 81L197 43L214 81L196 75ZM54 105L68 79L81 105L68 101ZM203 107L216 80L230 107L217 101Z"/><ellipse cx="130" cy="144" rx="122" ry="13" fill="#e1e6d6"/><ellipse cx="123" cy="148" rx="55" ry="5" fill="#b5caba"/><path fill="#705549" d="M111 86H128V148H111Z"/><path fill="#b63f36" d="M70 105V64Q70 38 95 38H150Q177 38 177 66V105Z"/><path fill="#d95942" d="M70 105V63Q70 38 95 38Q120 38 120 63V105Z"/><rect x="78" y="61" width="34" height="8" rx="3" fill="#5b2932"/><path d="M140 79V26H162V40H142" stroke="#8c503d" fill="#e39f38" stroke-width="4" stroke-linejoin="round"/><circle fill="#ffc96a" cx="140" cy="79" r="8"/><rect x="64" y="103" width="119" height="9" rx="4" fill="#6a4332"/><g transform="rotate(-13 92 90)"><rect x="48" y="76" width="66" height="43" rx="4" fill="#fff9e9" stroke="#d8a14c" stroke-width="2"/><path fill="#fae7bb" stroke="#e7b861" stroke-width="2" d="M48 78L81 102L114 78Z"/><circle fill="#ad4036" cx="81" cy="100" r="6"/></g><path fill="#e3a239" d="M38 22L41 34L53 37L41 40L38 52L35 40L23 37L35 34ZM216 14L218 24L228 26L218 28L216 38L214 28L204 26L214 24Z"/></svg>`;
  return span;
}
function ltrBlank(title, hint) {
  const b = el2("div", "ltr-blank");
  b.append(ltrArt(), el2("strong", "", title), el2("p", "", hint));
  return b;
}
function ltrAction(text, fn, cls = "ltr-btn") {
  const b = el2("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function ltrPaper(a, c, yr, big) {
  const C = ltrColOf(c),
    p = el2("div", "ltr-paper" + (big ? " big" : "")),
    to = el2("div", "ltr-to", "다음 학년 친구들에게");
  p.style.setProperty("--ltr-c", C[1]);
  p.style.setProperty("--ltr-bg", C[2]);
  to.append(ltrArt(true));
  p.append(to);
  for (const [k, topic, q] of LTR_Q) {
    const t = a?.[k];
    if (!t) continue;
    const part = el2("div", "ltr-sec");
    part.append(el2("b", "ltr-q", q), el2("p", "ltr-a", t));
    p.append(part);
  }
  p.append(el2("div", "ltr-from", yr ? yr + "년 선배가" : "선배가"));
  return p;
}
function openLtrWrite() {
  let step = 0;
  openLife("📮 추억의 우체국", (box) => {
    box.textContent = "";
    const M = ltrMine(),
      d = ltrDraftLoad(),
      yr = ltrYear();
    if (M) {
      const status =
        M.st === "ok"
          ? "선생님이 승인한 편지예요"
          : M.st === "req"
            ? "편지를 조금 고쳐 주세요"
            : "선생님이 읽고 있어요";
      const row = el2("div", "ltr-tools");
      row.append(
        el2("b", "", status),
        ltrAction("내 편지 지우기", ltrDelMine, "btn"),
      );
      box.append(row);
      if (M.note && M.st === "req")
        box.append(el2("p", "hint", "선생님 말씀 · " + M.note));
    }
    if (s.phase !== "post") {
      box.append(
        M
          ? ltrPaper(M.a, M.c, yr)
          : ltrBlank(
              "지금은 우체국이 쉬고 있어요",
              "선생님이 편지 받기를 열면 후배들에게 편지를 쓸 수 있어요.",
            ),
      );
      return;
    }
    const progress = el2("div", "ltr-progress");
    ["질문 고르기", "편지 쓰기", "꾸미고 보내기"].forEach((t, i) => {
      const b = el2("span", i === step ? "on" : "", i + 1 + "  " + t);
      if (i === step) b.setAttribute("aria-current", "step");
      progress.append(b);
    });
    box.append(progress);
    const go = (n) => {
      step = n;
      refillLife();
      box.scrollTop = 0;
      const h = box.querySelector(".ltr-progress");
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    };
    const tools = el2("div", "ltr-tools");
    if (step) tools.append(ltrAction("← 이전", () => go(step - 1), "btn"));
    if (step === 0) {
      box.append(
        el2(
          "p",
          "hint",
          "다음 학년 친구들에게 선생님을 소개해 주세요. 여섯 질문 중 세 가지를 골라요.",
        ),
      );
      const list = el2("div", "ltr-qs"),
        count = el2("b", ""),
        next = ltrAction("편지 쓰기 →", () => go(1));
      count.setAttribute("aria-live", "polite");
      const update = () => {
        count.textContent = d.pick.length + " / " + LTR_PICK + "개 선택";
        next.disabled = d.pick.length !== LTR_PICK;
      };
      for (const [k, topic, q] of LTR_Q) {
        const b = ltrAction(
          q,
          () => {
            if (d.pick.includes(k)) d.pick = d.pick.filter((x) => x !== k);
            else if (d.pick.length < LTR_PICK) d.pick.push(k);
            else
              return toast(
                "이미 세 개를 골랐어요. 하나를 다시 눌러 바꿀 수 있어요.",
                "info",
              );
            mark();
            update();
          },
          "ltr-qb",
        );
        const mark = () => {
          b.classList.toggle("on", d.pick.includes(k));
          b.setAttribute("aria-pressed", String(d.pick.includes(k)));
        };
        mark();
        list.append(b);
      }
      update();
      tools.append(count, next);
      box.append(list, tools);
      return;
    }
    const why = () => {
      if (d.pick.length !== LTR_PICK) return "세 가지 질문을 골라 주세요.";
      for (const k of d.pick) {
        const t = (d.a[k] || "").trim();
        if (!t) return "세 질문에 모두 답해 주세요.";

        if (rosterNames().some((n) => n.length >= 2 && t.includes(n)))
          return "친구 이름은 빼고 써 주세요.";
      }
      return "";
    };
    const hint = el2("span", "hint");
    if (step === 1) {
      box.append(
        el2(
          "p",
          "hint",
          "이름이나 친구의 개인 이야기는 적지 않아요. 쓴 글은 이 탭에서만 잠시 보관돼요.",
        ),
      );
      const next = ltrAction("미리보기 →", () => go(2)),
        check = () => {
          hint.textContent = why();
          next.disabled = !!hint.textContent;
        };
      for (const [k, topic, q] of LTR_Q.filter(([key]) =>
        d.pick.includes(key),
      )) {
        const w = el2("label", "ltr-field"),
          lab = el2("span", "ltr-qline", q),
          ta = el2("textarea", "tinput"),
          cnt = el2("span", "ltr-cnt");
        ta.rows = 2;
        ta.maxLength = LTR_MAX;
        ta.value = d.a[k] || "";
        ta.placeholder = "여기에 이야기를 적어 주세요.";
        const upd = () => {
          cnt.textContent = ta.value.length + " / " + LTR_MAX + "자";
        };
        ta.oninput = () => {
          d.a[k] = ta.value.slice(0, LTR_MAX);
          upd();
          check();
        };
        upd();
        lab.append(cnt);
        w.append(lab, ta);
        box.append(w);
      }
      check();
      tools.append(hint, next);
      box.append(tools);
      return;
    }
    const cw = el2("div", "ltr-tools"),
      colors = el2("div", "ltr-colors"),
      preview = el2("div", "");
    const paint = () => {
      preview.replaceChildren(
        ltrPaper(
          Object.fromEntries(d.pick.map((k) => [k, (d.a[k] || "").trim()])),
          d.c,
          yr,
        ),
      );
      Array.from(colors.children).forEach((b, i) => {
        const selected = d.c === LTR_COL[i][0];
        b.classList.toggle("on", selected);
        b.setAttribute("aria-pressed", String(selected));
        b.textContent = selected ? "✓" : "";
      });
    };
    LTR_COL.forEach(([k, c], i) => {
      const b = ltrAction(
        "",
        () => {
          d.c = k;
          paint();
        },
        "ltr-col",
      );
      b.style.background = c;
      b.setAttribute(
        "aria-label",
        ["살구", "분홍", "하늘", "보라", "민트"][i] + " 편지지",
      );
      colors.append(b);
    });
    cw.append(el2("b", "", "편지지 고르기"), colors);
    paint();
    const ag = el2("label", "ltr-agree"),
      cb = document.createElement("input"),
      send = ltrAction(
        ltrW.sending ? "보내는 중…" : M ? "다시 보내기" : "우체통에 넣기",
        () => {
          if (!why() && d.ok && !ltrW.sending) ltrSend();
        },
      );
    cb.type = "checkbox";
    cb.checked = !!d.ok;
    const validate = () => {
      hint.textContent =
        why() || (!d.ok ? "공개에 동의하면 보낼 수 있어요." : "");
      send.disabled = !!hint.textContent || ltrW.sending;
    };
    cb.onchange = () => {
      d.ok = cb.checked;
      validate();
    };
    validate();
    ag.append(cb, "다음 학년 학급에 이름 없이 공개해도 좋아요.");
    tools.append(hint, send);
    box.append(cw, preview, ag, tools);
    if (ltrW.sending)
      box.querySelectorAll("button,input").forEach((b) => (b.disabled = true));
  });
}

function ltrViewOpen(cls) {
  ltrViewClose();
  closeLife();
  const v = el2("div", "ltr-view " + cls),
    w = el2("div", "ltr-wrap"),
    head = el2("div", "ltr-top"),
    x = ltrAction("✕ 닫기", ltrViewClose, "ltr-x");
  const title = {
    letter: "선배가 보낸 편지",
    book: "선생님 사용 설명서",
    list: "선배들의 편지 나무",
  }[cls];
  v.setAttribute("role", "dialog");
  v.setAttribute("aria-modal", "true");
  v.setAttribute("aria-label", title);
  head.append(el2("h2", "ltr-h", title), x);
  w.append(head);
  v.append(w);
  v.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") ltrViewClose();
    if (e.key === "Tab") {
      const bs = w.querySelectorAll("button:not(:disabled)"),
        last = bs[bs.length - 1];
      if (e.shiftKey && document.activeElement === x) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        x.focus();
      }
    }
  });
  document.body.append(v);
  ltrW.view = v;
  ltrW.open = true;
  x.focus();
  document
    .querySelectorAll("header,nav,aside,#launch")
    .forEach((el) => (el.inert = true));
  return w;
}
function ltrViewClose() {
  document
    .querySelectorAll("header,nav,aside,#launch")
    .forEach((el) => (el.inert = false));
  if (ltrW.view) {
    ltrW.view.remove();
    ltrW.view = null;
  }
  ltrW.open = false;
}
function openLtrList() {
  const L = ltrPublished(),
    v = ltrViewOpen("list"),
    pages = Math.max(1, Math.ceil(L.length / LTR_BATCH));
  const tray = el2("div", "ltr-tray");
  v.append(tray);
  ltrW.page = Math.min(ltrW.page, pages - 1);
  if (!L.length) {
    tray.append(
      ltrBlank(
        "첫 편지를 기다리고 있어요",
        "선생님이 편지를 공개하면 이곳에 색색의 봉투가 열려요.",
      ),
    );
    return;
  }
  tray.append(
    el2(
      "p",
      "ltr-sub",
      "선배가 보낸 편지 " + L.length + "통 · 봉투를 골라 열어 보세요.",
    ),
  );
  const cur = L.slice(ltrW.page * LTR_BATCH, ltrW.page * LTR_BATCH + LTR_BATCH),
    grid = el2("div", "ltr-grid");
  cur.forEach((x, i) => {
    const b = el2("button", "ltr-envb", `${ltrW.page * LTR_BATCH + i + 1}`);
    b.replaceChildren(el2("span", "", b.textContent));
    b.type = "button";
    b.style.background = ltrColOf(x.c)[1];
    b.setAttribute(
      "aria-label",
      `${ltrW.page * LTR_BATCH + i + 1}번째 편지 열기`,
    );
    b.onclick = () => openLtrLetter(x);
    grid.append(b);
  });
  tray.append(grid);
  if (pages > 1) {
    const r = el2("div", "ltr-nav");
    const p = el2("button", "ltr-btn", "◀ 앞 묶음"),
      n = el2("button", "ltr-btn", "다음 묶음 ▶");
    p.disabled = ltrW.page === 0;
    n.disabled = ltrW.page >= pages - 1;
    p.onclick = () => {
      ltrW.page--;
      openLtrList();
    };
    n.onclick = () => {
      ltrW.page++;
      openLtrList();
    };
    r.append(p, el2("span", "", `${ltrW.page + 1} / ${pages} 묶음`), n);
    v.append(r);
  }
}
function openLtrLetter(x) {
  const v = ltrViewOpen("letter"),
    C = ltrColOf(x.c),
    env = el2("div", "ltr-openenv");
  env.style.setProperty("--ltr-c", C[1]);
  env.append(el2("i", "ltr-flap2", ""));
  const paper = ltrPaper(x.a, x.c, x.yr || null || "", true);
  paper.classList.add("rise");
  v.append(env, paper);
  const back = el2("button", "ltr-btn", "💌 편지 목록");
  back.onclick = () => openLtrList();
  const nav = el2("div", "ltr-nav");
  nav.append(back);
  v.append(nav);
  requestAnimationFrame(() => {
    v.parentElement?.classList.add("go");
    ltrFx("open");
  }); /* 봉투가 펼쳐지기 시작하는 바로 그 프레임 */
}
/* ---------- 📖 책: 큰 글씨로 쪽 넘기기 (3D 책도 같은 쪽) ---------- */
function openLtrBook() {
  ltrBookSync(true);
  const v = ltrViewOpen("book"),
    L = ltrW.spreads;
  const vol = el2("div", "ltr-volume"),
    pages = el2("div", "ltr-pages"),
    index = el2("div", "ltr-index"),
    pg = el2("div", "ltr-pg"),
    nav = el2("div", "ltr-nav"),
    chapters = el2("div", "ltr-chapters"),
    heading = el2("h3", "", "차례"),
    pub = ltrPublished();
  heading.append(el2("small", "", pub.length + "통의 편지"));
  index.append(heading, chapters);
  pages.append(index, pg);
  vol.append(pages);
  v.append(vol);
  const turn = (i) => {
    if (i === ltrW.spread || !L[i]) return;
    ltrW.spread = i;
    ltrFx("page");
    draw();
    ltrBookSync();
    v.parentElement.classList.remove("flip");
    void pg.offsetWidth;
    v.parentElement.classList.add("flip");
  };
  LTR_Q.forEach(([k, topic], i) => {
    const first = L.findIndex((it) => it.e[0] === topic),
      count = pub.filter((x) => x.a[k]).length;
    const b = ltrAction("", () => turn(first), "ltr-ch");
    b.disabled = first < 0;
    b.append(
      el2("b", "", "0" + (i + 1)),
      topic,
      el2("small", "", count + "개"),
    );
    chapters.append(b);
  });
  const p = ltrAction("← 이전 쪽", () => turn(ltrW.spread - 1)),
    n = ltrAction("다음 쪽 →", () => turn(ltrW.spread + 1)),
    num = el2("span", "");
  nav.append(p, num, n);
  if (L.length) v.append(nav);
  pg.setAttribute("aria-live", "polite");
  function draw() {
    const i = ltrW.spread,
      it = L[i];
    pg.replaceChildren();
    if (!it) {
      pg.append(
        ltrBlank(
          "첫 이야기를 기다려요",
          "선배들의 편지가 도착하면 여섯 가지 질문별로 모아 볼 수 있어요.",
        ),
      );
      return;
    }
    Array.from(chapters.children).forEach((b, j) => {
      const on = LTR_Q[j][1] === it.e[0];
      b.classList.toggle("active", on);
      b.setAttribute("aria-current", on ? "true" : "false");
    });
    const year = it.yr;
    pg.append(
      el2("div", "ltr-kicker", it.e[0]),
      el2("h3", "ltr-bq", it.e[1]),
      el2("p", "ltr-bt", it.e.slice(2).filter(Boolean).join(" ")),
      el2(
        "div",
        "ltr-from",
        it.more ? "다음 쪽에 계속…" : year ? year + "년 선배가" : "선배가",
      ),
    );
    num.textContent = i + 1 + " / " + L.length;
    p.disabled = i === 0;
    n.disabled = i === L.length - 1;
  }
  draw();
  v.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") turn(ltrW.spread + 1);
    if (e.key === "ArrowLeft") turn(ltrW.spread - 1);
  });
}
/* ---------- 🧑‍🏫 선생님: 모집 · 제출 현황 · 미리보기 · 승인 · 수정 요청 · 공개 취소 · 다음 학급 발행 ---------- */

const drafts = new Map();
function el2(tag, cls, t) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (t != null) e.textContent = t;
  return e;
}
const ltrYear = () => new Date().getFullYear();
const ltrFx = (n) => fx(n + ".wav");
const rosterNames = () => s.players.map((p) => p.name);
const formatLetter = (a) => ({
  a: Object.fromEntries(a.map(([j, v]) => ["q" + j, v])),
  c: a[0]?.[2] || "y",
  yr: a[0]?.[3] || "",
});
const ltrPublished = () => s.letters.map(formatLetter);
function ltrBookSync(rebuild) {
  if (rebuild) {
    ltrW.spreads = LTR_Q.flatMap(([k, topic, q], chapter) =>
      ltrPublished()
        .filter((x) => x.a[k])
        .map((x) => ({ e: [topic, q, x.a[k]], yr: x.yr, chapter })),
    );
    if (ltrW.spread >= ltrW.spreads.length) ltrW.spread = 0;
  }
  idx = ltrW.spreads[ltrW.spread]?.chapter || 0;
  world?.update({ ...s, chapter: idx });
}
function ltrMine() {
  const p = s.players[draftId];
  return p?.letter
    ? {
        ...formatLetter(p.letter),
        st: p.ok ? "ok" : p.note ? "req" : "sub",
        note: p.note,
      }
    : null;
}
function ltrDraftLoad() {
  if (!drafts.has(draftId)) {
    const m = ltrMine();
    drafts.set(draftId, {
      a: m?.a || {},
      pick: Object.keys(m?.a || {}),
      ok: false,
      c: m?.c || "y",
    });
  }
  return drafts.get(draftId);
}
let fillOffice;
function closeLife() {
  if (dlg.id === "lifePanel") dlg.close();
}
function openLife(title, fn) {
  modal(
    '<h2 id="lpTitle"></h2><div id="lpBody"></div><div class="row-center"><button class="btn" id="lpClose" data-a="close">닫기</button></div>',
  );
  dlg.querySelector(".close").remove();
  dlg.id = "lifePanel";
  dlg.classList.add("mail-room");
  $("#lpTitle").textContent = title;
  fillOffice = fn;
  refillLife();
  $("#lpClose").focus();
}
function refillLife() {
  if (dlg.open && dlg.id === "lifePanel") fillOffice($("#lpBody"));
}
async function ltrDelMine() {
  if (!confirm("보낸 편지를 지울까요? 공개한 편지도 사라져요.")) return;
  try {
    await send("removeLetter", { id: draftId });
    drafts.delete(draftId);
    dlg.close();
    toast("편지를 지웠어요");
  } catch (e) {
    toast(e.message);
  }
}
async function ltrSend() {
  if (ltrW.sending) return;
  const id = draftId,
    d = ltrDraftLoad(),
    value = d.pick.map((k) => [
      Number(k.slice(1)),
      d.a[k].trim(),
      d.c,
      ltrYear(),
    ]);
  ltrW.sending = true;
  refillLife();
  try {
    await send("letter", { id, value });
    drafts.delete(id);
    if (draftId === id) closeLife();
    fx("send.wav");
    toast("편지를 보냈어요! 선생님이 읽고 공개해요.");
  } catch (e) {
    ltrW.sending = false;
    refillLife();
    toast(e.message);
  } finally {
    ltrW.sending = false;
  }
}
let filterBy = "";
function review() {
  openLife("📮 추억의 우체국 (선생님)", (box) => {
    box.replaceChildren();
    const filter = el2("select", "tinput"),
      list = s.players
        .map((p, i) => ({ ...p, i, st: p.ok ? "ok" : p.note ? "req" : "sub" }))
        .filter((p) => p.letter);
    box.append(
      el2(
        "p",
        "hint",
        "승인한 편지는 이름 없이 나무와 설명서에 공개돼요. 이름이나 개인 정보가 없는지 살펴보세요.",
      ),
    );
    for (const [k, label] of [
      ["", "전체"],
      ["sub", "검토 대기"],
      ["req", "수정 요청"],
      ["ok", "승인"],
    ])
      filter.add(
        new Option(
          label + " · " + list.filter((x) => !k || x.st === k).length + "통",
          k,
        ),
      );
    filter.setAttribute("aria-label", "제출 상태로 보기");
    filter.value = filterBy;
    filter.onchange = () => {
      filterBy = filter.value;
      refillLife();
    };
    box.append(filter);
    const visible = list.filter((p) => !filterBy || p.st === filterBy);
    if (!visible.length)
      box.append(
        ltrBlank(
          "아직 편지가 없어요",
          "다른 제출 상태를 선택하거나 학생들의 편지를 기다려 주세요.",
        ),
      );
    for (const p of visible) {
      const c = el2("div", "lp-card"),
        x = formatLetter(p.letter),
        r = el2("div", "row-center");
      c.append(
        el2(
          "b",
          "",
          p.name + " · " + (p.ok ? "승인" : p.note ? "수정 요청" : "검토 대기"),
        ),
      );
      if (p.note) c.append(el2("p", "hint", p.note));
      c.append(ltrPaper(x.a, x.c, x.yr));
      for (const [t, label] of [
        ["approve", p.ok ? "공개 취소" : "승인하고 공개"],
        ["revise", "수정 요청"],
      ]) {
        const b = el2("button", "btn", label);
        b.dataset.a = t + ":" + p.i;
        b.dataset.letter = JSON.stringify(p.letter);
        r.append(b);
      }
      c.append(r);
      box.append(c);
    }
  });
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
    if (t === "new" || t === "restore") {
      drafts.clear();
      filterBy = "";
    }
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
  if (t === "approve" || t === "revise") {
    const expected = JSON.parse($('[data-a="' + a + '"]').dataset.letter);
    const note =
      t === "revise" ? prompt("수정할 내용을 80자 이내로 알려 주세요.") : null;
    if (t === "revise" && !note) return;
    await send(t, { id: i, expected, note });
    return refillLife();
  }
  if (t === "tree") return openLtrList();
  if (t === "book") return openLtrBook();
  if (t === "read") return openLtrLetter(ltrPublished()[i]);
  if (t === "write") {
    draftId = teacher ? sel : s.id;
    return openLtrWrite();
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
