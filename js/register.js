/* register/ — the camp application form (built from js/form-schema.js). */

(function () {
  "use strict";

  var F = window.CAMP_FORM;
  var cfg = App.config;
  var esc = App.esc;
  var $ = function (id) { return document.getElementById(id); };

  var form = $("form");
  var body = $("form-body");
  var nav = $("steps-nav");
  var actions = $("form-actions");
  var saveBtn = $("save-btn");
  var submitBtn = $("submit-btn");
  var saveState = $("save-state");
  var notice = $("notice");
  var dialog = $("confirm-dialog");

  var fields = F.fields();
  var mode = "edit";      // edit: draft + autosave · resubmit: already sent, save with the button · locked
  var touched = {};       // show a field's error only after the user has been there
  var attempted = false;  // …or after a submit attempt
  var dirty = false;
  var saveTimer = null;
  var saving = null;
  var pending = null;

  var ICON = '<svg aria-hidden="true"><use href="#i-info"/></svg>';
  var showNotice = function (tone, html) {
    notice.className = "notice" + (tone ? " notice--" + tone : "");
    notice.innerHTML = ICON + '<div class="notice__body">' + html + "</div>";
    notice.hidden = false;
  };

  /* ---------- build the form ---------- */

  var fieldHTML = function (f) {
    var id = "f-" + f.id;
    var req = f.required ? '<span class="req" aria-hidden="true">*</span>' : "";
    var hint = f.hint ? '<p class="field__hint" id="' + id + '-hint">' + esc(f.hint) + "</p>" : "";
    var err = '<p class="field__error" id="' + id + '-err"></p>';
    var described = (f.hint ? id + "-hint " : "") + id + "-err";
    var cls = "field field--" + (f.width || "m");
    var attrs = 'id="' + id + '" name="' + f.id + '" aria-describedby="' + described + '"' + (f.required ? ' aria-required="true"' : "");
    var max = f.maxLength ? ' maxlength="' + f.maxLength + '"' : "";
    var label = '<label class="field__label" for="' + id + '">' + esc(f.label) + req + "</label>";
    var opts = F.options(f);

    if (f.type === "select") {
      return '<div class="' + cls + '" data-field="' + f.id + '">' + label +
        '<select class="input" ' + attrs + '><option value="">— เลือก —</option>' +
        opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + "</option>"; }).join("") +
        "</select>" + hint + err + "</div>";
    }
    if (f.type === "textarea") {
      return '<div class="' + cls + '" data-field="' + f.id + '">' + label +
        (f.code ? '<pre class="field__code" aria-label="โค้ดของคำถามนี้">' + esc(f.code) + "</pre>" : "") +
        '<textarea class="input" rows="' + (f.rows || 3) + '" ' + attrs + max + "></textarea>" +
        (f.maxLength ? '<span class="field__count" id="' + id + '-count" aria-hidden="true">0/' + f.maxLength + "</span>" : "") +
        hint + err + "</div>";
    }
    if (f.type === "radio" || f.type === "checkboxes") {
      var type = f.type === "radio" ? "radio" : "checkbox";
      return '<fieldset class="' + cls + '" data-field="' + f.id + '" aria-describedby="' + described + '">' +
        "<legend>" + esc(f.label) + req + "</legend>" +
        '<div class="choices">' + opts.map(function (o, k) {
          return '<label class="choice"><input type="' + type + '" name="' + f.id + '" value="' + esc(o[0]) + '" id="' + id + "-" + k + '">' + esc(o[1]) + "</label>";
        }).join("") + "</div>" + hint + err + "</fieldset>";
    }
    if (f.type === "consent") {
      return '<div class="' + cls + '" data-field="' + f.id + '">' +
        '<label class="consent"><input type="checkbox" ' + attrs + "><span>" + esc(f.label) + req + "</span></label>" + err + "</div>";
    }
    var t = f.type === "tel" ? "tel" : f.type === "url" ? "url" : "text";
    return '<div class="' + cls + '" data-field="' + f.id + '">' + label +
      '<input class="input" type="' + t + '" ' + attrs + max +
      (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "") +
      (f.autocomplete ? ' autocomplete="' + f.autocomplete + '"' : "") +
      (t === "tel" ? ' inputmode="tel"' : "") + (t === "url" ? ' inputmode="url" spellcheck="false"' : "") +
      ">" + hint + err + "</div>";
  };

  var render = function () {
    body.innerHTML = F.sections.map(function (s, i) {
      return '<section class="card form-section" id="sec-' + s.id + '" aria-labelledby="sec-' + s.id + '-t">' +
        '<div class="form-section__head"><span class="form-section__num">0' + (i + 1) + "</span>" +
        '<h2 id="sec-' + s.id + '-t">' + esc(s.title) + "</h2>" +
        '<span class="form-section__en" lang="en">' + esc(s.en) + "</span></div>" +
        (s.intro ? '<p class="form-section__intro">' + esc(s.intro) + "</p>" : "") +
        '<div class="form-grid">' + s.fields.map(fieldHTML).join("") + "</div></section>";
    }).join("");

    nav.innerHTML = F.sections.map(function (s, i) {
      return '<a href="#sec-' + s.id + '" data-sec="' + s.id + '"><span class="n">' + (i + 1) + "</span>" + esc(s.title) + "</a>";
    }).join("");
  };

  /* ---------- read / write values ---------- */

  var inputsOf = function (f) { return form.querySelectorAll('[name="' + f.id + '"]'); };

  var collect = function () {
    var data = {};
    fields.forEach(function (f) {
      var els = Array.prototype.slice.call(inputsOf(f));
      if (f.type === "checkboxes") {
        data[f.id] = els.filter(function (i) { return i.checked; }).map(function (i) { return i.value; });
      } else if (f.type === "radio") {
        var hit = els.filter(function (i) { return i.checked; })[0];
        data[f.id] = hit ? hit.value : "";
      } else if (f.type === "consent") {
        data[f.id] = els[0].checked;
      } else {
        data[f.id] = els[0].value.trim();
      }
    });
    return data;
  };

  var fill = function (data) {
    data = data || {};
    fields.forEach(function (f) {
      var v = data[f.id];
      if (v == null) return;
      var els = inputsOf(f);
      if (f.type === "checkboxes") els.forEach(function (i) { i.checked = v.indexOf(i.value) > -1; });
      else if (f.type === "radio") els.forEach(function (i) { i.checked = i.value === v; });
      else if (f.type === "consent") els[0].checked = !!v;
      else els[0].value = v;
    });
  };

  /* ---------- validation + progress ---------- */

  var showError = function (f, msg) {
    var wrap = form.querySelector('[data-field="' + f.id + '"]');
    wrap.classList.toggle("has-error", !!msg);
    $("f-" + f.id + "-err").textContent = msg;
    inputsOf(f).forEach(function (el) {
      if (msg) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
    });
  };

  var refresh = function () {
    var data = collect();
    var total = 0;
    var done = 0;

    fields.forEach(function (f) {
      var wrap = form.querySelector('[data-field="' + f.id + '"]');
      var visible = F.visible(f, data);
      wrap.hidden = !visible;
      var msg = F.check(f, data[f.id], data);
      showError(f, (touched[f.id] || attempted) ? msg : "");
      if (visible && f.required) {
        total++;
        if (!msg) done++;
      }
      var count = $("f-" + f.id + "-count");
      if (count) {
        var len = (data[f.id] || "").length;
        count.textContent = len + "/" + f.maxLength;
        count.classList.toggle("is-over", len > f.maxLength);
      }
    });

    F.sections.forEach(function (s) {
      var link = nav.querySelector('[data-sec="' + s.id + '"]');
      var errs = s.fields.filter(function (f) { return F.check(f, data[f.id], data); }).length;
      link.classList.toggle("is-done", errs === 0);
      link.classList.toggle("has-error", attempted && errs > 0);
    });

    var pct = total ? Math.round((done / total) * 100) : 0;
    $("progress-bar").style.setProperty("--p", pct + "%");
    $("progress-text").textContent = "กรอกแล้ว " + done + " จาก " + total + " ข้อที่จำเป็น";
    return data;
  };

  // which section is on screen → highlighted in the side list
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        nav.querySelectorAll("a").forEach(function (a) {
          a.classList.toggle("is-current", a.dataset.sec === e.target.id.slice(4));
        });
      });
    }, { rootMargin: "-35% 0px -60% 0px" });
  }

  /* ---------- saving ---------- */

  var time = function () {
    return new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
  };

  var setState = function (text, isError) {
    saveState.textContent = text;
    saveState.classList.toggle("is-error", !!isError);
  };

  var save = function () {
    clearTimeout(saveTimer);
    if (mode !== "edit" || !dirty) return saving || Promise.resolve();
    dirty = false;
    setState("กำลังบันทึก…");
    saving = App.api.saveApplication(collect()).then(function () {
      setState("บันทึกร่างแล้ว " + time() + " น.");
    }, function (err) {
      dirty = true;
      setState("บันทึกไม่สำเร็จ: " + err.message, true);
    }).then(function () { saving = null; });
    return saving;
  };

  var onEdit = function (e) {
    if (mode === "locked") return;
    var name = e.target.name;
    if (name && e.type === "change") touched[name] = true;
    dirty = true;
    refresh();
    if (mode === "edit") {
      setState("มีการแก้ไขที่ยังไม่ได้บันทึก");
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 1200);
    } else {
      setState("มีการแก้ไข · กด “บันทึกการแก้ไข” เพื่อส่งใบสมัครฉบับใหม่");
    }
  };
  form.addEventListener("input", onEdit);
  form.addEventListener("change", onEdit);
  form.addEventListener("focusout", function (e) {
    if (e.target.name && !touched[e.target.name]) {
      touched[e.target.name] = true;
      refresh();
    }
  });

  saveBtn.addEventListener("click", function () {
    dirty = true;
    save().then(function () { if (!dirty) App.toast("บันทึกร่างแล้ว", "success"); });
  });

  // leaving the page: flush the draft, or warn about unsent edits
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") save();
  });
  window.addEventListener("beforeunload", function (e) {
    if ((dirty && mode === "resubmit") || saving) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  /* ---------- submit ---------- */

  var doSubmit = function (data) {
    clearTimeout(saveTimer);
    submitBtn.disabled = true;
    saveBtn.disabled = true;
    setState("กำลังส่งใบสมัคร…");
    App.api.submitApplication(data).then(function () {
      dirty = false;
      location.href = App.url("profile/") + "?submitted=1";
    }, function (err) {
      submitBtn.disabled = false;
      saveBtn.disabled = false;
      setState("ส่งไม่สำเร็จ: " + err.message, true);
      App.toast(err.message, "danger");
    });
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (mode === "locked") return;
    attempted = true;
    var data = refresh();
    var bad = fields.filter(function (f) { return F.check(f, data[f.id], data); });
    if (bad.length) {
      App.toast("ยังกรอกไม่ครบหรือไม่ถูกต้อง " + bad.length + " ข้อ", "danger");
      var first = form.querySelector('[data-field="' + bad[0].id + '"]');
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      var focusable = first.querySelector("input, select, textarea");
      if (focusable) setTimeout(function () { focusable.focus({ preventScroll: true }); }, 350);
      return;
    }
    pending = data;
    if (dialog.showModal) {
      dialog.returnValue = "";
      dialog.showModal();
    } else if (confirm("ส่งใบสมัครเลยไหม?")) {
      doSubmit(pending);
    }
  });
  // the dialog's own form (method="dialog") closes it; the OK button sends
  dialog.querySelector('button[value="ok"]').addEventListener("click", function () {
    if (pending) doSubmit(pending);
  });

  /* ---------- modes ---------- */

  var setMode = function (app) {
    var status = app ? app.status : "none";
    var reg = cfg.registration;
    var state = App.windowState(reg);
    var closes = App.fmtDay(reg.closes);
    var opens = App.fmtDay(reg.opens);

    if (["passed", "reserve", "failed", "confirmed", "declined"].indexOf(status) > -1) {
      mode = "locked";
      showNotice("", "<strong>ประกาศผลการคัดเลือกแล้ว</strong> ใบสมัครนี้แก้ไขไม่ได้อีก " +
        '<a href="' + App.url("profile/") + '">ดูผลที่หน้าโปรไฟล์</a>');
    } else if (!App.canAct(reg)) {
      mode = "locked";
      showNotice("warn", state === "before"
        ? "<strong>ยังไม่เปิดรับสมัคร</strong> เปิดรับวันที่ " + esc(opens) + " ถึง " + esc(closes)
        : "<strong>ปิดรับสมัครแล้ว</strong> เมื่อวันที่ " + esc(closes) +
          (status === "submitted" ? " · ใบสมัครของน้องส่งเรียบร้อย รอประกาศผลได้เลย" : ""));
    } else if (status === "submitted") {
      mode = "resubmit";
      showNotice("success", "<strong>ส่งใบสมัครแล้ว</strong> เมื่อ " + esc(App.fmtDate(app.submittedAt, true)) +
        " · ยังแก้ไขได้ถึง " + esc(closes) + " แก้แล้วกด “บันทึกการแก้ไข”");
    } else {
      mode = "edit";
      if (state !== "open") {
        showNotice("warn", "<strong>ช่วงรับสมัครจริง: " + esc(App.fmtRange(reg)) + "</strong> · โหมดทดลองเปิดให้ลองกรอกได้ก่อน");
      }
    }

    body.disabled = mode === "locked";
    actions.hidden = mode === "locked";
    saveBtn.hidden = mode !== "edit";
    submitBtn.textContent = mode === "resubmit" ? "บันทึกการแก้ไข" : "ส่งใบสมัคร";
    document.getElementById("confirm-title").textContent = mode === "resubmit" ? "บันทึกการแก้ไขใบสมัคร?" : "ส่งใบสมัครเลยไหม?";
    if (app && app.updatedAt && mode === "edit") setState("บันทึกร่างล่าสุด " + App.fmtDate(app.updatedAt, true));
  };

  /* ---------- start ---------- */

  App.requireUser().then(function (user) {
    return App.api.myApplication().then(function (app) {
      render();
      var data = app && app.data;
      if (!data) {
        // start with the name from the Google account
        var parts = String(user.name || "").trim().split(/\s+/);
        data = { firstName: parts[0] || "", lastName: parts.slice(1).join(" ") };
      }
      fill(data);
      setMode(app);
      if (app) fields.forEach(function (f) { if (app.data && app.data[f.id] != null && app.data[f.id] !== "") touched[f.id] = true; });
      refresh();
      $("loading").hidden = true;
      body.hidden = false;
      if (spy) body.querySelectorAll(".form-section").forEach(function (s) { spy.observe(s); });
    });
  }).catch(function (err) {
    $("loading").className = "notice notice--danger";
    $("loading").textContent = "โหลดใบสมัครไม่สำเร็จ: " + err.message;
  });
})();
