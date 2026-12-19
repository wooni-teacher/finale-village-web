import { dispatch, token, renew } from "./classroom.mjs?v=office2";
const options = {
  secure: true,
  config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
};
let host, invite, client, channel, opening;
const failure =
  "실시간 연결이 안 돼요. 선생님 탭과 네트워크를 확인하고 다시 시도해 주세요.";
function ready(node, event) {
  return new Promise((resolve, reject) => {
    const fail = () => {
      clearTimeout(timer);
      reject(Error(failure));
    };
    const timer = setTimeout(fail, 14000);
    node.once("error", fail);
    node.once(event, () => {
      clearTimeout(timer);
      node.off("error", fail);
      resolve(node);
    });
  });
}
function peer() {
  const p = new Peer("fv2-" + token(), options);
  p.on("error", () => {});
  p.on("disconnected", () =>
    setTimeout(() => {
      if (!p.destroyed && p.disconnected) p.reconnect();
    }, 2500),
  );
  return p;
}
export function stop() {
  host?.destroy();
  host = null;
  invite = null;
  renew();
}
export function live() {
  return !!host?.open;
}
export async function start() {
  if (live()) return invite;
  if (host && !host.destroyed)
    throw Error("다시 연결 중이에요. 잠시 후 시도해 주세요.");
  const p = (host = peer());
  const secret = renew();
  p.on("connection", (c) => {
    let fails = 0,
      joined = false,
      calls = 0,
      ts = Date.now();
    c.on("error", () => {});
    c.on("data", (msg) => {
      if (host !== p || !c.open) return;
      const { seq, key, a, pass } = msg || {};
      if (
        pass !== secret ||
        !Number.isSafeInteger(seq) ||
        !a ||
        typeof a.type !== "string"
      ) {
        c.close();
        return;
      }
      if (Date.now() - ts > 3000) {
        ts = Date.now();
        calls = 0;
      }
      if (++calls > 50 || JSON.stringify(a).length > 4096) {
        c.close();
        return;
      }
      try {
        if (a.type === "join" && (joined || fails >= 6))
          throw Error("입장 화면을 다시 열어 주세요.");
        const result = dispatch(a, false, key);
        if (a.type === "join") joined = true;
        c.send({ seq, result });
      } catch (e) {
        if (a.type === "join") fails++;
        c.send({ seq, error: String(e.message).slice(0, 120) });
      }
    });
  });
  try {
    await ready(p, "open");
  } catch (e) {
    if (host === p) stop();
    throw e;
  }
  return (invite =
    location.origin + location.pathname + "#join=" + p.id + "." + secret);
}
const jobs = new Map();
async function connect(id) {
  if (channel?.open) return channel;
  if (opening) return opening;
  opening = (async () => {
    if (!client || client.destroyed) client = peer();
    if (!client.open) await ready(client, "open");
    const c = client.connect(id, { reliable: true });
    c.on("error", () => {});
    c.on("data", (m) => jobs.get(m.seq)?.(m));
    try {
      await ready(c, "open");
      channel = c;
      return c;
    } catch (e) {
      c.close();
      throw e;
    }
  })();
  try {
    return await opening;
  } finally {
    opening = null;
  }
}
let seq = 0;
export async function remote(id, pass, key, a) {
  const c = await connect(id);
  return new Promise((resolve, reject) => {
    const n = ++seq;
    const timer = setTimeout(() => {
      jobs.delete(n);
      c.close();
      reject(Error(failure));
    }, 9000);
    jobs.set(n, (m) => {
      clearTimeout(timer);
      jobs.delete(n);
      if (m.error) reject(Error(m.error));
      else resolve(m.result);
    });
    c.send({ pass, seq: n, key, a });
  });
}
window.addEventListener("pagehide", () => {
  stop();
  client?.destroy();
});
