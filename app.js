/* وصلة · Wasla — app */
(function () {
  "use strict";
  const D = (function () {
    const conv = (v) => {
      if (typeof v === "string") return v.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 1632));
      if (Array.isArray(v)) return v.map(conv);
      if (v && typeof v === "object") { const o = {}; Object.keys(v).forEach((k) => { o[k] = conv(v[k]); }); return o; }
      return v;
    };
    return conv(window.WASLA_DATA);
  })();
  const BANDS = D.bands, FEELINGS = D.feelings, GROUPS = D.groups, CARDS = D.cards, ZONES = D.zones;
  const PLINES = D.parentLines, OPENERS = D.openers, CLOSERS = D.closers;

  /* ---------------- storage ---------------- */
  const K = {
    session: "wasla.session.v1",
    db: "wasla.db.v2",
    entries: "wasla:entries:v2",
    profile: "wasla:profile:v2",
  };
  const SEED_USERS = [
    { username: "father", password: "12345", role: "father", title: "بابا", emoji: "👨", name: "بابا" },
    { username: "mother", password: "12345", role: "mother", title: "ماما", emoji: "👩", name: "ماما" },
    { username: "child", password: "12345", role: "child", title: "الطفل", emoji: "🧒", name: "" },
  ];
  function lsGet(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function lsDel(key) { try { window.localStorage.removeItem(key); } catch (e) {} }

  function users() {
    const db = lsGet(K.db, null);
    if (db && Array.isArray(db.users) && db.users.length) return db.users;
    lsSet(K.db, { version: 2, users: SEED_USERS });
    return SEED_USERS;
  }
  function signIn(username, password) {
    const wanted = String(username || "").trim().toLowerCase();
    if (!wanted) return null;
    const found = users().find((u) => u.username.toLowerCase() === wanted && String(u.password) === String(password));
    if (!found) return null;
    try { window.localStorage.setItem(K.session, found.username); } catch (e) {}
    return found;
  }
  function sessionUser() {
    try {
      const name = window.localStorage.getItem(K.session);
      if (!name) return null;
      return users().find((u) => u.username === name) || null;
    } catch (e) { return null; }
  }
  function signOut() { lsDel(K.session); }

  /* ---------------- state ---------------- */
  const state = {
    account: null,
    profile: { name: "", band: "all" },
    entries: [],
    route: "/",
    band: "all",
    logFilter: "all",
    openCard: null,
    flow: null,
    sheet: false,
    lineIdx: 0,
    toast: null,
    loginError: "",
    loginUser: "",
    loginPass: "",
  };
  let recorder = null;
  let toastTimer = null;

  /* ---------------- utils ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toLatin = (str) => String(str).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 1632));
  const ar = (n) => toLatin(Number(n).toLocaleString("en-US"));
  const uid = () => "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function fmtWhen(iso) {
    const d = new Date(iso), now = new Date();
    const time = d.toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return "النهاردة " + time;
    const y = new Date(now.getTime() - 864e5);
    if (d.toDateString() === y.toDateString()) return "امبارح " + time;
    return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long" }) + " · " + time;
  }
  function plural(count, one, two, few, many) {
    if (count === 1) return one;
    if (count === 2) return two;
    if (count >= 3 && count <= 10) return few;
    return many;
  }
  const feelingNoun = (n) => plural(n, "إحساس واحد", "إحساسين", "إحساسات", "إحساس");
  const minuteNoun = (n) => (n >= 3 && n <= 10 ? "دقايق" : "دقيقة");
  const cardNoun = (n) => plural(n, "كارت واحد", "كارتین", "كروت", "كارت");
  const feelingById = (id) => FEELINGS.find((f) => f.id === id) || null;
  const cardById = (id) => CARDS.find((c) => c.id === id) || null;
  const bandLabel = (b) => (b === "all" ? "كل الأعمار" : (BANDS.find((x) => x.id === b) || {}).label || "كل الأعمار");
  const cardsFor = (b) => (b === "all" ? CARDS : CARDS.filter((c) => c.band === b || c.band === "all"));
  function dailyCard(band) {
    const pool = cardsFor(band);
    const day = Math.floor(Date.now() / 864e5);
    return pool[day % pool.length];
  }
  const isParent = () => state.account && (state.account.role === "father" || state.account.role === "mother");
  const childName = () => state.profile.name || "الطفل";
  function shared() { return state.entries.filter((e) => e.visibility === "shared"); }
  function mine() { return state.entries.slice().sort((a, b) => new Date(b.at) - new Date(a.at)); }
  function parentLine(feelingId, idx) {
    const list = PLINES[feelingId] || PLINES["mesh-aref"];
    return list[(idx || 0) % list.length];
  }
  function lastShared() {
    const list = shared().sort((a, b) => new Date(b.at) - new Date(a.at));
    return list.length ? list[0] : null;
  }

  /* ---------------- icons ---------------- */
  const I = {
    home: '<path d="M4 11.2 12 4.2l8 7"/><path d="M6.6 10.4V20h10.8v-9.6"/>',
    cards: '<rect x="4.2" y="4.2" width="6.6" height="6.6" rx="2"/><rect x="13.2" y="4.2" width="6.6" height="6.6" rx="2"/><rect x="4.2" y="13.2" width="6.6" height="6.6" rx="2"/><rect x="13.2" y="13.2" width="6.6" height="6.6" rx="2"/>',
    log: '<path d="M6.5 4h10A1.5 1.5 0 0 1 18 5.5V20H8a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M9.5 8.5h5M9.5 12h5"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="9.5" rx="2.4"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/>',
    parents: '<circle cx="8.6" cy="8.4" r="2.9"/><circle cx="16.6" cy="9.8" r="2.3"/><path d="M3.6 19.6c0-3.1 2.2-5.3 5-5.3s5 2.2 5 5.3"/><path d="M14.6 19.6c0-2.5 1.1-4.2 2.9-4.2s2.9 1.7 2.9 4.2"/>',
    recap: '<rect x="5" y="4.4" width="14" height="15.6" rx="2.6"/><path d="M9 4.6h6"/><path d="M8.6 10.6h6.8M8.6 14.2h4.4"/>',
    back: '<path d="M15 5.5 8.5 12 15 18.5"/>',
    caret: '<path d="M6 9.5 12 15.5 18 9.5"/>',
    arrow: '<path d="M14 6l-6 6 6 6"/>',
    gear: '<circle cx="12" cy="12" r="3.1"/><path d="M12 3.6v2.1M12 18.3v2.1M4.8 12H2.7M21.3 12h-2.1M6.9 6.9 5.4 5.4M18.6 18.6l-1.5-1.5M17.1 6.9l1.5-1.5M5.4 18.6l1.5-1.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    mic: '<rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/>',
    pencil: '<path d="M4.5 19.5h4L20 8a2.1 2.1 0 0 0-3-3L5.5 16.5z"/><path d="M15.5 6.5 18.5 9.5"/>',
    brush: '<path d="M4 20c2.5.5 4-1 4-3 0-1.2-1-2-2-2s-2 .8-2 2c0 1.4-.5 2.4-2 3z"/><path d="M8.5 15 18 5.5a2 2 0 0 1 3 3L11.5 18"/>',
    heart: '<path d="M12 20s-7.5-4.4-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3C19.5 15.6 12 20 12 20z"/>',
    check: '<path d="M5 12.5 9.5 17 19 6.5"/>',
    trash: '<path d="M4.5 7h15M9 7V5.2A1.2 1.2 0 0 1 10.2 4h3.6A1.2 1.2 0 0 1 15 5.2V7M6.5 7l.9 12.1A1.4 1.4 0 0 0 8.8 20.4h6.4a1.4 1.4 0 0 0 1.4-1.3L17.5 7"/>',
    child: '<circle cx="12" cy="8.6" r="3.3"/><path d="M5.6 20c0-3.6 2.9-5.8 6.4-5.8s6.4 2.2 6.4 5.8"/>',
    people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.4 2.7-5.6 6-5.6s6 2.2 6 5.6"/><path d="M16.5 8.2a3 3 0 0 1 0 5.6"/><path d="M17.5 20c0-2.4-.6-4-1.8-5"/>',
  };
  /* ---------------- feeling faces (SVG) ---------------- */
  const FACE_PARTS = {
    farhan: { eyes: '<circle cx="18" cy="18" r="2.1" fill="currentColor"/><circle cx="30" cy="18" r="2.1" fill="currentColor"/>', mouth: 'M14.5 26.5q9.5 9 19 0' },
    mertah: { eyes: '<path d="M14.5 18q3.5-3.4 7 0"/><path d="M26.5 18q3.5-3.4 7 0"/>', mouth: 'M17.5 27.5q6.5 5 13 0' },
    fakhour: { eyes: '<circle cx="18" cy="18" r="2.1" fill="currentColor"/><circle cx="30" cy="18" r="2.1" fill="currentColor"/>', mouth: 'M16.5 27.5q7.5 6.5 15 0', extra: '<path d="M37 10.5l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="currentColor" stroke="none"/>' },
    motahammes: { eyes: '<circle cx="18" cy="17.5" r="2.7" fill="currentColor"/><circle cx="30" cy="17.5" r="2.7" fill="currentColor"/>', mouth: '<ellipse cx="24" cy="29.5" rx="6.2" ry="5.2" fill="currentColor" stroke="none" opacity=".9"/>' },
    mahboub: { eyes: '<path d="M18 20.5s-3.4-2-3.4-4a1.9 1.9 0 0 1 3.4-1.1A1.9 1.9 0 0 1 21.4 16.5c0 2-3.4 4-3.4 4z" fill="currentColor" stroke="none"/><path d="M30 20.5s-3.4-2-3.4-4a1.9 1.9 0 0 1 3.4-1.1A1.9 1.9 0 0 1 33.4 16.5c0 2-3.4 4-3.4 4z" fill="currentColor" stroke="none"/>', mouth: 'M17 26.5q7 7 14 0' },
    zaalan: { eyes: '<circle cx="18" cy="19" r="2" fill="currentColor"/><circle cx="30" cy="19" r="2" fill="currentColor"/>', mouth: 'M16.5 32q7.5-7 15 0', extra: '<path d="M13.8 15.6 21 13.8M34.2 15.6 27 13.8"/><path d="M15.5 25.5q1.4 2.6 0 4.2" stroke-width="1.6"/>' },
    motdayeq: { eyes: '<path d="M14.8 19.5h6.4M26.8 19.5h6.4"/>', mouth: 'M18 30.5h12', extra: '<path d="M14.6 14.8 21 16.6M33.4 14.8 27 16.6"/>' },
    ghadban: { eyes: '<circle cx="18" cy="19.5" r="2" fill="currentColor"/><circle cx="30" cy="19.5" r="2" fill="currentColor"/>', mouth: 'M17 32.5q7-7 14 0', extra: '<path d="M14 13.4 21.4 17M34 13.4 26.6 17" stroke-width="2.4"/>' },
    khayef: { eyes: '<circle cx="18" cy="18" r="2.6" fill="currentColor"/><circle cx="30" cy="18" r="2.6" fill="currentColor"/>', mouth: '<ellipse cx="24" cy="30" rx="3.2" ry="4" fill="currentColor" stroke="none" opacity=".85"/>', extra: '<path d="M14 13.6 20.6 15.8M34 13.6 27.4 15.8"/>' },
    mohrag: { eyes: '<circle cx="18" cy="19" r="2" fill="currentColor"/><circle cx="30" cy="19" r="2" fill="currentColor"/>', mouth: 'M20.5 29.5q3.5 2.6 7 0', extra: '<ellipse cx="13.6" cy="24.5" rx="3.1" ry="2" fill="currentColor" stroke="none" opacity=".35"/><ellipse cx="34.4" cy="24.5" rx="3.1" ry="2" fill="currentColor" stroke="none" opacity=".35"/>' },
    "mesh-aref": { eyes: '<circle cx="18" cy="18.5" r="2" fill="currentColor"/><circle cx="30" cy="18.5" r="2" fill="currentColor"/>', mouth: 'M16.5 29q3.8-3.4 7.5 0t7.5 0', extra: '<path d="M14.4 14.6 21 13.4" stroke-width="1.8"/>' }
  };
  function face(id, size) {
    const f = feelingById(id) || { accent: "#1f6f6b", tint: "#e2f1ee" };
    const parts = FACE_PARTS[id] || FACE_PARTS["mesh-aref"];
    const s = size || 32;
    return '<svg viewBox="0 0 48 48" width="' + s + '" height="' + s + '" aria-hidden="true" style="color:' + f.accent + ';flex:0 0 auto">' +
      '<circle cx="24" cy="24" r="21" fill="' + f.tint + '"/>' +
      '<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
      parts.eyes + (parts.mouth.charAt(0) === "<" ? parts.mouth : '<path d="' + parts.mouth + '"/>') + (parts.extra || "") + "</g></svg>";
  }
  const PERSON = {
    father: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.8 3.1-6 7-6s7 2.2 7 6"/></svg>',
    mother: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.8 3.1-6 7-6s7 2.2 7 6"/><path d="M9.2 6.2a3.4 3.4 0 0 1 5.6 0"/></svg>',
    child: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="9" r="3.2"/><path d="M6 20c0-3.4 2.7-5.4 6-5.4s6 2 6 5.4"/></svg>'
  };

  const svg = (name, cls) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="' + (cls || "") + '" aria-hidden="true">' + (I[name] || "") + "</svg>";
  const MARK = '<svg viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" rx="24" fill="#123a5e"/><g fill="#fdf6ec"><circle cx="26" cy="35" r="10"/><path d="M9 84c0-12.2 7.6-20 17-20s17 7.8 17 20z"/><circle cx="70" cy="35" r="10"/><path d="M53 84c0-12.2 7.6-20 17-20s17 7.8 17 20z"/></g><g fill="#ef6b52"><circle cx="48" cy="49" r="9"/><path d="M33 84c0-9.4 6.7-15.5 15-15.5S63 74.6 63 84z"/></g></svg>';
  const brand = (small) => '<div class="brand"><span class="brand-mark">' + MARK + '</span><span><span class="brand-name">وصلة<span class="brand-en">Wasla</span></span>' + (small ? "" : '<span class="brand-tag">لأن كل لحظة تفرق</span>') + "</span></div>";

  /* ---------------- router ---------------- */
  const ROUTES = ["/", "/cards", "/log", "/private", "/parents", "/recap", "/capture", "/talk"];
  function navigate(route) {
    const next = "#" + route;
    if (window.location.hash === next) { render(); }
    else window.location.hash = route;
  }
  function currentRoute() {
    const raw = decodeURIComponent((window.location.hash || "").replace(/^#/, "")) || "/";
    return ROUTES.indexOf(raw) >= 0 ? raw : "/";
  }
  window.addEventListener("hashchange", function () {
    state.route = currentRoute();
    if (state.route !== "/capture") state.flow = null;
    if (state.route !== "/talk") { stopTalkTimer(); } else { state.talk = null; stopTalkTimer(); }
    if (state.route === "/capture" && !state.flow) { window.location.replace("#/"); return; }
    render();
    window.scrollTo(0, 0);
  });

  /* ---------------- chrome ---------------- */
  function topbar() {
    const acc = state.account;
    const role = acc.role === "child" ? "role-child" : "role-parent";
    return '<header class="topbar">' + brand(true) +
      '<div style="display:flex;align-items:center;gap:8px">' +
      '<span class="who ' + role + '"><span class="dot">' + PERSON[acc.role] + "</span>" + esc(acc.title) + "</span>" +
      '<button class="icon-btn" data-act="settings" aria-label="الإعدادات">' + svg("gear") + "</button>" +
      "</div></header>";
  }
  function tabbar() {
    const tabs = isParent()
      ? [["/", "الرئيسية", "home"], ["/cards", "الكروت", "cards"], ["/log", "الدفتر", "log"], ["/parents", "للأهل", "parents"], ["/recap", "الملخص", "recap"]]
      : [["/", "الرئيسية", "home"], ["/cards", "الكروت", "cards"], ["/log", "الدفتر", "log"], ["/private", "مساحتي", "lock"], ["/parents", "للأهل", "parents"]];
    return '<nav class="tabbar" aria-label="شاشات التطبيق"><div class="inner">' + tabs.map(function (t) {
      const on = state.route === t[0] || (t[0] === "/cards" && state.openCard);
      return '<a class="navtab' + (on ? " is-on" : "") + '" href="#' + t[0] + '">' + svg(t[2]) + "<span>" + t[1] + "</span></a>";
    }).join("") + "</div></nav>";
  }

  /* ---------------- login ---------------- */
  function loginScreen() {
    return '<div class="screen login">' +
      '<div style="display:flex;justify-content:center;padding:6px 0 2px">' + brand(false) + "</div>" +
      '<div class="login-hero"><img src="assets/XENPH2H3.jpg" alt="أم وابنتها بتلعبوا بكروت المشاعر على سجادة في البيت" />' +
      '<div class="cap">كروت صغيرة تفتح كلام كبير</div></div>' +
      '<h1 class="h1" style="margin-top:18px">أهلاً بيك في وصلة</h1>' +
      '<p class="lead">اختار حسابك وادخل بضغطة. كل حاجة بتتحفظ على الجهاز، ومفيش حاجة بتطلع منه.</p>' +
      '<div class="accounts">' + SEED_USERS.map(function (u) {
        return '<button class="account" data-role="' + u.role + '" data-act="login-as" data-user="' + u.username + '">' +
          '<span class="av">' + PERSON[u.role] + "</span><b>" + u.title + "</b><span>" + (u.role === "child" ? "حساب الطفل" : u.role === "mother" ? "حساب الأم" : "حساب الأب") + "</span></button>";
      }).join("") + "</div>" +
      '<div class="divider">أو اكتب اسم المستخدم</div>' +
      '<div class="panel" style="display:flex;flex-direction:column;gap:13px">' +
      '<label class="field">اسم المستخدم<input id="lg-user" value="' + esc(state.loginUser) + '" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="father / mother / child" dir="ltr" /></label>' +
      '<label class="field">كلمة السر<input id="lg-pass" type="password" value="' + esc(state.loginPass) + '" autocomplete="current-password" inputmode="numeric" placeholder="•••••" dir="ltr" /></label>' +
      (state.loginError ? '<p class="err" role="alert">' + esc(state.loginError) + "</p>" : "") +
      '<button class="btn btn-coral btn-wide" data-act="login">دخول</button>' +
      '<p class="small">حسابات التجربة: <bdi dir="ltr">father</bdi> · <bdi dir="ltr">mother</bdi> · <bdi dir="ltr">child</bdi> — كلمة السر <bdi dir="ltr">12345</bdi></p>' +
      "</div>" +
      '<p class="small" style="margin-top:14px;text-align:center">وصلة مش بتستخدم إنترنت ومش بتبعت أي بيانات. الحساب والدفتر محفوظين على الجهاز بس.</p>' +
      "</div>";
  }

  /* ---------------- home ---------------- */
  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return "صباح الخير";
    if (h < 17) return "نهارك سعيد";
    return "مساء الخير";
  }
  function homeScreen() {
    return isParent() ? parentHome() : childHome();
  }
  function childHome() {
    const week = state.entries.filter(function (e) {
      return new Date(e.at).getTime() > Date.now() - 7 * 864e5 && e.who === "child";
    });
    const priv = state.entries.filter((e) => e.visibility === "private").length;
    const card = dailyCard(state.profile.band);
    const quick = ["farhan", "mertah", "zaalan", "motdayeq", "ghadban", "mesh-aref"];
    return '<div class="screen">' +
      '<div class="page-head"><p class="eyebrow">' + greeting() + "</p>" +
      '<h1 class="h1">إزيك' + (state.profile.name ? " يا " + esc(state.profile.name) : "") + "</h1>" +
      '<p class="lead">إحساسك دلوقتي إيه؟ اختار، والباقي سهل.</p></div>' +
      '<div class="panel"><div class="feel-quick">' + quick.map(function (id) {
        const f = feelingById(id);
        return '<button class="feel" data-act="quick-feel" data-id="' + f.id + '" style="--feel-accent:' + f.accent + ";--feel-tint:" + f.tint + '">' +
          '<span class="e">' + face(f.id, 36) + '</span><span class="l">' + f.label + "</span></button>";
      }).join("") + "</div>" +
      '<button class="linkbtn" style="margin-top:10px" data-act="quick-feel" data-id="">مش لاقي الكلمة؟ شوف كل الإحساسات ' + svg("arrow", "") + "</button></div>" +
      '<div class="hero-card" style="margin-top:16px">' +
      '<span class="chip">كارت النهاردة</span>' +
      "<h2>" + esc(card.title) + "</h2>" +
      "<p>" + esc(card.goal) + "</p>" +
      '<button class="btn" data-act="open-card" data-id="' + card.id + '">افتح الكارت · ' + ar(card.minutes) + " " + minuteNoun(card.minutes) + "</button>" +
      "</div>" +
      '<div class="stats"><div class="stat"><b>' + ar(week.length) + "</b><span>" + feelingNoun(week.length) + " الأسبوع ده</span></div>" +
      '<div class="stat"><b>' + ar(priv) + "</b><span>إحساس خاص بيك لوحدك</span></div></div>" +
      '<button class="tile" data-act="go" data-route="/private"><span class="ic">' + svg("lock") + "</span><span><b>مساحة ليك لوحدك</b><span>اكتب أو ارسم براحتك. مفيش حاجة هنا بتوصل لماما وبابا.</span></span>" + svg("arrow", "arrow") + "</button>" +
      '<button class="tile" data-act="go" data-route="/talk"><span class="ic">' + svg("people") + "</span><span><b>موعد الكلام</b><span>10 دقايق مع ماما أو بابا. انت تحكي، وهما يسمعوا.</span></span>" + svg("arrow", "arrow") + "</button>" +
      '<button class="tile" data-act="go" data-route="/cards"><span class="ic">' + svg("cards") + "</span><span><b>الكروت الـ" + ar(CARDS.length) + "</b><span>نشاط صغير تعمله مع أهلك، وبعده تسجل إحساسك.</span></span>" + svg("arrow", "arrow") + "</button>" +
      "</div>";
  }
  function parentHome() {
    const last = lastShared();
    const f = last ? feelingById(last.feeling) : null;
    const childEntries = shared().filter((e) => e.who === "child");
    const week = childEntries.filter((e) => new Date(e.at).getTime() > Date.now() - 7 * 864e5);
    return '<div class="screen">' +
      '<div class="page-head"><p class="eyebrow">' + greeting() + "</p>" +
      '<h1 class="h1">إزيك يا ' + esc(state.account.name) + "</h1>" +
      '<p class="lead">آخر إحساس وصلك من ' + esc(childName()) + "، وإيه اللي تقوله.</p></div>" +
      (last
        ? '<div class="panel"><div class="entry-top"><span class="entry-feel">' + face(f.id, 30) + " " + f.label + "</span>" +
          '<span class="entry-when">' + fmtWhen(last.at) + "</span></div>" +
          (last.note ? '<p class="entry-note">«' + esc(last.note) + "»</p>" : '<p class="entry-note" style="color:var(--ink-3)">سجّل الإحساس من غير كلام.</p>') +
          (last.cardId ? '<p class="entry-card">من كارت: ' + esc((cardById(last.cardId) || {}).title || "") + "</p>" : "") +
          "</div>"
        : '<div class="empty panel"><span class="em">' + svg("people") + '</span><b>لسه مفيش إحساسات مشاركة</b><p>لما ' + esc(childName()) + " يسجّل إحساس ويختار يشاركه، هيظهر هنا.</p></div>") +
      '<div class="say" style="margin-top:14px"><p class="k">جملة تقولها</p><p>' + esc(parentLine(last ? last.feeling : "mesh-aref", state.lineIdx)) + "</p>" +
      '<button class="btn" data-act="another-line">جملة تانية</button></div>' +
      '<div class="stats"><div class="stat"><b>' + ar(week.length) + "</b><span>إحساس وصلك الأسبوع ده</span></div>" +
      '<div class="stat"><b>' + ar(childEntries.length) + "</b><span>إحساس في الدفتر المشترك</span></div></div>" +
      '<button class="tile" data-act="go" data-route="/talk"><span class="ic">' + svg("people") + "</span><span><b>موعد الكلام</b><span>10 دقايق مرة في الأسبوع: الطفل يحكي، وانت تسمع.</span></span>" + svg("arrow", "arrow") + "</button>" +
      '<button class="tile" data-act="go" data-route="/parents"><span class="ic">' + svg("heart") + "</span><span><b>إزاي ترد</b><span>جمل بتفتح الكلام وجمل بتقفله، و3 خطوات تسمع بيها.</span></span>" + svg("arrow", "arrow") + "</button>" +
      '<button class="tile" data-act="go" data-route="/recap"><span class="ic">' + svg("recap") + "</span><span><b>الملخص</b><span>آخر 7 أيام: الإحساس الغالب والكروت اللي اتعملت.</span></span>" + svg("arrow", "arrow") + "</button>" +
      '<button class="tile" data-act="go" data-route="/cards"><span class="ic">' + svg("cards") + "</span><span><b>اعملوا كارت سوا</b><span>" + ar(CARDS.length) + " نشاط من ٥ لـ ١٢ دقيقة.</span></span>" + svg("arrow", "arrow") + "</button>" +
      "</div>";
  }

  /* ---------------- cards ---------------- */
  function cardsScreen() {
    const list = cardsFor(state.band);
    return '<div class="screen">' +
      '<div class="page-head"><h1 class="h1">الكروت</h1><p class="lead">' + ar(CARDS.length) + ' كارت. كل كارت نشاط صغير تعملوه سوا، وفي الآخر كل واحد يسجّل إحساسه.</p></div>' +
      '<div class="filters">' + [["all", "كل الأعمار"]].concat(BANDS.map((b) => [b.id, b.label])).map(function (row) {
        return '<button class="filter' + (state.band === row[0] ? " is-on" : "") + '" data-act="band" data-id="' + row[0] + '">' + row[1] + "</button>";
      }).join("") + "</div>" +
      '<div style="margin-top:12px">' + list.map(cardRow).join("") + "</div></div>";
  }
  function cardRow(card) {
    const open = state.openCard === card.id;
    const last = state.entries.filter((e) => e.cardId === card.id && (isParent() ? true : e.who === "child")).sort((a, b) => new Date(b.at) - new Date(a.at))[0];
    const lf = last ? feelingById(last.feeling) : null;
    return '<article class="act' + (open ? " is-open" : "") + '" data-band="' + card.band + '">' +
      '<button class="act-head" data-act="toggle-card" data-id="' + card.id + '" aria-expanded="' + open + '">' +
      '<span class="act-ico">' + svg(open ? "log" : "cards") + "</span>" +
      '<span style="flex:1"><span class="act-title">' + esc(card.title) + "</span>" +
      '<span class="act-meta"><span class="chip">' + bandLabel(card.band) + "</span><span>" + ar(card.minutes) + " " + minuteNoun(card.minutes) + "</span></span></span>" +
      svg("caret", "act-caret") + "</button>" +
      (open ? '<div class="act-body">' +
        '<p class="act-goal">' + esc(card.goal) + "</p>" +
        '<ol class="steps">' + card.steps.map((s) => "<li><span>" + esc(s) + "</span></li>").join("") + "</ol>" +
        '<div class="qbox"><span class="k">اسأل في الآخر</span><p>' + esc(card.question) + "</p></div>" +
        '<div class="tipbox"><span class="k">للأهل</span><p>' + esc(card.tip) + "</p></div>" +
        (last ? '<p class="act-last">آخر مرة: ' + (lf ? face(lf.id, 20) + " " + lf.label : "") + " · " + fmtWhen(last.at) + "</p>" : "") +
        '<div class="act-actions"><button class="btn btn-coral" data-act="card-save" data-id="' + card.id + '">سجّل الإحساس</button>' +
        '<span class="chip chip-teal" style="align-self:center">' + esc(card.needs) + "</span></div>" +
        "</div>" : "") + "</article>";
  }

  /* ---------------- capture flow ---------------- */
  function openFlow(opts) {
    const o = opts || {};
    state.flow = {
      from: state.route === "/capture" ? "/" : state.route,
      cardId: o.cardId || null,
      step: o.feeling ? 2 : 1,
      feeling: o.feeling || "",
      zone: "",
      note: "",
      drawing: null,
      voice: null,
      tab: "write",
      visibility: o.lockPrivate ? "private" : "shared",
      lockPrivate: Boolean(o.lockPrivate),
      color: "#e8664a",
      size: 7,
      strokes: [],
      saved: null,
    };
    navigate("/capture");
  }
  function closeFlow() {
    stopRecorder();
    const back = (state.flow && state.flow.from) || "/";
    state.flow = null;
    navigate(back);
  }
  function flowDots(step) {
    const total = state.flow.lockPrivate ? 3 : 4;
    const shown = Math.min(step, total);
    return '<div class="prog"><span class="prog-label">خطوة ' + ar(shown) + " من " + ar(total) + '</span>' +
      '<span class="prog-track"><i style="width:' + Math.round(shown / total * 100) + '%"></i></span></div>';
  }
  function flowScreen() {
    const f = state.flow;
    if (!f) return "";
    let body = "", foot = "";
    if (f.step === 1) {
      body = '<p class="flow-q">إحساسك إيه دلوقتي؟</p><p class="flow-sub">اختار أقرب كلمة. لو مش لاقي، فيه «مش عارف» في الآخر.</p>' +
        GROUPS.map(function (g) {
          return '<div class="feel-group"><p>' + g.label + '</p><div class="feel-grid">' +
            FEELINGS.filter((x) => x.group === g.id).map(function (x) {
              return '<button class="feel' + (f.feeling === x.id ? " is-on" : "") + '" data-act="pick-feel" data-id="' + x.id + '" style="--feel-accent:' + x.accent + ";--feel-tint:" + x.tint + '">' +
                '<span class="e">' + face(x.id, 36) + '</span><span class="l">' + x.label + "</span></button>";
            }).join("") + "</div></div>";
        }).join("");
      foot = '<button class="btn btn-wide" data-act="flow-next" ' + (f.feeling ? "" : "disabled") + ">التالي</button>";
    } else if (f.step === 2) {
      body = '<p class="flow-q">فين حاسسها في جسمك؟</p><p class="flow-sub">دوس على المكان الأقرب. مش لازم تكون دقيق، والأحسن تختار مكان واحد.</p>' +
        '<div class="body-wrap"><div>' + bodyMap(f.zone) + "</div>" +
        '<div class="zone-list">' + ZONES.map(function (z) {
          return '<button class="zone' + (f.zone === z.id ? " is-on" : "") + '" data-act="pick-zone" data-id="' + z.id + '">' + z.label + "</button>";
        }).join("") + "</div></div>";
      foot = '<button class="btn btn-ghost" data-act="flow-back">رجوع</button><button class="btn" style="flex:1" data-act="flow-next">' + (f.zone ? "التالي" : "مش مهم، التالي") + "</button>";
    } else if (f.step === 3) {
      body = '<p class="flow-q">تحب تقولها إزاي؟</p><p class="flow-sub">اكتب، أو ارسم، أو سجّل صوتك 10 ثواني. أي حاجة تحبها، وممكن تسيبها فاضية.</p>' +
        '<div class="tabs">' + [["write", "اكتب", "pencil"], ["draw", "ارسم", "brush"], ["voice", "صوت", "mic"]].map(function (t) {
          return '<button class="tab' + (f.tab === t[0] ? " is-on" : "") + '" data-act="flow-tab" data-id="' + t[0] + '">' + svg(t[2]) + t[1] + "</button>";
        }).join("") + "</div>" +
        '<div id="flow-pane">' + flowPane(f) + "</div>";
      foot = '<button class="btn btn-ghost" data-act="flow-back">رجوع</button><button class="btn" style="flex:1" data-act="flow-next">' + (f.lockPrivate ? "احفظ في مساحتي" : "التالي") + "</button>";
    } else if (f.step === 4) {
      const fl = feelingById(f.feeling);
      body = '<p class="flow-q">مين يشوف ده؟</p><p class="flow-sub">إحساسك ملكك. اختار براحتك، وممكن تغيّر رأيك في أي وقت.</p>' +
        '<div class="privacy">' +
        '<button class="privacy-opt' + (f.visibility === "shared" ? " is-on" : "") + '" data-act="pick-vis" data-id="shared" data-v="shared">' +
        '<span class="ic">' + svg("people") + "</span><span><b>أشاركه مع ماما وبابا</b><span>هيظهر في الدفتر المشترك، ويقدر أهلك يقرأوه.</span></span></button>" +
        '<button class="privacy-opt' + (f.visibility === "private" ? " is-on" : "") + '" data-act="pick-vis" data-id="private" data-v="private">' +
        '<span class="ic">' + svg("lock") + "</span><span><b>ده ليا أنا</b><span>هيفضل بينك وبين نفسك. مش هيظهر لماما وبابا خالص.</span></span></button>" +
        "</div>" +
        '<div class="panel-flat" style="margin-top:14px"><p class="small">هتسجّل: ' + (fl ? face(fl.id, 20) + " " + fl.label : "") +
        (f.zone ? " · " + (ZONES.find((z) => z.id === f.zone) || {}).label : "") +
        (f.note.trim() ? " · كلام" : "") + (f.drawing ? " · رسمة" : "") + (f.voice ? " · صوت" : "") + "</p></div>";
      foot = '<button class="btn btn-ghost" data-act="flow-back">رجوع</button><button class="btn btn-coral" style="flex:1" data-act="flow-save">احفظ</button>';
    } else {
      const e = f.saved || {};
      const fl = feelingById(e.feeling) || { id: "mesh-aref", label: "" };
      body = '<div class="done"><span class="big">' + face(e.feeling, 84) + "</span>" +
        "<h2>اتسجل إحساسك</h2>" +
        (e.visibility === "shared" && e.who === "child"
          ? '<div class="say-out"><span class="k">قولها بصوتك لماما أو بابا</span><p>«' + esc(sayOutSentence(e)) + '»</p></div>'
          : "") +
        '<p class="lead" style="max-width:330px">' + (e.visibility === "private"
          ? "ده فضل بينك وبين نفسك. محدش هيشوفه، ولا أهلك."
          : "أهلك هيشوفوه في الدفتر. ولو حبيت تحتفظ بحاجة لنفسك، استعمل «مساحتي».") + "</p></div>";
      foot = '<button class="btn btn-ghost" data-act="flow-again">سجّل تاني</button><button class="btn" style="flex:1" data-act="flow-done">تمام</button>';
    }
    return '<div class="flow">' +
      '<div class="flow-top"><button class="icon-btn" data-act="flow-close" aria-label="إغلاق">' + svg("close") + "</button>" +
      '<span class="spacer"></span>' + (f.step < 5 ? flowDots(f.step) : "") + "</div>" +
      '<div class="flow-body">' + body + "</div>" +
      '<div class="flow-foot"><div class="inner">' + foot + "</div></div></div>";
  }
  function bodyMap(zone) {
    const on = (z) => (zone === z ? " is-on" : "");
    return '<svg class="body-map" viewBox="0 0 200 300" role="img" aria-label="جسم بسيط، دوس على المكان اللي حاسس فيه بالإحساس">' +
      '<g class="z' + on("head") + '" data-act="pick-zone" data-id="head">' +
      '<circle cx="100" cy="44" r="28"/>' +
      '<g class="face" pointer-events="none"><circle cx="90" cy="40" r="2.4"/><circle cx="110" cy="40" r="2.4"/><path d="M92 52q8 7 16 0"/></g>' +
      "</g>" +
      '<g class="z' + on("throat") + '" data-act="pick-zone" data-id="throat"><rect x="88" y="70" width="24" height="16" rx="8"/></g>' +
      '<g class="z' + on("hands") + '" data-act="pick-zone" data-id="hands">' +
      '<rect x="30" y="92" width="23" height="96" rx="11.5" transform="rotate(7 41.5 92)"/>' +
      '<rect x="147" y="92" width="23" height="96" rx="11.5" transform="rotate(-7 158.5 92)"/>' +
      "</g>" +
      '<g class="z' + on("chest") + '" data-act="pick-zone" data-id="chest">' +
      '<path d="M100 82c-26 0-40 14-40 32v22h80V114c0-18-14-32-40-32z"/>' +
      "</g>" +
      '<g class="z' + on("belly") + '" data-act="pick-zone" data-id="belly">' +
      '<path d="M60 136h80v46c0 12-9 20-20 20H80c-11 0-20-8-20-20z"/>' +
      "</g>" +
      '<g class="z' + on("legs") + '" data-act="pick-zone" data-id="legs">' +
      '<rect x="71" y="196" width="26" height="92" rx="13"/><rect x="103" y="196" width="26" height="92" rx="13"/>' +
      "</g></svg>";
  }
  function flowPane(f) {
    if (f.tab === "write") {
      return '<label class="field" style="gap:8px"><span>اكتب اللي حصل، أو اللي جواك</span>' +
        '<textarea class="note-input" id="flow-note" placeholder="مثال: النهاردة حصل حاجة في المدرسة…">' + esc(f.note) + "</textarea></label>" +
        '<p class="small" style="margin-top:8px">مش لازم تكتب حلو. اكتب زي ما انت بتحكي.</p>';
    }
    if (f.tab === "draw") {
      return '<div class="pad" id="pad"><canvas id="pad-canvas" width="640" height="640" aria-label="مساحة رسم"></canvas>' +
        (f.strokes.length ? "" : '<span class="hint">ارسم بإيدك</span>') + "</div>" +
        '<div class="tools">' + ["#e8664a", "#e0a12c", "#2f9e8f", "#2b6cb0", "#7b74b6", "#22262b"].map(function (c) {
          return '<button class="swatch' + (f.color === c ? " is-on" : "") + '" data-act="pad-color" data-id="' + c + '" style="background:' + c + '" aria-label="لون"></button>';
        }).join("") +
        [4, 9, 18].map(function (s) {
          return '<button class="size-btn' + (f.size === s ? " is-on" : "") + '" data-act="pad-size" data-id="' + s + '" aria-label="حجم القلم"><i style="width:' + Math.max(6, s) + "px;height:" + Math.max(6, s) + 'px"></i></button>';
        }).join("") +
        '<span style="flex:1"></span>' +
        '<button class="btn btn-sm btn-soft" data-act="pad-undo">تراجع</button>' +
        '<button class="btn btn-sm btn-soft" data-act="pad-clear">مسح</button></div>';
    }
    return '<div class="rec">' +
      (f.voice
        ? '<audio controls src="' + f.voice + '"></audio><p class="rec-hint">تسجيلك محفوظ. تقدر تسجّل تاني لو حبيت.</p>'
        : '<button class="rec-btn' + (recorder && recorder.recording ? " is-rec" : "") + '" data-act="' + (recorder && recorder.recording ? "rec-stop" : "rec-start") + '" aria-label="تسجيل صوت">' + svg(recorder && recorder.recording ? "check" : "mic") + "</button>" +
          '<p class="rec-time">' + (recorder && recorder.recording ? (ar(recorder.left) + " ثانية") : "10 ثواني") + "</p>" +
          '<p class="rec-hint">دوس وسجّل 10 ثواني. الصوت بيفضل على جهازك بس.</p>') +
      "</div>";
  }

  /* ---------------- journal / private ---------------- */
  function entryRow(e, canDelete) {
    const f = feelingById(e.feeling) || { id: e.feeling, label: e.feeling || "" };
    const zone = ZONES.find((z) => z.id === e.zone);
    const card = e.cardId ? cardById(e.cardId) : null;
    return '<article class="entry" data-entry="' + e.id + '">' +
      '<div class="entry-top"><span class="entry-feel">' + face(e.feeling, 28) + " " + f.label + "</span>" +
      (e.visibility === "private" ? '<span class="chip chip-lock">' + svg("lock", "") + " خاص بيك</span>" : "") +
      (e.who === "parent" ? '<span class="chip chip-teal">من الأهل</span>' : "") +
      '<span class="entry-when">' + fmtWhen(e.at) + "</span></div>" +
      (card ? '<p class="entry-card">كارت: ' + esc(card.title) + "</p>" : "") +
      (zone ? '<p class="entry-card">حاسسها في: ' + esc(zone.label) + "</p>" : "") +
      (e.note ? '<p class="entry-note">' + esc(e.note) + "</p>" : "") +
      ((e.drawing || e.voice) ? '<div class="entry-media">' +
        (e.drawing ? '<img src="' + e.drawing + '" alt="رسمة الإحساس" />' : "") +
        (e.voice ? '<audio controls src="' + e.voice + '"></audio>' : "") + "</div>" : "") +
      (canDelete ? '<div class="entry-foot"><button class="entry-del" data-act="del-entry" data-id="' + e.id + '">امسح</button></div>' : "") +
      "</article>";
  }
  function logScreen() {
    const all = mine();
    const list = state.logFilter === "all" ? all : all.filter((e) => e.visibility === state.logFilter);
    return '<div class="screen">' +
      '<div class="page-head"><h1 class="h1">الدفتر</h1><p class="lead">كل إحساس سجلته، بالترتيب. اللي مكتوب عليه «خاص بيك» محدش شافه غيرك.</p></div>' +
      '<div class="filters">' + [["all", "الكل"], ["shared", "مشاركة"], ["private", "خاصة"]].map(function (r) {
        return '<button class="filter' + (state.logFilter === r[0] ? " is-on" : "") + '" data-act="log-filter" data-id="' + r[0] + '">' + r[1] + "</button>";
      }).join("") + "</div>" +
      (list.length ? '<div style="margin-top:12px">' + list.map((e) => entryRow(e, !isParent() && e.who === "child")).join("") + "</div>"
        : '<div class="empty panel" style="margin-top:14px"><span class="em">' + svg("log") + '</span><b>لسه مفيش إحساسات هنا</b><p>افتح كارت، أو دوس «إحساسي دلوقتي» في الرئيسية.</p>' +
          '<button class="btn btn-coral" style="margin-top:14px" data-act="quick-feel" data-id="">سجّل إحساسك</button></div>') +
      "</div>";
  }
  function privateScreen() {
    const list = mine().filter((e) => e.visibility === "private");
    return '<div class="screen">' +
      '<div class="page-head"><h1 class="h1">مساحتي</h1><p class="lead">المساحة دي بينك وبين نفسك. اللي بتحفظه هنا مش بيوصل لماما وبابا، ولا بيظهر في الدفتر المشترك.</p></div>' +
      '<div class="panel tint-gold"><b style="display:block;font-size:16px;color:var(--navy)">' + svg("lock", "") + " محدش هيشوفها</b>" +
      '<p class="lead" style="margin-top:4px">لو عايز تفضفض من غير ما حد يقرأ، اكتب هنا أو ارسم. ده حقك.</p>' +
      '<button class="btn btn-coral" style="margin-top:12px" data-act="private-new">احفظ إحساس جديد</button></div>' +
      (list.length ? '<div style="margin-top:14px">' + list.map((e) => entryRow(e, true)).join("") + "</div>"
        : '<div class="empty" style="margin-top:20px"><span class="em">' + svg("lock") + '</span><b>فاضية لسه</b><p>أول إحساس تحفظه هنا هيبقى بينك وبين نفسك.</p></div>') +
      "</div>";
  }

  /* ---------------- parents ---------------- */
  function parentsScreen() {
    const last = lastShared();
    const fl = last ? feelingById(last.feeling) : null;
    const tip = parentLine(last ? last.feeling : "mesh-aref", state.lineIdx);
    return '<div class="screen">' +
      '<div class="page-head"><h1 class="h1">للأهل</h1><p class="lead">الطفل بيقول أكتر لما يحس إنك بتسمع من غير ما تحكم. الصفحة دي فيها جمل جاهزة تقولها.</p></div>' +
      '<div class="say"><p class="k">جملة تقولها' + (fl ? " لما يكون " + fl.label : "") + "</p><p>" + esc(tip) + "</p>" +
      '<button class="btn" data-act="another-line">جملة تانية</button></div>' +
      '<div class="panel" style="margin-top:14px"><h2 class="h3">جمل بتفتح الكلام</h2><ul class="list-arrow yes">' +
      OPENERS.map((s) => '<li><span class="m">✓</span><span>' + esc(s) + "</span></li>").join("") + "</ul></div>" +
      '<div class="panel"><h2 class="h3">جمل بتقفل الكلام</h2><p class="small" style="margin-bottom:4px">دي اللي بتخلي الطفل يقول «تمام» ويسكت.</p><ul class="list-arrow no">' +
      CLOSERS.map((s) => '<li><span class="m">✕</span><span>' + esc(s) + "</span></li>").join("") + "</ul></div>" +
      '<div class="panel"><h2 class="h3">٣ خطوات ترد بيها</h2><ol class="steps3">' +
      "<li><span>اسمع من غير ما تصلّح. لو الطفل قال «مضايق»، متقولش «مفيش حاجة تزعل».</span></li>" +
      "<li><span>سمّي الإحساس اللي سمعته: «شكلك زعلان من اللي حصل في المدرسة».</span></li>" +
      "<li><span>اسأل سؤال مفتوح واحد: «إيه اللي كان أصعب حاجة فيه؟» — وبعدين اسكت.</span></li>" +
      "</ol></div>" +
      '<div class="panel tint-teal"><b style="display:block;font-size:16px;color:var(--teal)">' + svg("lock", "") + " وفيه حاجة مش من حقك</b>" +
      '<p class="lead" style="margin-top:4px">الطفل عنده مساحة خاصة بيحتفظ فيها بإحساسه لنفسه. لو عرفت إن فيه إحساس مخبّي، متحاولش توصله. اسأله لو حابب يحكي، وسيبه يختار.</p></div>' +
      (shared().length ? '<div class="section"><h2 class="h3" style="margin-bottom:8px">آخر حاجات في الدفتر المشترك</h2>' +
        shared().sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 3).map((e) => entryRow(e, false)).join("") + "</div>" : "") +
      "</div>";
  }

  /* ---------------- recap ---------------- */
  function recapScreen() {
    const list = shared().filter((e) => e.who === "child");
    const DAY = 864e5;
    const today0 = new Date(); today0.setHours(0, 0, 0, 0);
    const t0 = today0.getTime(), w0 = t0 - 6 * DAY, p0 = w0 - 7 * DAY;
    const inR = (a, b) => list.filter((e) => new Date(e.at).getTime() >= a && new Date(e.at).getTime() < b);
    const today = inR(t0, t0 + DAY), week = inR(w0, t0 + DAY), prev = inR(p0, w0);
    const tallyOf = (arr) => {
      const m = new Map();
      arr.forEach((e) => m.set(e.feeling, (m.get(e.feeling) || 0) + 1));
      return [...m.entries()].map((r) => ({ f: feelingById(r[0]), n: r[1] })).filter((r) => r.f).sort((a, b) => b.n - a.n);
    };
    const wk = tallyOf(week), dom = wk.length ? wk[0] : null;
    const change = week.length - prev.length;
    const days = Array.from({ length: 7 }, (_, i) => {
      const from = w0 + i * DAY, arr = inR(from, from + DAY);
      return { d: new Date(from), n: arr.length, top: tallyOf(arr)[0] };
    });
    const peak = Math.max(1, ...days.map((d) => d.n));
    const maxT = Math.max(1, ...wk.map((r) => r.n));
    const used = [...new Set(week.map((e) => e.cardId))].filter(Boolean);
    return '<div class="screen">' +
      '<div class="page-head"><h1 class="h1">الملخص</h1><p class="lead">محسوب من الدفتر المشترك بس، على الجهاز، من غير إنترنت ومن غير أي خدمة برّه.</p></div>' +
      '<div class="tiles">' +
      '<div class="tile-n"><b>' + ar(today.length) + "</b><span>النهاردة</span></div>" +
      '<div class="tile-n"><b>' + ar(week.length) + "</b><span>آخر 7 أيام</span></div>" +
      '<div class="tile-n"><b>' + (change === 0 ? "=" : (change > 0 ? "+" : "−") + ar(Math.abs(change))) + "</b><span>عن الأسبوع اللي فات</span></div>" +
      "</div>" +
      '<div class="panel" style="margin-top:14px"><h2 class="h3">آخر 7 أيام</h2>' +
      '<div class="week" role="img" aria-label="عدد الإحساسات في آخر 7 أيام">' + days.map(function (d) {
        return '<div class="wday"><span class="ct">' + (d.n ? ar(d.n) : "") + '</span><span class="bar' + (d.n ? " has" : "") + '" style="height:' + Math.max(6, Math.round(d.n / peak * 62)) + 'px"></span><span class="lb">' + d.d.toLocaleDateString("ar-EG", { weekday: "short" }) + "</span></div>";
      }).join("") + "</div></div>" +
      (wk.length
        ? '<div class="panel"><h2 class="h3">الإحساس الغالب</h2><p class="lead">' + face(dom.f.id, 22) + " " + dom.f.label + " — " + ar(dom.n) + " من " + ar(week.length) + ". وعدد الكروت اللي اتعملت: " + ar(used.length) + ".</p>" +
          '<ul class="tally" style="margin-top:10px">' + wk.map(function (r) {
            return '<li style="--feel-accent:' + r.f.accent + '"><span>' + face(r.f.id, 22) + " " + r.f.label + '</span><span class="bar"><i style="width:' + Math.round(r.n / maxT * 100) + '%"></i></span><span class="c">' + ar(r.n) + "</span></li>";
          }).join("") + "</ul></div>"
        : '<div class="empty panel"><span class="em">' + svg("recap") + '</span><b>لسه مفيش إحساسات مشتركة</b><p>أول ما الطفل يشارك إحساس، الملخص هيتحسب لوحده.</p></div>') +
      '<div class="panel tint-teal"><h2 class="h3">خطوة الأسبوع</h2><p class="lead" style="margin-top:4px">' +
      (week.length ? "اعملوا كارت جديد سوا. " + (dom && dom.f.group === "hard" ? "الإحساس الغالب كان صعب، فاختاروا كارت يفتح الكلام بدل ما يحلّ المشكلة." : "كمّلوا على نفس الروح، وخلّوا الكارت عادة.") : "ابدأوا من كارت واحد، وفي الآخر كل واحد يسجّل إحساسه.") +
      "</p>" + '<button class="btn btn-teal" style="margin-top:12px" data-act="go" data-route="/cards">افتح الكروت</button></div>' +
      "</div>";
  }

  /* ---------------- settings sheet ---------------- */
  function sheetHtml() {
    if (!state.sheet) return "";
    return '<div class="sheet-bg" data-act="close-sheet"><div class="sheet" data-stop="1">' +
      '<div style="display:flex;align-items:center"><h2 class="h2" style="flex:1">الإعدادات</h2><button class="icon-btn" data-act="close-sheet" aria-label="إغلاق">' + svg("close") + "</button></div>" +
      '<label class="field">اسم الطفل<input id="set-name" value="' + esc(state.profile.name) + '" placeholder="اكتب اسمه" /></label>' +
      '<label class="field">المرحلة العمرية<select id="set-band">' +
      ['<option value="all"' + (state.profile.band === "all" ? " selected" : "") + ">كل الأعمار</option>"].concat(BANDS.map(function (b) {
        return '<option value="' + b.id + '"' + (state.profile.band === b.id ? " selected" : "") + ">" + b.label + " — " + b.note + "</option>";
      })).join("") + "</select></label>" +
      '<button class="btn" data-act="save-profile">احفظ</button>' +
      '<div class="divider">الحساب</div>' +
      '<button class="btn btn-ghost" data-act="clear-entries">امسح كل الدفتر على الجهاز</button>' +
      '<button class="btn btn-ghost" data-act="sign-out">تسجيل الخروج</button>' +
      '<p class="small">وصلة نسخة تجريبية للمشروع المدرسي. كل البيانات محفوظة على الجهاز بس.</p>' +
      "</div></div>";
  }


  /* ---------------- موعد الكلام ---------------- */
  const TALK_SECONDS = 600;
  let talkTimer = null;
  function weekSharedChild() {
    const from = Date.now() - 7 * 864e5;
    return state.entries.filter((e) => e.who === "child" && e.visibility === "shared" && new Date(e.at).getTime() >= from);
  }
  function openTalk() {
    const week = weekSharedChild();
    const counts = new Map();
    week.forEach((e) => counts.set(e.feeling, (counts.get(e.feeling) || 0) + 1));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const feelingId = top ? top[0] : null;
    const entry = feelingId ? week.filter((e) => e.feeling === feelingId).sort((a, b) => new Date(b.at) - new Date(a.at))[0] : null;
    state.talk = { step: 1, left: TALK_SECONDS, running: false, feelingId: feelingId, entryId: entry ? entry.id : null };
    if (state.route === "/talk") render(); else navigate("/talk");
  }
  function stopTalkTimer() {
    if (talkTimer) { clearInterval(talkTimer); talkTimer = null; }
    if (state.talk) state.talk.running = false;
  }
  function startTalkTimer() {
    if (!state.talk || talkTimer) return;
    state.talk.running = true;
    talkTimer = setInterval(function () {
      if (!state.talk) { stopTalkTimer(); return; }
      state.talk.left -= 1;
      const el = document.getElementById("talk-timer");
      if (el) el.textContent = clock(state.talk.left);
      if (state.talk.left <= 0) { stopTalkTimer(); state.talk.step = 4; render(); }
    }, 1000);
    const el = document.getElementById("talk-timer");
    if (el) el.textContent = clock(state.talk.left);
  }
  function clock(total) {
    const m = Math.max(0, Math.floor(total / 60));
    const s = Math.max(0, total % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function talkSteps() {
    const t = state.talk || {};
    const f = t.feelingId ? feelingById(t.feelingId) : null;
    const entry = t.entryId ? state.entries.find((e) => e.id === t.entryId) : null;
    const label = f ? f.label : "";
    const first = f
      ? "إيه اللي حصل الأسبوع ده وخلاك تحس إنك " + label + (entry && entry.note ? "؟ انت كتبت «" + entry.note + "»، ابدأ من هنا." : "؟ احكي بالراحة، من غير ترتيب.")
      : "إيه أحلى حاجة حصلت النهاردة؟ وإيه أصعب حاجة؟ ابدأ باللي تحبه.";
    return [
      { who: "الطفل", icon: "child", title: "احكي براحتك", body: first },
      { who: "الأهل", icon: "parents", title: "اسمع وبس", body: "من غير ما تقاطع، ومن غير نصيحة. لما يخلص، قول جملة واحدة: «سمعتك، وفهمت إن ...». من غير «بس» ومن غير «لو كنت مكانك»." },
      { who: "الطفل", icon: "child", title: "خطوة صغيرة", body: "إيه حاجة واحدة صغيرة نفسك تعملها معاهم الأسبوع الجاي؟ قولها بصوتك." }
    ];
  }
  function talkScreen() {
    if (!state.talk) openTalk();
    const t = state.talk;
    if (!t) return "";
    const f = t.feelingId ? feelingById(t.feelingId) : null;
    const steps = talkSteps();
    let body = "";
    if (t.step === 4) {
      body = '<div class="done"><span class="big">' + face(t.feelingId || "mesh-aref", 76) + "</span>" +
        '<h2>خلصتوا</h2>' +
        '<p class="lead" style="max-width:340px">عشر دقايق بس، وكان في حد سامع. نفس الميعاد الأسبوع الجاي — ولو حصل حاجة قبل كده، متستنوش.</p>' +
        '<p class="small">' + (t.left <= 0 ? "الوقت خلص." : "الوقت لسه فيه " + clock(t.left) + " لو حبيتوا تكمّلوا.") + "</p></div>";
    } else {
      const step = steps[t.step - 1];
      body = '<div class="talk-card"><span class="talk-who ' + (step.icon === "child" ? "is-child" : "is-parent") + '">' +
        (step.icon === "child" ? svg("child") : svg("parents")) + step.who + "</span>" +
        "<h2>" + esc(step.title) + "</h2><p>" + esc(step.body) + "</p></div>";
    }
    return '<div class="screen">' +
      '<div class="page-head"><p class="eyebrow">مرة في الأسبوع · 10 دقايق</p><h1 class="h1">موعد الكلام</h1>' +
      '<p class="lead">صفحة واحدة للطفل ولأهله مع بعض. الطفل يقول، والأهل يسمعوا من غير ما يقاطعوا.</p></div>' +
      (f
        ? '<div class="panel talk-feel"><div class="entry-top"><span class="entry-feel">' + face(f.id, 34) + " " + f.label + "</span>" +
          '<span class="entry-when">إحساس الأسبوع</span></div>' +
          (t.entryId && state.entries.find((e) => e.id === t.entryId && e.note) ? '<p class="entry-note">«' + esc(state.entries.find((e) => e.id === t.entryId).note) + "»</p>" : "") +
          "</div>"
        : '<div class="panel tint-gold"><b style="display:block;font-size:15.5px;color:#8a5f10">لسه مفيش إحساس اتشارك الأسبوع ده</b>' +
          '<p class="lead" style="margin-top:4px">مش مشكلة. نبدأ بسؤال خفيف، والكلام هيجيب بعضه.</p></div>') +
      (t.step < 4 ? '<div class="talk-bar"><span class="talk-timer" id="talk-timer">' + clock(t.left) + "</span>" +
        '<span class="talk-progress">خطوة ' + ar(t.step) + " من " + ar(3) + "</span></div>" : "") +
      body +
      '<div class="talk-actions">' +
      (t.step === 1 && !t.running ? '<button class="btn btn-coral btn-wide" data-act="talk-start">نبدأ</button>' : "") +
      (t.step > 1 && t.step < 4 ? '<button class="btn btn-ghost" data-act="talk-back">رجوع</button>' : "") +
      (t.step < 3 ? '<button class="btn" style="flex:1" data-act="talk-next">التالي</button>' : "") +
      (t.step === 3 ? '<button class="btn btn-teal" style="flex:1" data-act="talk-done">خلصنا</button>' : "") +
      (t.step === 4 ? '<button class="btn" style="flex:1" data-act="talk-again">نبدأ من الأول</button>' : "") +
      "</div>" +
      '<p class="small" style="text-align:center;margin-top:10px">مفيش تسجيل ومفيش حفظ للكلام. الصفحة دي بس عشان تجمعكم في نفس الدقيقة.</p>' +
      "</div>";
  }
  function sayOutSentence(entry) {
    const f = feelingById(entry.feeling) || { label: "" };
    const card = entry.cardId ? cardById(entry.cardId) : null;
    let note = (entry.note || "").trim().replace(/[.،]+$/, "");
    if (note) return "ماما أو بابا، أنا حاسس إني " + f.label + ". " + note + ". ممكن تسمعني شوية؟";
    if (card) return "ماما أو بابا، عملنا كارت «" + card.title + "» وأنا حاسس إني " + f.label + ". تحب أحكيلك؟";
    return "ماما أو بابا، أنا حاسس إني " + f.label + " النهاردة. ممكن أقعد معاك شوية؟";
  }

  /* ---------------- render ---------------- */
  function screenFor() {
    switch (state.route) {
      case "/cards": return cardsScreen();
      case "/log": return logScreen();
      case "/private": return privateScreen();
      case "/parents": return parentsScreen();
      case "/recap": return recapScreen();
      case "/talk": return talkScreen();
      default: return homeScreen();
    }
  }
  function render() {
    const root = document.getElementById("root");
    const teen = Boolean(state.account) && !isParent() && state.profile.band === "13-17";
    document.body.classList.toggle("teen", teen);
    if (!state.account) {
      root.innerHTML = loginScreen();
      const u = document.getElementById("lg-user");
      if (u) u.addEventListener("input", (e) => { state.loginUser = e.target.value; state.loginError = ""; });
      const p = document.getElementById("lg-pass");
      if (p) p.addEventListener("input", (e) => { state.loginPass = e.target.value; state.loginError = ""; });
      const enter = (e) => { if (e.key === "Enter") { e.preventDefault(); doLogin(); } };
      if (u) u.addEventListener("keydown", enter);
      if (p) p.addEventListener("keydown", enter);
      return;
    }
    root.innerHTML = topbar() + '<main class="page">' + screenFor() + "</main>" + tabbar() +
      (state.flow ? flowScreen() : "") + sheetHtml();
    mount();
  }
  function mount() {
    const f = state.flow;
    if (!f) return;
    if (f.step === 3 && f.tab === "write") {
      const ta = document.getElementById("flow-note");
      if (ta) {
        ta.addEventListener("input", function () { state.flow.note = ta.value; });
        if (window.matchMedia("(min-width:760px)").matches) ta.focus();
      }
    }
    if (f.step === 3 && f.tab === "draw") setupCanvas();
  }
  function showToast(msg) {
    const old = document.querySelector(".toast");
    if (old) old.remove();
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = '<div class="t">' + esc(msg) + "</div>";
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.remove(); }, 2600);
  }

  /* ---------------- canvas ---------------- */
  function setupCanvas() {
    const cv = document.getElementById("pad-canvas");
    if (!cv || !state.flow) return;
    const ctx = cv.getContext("2d");
    const paint = function () {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      state.flow.strokes.forEach(function (s) {
        if (!s.pts.length) return;
        ctx.strokeStyle = s.c;
        ctx.lineWidth = s.w;
        ctx.beginPath();
        ctx.moveTo(s.pts[0].x, s.pts[0].y);
        if (s.pts.length === 1) { ctx.lineTo(s.pts[0].x + .1, s.pts[0].y + .1); }
        for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
        ctx.stroke();
      });
    };
    paint();
    const pos = function (ev) {
      const r = cv.getBoundingClientRect();
      return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height };
    };
    let cur = null, down = false;
    cv.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      cv.setPointerCapture(ev.pointerId);
      down = true;
      const f = state.flow;
      cur = { c: f.color, w: f.size, pts: [pos(ev)] };
      f.strokes.push(cur);
      const pad = document.getElementById("pad");
      if (pad) pad.classList.add("has-ink");
      paint();
    });
    cv.addEventListener("pointermove", function (ev) {
      if (!down || !cur) return;
      ev.preventDefault();
      const p = pos(ev);
      cur.pts.push(p);
      ctx.strokeStyle = cur.c;
      ctx.lineWidth = cur.w;
      ctx.beginPath();
      ctx.moveTo(cur.pts[cur.pts.length - 2].x, cur.pts[cur.pts.length - 2].y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });
    const end = function () { down = false; cur = null; };
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointerleave", end);
    cv.addEventListener("pointercancel", end);
  }
  function flattenPad(strokes) {
    const out = document.createElement("canvas");
    out.width = 480; out.height = 480;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 480, 480);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.scale(480 / 640, 480 / 640);
    strokes.forEach(function (s) {
      if (!s.pts.length) return;
      ctx.strokeStyle = s.c;
      ctx.lineWidth = s.w;
      ctx.beginPath();
      ctx.moveTo(s.pts[0].x, s.pts[0].y);
      for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
      ctx.stroke();
    });
    return out.toDataURL("image/png");
  }

  /* ---------------- voice ---------------- */
  function startRec() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      showToast("المتصفح ده مش بيدعم التسجيل. جرّب من الموبايل.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      const chunks = [];
      let mr;
      try { mr = new MediaRecorder(stream); } catch (e) { showToast("التسجيل مش متاح هنا."); return; }
      recorder = { recording: true, left: 10, stream: stream, mr: mr, chunks: chunks, timer: null };
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        const fr = new FileReader();
        fr.onload = function () {
          if (state.flow) { state.flow.voice = String(fr.result); render(); }
        };
        fr.readAsDataURL(blob);
      };
      mr.start();
      recorder.timer = setInterval(function () {
        if (!recorder) return;
        recorder.left -= 1;
        if (recorder.left <= 0) { stopRecorder(); return; }
        const el = document.querySelector(".rec-time");
        if (el) el.textContent = ar(recorder.left) + " ثانية";
      }, 1000);
      render();
    }).catch(function () { showToast("محتاجين إذن المايك عشان تسجّل."); });
  }
  function stopRecorder() {
    if (!recorder) return;
    const r = recorder;
    recorder = null;
    if (r.timer) clearInterval(r.timer);
    try { r.mr.stop(); } catch (e) {}
    if (r.stream) r.stream.getTracks().forEach(function (t) { t.stop(); });
  }

  /* ---------------- actions ---------------- */
  function doLogin() {
    const acc = signIn(state.loginUser, state.loginPass);
    if (!acc) { state.loginError = "الاسم أو كلمة السر مش مظبوطين. جرّب تاني."; render(); return; }
    state.account = acc;
    state.loginError = "";
    state.loginPass = "";
    state.entries = lsGet(K.entries, []);
    state.profile = lsGet(K.profile, { name: "", band: "all" });
    state.route = "/";
    window.location.hash = "/";
    render();
  }
  function saveEntry() {
    const f = state.flow;
    if (!f) return;
    const drawing = f.drawing || (f.strokes.length ? flattenPad(f.strokes) : null);
    const entry = {
      id: uid(),
      cardId: f.cardId || null,
      who: isParent() ? "parent" : "child",
      feeling: f.feeling || "mesh-aref",
      zone: f.zone || "",
      note: (f.note || "").trim(),
      drawing: drawing || null,
      voice: f.voice || null,
      visibility: f.lockPrivate ? "private" : f.visibility,
      at: new Date().toISOString(),
    };
    state.entries.unshift(entry);
    if (!lsSet(K.entries, state.entries)) {
      state.entries.shift();
      showToast("مساحة الجهاز امتلت. امسح إحساس قديم وجرّب تاني.");
      return;
    }
    f.saved = entry;
    f.step = 5;
    render();
  }
  document.addEventListener("click", function (ev) {
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const act = el.getAttribute("data-act");
    const id = el.getAttribute("data-id");
    if (act === "close-sheet" && ev.target.closest(".sheet") && !ev.target.closest('[data-act="close-sheet"]')) return;
    switch (act) {
      case "login-as": {
        const acc = signIn(el.getAttribute("data-user"), "12345");
        if (acc) { state.account = acc; state.entries = lsGet(K.entries, []); state.profile = lsGet(K.profile, { name: "", band: "all" }); state.route = "/"; window.location.hash = "/"; render(); }
        break;
      }
      case "login": doLogin(); break;
      case "settings": state.sheet = true; render(); break;
      case "close-sheet": state.sheet = false; render(); break;
      case "save-profile": {
        const n = document.getElementById("set-name"), b = document.getElementById("set-band");
        state.profile = { name: n ? n.value.trim() : "", band: b ? b.value : "all" };
        lsSet(K.profile, state.profile);
        state.sheet = false;
        render();
        showToast("اتحفظ");
        break;
      }
      case "clear-entries":
        state.entries = [];
        lsSet(K.entries, []);
        state.sheet = false;
        render();
        showToast("اتمسح الدفتر");
        break;
      case "sign-out": signOut(); state.account = null; state.sheet = false; state.flow = null; state.route = "/"; window.location.hash = "/"; render(); break;
      case "go": state.sheet = false; navigate(el.getAttribute("data-route")); break;
      case "band": state.band = id; state.openCard = null; render(); break;
      case "open-card": state.openCard = id; navigate("/cards"); break;
      case "toggle-card": state.openCard = state.openCard === id ? null : id; render(); break;
      case "card-save": state.openCard = id; openFlow({ cardId: id }); break;
      case "quick-feel": openFlow({ feeling: id || "" }); break;
      case "private-new": openFlow({ lockPrivate: true }); break;
      case "log-filter": state.logFilter = id; render(); break;
      case "del-entry": {
        state.entries = state.entries.filter((e) => e.id !== id);
        lsSet(K.entries, state.entries);
        render();
        showToast("اتمسح");
        break;
      }
      case "another-line": state.lineIdx = (state.lineIdx + 1) % 3; render(); break;
      case "pick-feel": state.flow.feeling = id; render(); break;
      case "pick-zone": state.flow.zone = state.flow.zone === id ? "" : id; render(); break;
      case "pick-vis": state.flow.visibility = id; render(); break;
      case "flow-tab": state.flow.tab = id; render(); break;
      case "flow-back": state.flow.step = Math.max(1, state.flow.step - 1); render(); break;
      case "flow-next": {
        const f = state.flow;
        if (f.step === 1 && !f.feeling) return;
        if (f.step === 3 && f.lockPrivate) { saveEntry(); return; }
        f.step = Math.min(4, f.step + 1);
        render();
        break;
      }
      case "flow-save": saveEntry(); break;
      case "flow-close": closeFlow(); break;
      case "flow-done": closeFlow(); break;
      case "flow-again": {
        const f = state.flow;
        state.flow = Object.assign({}, f, { step: 1, feeling: "", zone: "", note: "", drawing: null, voice: null, strokes: [], tab: "write", saved: null, visibility: f.lockPrivate ? "private" : "shared" });
        render();
        break;
      }
      case "talk-start": startTalkTimer(); render(); break;
      case "talk-next": state.talk.step = Math.min(3, state.talk.step + 1); render(); break;
      case "talk-back": state.talk.step = Math.max(1, state.talk.step - 1); render(); break;
      case "talk-done": stopTalkTimer(); state.talk.step = 4; render(); break;
      case "talk-again": stopTalkTimer(); openTalk(); break;
      case "pad-color": state.flow.color = id; render(); break;
      case "pad-size": state.flow.size = Number(id); render(); break;
      case "pad-undo": state.flow.strokes.pop(); render(); break;
      case "pad-clear": state.flow.strokes = []; render(); break;
      case "rec-start": startRec(); break;
      case "rec-stop": stopRecorder(); render(); break;
      default: break;
    }
  });

  /* ---------------- boot ---------------- */
  state.account = sessionUser();
  state.entries = state.account ? lsGet(K.entries, []) : [];
  state.profile = lsGet(K.profile, { name: "", band: "all" });
  state.route = currentRoute();
  if (state.route === "/capture") state.route = "/";
  render();
})();
