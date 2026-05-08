/* Sport Buddy – demo-app uden backend (localStorage). */

const STORAGE_KEY = "sportsammen:v1";

const SPORTS = [
  { id: "padel", name: "Padel", icon: "🎾" },
  { id: "tennis", name: "Tennis", icon: "🎾" },
  { id: "badminton", name: "Badminton", icon: "🏸" },
  { id: "walking", name: "Gåtur", icon: "🚶" },
  { id: "cycling", name: "Cykling", icon: "🚴" },
  { id: "swim", name: "Svømning", icon: "🏊" },
  { id: "fitness", name: "Fitness", icon: "🏋️" },
  { id: "golf", name: "Golf", icon: "⛳" },
];

const LEVELS = [
  { id: "any", label: "Alle niveauer" },
  { id: "low", label: "Begynder (1–3)" },
  { id: "mid", label: "Let øvet (4–6)" },
  { id: "high", label: "Øvet (7–10)" },
];

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function uid(prefix) {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function fmtDateTime(iso) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("da-DK", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function safeText(s) {
  return String(s ?? "").trim();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function defaultState() {
  return {
    session: { userId: null },
    users: {},
    friendships: {}, // userId -> { friendId: "friend"|"played"|"planned" }
    chats: {}, // chatId -> { id, name, type, memberIds, eventId?, messages: [] }
    events: {}, // eventId -> { id, ownerId, sportId, levelWanted, datetimeIso, place, note, max, memberIds, chatId, status }
    history: [], // { id, eventId, endedAtIso, feedbackByUserId: { [uid]: +1 } }
  };
}

function ensureState() {
  let state = loadState();
  if (!state) {
    state = defaultState();
    saveState(state);
  }
  return state;
}

function getUser(state, userId) {
  return state.users[userId] || null;
}

function currentUser(state) {
  const uid0 = state.session?.userId;
  if (!uid0) return null;
  return getUser(state, uid0);
}

function sportById(id) {
  return SPORTS.find((s) => s.id === id) || SPORTS[0];
}

function levelBand(level) {
  const lv = clamp(Number(level || 5), 1, 10);
  if (lv <= 3) return "low";
  if (lv <= 6) return "mid";
  return "high";
}

function withinSuggestedMatch(myLevel, otherLevel) {
  const a = clamp(Number(myLevel || 5), 1, 10);
  const b = clamp(Number(otherLevel || 5), 1, 10);
  return Math.abs(a - b) <= 2;
}

function computeScore(user) {
  const base = clamp(Number(user.level || 5), 1, 10) * 10;
  const bonus = clamp(Number(user.scoreBonus || 0), -50, 300);
  return base + bonus;
}

function addToast(text, kind = "info") {
  const el = $("#toast");
  if (!el) return;
  el.textContent = text;
  el.dataset.kind = kind;
  el.hidden = !text;
  window.clearTimeout(addToast._t);
  addToast._t = window.setTimeout(() => {
    if (el.textContent === text) {
      el.textContent = "";
      el.hidden = true;
    }
  }, 3500);
}

function seedDemo(state) {
  const meId = uid("u");
  const me = {
    id: meId,
    name: "Mette",
    age: 52,
    bio: "Jeg kan lide faste aftaler og god stemning. Søger primært padel og gåture.",
    activities: ["padel", "walking", "fitness"],
    level: 5,
    scoreBonus: 20,
  };

  const people = [
    {
      id: uid("u"),
      name: "Søren",
      age: 60,
      bio: "Rolig tempo, men stabil. Tennis og cykling.",
      activities: ["tennis", "cycling"],
      level: 4,
      scoreBonus: 10,
    },
    {
      id: uid("u"),
      name: "Anne",
      age: 45,
      bio: "Padel 1-2 gange om ugen. Vil gerne møde nye.",
      activities: ["padel", "fitness"],
      level: 6,
      scoreBonus: 40,
    },
    {
      id: uid("u"),
      name: "Lars",
      age: 58,
      bio: "Badminton og gåture. Ny i padel.",
      activities: ["badminton", "walking", "padel"],
      level: 3,
      scoreBonus: 0,
    },
    {
      id: uid("u"),
      name: "Helle",
      age: 50,
      bio: "Øvet i padel, spiller gerne med let øvede/øvede.",
      activities: ["padel", "golf"],
      level: 8,
      scoreBonus: 70,
    },
  ];

  state.users = Object.fromEntries([me, ...people].map((u) => [u.id, u]));
  state.friendships = { [meId]: {} };
  state.chats = {};
  state.events = {};
  state.history = [];
  state.session.userId = meId;

  // Sample event + group chat
  const eventId = uid("e");
  const dt = new Date();
  dt.setDate(dt.getDate() + 2);
  dt.setHours(10, 0, 0, 0);

  const groupChatId = uid("c");
  state.chats[groupChatId] = {
    id: groupChatId,
    name: "Padel på lørdag",
    type: "group",
    eventId,
    memberIds: [meId, people[1].id, people[2].id],
    messages: [
      { id: uid("m"), userId: people[1].id, text: "Skal vi tage bane 2?", atIso: nowIso() },
      { id: uid("m"), userId: meId, text: "Ja, jeg booker. Ses!", atIso: nowIso() },
    ],
  };

  state.events[eventId] = {
    id: eventId,
    ownerId: meId,
    sportId: "padel",
    levelWanted: "mid",
    datetimeIso: dt.toISOString(),
    place: "Idrætscenteret",
    note: "Let øvet tempo, 90 min.",
    max: 6,
    memberIds: [meId, people[1].id, people[2].id],
    chatId: groupChatId,
    status: "upcoming",
  };

  // Mark planned relationships
  state.friendships[meId][people[1].id] = "planned";
  state.friendships[meId][people[2].id] = "planned";

  // Played-with example in history
  const pastEventId = uid("e");
  const pastChatId = uid("c");
  const pastDt = new Date();
  pastDt.setDate(pastDt.getDate() - 7);
  pastDt.setHours(9, 0, 0, 0);
  state.chats[pastChatId] = {
    id: pastChatId,
    name: "Gåtur søndag",
    type: "group",
    eventId: pastEventId,
    memberIds: [meId, people[0].id],
    messages: [{ id: uid("m"), userId: people[0].id, text: "Tak for turen!", atIso: nowIso() }],
  };
  state.events[pastEventId] = {
    id: pastEventId,
    ownerId: people[0].id,
    sportId: "walking",
    levelWanted: "any",
    datetimeIso: pastDt.toISOString(),
    place: "Skoven",
    note: "Rolig tur, ca. 60 min.",
    max: 10,
    memberIds: [meId, people[0].id],
    chatId: pastChatId,
    status: "done",
  };
  state.history.push({
    id: uid("h"),
    eventId: pastEventId,
    endedAtIso: pastDt.toISOString(),
    feedbackByUserId: { [people[0].id]: +1 },
  });
  state.friendships[meId][people[0].id] = "played";

  return state;
}

// ----- Rendering helpers -----
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, "");
    else if (v !== false && v != null) node.setAttribute(k, String(v));
  }
  for (const ch of children) node.append(ch);
  return node;
}

function pill(title, lines, actions = []) {
  const left = el("div", {}, [
    el("strong", { text: title }),
    el("div", { class: "meta", text: lines }),
  ]);
  const right = el("div", { class: "row" }, actions);
  return el("div", { class: "pill" }, [left, right]);
}

function clickablePill(title, lines, onClick, actions = []) {
  const node = pill(title, lines, actions);
  node.classList.add("clickable");
  node.setAttribute("role", "button");
  node.setAttribute("tabindex", "0");
  node.addEventListener("click", onClick);
  node.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") onClick();
  });
  return node;
}

function renderNav(route, loggedIn) {
  $$(".nav-link").forEach((a) => {
    const r = a.dataset.pageLink;
    if (r) a.setAttribute("aria-current", r === route ? "page" : "false");
  });

  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) logoutBtn.disabled = !loggedIn;
}

function pageId() {
  return document.body?.dataset?.page || "login";
}

function goPage(page) {
  const map = {
    login: "./index.html",
    home: "./home.html",
    friends: "./friends.html",
    sports: "./sports.html",
    profile: "./profile.html",
  };
  window.location.href = map[page] || "./home.html";
}

function requireLogin(state) {
  const me = currentUser(state);
  if (!me) {
    goPage("login");
    return null;
  }
  return me;
}

function getMyFriendMap(state, meId) {
  if (!state.friendships[meId]) state.friendships[meId] = {};
  return state.friendships[meId];
}

// ----- Home -----
function renderHome(state) {
  const me = requireLogin(state);
  if (!me) return;

  const upcomingEl = $("#homeUpcoming");
  const msgEl = $("#homeMessages");
  const histEl = $("#homeHistory");
  upcomingEl.innerHTML = "";
  msgEl.innerHTML = "";
  histEl.innerHTML = "";

  const upcoming = Object.values(state.events)
    .filter((e) => e.memberIds.includes(me.id) && e.status === "upcoming")
    .sort((a, b) => new Date(a.datetimeIso) - new Date(b.datetimeIso))
    .slice(0, 5);

  if (upcoming.length === 0) {
    upcomingEl.append(el("div", { class: "muted", text: "Ingen aftaler endnu. Opret en plan." }));
  } else {
    for (const e of upcoming) {
      const s = sportById(e.sportId);
      const title = `${s.icon} ${s.name} • ${fmtDateTime(e.datetimeIso)}`;
      const lines = `${e.place} • Niveau: ${LEVELS.find((x) => x.id === e.levelWanted)?.label ?? e.levelWanted}`;
      upcomingEl.append(
        clickablePill(title, lines, () => {
          goPage("friends");
          selectChatById(e.chatId);
        })
      );
    }
  }

  const chats = Object.values(state.chats).filter((c) => c.memberIds.includes(me.id));
  const recentMsgs = chats
    .flatMap((c) =>
      (c.messages || []).map((m) => ({
        chatId: c.id,
        chatName: c.name,
        ...m,
      }))
    )
    .filter((m) => m.userId !== me.id)
    .sort((a, b) => new Date(b.atIso) - new Date(a.atIso))
    .slice(0, 4);

  if (recentMsgs.length === 0) {
    msgEl.append(el("div", { class: "muted", text: "Ingen nye beskeder." }));
  } else {
    for (const m of recentMsgs) {
      const u = getUser(state, m.userId);
      const title = `${u?.name ?? "Ukendt"} i ${m.chatName}`;
      const lines = `${m.text} • ${fmtDateTime(m.atIso)}`;
      msgEl.append(
        clickablePill(title, lines, () => {
          goPage("friends");
          selectChatById(m.chatId);
        })
      );
    }
  }

  const hist = state.history
    .map((h) => {
      const ev = state.events[h.eventId];
      return ev ? { h, ev } : null;
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.h.endedAtIso) - new Date(a.h.endedAtIso))
    .slice(0, 5);

  if (hist.length === 0) {
    histEl.append(el("div", { class: "muted", text: "Ingen historik endnu." }));
  } else {
    for (const { ev } of hist) {
      const s = sportById(ev.sportId);
      const title = `${s.icon} ${s.name} • ${fmtDateTime(ev.datetimeIso)}`;
      const lines = `${ev.place} • Deltagere: ${ev.memberIds.length}`;
      histEl.append(pill(title, lines));
    }
  }
}

// ----- Friends & chat -----
let selectedChatId = null;

function renderDiscoverFilters() {
  const sportSel = $("#discoverSport");
  const levelSel = $("#discoverLevel");
  if (sportSel.options.length === 0) {
    sportSel.append(el("option", { value: "any", text: "Alle sportsgrene" }));
    for (const s of SPORTS) sportSel.append(el("option", { value: s.id, text: `${s.icon} ${s.name}` }));
  }
  if (levelSel.options.length === 0) {
    for (const lv of LEVELS) levelSel.append(el("option", { value: lv.id, text: lv.label }));
  }
}

function peopleForDiscover(state, me) {
  const myFriendMap = getMyFriendMap(state, me.id);
  const sportFilter = $("#discoverSport")?.value || "any";
  const levelFilter = $("#discoverLevel")?.value || "any";

  return Object.values(state.users)
    .filter((u) => u.id !== me.id)
    .filter((u) => !myFriendMap[u.id]) // not already in list
    .filter((u) => (sportFilter === "any" ? true : (u.activities || []).includes(sportFilter)))
    .filter((u) => (levelFilter === "any" ? true : levelBand(u.level) === levelFilter))
    .slice(0, 20);
}

function renderDiscover(state) {
  const me = requireLogin(state);
  if (!me) return;
  renderDiscoverFilters();

  const list = $("#discoverList");
  const refresh = () => {
    const people = peopleForDiscover(state, me);
    list.innerHTML = "";
    if (people.length === 0) {
      list.append(el("div", { class: "muted", text: "Ingen forslag lige nu – prøv andre filtre." }));
      return;
    }
    for (const p of people) {
      const sNames = (p.activities || []).map((id) => sportById(id).name).join(", ");
      const title = `${p.name} (${p.age})`;
      const match = withinSuggestedMatch(me.level, p.level) ? "Godt match" : "Stor niveauforskel";
      const lines = `Niveau ${p.level}/10 • ${match} • ${sNames}`;
      list.append(
        clickablePill(title, lines, () => {
          const fm = getMyFriendMap(state, me.id);
          fm[p.id] = "friend";
          // create 1-1 chat
          const chatId = uid("c");
          state.chats[chatId] = {
            id: chatId,
            name: p.name,
            type: "dm",
            memberIds: [me.id, p.id],
            messages: [
              {
                id: uid("m"),
                userId: p.id,
                text: "Hej! Skal vi finde en tid til en aktivitet?",
                atIso: nowIso(),
              },
            ],
          };
          saveState(state);
          addToast(`${p.name} er tilføjet. Chat oprettet.`, "success");
          renderFriends(state);
          renderHome(state);
          goPage("friends");
          selectChatById(chatId);
        })
      );
    }
  };

  $("#discoverSport").onchange = refresh;
  $("#discoverLevel").onchange = refresh;
  refresh();
}

function renderChatList(state, me) {
  const chatList = $("#chatList");
  chatList.innerHTML = "";

  const chats = Object.values(state.chats)
    .filter((c) => c.memberIds.includes(me.id))
    .sort((a, b) => {
      const am = (a.messages || [])[a.messages.length - 1]?.atIso || "0";
      const bm = (b.messages || [])[b.messages.length - 1]?.atIso || "0";
      return new Date(bm) - new Date(am);
    });

  if (chats.length === 0) {
    chatList.append(el("div", { class: "list-item", text: "Ingen chats endnu." }));
    return;
  }

  for (const c of chats) {
    const last = (c.messages || [])[c.messages.length - 1];
    const lines = last ? `${getUser(state, last.userId)?.name ?? "Ukendt"}: ${last.text}` : "—";
    const item = el(
      "div",
      {
        class: "list-item",
        role: "button",
        tabindex: "0",
        "aria-current": c.id === selectedChatId ? "true" : "false",
        onclick: () => selectChatById(c.id),
        onkeydown: (e) => {
          if (e.key === "Enter" || e.key === " ") selectChatById(c.id);
        },
      },
      [el("strong", { text: c.name }), el("div", { class: "meta", text: lines })]
    );
    chatList.append(item);
  }
}

function renderChatWindow(state, me) {
  const chat = selectedChatId ? state.chats[selectedChatId] : null;

  $("#chatTitle").textContent = chat ? chat.name : "Vælg en chat";
  $("#chatSubtitle").textContent = chat
    ? `${chat.type === "group" ? "Gruppe" : "Privat"} • Deltagere: ${chat.memberIds.length}`
    : "";

  const canPlan = Boolean(chat && chat.type === "group");
  $("#openPlannerFromChatBtn").disabled = !canPlan;

  const body = $("#chatMessages");
  body.innerHTML = "";

  const input = $("#chatInput");
  const sendBtn = $("#sendBtn");
  input.disabled = !chat;
  sendBtn.disabled = !chat;

  if (!chat) {
    body.append(el("div", { class: "muted", text: "Vælg en samtale i venstre side." }));
    return;
  }

  for (const m of chat.messages || []) {
    const u = getUser(state, m.userId);
    const node = el(
      "div",
      { class: `msg ${m.userId === me.id ? "me" : ""}` },
      [
        el("div", { class: "meta" }, [
          el("span", { text: u?.name ?? "Ukendt" }),
          el("span", { text: fmtDateTime(m.atIso) }),
        ]),
        el("div", { text: m.text }),
      ]
    );
    body.append(node);
  }
  body.scrollTop = body.scrollHeight;
}

function selectChatById(chatId) {
  const state = ensureState();
  const me = currentUser(state);
  if (!me) return;
  if (!state.chats[chatId]) return;
  selectedChatId = chatId;
  renderFriends(state);
}

function renderPlayedAndPlanned(state, me) {
  const playedEl = $("#playedWithList");
  const plannedEl = $("#plannedWithList");
  playedEl.innerHTML = "";
  plannedEl.innerHTML = "";

  const fMap = getMyFriendMap(state, me.id);
  const items = Object.entries(fMap)
    .map(([id, kind]) => ({ u: getUser(state, id), kind }))
    .filter((x) => x.u);

  const played = items.filter((x) => x.kind === "played");
  const planned = items.filter((x) => x.kind === "planned");

  const renderList = (arr, container, emptyText) => {
    if (arr.length === 0) {
      container.append(el("div", { class: "muted", text: emptyText }));
      return;
    }
    for (const { u } of arr) {
      const sNames = (u.activities || []).map((id) => sportById(id).name).join(", ");
      const lines = `Niveau ${u.level}/10 • ${sNames}`;
      const btn = el(
        "button",
        {
          class: "btn btn-secondary",
          type: "button",
          onclick: () => {
            const chat = Object.values(state.chats).find(
              (c) => c.type === "dm" && c.memberIds.includes(me.id) && c.memberIds.includes(u.id)
            );
            if (chat) {
              goPage("friends");
              selectChatById(chat.id);
            } else addToast("Ingen privat chat fundet.");
          },
        },
        [document.createTextNode("Skriv")]
      );
      container.append(pill(`${u.name} (${u.age})`, lines, [btn]));
    }
  };

  renderList(played, playedEl, "Ingen endnu.");
  renderList(planned, plannedEl, "Ingen kommende plan-partnere endnu.");
}

function openGroupDialog(state, me) {
  const dlg = $("#groupDialog");
  const invite = $("#groupInviteList");
  invite.innerHTML = "";

  const fMap = getMyFriendMap(state, me.id);
  const friends = Object.keys(fMap)
    .map((id) => getUser(state, id))
    .filter(Boolean);

  if (friends.length === 0) {
    invite.append(el("div", { class: "muted", text: "Tilføj først en ven fra 'Find nye'." }));
  } else {
    for (const f of friends) {
      const id = `inv_${f.id}`;
      const row = el("div", { class: "pill" }, [
        el("div", {}, [el("strong", { text: f.name }), el("div", { class: "meta", text: `Niveau ${f.level}/10` })]),
        el("label", { class: "badge", for: id }, [
          el("input", { type: "checkbox", id, "data-userid": f.id }),
          document.createTextNode("Invitér"),
        ]),
      ]);
      invite.append(row);
    }
  }

  $("#groupName").value = "";
  $("#groupHint").textContent = "";
  if (typeof dlg.showModal === "function") dlg.showModal();
  else dlg.setAttribute("open", "");
}

function createGroupChatFromDialog(state, me) {
  const name = safeText($("#groupName").value);
  if (!name) {
    addToast("Skriv et gruppenavn.", "warn");
    return;
  }
  const checks = Array.from($("#groupInviteList").querySelectorAll("input[type='checkbox']"));
  const invited = checks.filter((c) => c.checked).map((c) => c.dataset.userid);
  if (invited.length === 0) {
    addToast("Vælg mindst 1 person at invitere.", "warn");
    return;
  }

  const chatId = uid("c");
  state.chats[chatId] = {
    id: chatId,
    name,
    type: "group",
    memberIds: [me.id, ...invited],
    messages: [
      {
        id: uid("m"),
        userId: me.id,
        text: "Hej! Lad os finde en god tid.",
        atIso: nowIso(),
      },
    ],
  };
  for (const id of invited) {
    const fm = getMyFriendMap(state, me.id);
    if (!fm[id]) fm[id] = "friend";
  }
  saveState(state);
  addToast("Gruppechat oprettet.");
  selectedChatId = chatId;
  const dlg = $("#groupDialog");
  dlg.close?.();
  renderFriends(state);
}

function renderFriends(state) {
  const me = requireLogin(state);
  if (!me) return;
  renderDiscover(state);
  renderChatList(state, me);
  renderChatWindow(state, me);
  renderPlayedAndPlanned(state, me);
}

function sendMessage(state, me, text) {
  const chat = selectedChatId ? state.chats[selectedChatId] : null;
  if (!chat) return;
  const t = safeText(text);
  if (!t) return;
  chat.messages = chat.messages || [];
  chat.messages.push({ id: uid("m"), userId: me.id, text: t, atIso: nowIso() });
  saveState(state);
  $("#chatInput").value = "";
  renderChatWindow(state, me);
  renderChatList(state, me);
  renderHome(state);
}

// ----- Sports -----
function renderSportsCatalog() {
  const el0 = $("#sportsCatalog");
  el0.innerHTML = "";
  for (const s of SPORTS) {
    el0.append(
      clickablePill(`${s.icon} ${s.name}`, "Tryk for at oprette en aftale med denne sport.", () => {
        $("#eventSport").value = s.id;
        $("#eventPlace").focus();
      })
    );
  }
}

function fillSelectOptions() {
  const sportSelIds = ["#eventSport"];
  for (const id of sportSelIds) {
    const sel = $(id);
    sel.innerHTML = "";
    for (const s of SPORTS) sel.append(el("option", { value: s.id, text: `${s.icon} ${s.name}` }));
  }

  const lvlSelIds = ["#eventLevel"];
  for (const id of lvlSelIds) {
    const sel = $(id);
    sel.innerHTML = "";
    for (const lv of LEVELS.filter((x) => x.id !== "any")) sel.append(el("option", { value: lv.id, text: lv.label }));
  }
}

function createEvent(state, me) {
  const sportId = $("#eventSport").value;
  const date = $("#eventDate").value;
  const time = $("#eventTime").value;
  const place = safeText($("#eventPlace").value);
  const note = safeText($("#eventNote").value);
  const levelWanted = $("#eventLevel").value;
  const max = clamp(Number($("#eventMax").value || 6), 2, 30);

  if (!date || !time || !place) {
    addToast("Udfyld sport, dato, tid og sted.", "warn");
    return;
  }

  const dtIso = new Date(`${date}T${time}:00`).toISOString();

  const eventId = uid("e");
  const chatId = uid("c");

  state.chats[chatId] = {
    id: chatId,
    name: `${sportById(sportId).name} • ${date} ${time}`,
    type: "group",
    eventId,
    memberIds: [me.id],
    messages: [
      {
        id: uid("m"),
        userId: me.id,
        text: `Jeg har oprettet en aftale: ${place}. Skriv hvis du vil med!`,
        atIso: nowIso(),
      },
    ],
  };

  state.events[eventId] = {
    id: eventId,
    ownerId: me.id,
    sportId,
    levelWanted,
    datetimeIso: dtIso,
    place,
    note,
    max,
    memberIds: [me.id],
    chatId,
    status: "upcoming",
  };

  saveState(state);
  addToast("Aftale oprettet med gruppechat.");
  $("#createEventForm").reset();
  fillSelectOptions();
  renderHome(state);
  goPage("friends");
  selectedChatId = chatId;
  renderFriends(state);
}

function renderSports(state) {
  const me = requireLogin(state);
  if (!me) return;
  fillSelectOptions();
  renderSportsCatalog();

  // default date/time suggestions
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  $("#eventDate").value = `${yyyy}-${mm}-${dd}`;
  $("#eventTime").value = "17:30";
}

// ----- Planner -----
function renderPlanner(state) {
  const me = requireLogin(state);
  if (!me) return;

  const upcomingEl = $("#plannerUpcoming");
  const historyEl = $("#plannerHistory");
  upcomingEl.innerHTML = "";
  historyEl.innerHTML = "";

  const upcoming = Object.values(state.events)
    .filter((e) => e.memberIds.includes(me.id) && e.status === "upcoming")
    .sort((a, b) => new Date(a.datetimeIso) - new Date(b.datetimeIso));

  if (upcoming.length === 0) {
    upcomingEl.append(el("div", { class: "muted", text: "Ingen kommende aftaler." }));
  } else {
    for (const e of upcoming) {
      const s = sportById(e.sportId);
      const title = `${s.icon} ${s.name} • ${fmtDateTime(e.datetimeIso)}`;
      const lines = `${e.place} • Deltagere: ${e.memberIds.length}/${e.max}`;

      const btnDone = el(
        "button",
        {
          class: "btn btn-primary",
          type: "button",
          onclick: () => markEventDone(state, me, e.id),
        },
        [document.createTextNode("Afslut")]
      );
      upcomingEl.append(
        clickablePill(
          title,
          lines,
          () => {
            goPage("friends");
            selectedChatId = e.chatId;
            renderFriends(state);
          },
          [btnDone]
        )
      );
    }
  }

  const hist = state.history
    .map((h) => {
      const ev = state.events[h.eventId];
      return ev ? { h, ev } : null;
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.h.endedAtIso) - new Date(a.h.endedAtIso));

  if (hist.length === 0) {
    historyEl.append(el("div", { class: "muted", text: "Ingen historik endnu." }));
  } else {
    for (const { h, ev } of hist.slice(0, 12)) {
      const s = sportById(ev.sportId);
      const title = `${s.icon} ${s.name} • ${fmtDateTime(ev.datetimeIso)}`;
      const lines = `${ev.place} • Deltagere: ${ev.memberIds.length}`;
      const btnThanks = el(
        "button",
        { class: "btn btn-secondary", type: "button", onclick: () => giveThanks(state, me, h.id) },
        [document.createTextNode("Giv tak")]
      );
      historyEl.append(pill(title, lines, [btnThanks]));
    }
  }
}

function markEventDone(state, me, eventId) {
  const e = state.events[eventId];
  if (!e) return;
  e.status = "done";
  state.history.push({ id: uid("h"), eventId, endedAtIso: nowIso(), feedbackByUserId: {} });

  // Update friendships: participants become "played" unless already "planned"
  const fm = getMyFriendMap(state, me.id);
  for (const pid of e.memberIds) {
    if (pid === me.id) continue;
    if (fm[pid] === "planned") continue;
    fm[pid] = "played";
  }

  // score: completing gives small bonus
  const u = state.users[me.id];
  u.scoreBonus = clamp(Number(u.scoreBonus || 0) + 5, -50, 300);

  saveState(state);
  addToast("Aftale afsluttet. Score +5.");
  renderPlanner(state);
  renderHome(state);
  renderProfile(state);
  renderFriends(state);
}

function giveThanks(state, me, historyId) {
  const h = state.history.find((x) => x.id === historyId);
  if (!h) return;
  const ev = state.events[h.eventId];
  if (!ev) return;

  const others = ev.memberIds.filter((id) => id !== me.id);
  if (others.length === 0) {
    addToast("Ingen andre deltagere på denne aftale.");
    return;
  }

  // In demo: give +1 to all others once
  for (const id of others) {
    if (h.feedbackByUserId[id]) continue;
    h.feedbackByUserId[id] = +1;
  }

  // Your score increases slightly when you engage positively
  const u = state.users[me.id];
  u.scoreBonus = clamp(Number(u.scoreBonus || 0) + 2, -50, 300);

  saveState(state);
  addToast("Tak sendt. Score +2.");
  renderPlanner(state);
  renderProfile(state);
}

// ----- Profile -----
function renderActivitiesChips(state, me) {
  const wrap = $("#profileActivities");
  wrap.innerHTML = "";
  const selected = new Set(me.activities || []);
  for (const s of SPORTS) {
    const pressed = selected.has(s.id);
    const chip = el(
      "button",
      {
        class: "chip",
        type: "button",
        "aria-pressed": pressed ? "true" : "false",
        onclick: () => {
          const curr = new Set(me.activities || []);
          if (curr.has(s.id)) curr.delete(s.id);
          else curr.add(s.id);
          me.activities = Array.from(curr);
          saveState(state);
          renderActivitiesChips(state, me);
          renderLevelExplainer(state, me);
        },
      },
      [document.createTextNode(`${s.icon} ${s.name}`)]
    );
    wrap.append(chip);
  }
}

function renderLevelExplainer(state, me) {
  const box = $("#levelExplainer");
  box.innerHTML = "";
  const score = computeScore(me);
  const band = levelBand(me.level);

  const lines = [
    `Dit niveau: ${me.level}/10 (${LEVELS.find((l) => l.id === band)?.label ?? band})`,
    `Din score: ${score} (niveau×10 + bonus)`,
    `Forslag: match med personer inden for ±2 niveau`,
  ];
  for (const t of lines) box.append(el("div", { class: "pill" }, [el("div", { class: "meta", text: t })]));
}

function renderProfile(state) {
  const me = requireLogin(state);
  if (!me) return;

  $("#profileName").value = me.name || "";
  $("#profileAge").value = String(me.age ?? 50);
  $("#profileBio").value = me.bio || "";
  $("#profileLevel").value = String(clamp(Number(me.level || 5), 1, 10));

  const score = computeScore(me);
  $("#levelOut").textContent = String(me.level || 5);
  $("#scoreOut").textContent = String(score);
  renderActivitiesChips(state, me);
  renderLevelExplainer(state, me);
}

function saveProfile(state, me) {
  const name = safeText($("#profileName").value);
  const age = clamp(Number($("#profileAge").value || 50), 40, 65);
  const bio = safeText($("#profileBio").value);
  const level = clamp(Number($("#profileLevel").value || 5), 1, 10);

  me.name = name || me.name;
  me.age = age;
  me.bio = bio;
  me.level = level;
  saveState(state);
  addToast("Profil gemt.");
  renderProfile(state);
  renderHome(state);
  renderFriends(state);
}

// ----- Session / router -----
function updateHeaderUser(state) {
  const me = currentUser(state);
  const pillEl = $("#userPill");
  if (!pillEl) return;
  if (!me) pillEl.textContent = "Ikke logget ind";
  else pillEl.textContent = `${me.name} • Niveau ${me.level}/10 • Score ${computeScore(me)}`;
}

function renderCurrentPage(state) {
  const me = currentUser(state);
  const loggedIn = Boolean(me);
  const p = pageId();

  // Only index.html (login) is allowed without login
  if (!loggedIn && p !== "login") {
    goPage("login");
    return;
  }

  // If logged in and user opens login page, send to home
  if (loggedIn && p === "login") {
    goPage("home");
    return;
  }

  renderNav(p, loggedIn);
  updateHeaderUser(state);

  if (!loggedIn) return;

  if (p === "home") renderHome(state);
  if (p === "friends") renderFriends(state);
  if (p === "sports") renderSports(state);
  if (p === "profile") renderProfile(state);
}

function setupEvents() {
  const loginForm = $("#loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      let state = ensureState();
      const name = safeText($("#loginName")?.value);
      if (!name) return;

      // Find existing user by name (case-insensitive)
      const existing = Object.values(state.users).find((u) => u.name?.toLowerCase() === name.toLowerCase());
      if (existing) {
        state.session.userId = existing.id;
      } else {
        const newId = uid("u");
        state.users[newId] = {
          id: newId,
          name,
          age: 50,
          bio: "",
          activities: ["walking"],
          level: 5,
          scoreBonus: 0,
        };
        state.friendships[newId] = {};
        state.session.userId = newId;
      }

      saveState(state);
      addToast("Logget ind.", "success");
      goPage("home");
    });
  }

  const seedDemoBtn = $("#seedDemoBtn");
  if (seedDemoBtn) {
    seedDemoBtn.addEventListener("click", () => {
      let state = ensureState();
      state = seedDemo(state);
      saveState(state);
      addToast("Demo-data indlæst.", "success");
      goPage("home");
    });
  }

  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      const state = ensureState();
      state.session.userId = null;
      saveState(state);
      selectedChatId = null;
      addToast("Logget ud.");
      goPage("login");
    });
  }

  const quickPlanBtn = $("#quickPlanBtn");
  if (quickPlanBtn) quickPlanBtn.addEventListener("click", () => goPage("sports"));

  const chatForm = $("#chatForm");
  if (chatForm) {
    chatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const state = ensureState();
      const me = currentUser(state);
      if (!me) return;
      sendMessage(state, me, $("#chatInput")?.value);
    });
  }

  const newGroupBtn = $("#newGroupBtn");
  if (newGroupBtn) {
    newGroupBtn.addEventListener("click", () => {
      const state = ensureState();
      const me = currentUser(state);
      if (!me) return;
      openGroupDialog(state, me);
    });
  }

  const groupCancelBtn = $("#groupCancelBtn");
  if (groupCancelBtn) groupCancelBtn.addEventListener("click", () => $("#groupDialog")?.close?.());

  const groupForm = $("#groupForm");
  if (groupForm) {
    groupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const state = ensureState();
      const me = currentUser(state);
      if (!me) return;
      createGroupChatFromDialog(state, me);
    });
  }

  const createEventForm = $("#createEventForm");
  if (createEventForm) {
    createEventForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const state = ensureState();
      const me = currentUser(state);
      if (!me) return;
      createEvent(state, me);
    });
  }

  const profileLevel = $("#profileLevel");
  if (profileLevel) {
    profileLevel.addEventListener("input", () => {
      const out = $("#levelOut");
      if (out) out.textContent = profileLevel.value;
    });
  }

  const profileForm = $("#profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const state = ensureState();
      const me = currentUser(state);
      if (!me) return;
      saveProfile(state, me);
    });
  }

  const resetDataBtn = $("#resetDataBtn");
  if (resetDataBtn) {
    resetDataBtn.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      addToast("Data nulstillet. Log ind igen.");
      goPage("login");
    });
  }
}

function boot() {
  const state = ensureState();
  setupEvents();
  renderCurrentPage(state);
}

document.addEventListener("DOMContentLoaded", boot);

