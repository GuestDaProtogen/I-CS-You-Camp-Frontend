/* profile/ — account, application status / result, confirmation, schedule. */

(function () {
  "use strict";

  var F = window.CAMP_FORM;
  var cfg = App.config;
  var esc = App.esc;
  var $ = function (id) { return document.getElementById(id); };
  var dialog = $("respond-dialog");
  var answer = null; // true = confirm, false = decline

  // back from the form: say thanks once
  if (new URLSearchParams(location.search).get("submitted")) {
    $("flash").hidden = false;
    history.replaceState(null, "", location.pathname);
  }

  var link = function (href, text, cls) {
    return '<a class="button' + (cls ? " " + cls : "") + '" href="' + href + '">' + esc(text) + "</a>";
  };
  var button = function (id, text, cls) {
    return '<button class="button' + (cls ? " " + cls : "") + '" type="button" id="' + id + '">' + esc(text) + "</button>";
  };

  /* ---------- status card ---------- */
  var statusCard = function (app) {
    var s = app ? app.status : "none";
    var reg = cfg.registration;
    var regText = App.fmtRange(reg);
    var closes = App.fmtDay(reg.closes);
    var announce = App.fmtDay(cfg.announce);
    var campText = App.fmtRange(cfg.camp);
    var form = App.url("register/");
    var title = "";
    var text = [];
    var acts = [];

    if (s === "none") {
      title = "ยังไม่ได้สมัคร";
      text.push("เปิดรับสมัคร " + regText + " ใช้เวลากรอกประมาณ 30–45 นาที ระบบบันทึกร่างให้ระหว่างกรอก");
      acts.push(link(form, "เริ่มกรอกใบสมัคร", "button--primary"));
    } else if (s === "draft") {
      title = "ใบสมัครยังไม่ได้ส่ง";
      text.push("กรอกต่อให้ครบแล้วกดส่งภายใน " + closes);
      if (app.updatedAt) text.push("บันทึกร่างล่าสุด " + App.fmtDate(app.updatedAt, true));
      acts.push(link(form, "กรอกใบสมัครต่อ", "button--primary"));
    } else if (s === "submitted") {
      title = "ส่งใบสมัครเรียบร้อย";
      text.push("ประกาศผลวันที่ " + announce + " กลับมาดูผลที่หน้านี้ด้วยบัญชี Google เดิม");
      acts.push(link(form, App.canAct(reg) ? "ดู / แก้ไขใบสมัคร" : "ดูใบสมัคร"));
    } else if (s === "passed") {
      var win = App.windowState(cfg.confirm) !== "after" ? cfg.confirm : cfg.reserveConfirm;
      title = "ยินดีด้วย! น้องผ่านการคัดเลือก";
      if (App.canAct(cfg.confirm) || App.canAct(cfg.reserveConfirm)) {
        text.push("กรุณายืนยันสิทธิ์เข้าค่ายภายใน " + App.fmtDay(win.closes) + " ถ้าไม่ยืนยันภายในเวลา สิทธิ์จะส่งต่อให้ตัวสำรอง");
        acts.push(button("accept", "ยืนยันสิทธิ์เข้าค่าย", "button--primary"));
        acts.push(button("decline", "สละสิทธิ์", "button--danger"));
      } else {
        text.push(App.windowState(cfg.confirm) === "before"
          ? "ยืนยันสิทธิ์ได้ช่วง " + App.fmtRange(cfg.confirm)
          : "หมดเวลายืนยันสิทธิ์แล้ว หากมีข้อสงสัยติดต่อทีมงาน");
      }
    } else if (s === "reserve") {
      title = "น้องเป็นตัวสำรอง";
      text.push("ถ้ามีที่ว่าง ทีมงานจะเปลี่ยนสถานะเป็น “ผ่านการคัดเลือก” และให้ยืนยันสิทธิ์ช่วง " + App.fmtRange(cfg.reserveConfirm));
      text.push("แวะกลับมาเช็กหน้านี้อีกครั้งนะ");
    } else if (s === "failed") {
      title = "ขอบคุณที่สมัครนะ";
      text.push("รอบนี้น้องยังไม่ผ่านการคัดเลือก แต่ความตั้งใจของน้องมีค่ามาก หวังว่าจะได้เจอกันในกิจกรรมครั้งต่อไป");
    } else if (s === "confirmed") {
      title = "ยืนยันสิทธิ์แล้ว เจอกันที่ค่าย!";
      text.push("ค่ายจัดวันที่ " + campText + " รายละเอียดการเดินทางและสิ่งที่ต้องเตรียมจะแจ้งทางอีเมลและเบอร์โทรที่ให้ไว้");
    } else if (s === "declined") {
      title = "สละสิทธิ์แล้ว";
      text.push("ขอบคุณที่แจ้งให้ทราบ หวังว่าจะได้เจอกันในโอกาสหน้า");
    }

    $("status-card").innerHTML =
      App.statusChip(s) +
      "<h2>" + esc(title) + "</h2>" +
      text.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") +
      (acts.length ? '<div class="actions">' + acts.join("") + "</div>" : "");

    var accept = $("accept");
    var decline = $("decline");
    if (accept) accept.addEventListener("click", function () { ask(true); });
    if (decline) decline.addEventListener("click", function () { ask(false); });
  };

  /* ---------- confirm / decline ---------- */
  var ask = function (yes) {
    answer = yes;
    $("respond-title").textContent = yes ? "ยืนยันสิทธิ์เข้าค่าย?" : "สละสิทธิ์เข้าค่าย?";
    $("respond-text").textContent = yes
      ? "ยืนยันว่าน้องจะเข้าร่วมค่ายครบทั้ง 3 วัน 2 คืน (" + App.fmtRange(cfg.camp) + ")"
      : "เมื่อสละสิทธิ์แล้ว สิทธิ์จะส่งต่อให้ตัวสำรองทันที และยกเลิกไม่ได้";
    $("respond-ok").textContent = yes ? "ยืนยันสิทธิ์" : "สละสิทธิ์";
    $("respond-ok").className = "button " + (yes ? "button--primary" : "button--danger");
    if (dialog.showModal) {
      dialog.returnValue = "";
      dialog.showModal();
    } else if (confirm($("respond-title").textContent)) {
      respond();
    }
  };
  var respond = function () {
    App.api.respond(answer).then(function (app) {
      App.toast(answer ? "ยืนยันสิทธิ์เรียบร้อย เจอกันที่ค่าย!" : "สละสิทธิ์เรียบร้อย", "success");
      paint(app);
    }, function (err) { App.toast(err.message, "danger"); });
  };
  // the dialog's own form (method="dialog") closes it; the OK button acts
  $("respond-ok").addEventListener("click", respond);

  /* ---------- summary ---------- */
  var summary = function (app) {
    var card = $("summary-card");
    if (!app || !app.data) { card.hidden = true; return; }
    var d = app.data;
    var byId = {};
    F.fields().forEach(function (f) { byId[f.id] = f; });
    var row = function (label, html) { return "<dt>" + esc(label) + "</dt><dd>" + html + "</dd>"; };
    var show = function (id) { return esc(F.display(byId[id], d[id])); };
    var vid = F.youtubeId(d.video);

    $("summary").innerHTML =
      row("ชื่อ-นามสกุล", esc([d.prefix, d.firstName, d.lastName].filter(Boolean).join(" ") || "–")) +
      row("ชื่อเล่น", show("nickname")) +
      row("ระดับชั้น", show("grade")) +
      row("โรงเรียน", show("school") + (d.province ? " · " + esc(d.province) : "")) +
      row("สายที่สนใจ", show("tracks")) +
      row("คลิปแนะนำตัว", vid
        ? '<a href="https://www.youtube.com/watch?v=' + vid + '" target="_blank" rel="noopener noreferrer">เปิดคลิปบน YouTube</a>'
        : "–") +
      row(app.submittedAt ? "ส่งเมื่อ" : "บันทึกล่าสุด", esc(App.fmtDate(app.submittedAt || app.updatedAt, true)));
    card.hidden = false;
  };

  /* ---------- schedule (PHASE 1–5) ---------- */
  var phases = function () {
    var dayEnd = function (iso) { return new Date(Date.parse(iso) + 86399000).toISOString(); };
    var list = [
      ["เปิดรับสมัคร", cfg.registration],
      ["ประกาศผล", { opens: cfg.announce, closes: dayEnd(cfg.announce) }],
      ["ยืนยันสิทธิ์", cfg.confirm],
      ["ยืนยันสิทธิ์ตัวสำรอง", cfg.reserveConfirm],
      ["เข้าค่าย", cfg.camp]
    ];
    var found = false;
    $("phases").innerHTML = list.map(function (p) {
      var state = App.windowState(p[1]);
      var cls = "";
      if (state === "after") cls = "is-done";
      else if (!found) { cls = "is-current"; found = true; }
      return '<li class="' + cls + '"' + (cls === "is-current" ? ' aria-current="step"' : "") + "><i></i><b>" + esc(p[0]) + "</b><span>" + esc(App.fmtRange(p[1])) + "</span></li>";
    }).join("");
  };

  var paint = function (app) {
    statusCard(app);
    summary(app);
  };

  App.requireUser().then(function (user) {
    $("role-chip").innerHTML = user.role === "staff" ? '<span class="chip chip--info">ทีมงาน</span>' : "";
    return App.api.myApplication().then(function (app) {
      paint(app);
      phases();
      $("loading").hidden = true;
      $("profile").hidden = false;
    });
  }).catch(function (err) {
    $("loading").className = "notice notice--danger";
    $("loading").textContent = "โหลดข้อมูลไม่สำเร็จ: " + err.message;
  });
})();
