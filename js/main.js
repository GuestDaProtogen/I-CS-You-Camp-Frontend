/* I CS YOU CAMP — small enhancements, the page works without them. */

(function () {
  document.documentElement.classList.add("js");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Mark the current / next phase in กำหนดการ ---------- */
  var phases = Array.prototype.slice.call(document.querySelectorAll(".phase[data-end]"));

  if (phases.length) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var toDate = function (iso) {
      var p = iso.split("-");
      return new Date(+p[0], +p[1] - 1, +p[2]);
    };

    // first phase that has not finished yet; after the camp, keep the last one
    var current = phases.filter(function (el) {
      return toDate(el.dataset.end) >= today;
    })[0] || phases[phases.length - 1];

    phases.forEach(function (el) {
      var on = el === current;
      el.classList.toggle("is-current", on);
      if (on) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    });
  }

  /* ---------- Activities carousel: endless, auto-advancing ---------- */
  var carousel = document.querySelector(".carousel");

  if (carousel) {
    var track = carousel.querySelector(".carousel__track");
    var dotsBox = carousel.querySelector(".carousel__dots");
    var originals = Array.prototype.slice.call(track.children);
    var count = originals.length;
    var DELAY = 3200;

    // one copy before and one after, so there is always a card on both sides
    var makeClones = function () {
      return originals.map(function (slide) {
        var c = slide.cloneNode(true);
        c.setAttribute("aria-hidden", "true");
        c.setAttribute("inert", "");
        c.classList.add("is-clone");
        return c;
      });
    };
    makeClones().forEach(function (c) { track.insertBefore(c, originals[0]); });
    makeClones().forEach(function (c) { track.appendChild(c); });

    var slides = Array.prototype.slice.call(track.children);
    var index = count + (parseInt(carousel.dataset.start, 10) || 0);
    var timer = null;
    var paused = false;

    originals.forEach(function (slide, i) {
      slide.setAttribute("role", "group");
      slide.setAttribute("aria-roledescription", "slide");
      slide.setAttribute("aria-label", i + 1 + " / " + count);
    });

    // dots
    var dots = originals.map(function (slide, i) {
      var b = document.createElement("button");
      b.type = "button";
      var title = slide.querySelector(".activity-card__title");
      b.setAttribute("aria-label", title ? title.textContent : "สไลด์ " + (i + 1));
      b.addEventListener("click", function () {
        goTo(count + i);
        restart();
      });
      dotsBox.appendChild(b);
      return b;
    });

    var step = function () {
      return slides[1].offsetLeft - slides[0].offsetLeft;
    };

    var render = function () {
      track.style.transform = "translateX(" + -index * step() + "px)";
      slides.forEach(function (s, i) {
        s.classList.toggle("is-active", i === index);
      });
      var real = ((index % count) + count) % count;
      dots.forEach(function (d, i) {
        if (i === real) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
    };

    // after sliding into a clone, jump back to the matching original without animating
    var settle = function () {
      if (index >= count * 2 || index < count) {
        index = count + (((index % count) + count) % count);
        carousel.classList.add("is-jumping");
        render();
        void track.offsetWidth; // flush
        carousel.classList.remove("is-jumping");
      }
    };
    track.addEventListener("transitionend", function (e) {
      if (e.target === track && e.propertyName === "transform") settle();
    });

    // transitionend is not guaranteed (background tabs, interrupted slides), so also settle on a timer
    var settleTimer = null;
    var goTo = function (i) {
      index = Math.max(0, Math.min(slides.length - 1, i));
      render();
      clearTimeout(settleTimer);
      if (reduceMotion) settle();
      else settleTimer = setTimeout(settle, 900);
    };
    var move = function (delta) {
      settle(); // never step on from a clone
      goTo(index + delta);
    };

    var restart = function () {
      clearInterval(timer);
      if (reduceMotion || paused) return;
      timer = setInterval(function () {
        if (!document.hidden) move(1);
      }, DELAY);
    };

    var pause = function () { paused = true; clearInterval(timer); };
    var resume = function () { paused = false; restart(); };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", resume);
    carousel.addEventListener("focusin", pause);
    carousel.addEventListener("focusout", resume);

    // swipe on touch screens
    var startX = null;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse") startX = e.clientX;
    });
    track.addEventListener("pointerup", function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) {
        move(dx < 0 ? 1 : -1);
        restart();
      }
    });
    track.addEventListener("pointercancel", function () { startX = null; });

    window.addEventListener("resize", function () {
      carousel.classList.add("is-jumping");
      render();
      void track.offsetWidth;
      carousel.classList.remove("is-jumping");
    });

    render();
    void track.offsetWidth;
    carousel.classList.add("is-ready");
    restart();
  }

  /* ---------- Fade sections in as they scroll into view ---------- */
  var targets = document.querySelectorAll(
    ".about__title, .about__body, .activity__title, .carousel, .timeline__head, .phase, .footer__box > *"
  );

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );

    targets.forEach(function (el) {
      el.classList.add("reveal");
      var phaseIndex = phases.indexOf(el);
      if (phaseIndex > -1) {
        el.style.setProperty("--delay", phaseIndex * 0.12 + "s"); // phases cascade top → bottom
      }
      io.observe(el);
    });
  }
})();
