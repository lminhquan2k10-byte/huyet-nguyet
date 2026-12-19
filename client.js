import { SoundEngine } from "./audio.js";
import { Scene } from "./scene.js";
import { Voice } from "./voice.js";

const $ = (id) => document.getElementById(id);
const make = (tag, text = "", cls = "") => {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const button = (text, fn, cls = "") => {
  const b = make("button",text,cls);
  b.type = "button";
  b.addEventListener("click", () => run(fn));
  return b;
};
const option = (value, text) => new Option(text,value);
function select(el, rows) {
  const old = el.value;
  el.replaceChildren(...rows.map(([id, name]) => option(id,name)));
  if (rows.some(([id]) => id === old)) el.value=old;
}
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(`hn:${key}`)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try {
    if (value===null) localStorage.removeItem(`hn:${key}`);
    else localStorage.setItem(`hn:${key}`,JSON.stringify(value));
  } catch { /* Trình duyệt có thể tắt bộ nhớ cục bộ; dữ liệu server không phụ thuộc nó. */ }
};

const DAY = new Set(["DAY_DISCUSSION","DAY_VOTING","LAST_WORDS"]);
const PHASES = {
  LOBBY_COUNTDOWN:"Chuẩn bị vào trận", ROLE_REVEAL:"Lật thẻ số phận", NIGHT:"Đêm Huyết Nguyệt",
  MORNING_REPORT:"Bình minh", DAY_DISCUSSION:"Làng nghị sự", DAY_VOTING:"Bỏ phiếu",
  LAST_WORDS:"Lời biện hộ cuối", EXECUTION:"Công bố phán quyết", ENDED:"Trận đấu kết thúc",
};
const CHANNELS = {
  village:"Quảng trường", wolf:"Bầy Sói", ghost:"Kênh Ma", whisper:"Thì thầm 1–1", jail:"Ngục tối",
};
const FACTIONS = { VILLAGE:"Dân Làng", WOLVES:"Ma Sói", NEUTRAL:"Độc lập", VAMPIRES:"Ma Cà Rồng" };
const OUTCOMES = { ...FACTIONS, LOVERS:"Cặp đôi", JESTER:"Kẻ Chán Đời", HEADHUNTER:"Thợ Săn Tiền Thưởng",
  LAST_SURVIVOR:"Người sống cuối cùng", DRAW:"Hòa" };
const CAUSES = {
  LYNCH:"Dây treo cổ", WOLF_BITE:"Vết cào Sói", POISON:"Bình độc", LONE_STRIKE:"Đòn sát nhân",
  FIRE:"Ngọn lửa", SPECTRAL_BOMB:"Vụ nổ ma thuật", HUNTER_SHOT:"Vết đạn", KNIGHT_COUNTER:"Nhát chém Hiệp Sĩ",
  VAMPIRE_REBOUND:"Lời nguyền phản lại", LOVER_LINK:"Liên kết tình nhân", JAIL_VERDICT:"Phán quyết Ngục Tối",
  HOLY_VERDICT:"Nước thánh", HOLY_BACKLASH:"Phản lực nước thánh", REFEREE_CLAW:"Vết cào trọng tài",
  REFEREE_LIGHTNING:"Sét trọng tài",
};
const DEATH_SOUNDS = {
  LYNCH:"broken_bell", WOLF_BITE:"wolf_howl", REFEREE_CLAW:"claw_slash", POISON:"poison_shatter",
  LONE_STRIKE:"blade_sharpen", FIRE:"fire_blast", SPECTRAL_BOMB:"spectral_explosion", HUNTER_SHOT:"musket",
  KNIGHT_COUNTER:"steel_shield", HOLY_VERDICT:"holy_choir", HOLY_BACKLASH:"holy_choir",
  REFEREE_LIGHTNING:"lightning", JAIL_VERDICT:"prison_slam",
};
const SKILL = {
  hunt:"Chọn mục tiêu bầy Sói", hunt2:"Chọn mục tiêu thứ hai", aim:"Đặt mục tiêu phản kích",
  inspect:"Soi phe", aura:"Soi hào quang", compare:"So sánh hai người", ward:"Bảo vệ",
  poison:"Dùng bình độc", save:"Dùng bình cứu", reveal:"Công khai vai", bond:"Ghép đôi",
  watch:"Canh nhà", holy:"Dùng nước thánh", revive:"Hồi sinh", double_trial:"Mở hai phiên xử",
  silver:"Rải bạc đêm sau", cancel_trial:"Hủy phiên xử", jail:"Chọn tù nhân",
  jail_exec:"Phán quyết tù nhân", substitute:"Nhận chết thay", cleanse:"Thanh tẩy", track:"Theo dõi",
  convert_pack:"Cải phe nạn nhân", true_inspect:"Soi vai thật", hex:"Yểm bùa", hide_votes:"Che người bỏ phiếu",
  rage_pack:"Bật cuồng nộ", nightmare:"Gieo ác mộng", silence:"Khóa tiếng ngày mai", force_vote:"Điều khiển lá phiếu",
  find_seer:"Tìm Tiên Tri/Sói", strike:"Tấn công", douse:"Đánh dấu nhà", ignite:"Kích hoạt dấu lửa",
  embrace:"Cải phe Ma Cà Rồng", imprint:"Chọn người sao chép", plant:"Đặt dấu nổ ma thuật",
  feed:"Chọn linh hồn", immortal:"Mở khiên bất tử",
};
const ERR = {
  UNAUTHENTICATED:"Phiên đã hết. Hãy đăng nhập lại.", INVALID_LOGIN:"Sai thông tin đăng nhập.",
  INVALID_CREDENTIALS:"Tài khoản (3-24 ký tự thường, số, _) hoặc mật khẩu (tối thiểu 12 ký tự) không hợp lệ.",
  INVALID_ACCOUNT:"Tên hiển thị không hợp lệ hoặc trùng tên Admin.",
  ORIGIN_DENIED:"Lỗi cấu hình ORIGINS trên Render. Hãy kiểm tra lại biến ORIGINS.",
  RATE_LIMIT:"Bạn thao tác quá nhanh.", OFFLINE:"Đang mất kết nối với máy chủ.",
  ACK_TIMEOUT:"Máy chủ chưa xác nhận. Kiểm tra trạng thái trước khi gửi lại.",
  STALE_PHASE:"Pha đã đổi; lệnh cũ không được áp dụng.", NOT_ALIVE:"Ghế này không còn sống.",
  CHAT_NOT_ALLOWED:"Bạn không thể gửi vào kênh này lúc này.", CHAT_MUTED:"Bạn đang bị khóa chat.",
  REPLY_NOT_VISIBLE:"Tin gốc không còn trong kênh của pha hiện tại.",
  CANNOT_JOIN_ROOM:"Không vào được: phòng không tồn tại, đã chạy hoặc bạn đang ở phòng khác.",
  ROOM_FULL:"Phòng đã đủ chỗ.", HANDLE_TAKEN:"Tài khoản này đã có người dùng.",
  DECK_PLAYER_MISMATCH:"Bộ bài phải có đúng một thẻ cho mỗi người, tối thiểu 5 ghế.",
  DUPLICATE_SPECIAL_ROLE:"Bộ bài có vai đặc biệt bị trùng.",
  TIMER_FROZEN:"Trọng tài đang đóng băng trận.", SANDBOX_ONLY:"Chỉ dùng trong phòng thử nghiệm do bạn quản lý.",
  NOT_ENOUGH_GOLD:"Bạn không đủ Vàng.", ALREADY_OWNED:"Bạn đã có vật phẩm này.",
  NotAllowedError:"Trình duyệt chưa cấp quyền Mic hoặc phát âm thanh.",
  NotFoundError:"Không tìm thấy Mic. Bạn vẫn có thể chọn Chỉ nghe.",
  MIC_NEEDS_HTTPS:"Mic cần HTTPS hoặc localhost.", NO_WEBRTC:"Trình duyệt không hỗ trợ WebRTC.",
  NO_AUDIO_CONTEXT:"Trình duyệt không hỗ trợ Web Audio.", AUDIO_SUSPENDED:"Hãy tự bấm Bật âm thanh để mở loa.",
  INVALID_TARGETS:"Chọn đủ mục tiêu khác nhau trước khi gửi.",
};
const say = (text, error = false) => {
  $("notice").textContent=text;
  $("notice").classList.toggle("error",error);
  $("notice").hidden=!text;
};
const msgError = (e) => ERR[e.name] ?? ERR[e.message] ?? e.message ?? "Không hoàn tất thao tác.";
async function run(fn) {
  try { return await fn(); } catch(e) { say(msgError(e),true); }
}
async function api(path, data) {
  const options = data === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
  const res = await fetch(`/api/${path}`, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.ok !== true) {
    const error = new Error(
      body?.error || (res.ok ? "Phản hồi máy chủ không hợp lệ." : `HTTP_${res.status}`),
    );
    error.status = res.status;
    throw error;
  }
  return body.data;
}

const socket = globalThis.io({ autoConnect:false, reconnection:true, reconnectionDelayMax:4500 });
function rpc(event, data = {}) {
  return new Promise((resolve,reject) => {
    if(!socket.connected) { reject(new Error("OFFLINE")); return; }
    socket.timeout(8000).emit(event,data,(error,reply) => {
      if(error) reject(new Error("ACK_TIMEOUT"));
      else if(!reply?.ok) reject(new Error(reply?.error ?? "INVALID_RESPONSE"));
      else resolve(reply.data);
    });
  });
}
const prefs = load("sound",{});
const sound = new SoundEngine(prefs);
const scene = new Scene($("landscape"));
const voice = new Voice(rpc,sound,renderVoice);

let account = null, room = null, game = null, clock = null, summary = null, online = false;
let catalog = {}, quick = {}, emotes = {}, shop = {};
let messages = [], replyTo = null, chatKey = "", settingsKey = "", powersKey = "", willKey = "";
let deck = [], syncing = false, offset = null, tickKey = "", noticeAt = 0;
const journal = new Map(), deaths = new Map(), avatars = new Map();
const roster = () => game?.players ?? room?.members ?? [];
const person = (id) => roster().find((p) => p.id===id);
const who = (id) => {
  const p=person(id);
  return p ? `${p.seat ? `#${p.seat} ` : ""}${p.name}` : (id ?? "—");
};
const roleName = (id) => catalog[id]?.name ?? (id || "Chưa lật thẻ");
const command = (event,data={}) => rpc(event,{...data,phaseId:game?.phaseId});
const noteKey = () => game && account ? `notes:${account.id}:${game.matchId}` : null;
const putURL = (code) => {
  const u=new URL(location.href);
  if(code) u.searchParams.set("room",code); else u.searchParams.delete("room");
  history.replaceState(null,"",u);
};

function audioSettings() {
  for(const [id,key] of [["bgm","bgm"],["sfx","sfx"],["voiceGain","voice"]]) {
    $(id).value=sound.level[key];
    $(id).oninput=() => { sound.level[key]=Number($(id).value); persistAudio(); };
  }
  $("mute").checked=sound.muted;
  $("mute").onchange=() => { sound.muted=$("mute").checked; persistAudio(); };
}
function persistAudio() { sound.mix(); save("sound",{...sound.level,muted:sound.muted}); }
$("unlock").onclick=() => run(async () => {
  await sound.unlock();
  $("unlock").textContent="Âm thanh đã mở";
  sound.play("village_bell");
});
audioSettings();

function renderAccount(u) {
  account=u;
  $("loginPanel").hidden=Boolean(u);
  $("app").hidden=!u;
  $("logout").hidden=!u;
  $("admin").hidden=!u?.admin;
  $("sandboxLabel").hidden=!u?.admin;
  if(!u) { $("cachedProfile").textContent=""; return; }
  save("profile",{name:u.name,rank:u.rank.name});
  $("profile").textContent=`${u.name} · ${u.rank.name}`;
  $("wallet").textContent=`${u.rp} RP · ${u.gold} Vàng`;
  const labels={ember_frame:"Khung Tro Hồng",stone_grave:"Bia Đá Huyền Vũ",moon_title:"Kẻ Đi Qua Huyết Nguyệt"};
  $("inventory").textContent=`Tủ đồ: ${u.items.map((id)=>shop[id]?.name ?? labels[id] ?? id).join(" · ") || "Chưa sở hữu vật phẩm"}`;
  renderHistory();
  renderShop();
  if(game) renderRoster();
}

function renderHistory() {
  const root=$("history");
  root.replaceChildren();
  const rows=account.history.slice(0,12).reverse();
  if(!rows.length) { root.append(make("p","Chưa có trận đã lưu.","muted")); return; }
  const svgNow=(tag)=>document.createElementNS("http://www.w3.org/2000/svg",tag);
  const svg=svgNow("svg"), line=svgNow("polyline");
  svg.setAttribute("viewBox","0 0 420 118");
  svg.setAttribute("role","img");
  svg.setAttribute("aria-label",`Điểm Rank từ ${rows[0].before} tới ${rows.at(-1).rp}`);
  const values=[rows[0].before,...rows.map((h)=>h.rp)];
  const lo=Math.min(...values), hi=Math.max(...values);
  const points=values.map((v,i)=>[14+i*392/(values.length-1),96-(v-lo)*72/Math.max(1,hi-lo)]);
  line.setAttribute("points",points.map((p)=>p.join(",")).join(" "));
  line.setAttribute("stroke","#62e0c5"); line.setAttribute("fill","none"); line.setAttribute("stroke-width","3");
  svg.append(line);
  for(const [x,y] of points) {
    const dot=svgNow("circle");
    for(const [key,value] of Object.entries({cx:x,cy:y,r:4,fill:"#ffcf69"})) dot.setAttribute(key,value);
    svg.append(dot);
  }
  const list=make("ol","","scroll");
  for(const h of [...rows].reverse()) {
    list.append(make("li",`${new Date(h.at).toLocaleString("vi-VN")} · ${roleName(h.role)} · ` +
      `${OUTCOMES[h.result] ?? h.result} · ${h.before} → ${h.rp} RP (${h.delta>=0?"+":""}${h.delta})${h.mvp?" · MVP":""}`));
  }
  root.append(svg,list);
}

function renderShop() {
  $("shop").replaceChildren(...Object.entries(shop).map(([id,item]) => {
    const wrap=make("div","","row");
    const b=button(account?.items.includes(id)?"Đã sở hữu":`Mua · ${item.cost} Vàng`,async () => {
      b.disabled=true;
      try { renderAccount(await api("shop/buy",{item:id})); say(`Đã mua ${item.name}.`); }
      finally { b.disabled=Boolean(account?.items.includes(id)); }
    });
    b.disabled=Boolean(account?.items.includes(id));
    wrap.append(make("span",item.name),b); return wrap;
  }));
}

const cached=load("profile",null);
if(cached) $("cachedProfile").textContent=`Lần trước trên thiết bị này: ${cached.name} · ${cached.rank}`;
const invite=(new URL(location.href).searchParams.get("room") ?? "").toUpperCase();
if(/^[A-Z0-9]{6}$/.test(invite)) $("joinCode").value=invite;

const loginForm = $("auth");
const registerForm = $("registerForm");
const authNotice = $("authNotice");
const authButtons = $("loginPanel").querySelectorAll("form button");
let authPending = false;
function showAuthNotice(text, isError = false) {
  if (!authNotice) { say(text, isError); return; }
  authNotice.textContent = text;
  authNotice.classList.toggle("error", isError);
  authNotice.hidden = !text;
}
function showAuthForm(registering) {
  if (!registerForm) return;
  loginForm.hidden = registering;
  registerForm.hidden = !registering;
  showAuthNotice("");
  const visibleForm = registering ? registerForm : loginForm;
  visibleForm.elements.namedItem("handle")?.focus();
}
if ($("openRegister")) $("openRegister").onclick = () => showAuthForm(true);
if ($("openLogin")) $("openLogin").onclick = () => showAuthForm(false);

const formsToBind = registerForm ? [[loginForm, false], [registerForm, true]] : [[loginForm, null]];
for (const [form, fixedMode] of formsToBind) {
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (authPending) return;
    const registering = fixedMode !== null ? fixedMode : event.submitter?.value === "register";
    const fields = new FormData(form);
    const handle = String(fields.get("handle") ?? "").trim();
    const password = String(fields.get("password") ?? "");
    const name = String(fields.get("name") ?? fields.get("nickname") ?? "").trim();
    if (!handle || !password || (registering && registerForm && !name)) {
      showAuthNotice("Vui lòng điền đầy đủ thông tin.", true);
      return;
    }
    authPending = true;
    for (const btn of authButtons) btn.disabled = true;
    showAuthNotice(registering ? "Đang tạo tài khoản…" : "Đang đăng nhập…");
    try {
      if (registering) {
        await api("register", { handle, name: name || undefined, password });
        if (registerForm) {
          const signedOut = await api("logout", {}).then(
            () => true,
            (error) => error.status === 401 || error.message === "UNAUTHENTICATED",
          );
          registerForm.reset();
          loginForm.reset();
          loginForm.elements.namedItem("handle").value = handle;
          showAuthForm(false);
          showAuthNotice(
            signedOut
              ? "Tạo tài khoản thành công. Hãy đăng nhập."
              : "Tạo tài khoản thành công. Bạn có thể đăng nhập bằng tài khoản vừa tạo.",
            false,
          );
          return;
        }
      } else {
        await api("login", { handle, password });
      }
      const user = await api("me").catch((error) => {
        if (error.status === 401 || error.message === "UNAUTHENTICATED") return null;
        throw error;
      });
      if (!user?.id) {
        showAuthNotice(
          "Máy chủ đã chấp nhận đăng nhập nhưng không nhận lại được phiên. Hãy kiểm tra biến ORIGINS trên Render.",
          true,
        );
        return;
      }
      loginForm.elements.namedItem("password").value = "";
      showAuthNotice("");
      renderAccount(user);
      socket.connect();
      say(/^[A-Z0-9]{6}$/.test(invite)
        ? `Link mời đã điền mã ${invite}. Bấm Vào phòng để tiếp tục.`
        : "");
    } catch (error) {
      showAuthNotice(msgError(error), true);
    } finally {
      authPending = false;
      for (const btn of authButtons) btn.disabled = false;
    }
  };
}

$("logout").onclick=()=>run(async()=>{
  try { await api("logout",{}); }
  catch(e) { if(e.message!=="UNAUTHENTICATED") throw e; }
  socket.disconnect();
  clearRoom();
  renderAccount(null);
  save("profile",null);
  say("Đã đăng xuất.");
});
$("leaderboard").onclick=()=>run(async()=>{
  const list=await api("leaderboard");
  $("leaders").replaceChildren(...list.map((u)=>make("li",`${u.name} — ${u.rp} RP · ${u.rank}`)));
});
$("shopButton").onclick=()=>run(async()=>{shop=await api("shop");renderShop();});

async function joinRoom(code) {
  try { await rpc("room:join",{code}); }
  catch(e) {
    if(e.message!=="SANDBOX_CONSENT_REQUIRED") throw e;
    if(confirm("Phòng thử nghiệm: trọng tài có thể xem vai ẩn và đổi diễn biến. Bạn đồng ý tham gia?")) {
      await rpc("room:join",{code,acceptSandbox:true});
    }
  }
}
$("join").onsubmit=(e)=>{e.preventDefault();run(()=>joinRoom($("joinCode").value.trim().toUpperCase()));};
$("create").onclick=()=>run(()=>rpc("room:create",{mode:"custom",sandbox:$("sandbox").checked}));
$("solo").onclick=()=>run(()=>rpc("room:create",{mode:"solo_ranked"}));
$("start").onclick=()=>run(()=>rpc("room:start"));
$("leave").onclick=()=>run(()=>rpc("room:leave"));
$("copy").onclick=()=>run(async()=>{
  const link=new URL("/",location.origin);
  link.searchParams.set("room",room.code);
  try { await navigator.clipboard.writeText(link.href); say("Đã sao chép link mời."); }
  catch { window.prompt("Sao chép link mời:",link.href); }
});
$("refresh").onclick=()=>run(refreshRooms);
async function refreshRooms() {
  const rooms=await rpc("room:list");
  $("roomList").replaceChildren(...(rooms.length?rooms.map((r)=>{
    const li=make("li","","row");
    li.append(make("span",`${r.code} · ${r.count}/${r.max}${r.sandbox?" · Thử nghiệm":""}`),
      button("Vào phòng",()=>joinRoom(r.code)));
    return li;
  }):[make("li","Chưa có phòng công khai.","muted")]));
}
$("addBot").onclick=()=>run(()=>rpc("room:bot",{op:"add",difficulty:$("difficulty").value}));

function renderRoom() {
  $("home").hidden=Boolean(room);
  $("roomPanel").hidden=!room;
  if(!room) return;
  const host=room.owner===account?.id;
  $("roomTitle").textContent=`${room.code} · ${room.mode==="solo_ranked"?"Solo Ranked":"Custom"}${room.sandbox?" · Thử nghiệm":""}`;
  $("roomMembers").textContent=room.members.map((p)=>
    `${p.name}${p.bot?" [Bot]":!p.online?" [rớt mạng]":""}${p.id===room.owner?" ★":""}`).join(" · ");
  $("start").hidden=!host || room.playing;
  $("leave").disabled=room.playing && game?.phase!=="ENDED";
  $("settings").hidden=!host || room.playing || room.mode==="solo_ranked";
  $("bots").replaceChildren(...room.members.filter((p)=>p.bot).map((p)=>{
    const li=make("li");
    li.append(button(`Bỏ ${p.name} · ${p.difficulty}`,()=>rpc("room:bot",{op:"remove",id:p.id})));
    return li;
  }));
  const key=JSON.stringify([room.code,room.options]);
  if(key!==settingsKey) {
    settingsKey=key;
    const f=$("roomForm").elements,o=room.options;
    for(const k of ["max","night","discussion","voting","preset"]) f[k].value=o[k];
    f.listed.checked=o.listed; f.uniqueSpecials.checked=o.uniqueSpecials;
    $("manual").checked=Array.isArray(o.deck);
    deck=[...(o.deck ?? [])];
  }
  renderDeck();
  renderAdminTargets();
}

function renderDeck() {
  $("deckEditor").hidden=!$("manual").checked;
  $("deckCount").textContent=`${deck.length} thẻ · ${room?.members.length ?? 0} ghế. Khi bắt đầu, hai số phải bằng nhau.`;
  $("deck").replaceChildren(...deck.map((id,i)=>{
    const li=make("li");
    li.append(button(`${roleName(id)} ×`,()=>{deck.splice(i,1);renderDeck();}));
    return li;
  }));
}
$("manual").onchange=renderDeck;
$("addCard").onclick=()=>run(()=>{
  const id=$("rolePicker").value,f=$("roomForm").elements;
  if(!catalog[id]||deck.length>=Number(f.max.value)) return;
  if(f.uniqueSpecials.checked && !["wolf","villager"].includes(id) && deck.includes(id)) {
    throw new Error("DUPLICATE_SPECIAL_ROLE");
  }
  deck.push(id);renderDeck();
});
$("roomForm").onsubmit=(e)=>{
  e.preventDefault();
  run(async()=>{
    const f=e.currentTarget.elements;
    const data={preset:f.preset.value,listed:f.listed.checked,uniqueSpecials:f.uniqueSpecials.checked,
      deck:$("manual").checked?[...deck]:null};
    for(const k of ["max","night","discussion","voting"]) data[k]=Number(f[k].value);
    await rpc("room:config",data);say("Đã lưu luật phòng.");
  });
};

function clearMatch() {
  game=clock=summary=null;
  journal.clear();deaths.clear();avatars.clear();
  messages=[];replyTo=null;chatKey=powersKey=willKey=tickKey="";
  $("journal").replaceChildren();$("feed").replaceChildren();$("voicePeers").replaceChildren();
  $("adminOutput").textContent="";
  $("chatText").value=$("willText").value=$("notes").value="";
  $("game").hidden=true;
  $("card").classList.remove("open","dead");
  document.body.classList.remove("urgent");
  voice.exit(false);
  scene.set("LOBBY_COUNTDOWN");sound.scene("LOBBY_COUNTDOWN");
}
function clearRoom() {
  clearMatch();room=null;settingsKey="";
  putURL(null);renderRoom();
}

function renderGame() {
  $("game").hidden=false;
  const g=game,s=g.self;
  $("phase").textContent=`${PHASES[g.phase] ?? g.phase}${g.night?` · ${g.night}`:""}`;
  const hint=g.phase==="NIGHT" ? g.step==="POTIONS"?"Bầy Sói đã chốt. Đang xử lý bình cứu.":"Chọn kỹ năng hoặc bỏ lượt trước khi khóa đêm." :
    g.phase==="LAST_WORDS"?`Lời cuối thuộc về ${who(g.nominee)}.` :
    g.phase==="DAY_VOTING"?`Phiên bỏ phiếu ${g.round}. Đồng phiếu cao nhất thì không treo.` :
    g.phase==="DAY_DISCUSSION"?`${g.earlyVotes} người đã chọn bỏ phiếu sớm.` :
    g.phase==="ENDED"?`${OUTCOMES[g.result?.kind] ?? "Kết quả"} · Thắng: ${g.result?.winnerIds.map(who).join(", ") || "không có"}`:"";
  $("phaseHint").textContent=hint;
  $("card").classList.toggle("open",Boolean(s?.role));
  if(s?.role) {
    $("roleName").textContent=roleName(s.role);
    $("roleDescription").textContent=catalog[s.role]?.description ?? "";
    const faction=FACTIONS[s.faction] ?? (s.faction?.startsWith("LOVERS:")?"Cặp đôi":"Độc lập");
    $("roleDetail").textContent=[faction,s.allies.length?`Đồng minh đã biết: ${s.allies.map(who).join(", ")}`:"",
      s.bounty?`Mục tiêu bí mật: ${who(s.bounty)}`:"",s.jailed?"Đang bị giam":"",
      s.muted?"Đang bị khóa tiếng":""].filter(Boolean).join(" · ");
  }
  $("card").classList.toggle("dead",s?.alive===false);
  $("deathStamp").hidden=s?.alive!==false;
  $("deathStamp").textContent=CAUSES[deaths.get(s?.id)?.cause] ?? "Đã tử nạn";
  $("early").hidden=!s?.canEarlyVote;
  $("abstain").hidden=!s?.canVote;
  renderRoster(); renderActions(); renderChat(); renderWill(); renderJournal(); renderVoice(); renderAdminTargets();
  $("leave").disabled=game.phase!=="ENDED";
}

function renderRoster() {
  if(!game) return;
  const g=game,s=g.self;
  const votes=new Map(g.voting?.totals.map((x)=>[x.id,x.count]));
  avatars.clear();
  $("roster").replaceChildren(...g.players.map((p)=>{
    const d=deaths.get(p.id), ownSeat=p.id===account?.id;
    const li=make("li","",`seat${p.alive?"":" out"}`);
    const header=make("div","","row"), title=make("strong",who(p.id));
    const avatar=make("span","",`avatar${ownSeat&&account.items.includes("ember_frame")?" ember":""}`);
    avatar.style.setProperty("--hue",String((p.seat*37)%360));
    avatar.setAttribute("aria-hidden","true");
    avatars.set(p.id,avatar);
    header.append(avatar,title);li.append(header);
    const present=room?.members.find((m)=>m.id===p.id)?.online;
    const label=p.alive?(p.bot?"Bot":present===false?"Rớt mạng":"Còn sống"):
      `${ownSeat&&account.items.includes("stone_grave")?"▣ Bia Đá Huyền Vũ · ":""}${CAUSES[d?.cause]??"Đã chết"}`;
    li.append(make("small",`${label}${d?` · ${roleName(d.role)}`:""}`,"muted"));
    if(ownSeat&&account.items.includes("moon_title")) li.append(make("div","Kẻ Đi Qua Huyết Nguyệt","eyebrow"));
    if(g.voting) {
      const names=g.voting.ballots?.filter((v)=>v.targetId===p.id).map((v)=>`${who(v.voterId)}${v.weight>1?" ×2":""}`);
      li.append(make("div",`${votes.get(p.id)??0} phiếu${names?.length?` · ${names.join(", ")}`:""}`));
    }
    if(s?.canVote && p.alive && !ownSeat) {
      const b=button(s.effectiveVote===p.id?"Đang chọn":"Bỏ phiếu",()=>command("game:vote",{targetId:p.id}));
      b.setAttribute("aria-pressed",String(s.effectiveVote===p.id));
      b.disabled=Boolean(s.forcedVote);b.dataset.clockCommand="yes";li.append(b);
    }
    return li;
  }));
  $("voteInfo").textContent=s?.forcedVote?`Lá phiếu của bạn bị buộc sang ${who(s.forcedVote)}.` :
    g.voting?.shadow?"Bảng phiếu chỉ công bố tổng, không công bố ai vote ai.":"";
  setControlLocks();
}
$("early").onclick=()=>run(()=>command("game:early"));
$("abstain").onclick=()=>run(()=>command("game:vote",{targetId:null}));

function renderActions() {
  const g=game, actions=g.self?.actions??[], selections=g.self?.selections??[];
  const sig=JSON.stringify([g.phaseId,actions,selections]);
  if(sig===powersKey) return;
  powersKey=sig;
  const root=$("actions");root.replaceChildren();
  if(!actions.length) {root.append(make("p","Không có kỹ năng khả dụng ở bước này.","muted"));return;}
  const groups=Map.groupBy(actions,(a)=>a.slot);
  for(const [slot,skills] of groups) {
    const current=selections.find((s)=>s.slot===slot);
    const section=make("div","","skill");
    if(current) section.append(make("p",current.action==="pass"?"Đã bỏ lượt. Có thể đổi trước khi khóa.":
      `Đã gửi: ${SKILL[current.action.split("/").at(-1)]??current.action}${current.targets.length?` → ${current.targets.map(who).join(", ")}`:""}`));
    for(const a of skills) {
      const row=make("div","","row"), title=SKILL[a.key]??a.key, pools=[];
      row.append(make("strong",a.echoFrom?`${title} · mượn từ ${who(a.echoFrom)}`:title));
      for(const [i,pool] of a.pools.entries()) {
        const pick=make("select");
        pick.setAttribute("aria-label",`${title}: mục tiêu ${i+1}`);
        select(pick,[["",`Mục tiêu ${i+1}`],...pool.map((id)=>[id,who(id)])]);
        if(current?.action===a.action) pick.value=current.targets[i]??"";
        pools.push(pick);row.append(pick);
      }
      row.append(button("Dùng",async()=>{
        if(game?.phaseId!==g.phaseId) throw new Error("STALE_PHASE");
        const targets=pools.map((p)=>p.value);
        if(targets.includes("")||new Set(targets).size!==targets.length) throw new Error("INVALID_TARGETS");
        await command("game:action",{action:a.action,targets});
        if(a.key==="aim") say(`Đã đặt mục tiêu phản kích: ${who(targets[0])}.`);
      }));
      section.append(row);
    }
    if(g.phase==="NIGHT" && skills.some((a)=>a.at===g.step)) {
      section.append(button("Bỏ lượt kỹ năng này",()=>command("game:action",{action:"pass",slot})));
    }
    root.append(section);
  }
}

function renderWill() {
  const s=game.self;
  const k=JSON.stringify([game.matchId,s?.will,s?.role]);
  if(k!==willKey) {
    willKey=k;
    $("willText").value=s?.will?.text??"";
    select($("willRecipient"),[["","Công khai khi tử nạn"],...game.players.filter((p)=>p.id!==s?.id).map((p)=>[p.id,who(p.id)])]);
    $("willRecipient").value=s?.will?.recipient??"";
  }
  $("willRecipientLabel").hidden=s?.role!=="messenger";
  $("willSave").disabled=!online||!s?.alive||["ENDED","LOBBY_COUNTDOWN"].includes(game.phase);
}
$("will").onsubmit=(e)=>{e.preventDefault();run(async()=>{
  const recipient=game?.self?.role==="messenger"?$("willRecipient").value||null:null;
  await command("game:will",{text:$("willText").value,recipient});say("Đã lưu di thư.");
});};
$("notes").oninput=()=>{const k=noteKey();if(k)save(k,$("notes").value);};

function renderChat() {
  const s=game?.self,village=s?.alive && DAY.has(game.phase), access=s?.access??{};
  const available=[
    village && "village", access.wolf && "wolf", access.ghost && "ghost",
    village && game.phase!=="LAST_WORDS" && "whisper", s?.jailPeers.length && "jail",
  ].filter(Boolean);
  select($("channel"),available.map((c)=>[c,CHANNELS[c]]));
  const c=$("channel").value, needPeer=c==="whisper"||c==="jail";
  const targets=c==="jail"?s.jailPeers:c==="whisper"?game.players.filter((p)=>p.alive&&p.id!==s.id).map((p)=>p.id):[];
  select($("peer"),targets.map((id)=>[id,who(id)]));
  const peer=needPeer?$("peer").value:null;
  $("peerLabel").hidden=!needPeer;
  const scope=`${game?.phaseId}/${c}/${peer??""}`;
  if(scope!==chatKey) { chatKey=scope;replyTo=null;$("chatText").value=""; }
  const sendable=Boolean(online&&c&&!access.chatMuted&&(!needPeer||peer)&&
    (!["village","whisper"].includes(c)||s?.maySpeakVillage));
  $("send").disabled=$("chatText").disabled=!sendable;
  const matching=messages.filter((m)=>m.channel===c&&(!needPeer||
    (m.from===s.id&&m.peerId===peer)||(m.from===peer&&m.peerId===s.id)));
  const feed=$("feed"), pinned=feed.scrollHeight-feed.scrollTop-feed.clientHeight<28;
  const prevTop=feed.scrollTop;
  if(replyTo&&!matching.some((m)=>m.id===replyTo.id&&m.phaseId===game.phaseId)) replyTo=null;
  feed.replaceChildren(...(matching.length?matching.map((m)=>{
    const div=make("div","",`message ${c}${m.tags?.includes(s?.id)?" tagged":""}`);
    div.append(make("strong",m.notice?"Con mắt của làng":who(m.from)));
    if(m.reply) div.append(make("blockquote",`${who(m.reply.from)}: ${m.reply.text}`));
    div.append(make("div",m.text));
    if(!m.notice&&sendable&&m.phaseId===game.phaseId) div.append(button("Trả lời",()=>{
      replyTo=m;renderChat();$("chatText").focus();
    }));
    return div;
  }):[make("p",c?"Kênh chưa có tin nhắn.":"Không có kênh chat trong pha này.","muted")]));
  feed.scrollTop=pinned?feed.scrollHeight:prevTop;
  const r=$("reply");
  r.hidden=!replyTo;r.replaceChildren();
  if(replyTo) r.append(make("span",`Trả lời ${who(replyTo.from)}: ${replyTo.text.slice(0,75)} `),
    button("Hủy",()=>{replyTo=null;renderChat();}));
  const labels={claim:"Khai vai",wait:"Khoan vote",agree:"Đồng ý",defend:"Biện hộ"};
  $("quick").replaceChildren(...(sendable?[
    ...Object.keys(quick).map((key)=>button(labels[key]??key,()=>postChat({quick:key}))),
    ...Object.entries(emotes).map(([key,value])=>button(value,()=>postChat({emote:key}))),
  ]:[]));
}
$("channel").onchange=$("peer").onchange=renderChat;
async function postChat(payload) {
  const c=$("channel").value;
  const peerId=["whisper","jail"].includes(c)?$("peer").value:null;
  const before=chatKey, oldReply=replyTo;
  await command("chat:send",{channel:c,peerId,replyTo:oldReply?.id??null,...payload});
  if(chatKey===before) {
    if(replyTo===oldReply) replyTo=null;
    if(payload.text===$("chatText").value) $("chatText").value="";
    renderChat();
  }
}
$("chatForm").onsubmit=(e)=>{
  e.preventDefault();
  const text=$("chatText").value;
  if(text.trim()) run(()=>postChat({text}));
};

const intelValue=(v)=>{
  if(Array.isArray(v)) return v.length?v.map(who).join(", "):"không có";
  if(typeof v==="boolean") return v?"có / cùng phe":"không / khác phe";
  return ({GOOD:"Thiện",EVIL:"Ác",WOLF:"Sói",SEER:"Tiên Tri",OTHER:"Không phải hai nhóm trên"})[v] ?? roleName(v);
};
function eventText(e) {
  const d=e.data;
  switch(e.type) {
    case "DEATH": return `${who(d.id)} · ${roleName(d.role)} · ${CAUSES[d.cause]??d.cause}${d.will?`\nDi thư: ${d.will}`:""}`;
    case "REVIVED": return `${who(d.id)} đã trở lại.`;
    case "DAWN": return d.deaths.length?`Trời sáng: ${d.deaths.length} người tử nạn.`:"Trời sáng: không có người tử nạn.";
    case "INTEL":
      if(d.kind==="spirit") return `Manh mối riêng: ${d.ids.map(who).join(", ")||"không có mục tiêu phù hợp"}.`;
      if(d.kind==="sleepwalker") return d.neighbors.map((p)=>`${who(p.id)}: ${p.acted?"có hoạt động":"yên lặng"}`).join(" · ");
      return `Kết quả riêng · ${SKILL[d.kind]??d.kind} · ${d.ids.map(who).join(", ")} → ${intelValue(d.value)}.`;
    case "PRIVATE_WILL": return `Di thư riêng từ ${who(d.from)}: ${d.text}`;
    case "JAIL_OPENED": return `Ngục tối mở: ${who(d.wardenId)} và ${who(d.inmateId)}.`;
    case "BONDED": return `Liên kết tình nhân: ${d.ids.map(who).join(" và ")}.`;
    case "LOVERS_FACTION": return "Cặp đôi đã thành phe riêng.";
    case "VOTE_RESULT": return `Phiên ${d.round}: ${d.totals.map((v)=>`${who(v.id)} (${v.count})`).join(", ")||"không phiếu"} · `+
      (d.nominee?`gọi ${who(d.nominee)} biện hộ`:"không có người bị chọn")+
      (d.ballots?.length?`\n${d.ballots.map((v)=>`${who(v.voterId)} → ${who(v.targetId)}`).join(" · ")}`:"");
    case "EXECUTION_RESULT": return d.executedId?`Phán quyết: ${who(d.executedId)}.`:"Không hành quyết.";
    case "ROLE_CHANGED": return `Vai mới của bạn: ${roleName(d.role)}.`;
    case "APPRENTICE_AWAKENED": return "Bạn đã kế thừa phép soi.";
    case "DISGUISE_CHANGED": return `Lớp ngụy trang mới: ${roleName(d.role)}.`;
    case "ARMOR_HELD": return `Bạn đã chặn một đòn: ${CAUSES[d.cause]??d.cause}.`;
    case "LIFE_GAINED": return `Bạn đang có ${d.lives} mạng dự phòng.`;
    case "VOTES_HIDDEN": return "Bóng tối che danh tính người bỏ phiếu.";
    case "VOTE_COMPELLED": return `Lá phiếu của bạn bị ép sang ${who(d.targetId)}.`;
    case "TRIAL_CANCELLED": return "Phiên bỏ phiếu đã bị hủy.";
    case "DOUBLE_TRIAL": return "Hôm nay có hai phiên bỏ phiếu liên tiếp.";
    case "SILVER_DECLARED": return `Bạc sẽ ngăn bầy săn vào đêm ${d.night}.`;
    case "DOUBLE_VOTE_REVEALED": return `${who(d.id)} có phiếu trọng số hai.`;
    case "REFEREE_SHIELD": return `Khiên trọng tài đã chặn đòn lên ${who(d.id)}.`;
    case "REFEREE_CHANGE": return `Can thiệp thử nghiệm: ${d.op}${d.target?` · ${who(d.target)}`:""}.`;
    case "MATCH_ENDED": return `Kết quả: ${OUTCOMES[d.kind]??d.kind}. Thẻ cuối trận: `+
      d.roles.map((p)=>`${who(p.id)} — ${roleName(p.role)}`).join(" · ");
    default: return "";
  }
}
function renderJournal() {
  $("journalTitle").textContent=summary ? `Tổng kết · ${summary.nights} đêm · MVP: ${who(summary.mvp)}` :
    game?.phase==="MORNING_REPORT"?"Báo cáo bình minh và di thư":"Nhật ký trận";
  const lines=[...journal.values()].reverse().map((e)=>{
    const text=eventText(e);
    if(!text) return null;
    const li=make("li",`${e.night?`[Đêm/Ngày ${e.night}] `:""}${text}`);
    li.style.whiteSpace="pre-wrap";
    return li;
  }).filter(Boolean);
  $("journal").replaceChildren(...(lines.length?lines:[make("li","Chưa có sự kiện để công bố.","muted")]));
}

const PASSIVE_SFX = {
  APPRENTICE_AWAKENED:"crystal_chime", DISGUISE_CHANGED:"mirror_break", ARMOR_HELD:"holy_shield",
  LIFE_GAINED:"blade_sharpen", BONDED:"heart_strings", JAIL_OPENED:"prison_slam", REVIVED:"ghost_echo",
  DOUBLE_VOTE_REVEALED:"gavel", SILVER_DECLARED:"silver_anvil", TRIAL_CANCELLED:"bamboo_flute",
  VOTES_HIDDEN:"shadow_whoosh", DOUBLE_TRIAL:"gavel",
};
function ingest(v) {
  const same=game?.matchId===v.matchId;
  const prev=game, liveStream=same&&online&&clock!==null;
  if(!same) clearMatch();
  game=v;
  if(prev?.phaseId!==v.phaseId||!same) {
    clock=null;
    messages=messages.filter((m)=>m.channel==="village");
    replyTo=null;
  }
  if(!same) $("notes").value=load(noteKey(),"");
  scene.set(v.phase);sound.scene(v.phase);
  if(same&&prev?.self?.role!==v.self?.role&&v.self?.role) sound.play(catalog[v.self.role]?.sound,v.self.role);
  let deathCue=null;
  for(const e of v.events) {
    if(journal.has(e.seq)) continue;
    journal.set(e.seq,e);
    if(e.type==="DEATH") deaths.set(e.data.id,e.data);
    if(e.type==="REVIVED") deaths.delete(e.data.id);
    if(!liveStream) continue;
    if(e.type==="DEATH") deathCue=DEATH_SOUNDS[e.data.cause]??"broken_bell";
    else if(e.type==="SKILL_USED") sound.play(e.data.sound,v.self?.role);
    else if(e.type==="MATCH_ENDED") sound.play(e.data.kind==="JESTER"?"jester_laugh":"village_bell");
    else if(PASSIVE_SFX[e.type]) sound.play(PASSIVE_SFX[e.type]);
  }
  if(deathCue) {scene.strike();sound.play(deathCue);}
  renderGame();
}

function setControlLocks() {
  const locked=!online||clock?.frozen===true;
  $("powers").disabled=locked;
  $("early").disabled=locked;
  $("abstain").disabled=locked||Boolean(game?.self?.forcedVote);
  for(const b of $("roster").querySelectorAll("[data-clock-command]")) b.disabled=locked||Boolean(game?.self?.forcedVote);
}
async function syncClock() {
  if(!online||syncing) return;
  syncing=true;
  const id=socket.id;
  let best=null;
  try {
    for(let i=0;i<3;i++) {
      const begin=performance.now(), packet=await rpc("clock:sync"), end=performance.now();
      const sample={lag:end-begin,offset:packet.now-(begin+end)/2};
      if(!best||sample.lag<best.lag) best=sample;
    }
    if(socket.id===id) offset=best.offset;
  } catch { /* timer_tick vẫn cung cấp mốc dự phòng. */ }
  finally {syncing=false;}
}
setInterval(syncClock,30_000);
let painted=0,meterAt=0,lastPercent=-1;
function frame(t) {
  requestAnimationFrame(frame);
  if(!game||document.hidden) return;
  if(t-painted>=40) {
    painted=t;
    const ms=clock ? (clock.deadlineAt===null||offset===null ? clock.remainingMs :
      Math.max(0,Math.min(clock.totalMs,clock.deadlineAt-(t+offset)))) : 0;
    const secs=Math.ceil(ms/1000), percent=clock?.totalMs?Math.round(ms/clock.totalMs*100):0;
    const shown=game.phase==="ENDED"?"✓":!online||!clock?"—":String(secs);
    if($("seconds").textContent!==shown) $("seconds").textContent=shown;
    $("bar").style.transform=`scaleX(${percent/100})`;
    $("bar").style.backgroundColor=percent>50?"#2a9d8f":percent>=20?"#d4af37":"#cf3948";
    if(lastPercent!==percent) {$("progress").setAttribute("aria-valuenow",String(percent));lastPercent=percent;}
    const urgent=Boolean(online&&clock&&!clock.frozen&&secs>0&&secs<=10);
    document.body.classList.toggle("urgent",urgent);
    sound.seconds=online&&clock?secs:Infinity;
    const key=`${game.matchId}:${game.phaseId}:${secs}`;
    if(urgent&&key!==tickKey) { tickKey=key;sound.tick(secs); }
  }
  if(t-meterAt>=83) {
    meterAt=t;
    for(const [id,a] of avatars) a.style.setProperty("--voice-light",voice.readLevel(id).toFixed(2));
  }
}
requestAnimationFrame(frame);

function renderVoice() {
  $("mic").textContent=voice.enabled||voice.busy?"Rời kênh giọng nói":"Vào kênh với Mic";
  $("mic").disabled=!online||!game||game.phase==="ENDED";
  $("listen").disabled=$("mic").disabled||voice.enabled||voice.busy;
  $("talk").disabled=!voice.track||!voice.state?.send||!voice.ptt;
  const group=voice.state?.group;
  const names={village:"Quảng trường",wolf:"Bầy Sói",ghost:"Kênh Ma"};
  $("voiceStatus").textContent=voice.busy?"Đang mở thiết bị…":!voice.enabled?"Chưa tham gia":
    group?`${names[group]??group} · ${voice.track&&voice.state.send?"Được nói":"Chỉ nghe"}`:
    "Đã tham gia; pha này chưa có kênh được phép.";
  $("voicePeers").replaceChildren(...[...voice.links.values()].map((l)=>{
    const row=make("div","","row"),f=voice.adjust(l.id), range=make("input");
    range.type="range";range.min=0;range.max=1;range.step=.01;range.value=f.volume;
    range.setAttribute("aria-label",`Âm lượng ${who(l.id)}`);
    range.oninput=()=>voice.adjust(l.id,{volume:Number(range.value)});
    const b=button(f.muted?"Bật tiếng":"Tắt tiếng",()=>{
      const next=voice.adjust(l.id,{muted:!voice.prefs.get(l.id).muted});
      b.textContent=next.muted?"Bật tiếng":"Tắt tiếng";
      b.setAttribute("aria-pressed",String(next.muted));
    });
    b.setAttribute("aria-pressed",String(f.muted));
    row.append(make("span",`${who(l.id)}${l.failed?" · kết nối thất bại":""}`),range,b);
    return row;
  }));
}
$("mic").onclick=()=>run(()=>voice.enabled||voice.busy?voice.exit():voice.enter(true));
$("listen").onclick=()=>run(()=>voice.enter(false));
$("ptt").onchange=()=>{voice.ptt=$("ptt").checked;voice.release();renderVoice();};
$("talk").onpointerdown=(e)=>{
  if(e.button!==0) return;
  e.preventDefault();
  $("talk").setPointerCapture(e.pointerId);
  voice.hold("pointer",true);
};
for(const type of ["pointerup","pointercancel","lostpointercapture"]) {
  $("talk").addEventListener(type,()=>voice.hold("pointer",false));
}
$("talk").oncontextmenu=(e)=>e.preventDefault();
addEventListener("keydown",(e)=>{
  if(e.code!=="KeyV"||e.ctrlKey||e.altKey||e.metaKey||e.repeat||
    e.target instanceof Element&&e.target.closest("input,textarea,select,[contenteditable=true]")) return;
  if(!$("talk").disabled) {e.preventDefault();voice.hold("key",true);}
});
addEventListener("keyup",(e)=>{if(e.code==="KeyV") voice.hold("key",false);});
addEventListener("blur",()=>voice.release());
document.addEventListener("visibilitychange",()=>{voice.release();if(!document.hidden)syncClock();});

const REF = new Set(["inspect","skip","freeze","resume","role","kill","revive","vote_delta","immortal"]);
const ADMIN = {
  inspect:"Xem vai và kỹ năng đã chọn", skip:"Chuyển pha", freeze:"Đóng băng giờ", resume:"Tiếp tục giờ",
  role:"Đổi vai", kill:"Loại khỏi trận", revive:"Hồi sinh", vote_delta:"Điều chỉnh phiếu", immortal:"Khiên cho trọng tài",
  kick:"Kick khỏi phòng", ban:"Ban / bỏ ban", mute_chat:"Khóa / mở chat", mute_mic:"Khóa / mở Mic",
  delete_room:"Đóng phòng", wallet:"Điều chỉnh RP và Vàng", announce:"Thông báo toàn server", audit:"Xem nhật ký quản trị",
};
select($("op"),Object.entries(ADMIN));
function adminFields() {
  const op=$("op").value;
  const visible={
    room:REF.has(op)||["kick","mute_chat","mute_mic","delete_room"].includes(op),
    target:["role","kill","revive","vote_delta","kick","ban","mute_chat","mute_mic","wallet"].includes(op),
    role:op==="role",effect:op==="kill",delta:op==="vote_delta",wallet:op==="wallet",
    enabled:["immortal","ban","mute_chat","mute_mic"].includes(op),text:op==="announce",reason:op!=="audit",
  };
  for(const label of $("adminForm").querySelectorAll("[data-for]")) {
    label.hidden=!visible[label.dataset.for];
    for(const input of label.querySelectorAll("input,select")) input.disabled=label.hidden;
  }
}
$("op").onchange=adminFields;adminFields();
function renderAdminTargets() {
  $("adminTargets").replaceChildren(...roster().map((p)=>option(p.id,who(p.id))));
}
$("adminForm").onsubmit=(e)=>{
  e.preventDefault();
  run(async()=>{
    const form=e.currentTarget, raw=Object.fromEntries(new FormData(form)),op=raw.op;
    if(op!=="audit"&&!raw.reason?.trim()) throw new Error("Hãy nhập lý do quản trị.");
    const data={...raw};
    if(REF.has(op)) {
      if(!room?.sandbox||!game||room.owner!==account?.id) throw new Error("SANDBOX_ONLY");
      data.room=room.code;data.phaseId=game.phaseId;
    } else if(Object.hasOwn(raw,"room")) data.room=raw.room.trim().toUpperCase()||room?.code;
    for(const key of ["rp","gold","delta"]) if(Object.hasOwn(raw,key)) {
      if(raw[key]==="") throw new Error("Hãy nhập giá trị số.");
      data[key]=Number(raw[key]);
    }
    if(Object.hasOwn(raw,"enabled")) data.enabled=raw.enabled==="true";
    if(["kill","kick","ban","delete_room","wallet"].includes(op)&&!confirm(`Xác nhận: ${ADMIN[op]}?`)) return;
    const result=await rpc("admin:do",data);
    $("adminOutput").textContent=result===null?"Máy chủ đã xác nhận.":JSON.stringify(result,null,2);
  });
};

socket.on("session:ready",(d)=>{
  online=true;
  if(room&&d.room!==room.code) clearRoom();
  $("connection").textContent="Đã kết nối";
  renderAccount(d.account);quick=d.quick;emotes=d.emotes;
  syncClock();
  if(!d.room) run(refreshRooms);
});
socket.on("disconnect",()=>{
  online=false;offset=null;clock=null;
  $("connection").textContent="Mất kết nối";
  messages=messages.filter((m)=>m.channel==="village");replyTo=null;
  voice.exit(false);
  if(game){renderChat();renderWill();setControlLocks();}
});
socket.on("connect_error",()=>{
  $("connection").textContent="Chưa kết nối";
  if(account&&navigator.onLine) say("Không vào được Socket.IO. Kiểm tra mạng; nếu hết phiên, hãy đăng nhập lại.",true);
});
socket.on("room:update",(r)=>{room=r;putURL(r.code);renderRoom();if(game)renderRoster();});
socket.on("room:left",({code})=>{if(room?.code===code) clearRoom();});
socket.on("room:closed",({code,reason})=>{
  if(room?.code===code) {clearRoom();say(`Phòng đã đóng: ${reason}.`);}
});
socket.on("game:state",ingest);
socket.on("game:summary",(d)=>{if(d.matchId===game?.matchId) {summary=d;renderJournal();}});
socket.on("account:update",renderAccount);
socket.on("timer_tick",(d)=>{
  if(d.matchId!==game?.matchId||d.phaseId!==game?.phaseId) return;
  const first=!clock;
  clock=d;
  offset??=d.now-performance.now();
  setControlLocks();
  if(first||d.frozen) $("clock").dataset.frozen=String(d.frozen);
});
function addMessage(m) {
  if(m.matchId!==game?.matchId||m.phaseId!==game?.phaseId) return;
  messages.push(m);
  if(messages.length>200) messages.shift();
  renderChat();
}
socket.on("chat:message",addMessage);
socket.on("chat:notice",(m)=>addMessage({
  ...m,notice:true,channel:"village",text:`👁 ${who(m.from)} đang thì thầm với ${who(m.to)}…`,
}));
socket.on("voice:state",(v)=>{if(v.matchId===game?.matchId&&account)voice.update(v,account.id);});
socket.on("rtc:signal",(v)=>voice.signal(v));
socket.on("admin:restriction",(d)=>{
  say(d.enabled?"Trọng tài đã giới hạn quyền của bạn.":"Trọng tài đã bỏ giới hạn.",d.enabled);
  if(d.type==="mute_chat"&&game?.self) {
    game.self.access={...game.self.access,chatMuted:d.enabled};
    renderChat();
  }
});
socket.on("admin:announcement",(d)=>{
  say(`📣 ${d.text}`);
  if(performance.now()-noticeAt>600) {noticeAt=performance.now();sound.play(d.sound);}
});

async function boot() {
  try {
    catalog=await api("roles");
    const cards=Object.entries(catalog).map(([id,r])=>[id,`${r.name} · ${FACTIONS[r.team]??r.team}`]);
    select($("rolePicker"),cards);select($("adminRole"),cards);
  } catch { say("Không tải được danh mục vai. Kiểm tra route GET /api/roles.",true); }
  try { renderAccount(await api("me"));socket.connect(); }
  catch(e) { if(e.message!=="UNAUTHENTICATED") say(msgError(e),true);else $("connection").textContent="Chưa đăng nhập"; }
}
boot();
