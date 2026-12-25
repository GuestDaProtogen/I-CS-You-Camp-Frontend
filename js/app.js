/* ==========================================================================
   I CS YOU CAMP — shared code for every page: session, API, small helpers.
   Load after js/config.js. Exposes window.App.
   ========================================================================== */

(function () {
  "use strict";

  var cfg = window.CAMP_CONFIG || {};
  var root = document.documentElement.getAttribute("data-root") || ""; // "" on the home page, "../" one folder down
  var DEMO = !cfg.apiBase;

  /* ---------- helpers ---------- */

  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  var url = function (path) { return root + (path || ""); };

  var delay = function (ms, value) {
    return new Promise(function (resolve) { setTimeout(function () { resolve(value); }, ms); });
  };

  // first letter for the avatar; skips Thai leading vowels (เ แ โ ใ ไ) so "เกศินี" gives "ก"
  var initials = function (name) {
    var s = String(name || "?").trim().replace(/^[เแโใไ]+/, "");
    return (s.charAt(0) || "?").toUpperCase();
  };

  var TZ = "Asia/Bangkok";
  var fmtDate = function (iso, withTime) {
    if (!iso) return "–";
    var d = new Date(iso);
    if (isNaN(d)) return "–";
    var opts = { day: "numeric", month: "short", year: "numeric", timeZone: TZ };
    if (withTime) { opts.hour = "2-digit"; opts.minute = "2-digit"; }
    return d.toLocaleString("th-TH", opts); // th-TH gives Buddhist-era years: 3 ม.ค. 2570
  };
  var fmtDay = function (iso) {
    return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
  };

  // "20–22 กุมภาพันธ์ 2570" (or "28 ธันวาคม 2569 – 24 มกราคม 2570" across months)
  var fmtRange = function (win) {
    if (!win) return "";
    var monthOf = function (iso) {
      return new Date(iso).toLocaleDateString("th-TH", { month: "long", year: "numeric", timeZone: TZ });
    };
    if (!win.closes || fmtDay(win.opens) === fmtDay(win.closes)) return fmtDay(win.opens);
    if (monthOf(win.opens) === monthOf(win.closes)) {
      return new Date(win.opens).toLocaleDateString("th-TH", { day: "numeric", timeZone: TZ }) + "–" + fmtDay(win.closes);
    }
    return fmtDay(win.opens) + " – " + fmtDay(win.closes);
  };

  // "before" | "open" | "after" for a { opens, closes } window
  var windowState = function (win) {
    if (!win) return "open";
    var now = Date.now();
    if (win.opens && now < Date.parse(win.opens)) return "before";
    if (win.closes && now > Date.parse(win.closes)) return "after";
    return "open";
  };
  // may the user act now? (demo mode can skip the dates)
  var canAct = function (win) {
    return windowState(win) === "open" || (DEMO && cfg.demoIgnoreDates !== false);
  };

  var STATUS = {
    none:      { label: "ยังไม่ได้สมัคร",       tone: "muted" },
    draft:     { label: "ร่างใบสมัคร",          tone: "muted" },
    submitted: { label: "ส่งใบสมัครแล้ว",        tone: "info" },
    passed:    { label: "ผ่านการคัดเลือก",       tone: "success" },
    reserve:   { label: "ตัวสำรอง",             tone: "warn" },
    failed:    { label: "ไม่ผ่านการคัดเลือก",    tone: "danger" },
    confirmed: { label: "ยืนยันสิทธิ์แล้ว",        tone: "success" },
    declined:  { label: "สละสิทธิ์",             tone: "muted" }
  };
  var statusChip = function (status) {
    var s = STATUS[status] || STATUS.none;
    return '<span class="chip chip--' + s.tone + '">' + esc(s.label) + "</span>";
  };

  var avatar = function (user, cls) {
    cls = "avatar" + (cls ? " " + cls : "");
    if (user && user.picture) {
      return '<img class="' + cls + '" src="' + esc(user.picture) + '" alt="" referrerpolicy="no-referrer">';
    }
    return '<span class="' + cls + '" aria-hidden="true">' + esc(initials(user && user.name)) + "</span>";
  };

  var toastBox = null;
  var toast = function (message, tone) {
    if (!toastBox) {
      toastBox = document.createElement("div");
      toastBox.className = "toasts";
      toastBox.setAttribute("role", "status");
      toastBox.setAttribute("aria-live", "polite");
      document.body.appendChild(toastBox);
    }
    var t = document.createElement("div");
    t.className = "toast" + (tone ? " toast--" + tone : "");
    t.textContent = message;
    toastBox.appendChild(t);
    setTimeout(function () { t.classList.add("is-leaving"); }, 3200);
    setTimeout(function () { t.remove(); }, 3700);
  };

  // decode the payload of a Google ID token (display only: the server must verify it)
  var decodeJwt = function (token) {
    var part = String(token).split(".")[1] || "";
    part = part.replace(/-/g, "+").replace(/_/g, "/");
    while (part.length % 4) part += "=";
    var bin = atob(part);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  };

  /* ==========================================================================
     API
     The pages only talk to these functions. With CAMP_CONFIG.apiBase set they
     call the backend below (JSON, cookie session → credentials: "include"):

       GET    /auth/me                     → { user }            (401 when signed out)
       POST   /auth/google   { credential } → { user }            server verifies the Google ID token
       POST   /auth/logout                  → 204
       GET    /applications/me              → { application }     (application may be null)
       PUT    /applications/me      { data } → { application }     save draft / edit
       POST   /applications/me/submit { data } → { application }   status → "submitted"
       POST   /applications/me/respond { accept } → { application } status → "confirmed" / "declined"
       GET    /admin/applications           → { applications }    staff only
       PATCH  /admin/applications/:id { status?, note? } → { application }   staff only

     user        = { id, name, email, picture?, role: "camper" | "staff" }
     application = { id, userId, name, email, status, data, note?, createdAt, updatedAt, submittedAt? }
     status      = draft | submitted | passed | reserve | failed | confirmed | declined

     Access rules (who may read/change what, staff role, dates) must be enforced
     by the server: the checks in these pages are only for a friendly UI.
     ========================================================================== */

  var remote = (function () {
    var request = function (method, path, body) {
      return fetch(cfg.apiBase + path, {
        method: method,
        credentials: "include",
        headers: body ? { "Content-Type": "application/json" } : {},
        body: body ? JSON.stringify(body) : undefined
      }).then(function (res) {
        if (res.status === 204) return null;
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (!res.ok) {
            var err = new Error(json.message || json.error || "เกิดข้อผิดพลาด (" + res.status + ")");
            err.status = res.status;
            throw err;
          }
          return json;
        });
      });
    };
    var pick = function (key) { return function (json) { return json ? json[key] : null; }; };

    return {
      me: function () {
        return request("GET", "/auth/me").then(pick("user"), function (err) {
          if (err.status === 401) return null;
          throw err;
        });
      },
      loginGoogle: function (credential) { return request("POST", "/auth/google", { credential: credential }).then(pick("user")); },
      logout: function () { return request("POST", "/auth/logout"); },
      myApplication: function () { return request("GET", "/applications/me").then(pick("application")); },
      saveApplication: function (data) { return request("PUT", "/applications/me", { data: data }).then(pick("application")); },
      submitApplication: function (data) { return request("POST", "/applications/me/submit", { data: data }).then(pick("application")); },
      respond: function (accept) { return request("POST", "/applications/me/respond", { accept: !!accept }).then(pick("application")); },
      adminList: function () { return request("GET", "/admin/applications").then(pick("applications")); },
      adminUpdate: function (id, patch) {
        return request("PATCH", "/admin/applications/" + encodeURIComponent(id), patch).then(pick("application"));
      }
    };
  })();

  /* ---------- demo backend: localStorage, this browser only ---------- */
  var demo = (function () {
    var KEY = "icsyou.demo.v1";
    var load = function () {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    };
    var save = function (db) { localStorage.setItem(KEY, JSON.stringify(db)); };
    var db = function () {
      var d = load();
      d.users = d.users || {};
      d.apps = d.apps || {};
      return d;
    };
    var now = function () { return new Date().toISOString(); };
    var idFor = function (s) {
      var h = 0;
      for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
      return (h >>> 0).toString(36);
    };
    var current = function (d) { return d.session ? d.users[d.session] || null : null; };
    var mustUser = function (d) {
      var u = current(d);
      if (!u) { var e = new Error("กรุณาเข้าสู่ระบบ"); e.status = 401; throw e; }
      return u;
    };
    var mustStaff = function (d) {
      var u = mustUser(d);
      if (u.role !== "staff") { var e = new Error("ไม่มีสิทธิ์เข้าถึง"); e.status = 403; throw e; }
      return u;
    };
    var appOf = function (d, user) {
      return Object.keys(d.apps).map(function (k) { return d.apps[k]; })
        .filter(function (a) { return a.userId === user.id; })[0] || null;
    };
    var signIn = function (user) {
      var d = db();
      var old = d.users[user.id];
      if (old && old.role === "staff") user.role = "staff"; // keep a demo staff account staff
      d.users[user.id] = user;
      d.session = user.id;
      save(d);
      return user;
    };
    var run = function (fn) {
      return delay(220).then(function () { return fn(); });
    };

    var self = {
      me: function () { return run(function () { return current(db()); }); },

      // demo sign-in without Google: any name + email
      loginDemo: function (info) {
        return run(function () {
          var email = String(info.email || "").trim().toLowerCase();
          return signIn({
            id: "demo_" + idFor(email),
            name: String(info.name || "").trim() || email.split("@")[0],
            email: email,
            picture: "",
            role: info.staff ? "staff" : "camper"
          });
        });
      },

      // a real Google button without a backend: trusts the token's payload (fine for a demo only)
      loginGoogle: function (credential, opts) {
        return run(function () {
          var p = decodeJwt(credential);
          return signIn({
            id: "google_" + p.sub,
            name: p.name || p.email,
            email: p.email,
            picture: p.picture || "",
            role: opts && opts.staff ? "staff" : "camper"
          });
        });
      },

      logout: function () {
        return run(function () { var d = db(); d.session = null; save(d); return null; });
      },

      myApplication: function () {
        return run(function () { var d = db(); return appOf(d, mustUser(d)); });
      },

      saveApplication: function (data) {
        return run(function () {
          var d = db();
          var u = mustUser(d);
          var a = appOf(d, u);
          if (a && ["draft", "submitted"].indexOf(a.status) < 0) throw new Error("ใบสมัครนี้แก้ไขไม่ได้แล้ว");
          if (!a) {
            a = { id: "app_" + idFor(u.id + now()), userId: u.id, status: "draft", createdAt: now() };
            d.apps[a.id] = a;
          }
          a.name = u.name;
          a.email = u.email;
          a.data = data;
          a.updatedAt = now();
          save(d);
          return a;
        });
      },

      submitApplication: function (data) {
        return self.saveApplication(data).then(function (saved) {
          var d = db();
          var a = d.apps[saved.id];
          if (a.status === "draft") a.submittedAt = now();
          a.status = "submitted";
          a.updatedAt = now();
          save(d);
          return a;
        });
      },

      respond: function (accept) {
        return run(function () {
          var d = db();
          var a = appOf(d, mustUser(d));
          if (!a || ["passed", "reserve"].indexOf(a.status) < 0) throw new Error("ยังไม่มีสิทธิ์ให้ยืนยัน");
          a.status = accept ? "confirmed" : "declined";
          a.respondedAt = now();
          a.updatedAt = now();
          save(d);
          return a;
        });
      },

      adminList: function () {
        return run(function () {
          var d = db();
          mustStaff(d);
          if (!d.seeded) { seed(d); d.seeded = true; save(d); }
          return Object.keys(d.apps).map(function (k) { return d.apps[k]; })
            .filter(function (a) { return a.status !== "draft" || a.sample; });
        });
      },

      adminUpdate: function (id, patch) {
        return run(function () {
          var d = db();
          mustStaff(d);
          var a = d.apps[id];
          if (!a) throw new Error("ไม่พบใบสมัคร");
          if (patch.status) a.status = patch.status;
          if ("note" in patch) a.note = patch.note;
          a.updatedAt = now();
          save(d);
          return a;
        });
      },

      // demo only: wipe everything
      reset: function () { localStorage.removeItem(KEY); }
    };
    return self;

    // sample applicants for the admin page, clearly fake (Thai textbook names)
    function seed(d) {
      var people = [
        ["มานี", "รักเรียน", "มานี", "ม.5", "โรงเรียนตัวอย่างวิทยา", "กรุงเทพมหานคร", "submitted", ["ai", "game"]],
        ["มานะ", "ใจกล้า", "มานะ", "ม.6", "โรงเรียนสาธิตตัวอย่าง", "นนทบุรี", "passed", ["web", "cyber"]],
        ["ปิติ", "ยิ้มแย้ม", "ปิติ", "ม.4", "โรงเรียนบ้านตัวอย่าง", "เชียงใหม่", "submitted", ["game"]],
        ["ชูใจ", "ใฝ่รู้", "ชูใจ", "ม.5", "โรงเรียนตัวอย่างวิทยา", "ขอนแก่น", "reserve", ["iot", "ai"]],
        ["วีระ", "กล้าหาญ", "วีระ", "ม.6", "วิทยาลัยเทคนิคตัวอย่าง", "ชลบุรี", "confirmed", ["cyber"]],
        ["สมชาย", "ใจดี", "ชาย", "ปวช.", "วิทยาลัยเทคนิคตัวอย่าง", "สงขลา", "failed", ["iot"]],
        ["สมหญิง", "มีสุข", "หญิง", "ม.5", "โรงเรียนสาธิตตัวอย่าง", "กรุงเทพมหานคร", "submitted", ["web", "ai"]],
        ["ดวงใจ", "แสนดี", "ใจ", "ม.4", "โรงเรียนบ้านตัวอย่าง", "นครราชสีมา", "passed", ["ai"]],
        ["ก้องภพ", "ตั้งใจ", "ก้อง", "ม.6", "โรงเรียนตัวอย่างวิทยา", "ภูเก็ต", "draft", ["game", "web"]],
        ["อารีย์", "เอื้อเฟื้อ", "รี", "ม.5", "โรงเรียนสาธิตตัวอย่าง", "อุบลราชธานี", "submitted", ["cyber", "iot"]]
      ];
      var day = 86400000;
      var base = Date.parse("2027-01-05T10:00:00+07:00");
      people.forEach(function (p, i) {
        var t = new Date(base + i * day * 1.7 + i * 3600000).toISOString();
        var id = "sample_" + (i + 1);
        d.apps[id] = {
          id: id,
          sample: true,
          userId: "sample_user_" + (i + 1),
          name: p[0] + " " + p[1],
          email: "sample" + (i + 1) + "@example.com",
          status: p[6],
          createdAt: t,
          updatedAt: t,
          submittedAt: p[6] === "draft" ? null : t,
          note: "",
          data: {
            prefix: [0, 3, 6, 7, 9].indexOf(i) > -1 ? "นางสาว" : "นาย",
            firstName: p[0], lastName: p[1], nickname: p[2], grade: p[3],
            school: p[4], province: p[5],
            phone: "08" + String(10000000 + i * 1234567).slice(0, 8),
            parentName: "ผู้ปกครองของ" + p[0], parentRelation: "มารดา",
            parentPhone: "09" + String(20000000 + i * 7654321).slice(0, 8),
            food: i % 3 ? "none" : "other", foodNote: i % 3 ? "" : "แพ้กุ้ง",
            medical: "", shirt: ["S", "M", "L", "XL"][i % 4],
            tracks: p[7],
            q1: "ตัวอย่างคำตอบ: แบ่งขั้นตอนเป็น เติมน้ำ ต้มให้เดือด ใส่เส้น จับเวลา 3 นาที แล้วปิดไฟ",
            q2: "42", q3: "10,000 แบบ / ปลอดภัยขึ้น 100 เท่า", q4: "32",
            q5: "7 ครั้ง ทายตรงกลางเสมอแล้วตัดครึ่งที่เหลือทิ้ง",
            a1: "ตัวอย่างคำตอบ: อยากรู้ว่าเรียนคอมพิวเตอร์จริงๆ เป็นอย่างไร",
            a2: "ตัวอย่างคำตอบ", a3: "ตัวอย่างคำตอบ", a4: "ตัวอย่างคำตอบ", a5: "ตัวอย่างคำตอบ",
            video: "https://youtu.be/SAMPLE00" + String(i + 1).padStart(3, "0"),
            consentParent: true, consentDates: true, consentData: true, consentTrue: true
          }
        };
      });
    }
  })();

  var api = DEMO ? demo : remote;

  /* ---------- session + page wiring ---------- */

  var App = {
    config: cfg,
    demo: DEMO,
    api: api,
    user: null,
    esc: esc,
    url: url,
    initials: initials,
    avatar: avatar,
    fmtDate: fmtDate,
    fmtDay: fmtDay,
    fmtRange: fmtRange,
    windowState: windowState,
    canAct: canAct,
    STATUS: STATUS,
    statusChip: statusChip,
    toast: toast
  };

  var paint = function (user) {
    // home page sidebar: user icon → avatar + profile link
    document.querySelectorAll("[data-account]").forEach(function (a) {
      if (!user) return;
      a.href = url("profile/");
      a.setAttribute("aria-label", "โปรไฟล์ของ " + user.name);
      a.innerHTML = avatar(user);
    });
    document.querySelectorAll("[data-user-avatar]").forEach(function (el) { el.innerHTML = avatar(user); });
    document.querySelectorAll("[data-user-name]").forEach(function (el) { el.textContent = user ? user.name : ""; });
    document.querySelectorAll("[data-user-email]").forEach(function (el) { el.textContent = user ? user.email : ""; });
    document.querySelectorAll("[data-signed-in]").forEach(function (el) { el.hidden = !user; });
    document.querySelectorAll("[data-signed-out]").forEach(function (el) { el.hidden = !!user; });
    document.querySelectorAll("[data-staff-only]").forEach(function (el) { el.hidden = !(user && user.role === "staff"); });
  };

  // mode "switch": sign out and come back here through the login page
  App.signOut = function (mode) {
    return api.logout().catch(function () {}).then(function () {
      if (mode !== "switch") { location.href = url(""); return; }
      var here = location.pathname + location.search;
      if (/\/login\/(index\.html)?$/.test(location.pathname)) location.reload();
      else location.href = url("login/") + "?next=" + encodeURIComponent(here);
    });
  };

  // resolves with the signed-in user, or sends the visitor to the login page
  App.requireUser = function () {
    return App.ready.then(function (user) {
      if (user) return user;
      location.replace(url("login/") + "?next=" + encodeURIComponent(location.pathname + location.search));
      return new Promise(function () {}); // never resolves: we are leaving
    });
  };

  // only accept same-site paths as ?next= (no open redirects)
  App.safeNext = function (fallback) {
    var next = new URLSearchParams(location.search).get("next") || "";
    return /^\/(?![\/\\])/.test(next) ? next : fallback;
  };

  App.ready = api.me().catch(function () { return null; }).then(function (user) {
    App.user = user;
    paint(user);
    return user;
  });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-signout]");
    if (btn) { e.preventDefault(); App.signOut(btn.getAttribute("data-signout")); }
  });

  document.querySelectorAll("[data-demo-only]").forEach(function (el) { el.hidden = !DEMO; });

  window.App = App;
})();
