/* admin/ — staff view of all applications. Access is checked by the server;
   the role check here only decides what to show. */

(function () {
  "use strict";

  var F = window.CAMP_FORM;
  var esc = App.esc;
  var $ = function (id) { return document.getElementById(id); };
  var fields = F.fields();
  var byId = {};
  fields.forEach(function (f) { byId[f.id] = f; });

  var ORDER = ["submitted", "passed", "reserve", "failed", "confirmed", "declined", "draft"];
  var all = [];
  var filter = { status: "", q: "", grade: "", track: "" };
  var open = null;       // application shown in the drawer
  var picked = null;     // status chosen in the drawer, saved with the button
  var drawer = $("drawer");

  var fullName = function (a) {
    var d = a.data || {};
    return [d.firstName, d.lastName].filter(Boolean).join(" ") || a.name || a.email;
  };
  var when = function (a) { return a.submittedAt || a.updatedAt || a.createdAt; };

  /* ---------- filters ---------- */

  var matches = function (a) {
    var d = a.data || {};
    if (filter.status && a.status !== filter.status) return false;
    if (filter.grade && d.grade !== filter.grade) return false;
    if (filter.track && (d.tracks || []).indexOf(filter.track) < 0) return false;
    if (filter.q) {
      var hay = [a.name, a.email, d.firstName, d.lastName, d.nickname, d.school, d.province, d.phone].join(" ").toLowerCase();
      if (hay.indexOf(filter.q) < 0) return false;
    }
    return true;
  };
  var visible = function () {
    return all.filter(matches).sort(function (x, y) { return Date.parse(when(y)) - Date.parse(when(x)); });
  };

  var setupFilters = function () {
    F.options(byId.grade).forEach(function (o) { $("f-grade").insertAdjacentHTML("beforeend", '<option value="' + esc(o[0]) + '">' + esc(o[1]) + "</option>"); });
    F.tracks.forEach(function (t) { $("f-track").insertAdjacentHTML("beforeend", '<option value="' + esc(t[0]) + '">' + esc(t[1]) + "</option>"); });
    var timer = null;
    $("q").addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { filter.q = $("q").value.trim().toLowerCase(); paint(); }, 150);
    });
    $("f-grade").addEventListener("change", function () { filter.grade = this.value; paint(); });
    $("f-track").addEventListener("change", function () { filter.track = this.value; paint(); });
  };

  /* ---------- stats + table ---------- */

  var paintStats = function () {
    var counts = { "": all.length };
    all.forEach(function (a) { counts[a.status] = (counts[a.status] || 0) + 1; });
    var keys = [""].concat(ORDER.filter(function (k) { return k !== "draft" || counts.draft; }));
    $("stats").innerHTML = keys.map(function (k) {
      var label = k ? App.STATUS[k].label : "ทั้งหมด";
      return '<button class="stat" type="button" data-status="' + k + '" aria-pressed="' + (filter.status === k) + '">' +
        "<b>" + (counts[k] || 0) + "</b><span>" + esc(label) + "</span></button>";
    }).join("");
  };
  $("stats").addEventListener("click", function (e) {
    var b = e.target.closest(".stat");
    if (!b) return;
    filter.status = filter.status === b.dataset.status ? "" : b.dataset.status;
    paint();
  });

  var trackLabel = function (id) {
    var t = F.tracks.filter(function (x) { return x[0] === id; })[0];
    return t ? t[1] : id;
  };

  var paintRows = function (list) {
    $("rows").innerHTML = list.map(function (a) {
      var d = a.data || {};
      return '<tr data-id="' + esc(a.id) + '">' +
        '<td class="who"><button class="open" type="button" data-id="' + esc(a.id) + '"><b>' + esc(fullName(a)) +
        (a.sample ? ' <span class="sample">· ตัวอย่าง</span>' : "") + "</b>" +
        "<small>" + esc([d.nickname, a.email].filter(Boolean).join(" · ")) + "</small></button></td>" +
        "<td>" + esc(d.grade || "–") + "</td>" +
        "<td>" + esc(d.school || "–") + "</td>" +
        "<td>" + esc(d.province || "–") + "</td>" +
        "<td>" + (d.tracks || []).map(function (t) { return '<span class="tag">' + esc(trackLabel(t)) + "</span>"; }).join("") + "</td>" +
        "<td>" + esc(App.fmtDate(when(a), true)) + "</td>" +
        "<td>" + App.statusChip(a.status) + "</td></tr>";
    }).join("");
    $("empty").hidden = list.length > 0;
    $("count").textContent = "แสดง " + list.length + " จาก " + all.length + " ใบสมัคร";
  };

  var paint = function () {
    paintStats();
    paintRows(visible());
  };

  $("rows").addEventListener("click", function (e) {
    var row = e.target.closest("tr[data-id]");
    if (row) showDetail(row.dataset.id);
  });

  /* ---------- detail drawer ---------- */

  var answerHTML = function (f, value) {
    if (f.id === "video") {
      var vid = F.youtubeId(value);
      return vid
        ? '<a href="https://www.youtube.com/watch?v=' + vid + '" target="_blank" rel="noopener noreferrer">' + esc(value) + "</a>"
        : esc(value || "–");
    }
    return esc(F.display(f, value));
  };

  var paintPicker = function () {
    $("status-picker").innerHTML = ORDER.filter(function (k) { return k !== "draft"; }).map(function (k) {
      return '<button type="button" data-status="' + k + '" aria-pressed="' + (picked === k) + '">' + esc(App.STATUS[k].label) + "</button>";
    }).join("");
  };
  $("status-picker").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-status]");
    if (!b) return;
    picked = b.dataset.status;
    paintPicker();
    $("detail-state").textContent = "ยังไม่ได้บันทึก";
  });

  var showDetail = function (id) {
    open = all.filter(function (a) { return a.id === id; })[0];
    if (!open) return;
    var d = open.data || {};
    picked = open.status;
    $("drawer-title").textContent = [d.prefix, fullName(open)].filter(Boolean).join(" ") + (d.nickname ? " (" + d.nickname + ")" : "");
    $("drawer-sub").textContent = [open.email, (open.submittedAt ? "ส่งเมื่อ " : "บันทึกล่าสุด ") + App.fmtDate(when(open), true), open.sample ? "ข้อมูลตัวอย่าง" : ""]
      .filter(Boolean).join(" · ");

    $("drawer-body").innerHTML = '<p style="margin-top:18px">' + App.statusChip(open.status) + "</p>" +
      F.sections.map(function (s) {
        var isLong = s.fields.every(function (f) { return f.type === "textarea"; }) && s.fields.length > 2;
        var rows = s.fields.filter(function (f) { return F.visible(f, d); }).map(function (f) {
          return "<dt>" + esc(f.label) + "</dt><dd>" + answerHTML(f, d[f.id]) + "</dd>";
        }).join("");
        return "<h3>" + esc(s.title) + '</h3><dl class="qa' + (isLong ? " qa--long" : "") + '">' + rows + "</dl>";
      }).join("");

    $("note").value = open.note || "";
    $("detail-state").textContent = "";
    paintPicker();
    if (drawer.showModal) drawer.showModal();
    else drawer.setAttribute("open", "");
    $("drawer-body").scrollTop = 0;
  };

  $("drawer-close").addEventListener("click", function () { drawer.close(); });
  drawer.addEventListener("click", function (e) {
    if (e.target === drawer) drawer.close(); // click on the backdrop
  });
  $("note").addEventListener("input", function () { $("detail-state").textContent = "ยังไม่ได้บันทึก"; });

  $("save-detail").addEventListener("click", function () {
    if (!open) return;
    var btn = this;
    btn.disabled = true;
    $("detail-state").textContent = "กำลังบันทึก…";
    App.api.adminUpdate(open.id, { status: picked, note: $("note").value.trim() }).then(function (updated) {
      all = all.map(function (a) { return a.id === updated.id ? updated : a; });
      open = updated;
      $("detail-state").textContent = "บันทึกแล้ว";
      $("drawer-body").querySelector(".chip").outerHTML = App.statusChip(updated.status);
      paint();
      App.toast("บันทึกสถานะของ " + fullName(updated) + " แล้ว", "success");
    }, function (err) {
      $("detail-state").textContent = "";
      App.toast(err.message, "danger");
    }).then(function () { btn.disabled = false; });
  });

  /* ---------- CSV ---------- */

  $("export").addEventListener("click", function () {
    var list = visible();
    var cols = [
      ["รหัส", function (a) { return a.id; }],
      ["สถานะ", function (a) { return (App.STATUS[a.status] || {}).label || a.status; }],
      ["ส่งเมื่อ", function (a) { return a.submittedAt ? App.fmtDate(a.submittedAt, true) : ""; }],
      ["อีเมล", function (a) { return a.email; }]
    ].concat(fields.map(function (f) {
      return [f.label, function (a) {
        var v = (a.data || {})[f.id];
        if (f.type === "consent") return v ? "ใช่" : "ไม่";
        return v == null || v === "" ? "" : F.display(f, v);
      }];
    })).concat([["บันทึกของทีมงาน", function (a) { return a.note || ""; }]]);

    var cell = function (v) {
      v = String(v == null ? "" : v);
      if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; // keep spreadsheets from running it as a formula
      return '"' + v.replace(/"/g, '""') + '"';
    };
    var lines = [cols.map(function (c) { return cell(c[0]); }).join(",")].concat(list.map(function (a) {
      return cols.map(function (c) { return cell(c[1](a)); }).join(",");
    }));
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    var stamp = new Date().toISOString().slice(0, 10);
    a.href = URL.createObjectURL(blob);
    a.download = "icsyou-applications-" + stamp + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    App.toast("ดาวน์โหลด " + list.length + " ใบสมัครแล้ว", "success");
  });

  $("reset-demo").addEventListener("click", function () {
    if (!App.api.reset) return;
    if (!confirm("ล้างข้อมูลทดลองทั้งหมดในเบราว์เซอร์นี้? (รวมบัญชีที่เข้าสู่ระบบไว้)")) return;
    App.api.reset();
    location.href = App.url("");
  });

  /* ---------- start ---------- */

  App.requireUser().then(function (user) {
    if (user.role !== "staff") {
      $("loading").hidden = true;
      $("denied").hidden = false;
      if (App.demo) {
        $("denied-text").textContent += " · โหมดทดลอง: กด “ใช้บัญชีอื่น” แล้วเข้าสู่ระบบใหม่โดยติ๊ก “เข้าในฐานะทีมงาน”";
      }
      return;
    }
    return App.api.adminList().then(function (list) {
      all = list || [];
      setupFilters();
      paint();
      $("loading").hidden = true;
      $("admin").hidden = false;
    });
  }).catch(function (err) {
    $("loading").className = "notice notice--danger";
    $("loading").textContent = err.status === 403 ? "บัญชีนี้ไม่มีสิทธิ์เข้าถึงหน้านี้" : "โหลดใบสมัครไม่สำเร็จ: " + err.message;
  });
})();
