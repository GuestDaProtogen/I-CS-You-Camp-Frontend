/* login/ — Google sign-in (or the demo form while no Client ID is set). */

(function () {
  "use strict";

  var cfg = App.config;
  var $ = function (id) { return document.getElementById(id); };
  var next = App.safeNext(App.url("profile/"));

  var go = function () { location.replace(next); };
  var fail = function (err) {
    App.toast((err && err.message) || "เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง", "danger");
  };

  /* ---------- in-app browsers (Google refuses to sign in there) ---------- */
  var inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Twitter|MicroMessenger|KAKAOTALK/i.test(navigator.userAgent);
  if (inApp) $("inapp").hidden = false;

  $("copy-link").addEventListener("click", function () {
    var done = function () { App.toast("คัดลอกลิงก์แล้ว นำไปเปิดใน Chrome หรือ Safari ได้เลย", "success"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(location.href).then(done, function () { prompt("คัดลอกลิงก์นี้", location.href); });
    } else {
      prompt("คัดลอกลิงก์นี้", location.href);
    }
  });

  /* ---------- Google Identity Services ---------- */
  var setupGoogle = function () {
    var slot = $("gsi-button");
    slot.hidden = false;

    var s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = function () {
      google.accounts.id.initialize({
        client_id: cfg.googleClientId,
        callback: function (response) {
          App.api.loginGoogle(response.credential, { staff: $("demo-staff").checked }).then(go, fail);
        },
        ux_mode: "popup",
        auto_select: false,
        context: "signin",
        itp_support: true
      });
      google.accounts.id.renderButton(slot, {
        theme: "filled_black",
        size: "large",
        shape: "pill",
        text: "continue_with",
        logo_alignment: "left",
        locale: "th",
        width: Math.min(360, slot.clientWidth || 360)
      });
    };
    s.onerror = function () {
      $("gsi-error").textContent = "โหลดปุ่ม Google ไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วรีเฟรชหน้านี้อีกครั้ง";
    };
    document.head.appendChild(s);
  };

  /* ---------- demo sign-in (no Client ID yet) ---------- */
  var setupDemo = function () {
    var form = $("demo-login");
    form.hidden = false;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("demo-name").value.trim();
      var email = $("demo-email").value.trim();
      var error = $("demo-error");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        error.textContent = "กรอกอีเมลให้ถูกต้อง";
        $("demo-email").closest(".field").classList.add("has-error");
        $("demo-email").focus();
        return;
      }
      error.textContent = "";
      $("demo-email").closest(".field").classList.remove("has-error");
      var btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      App.api.loginDemo({ name: name, email: email, staff: $("demo-staff").checked })
        .then(go, function (err) { btn.disabled = false; fail(err); });
    });
  };

  App.ready.then(function (user) {
    if (user) {
      // already signed in: offer to continue (or switch account)
      $("signin-area").hidden = true;
      $("signed-in").hidden = false;
      $("signed-in-actions").hidden = false;
      $("continue").href = next;
      return;
    }
    if (App.demo) $("staff-row").hidden = false;
    if (cfg.googleClientId) setupGoogle();
    else setupDemo();
  });
})();
