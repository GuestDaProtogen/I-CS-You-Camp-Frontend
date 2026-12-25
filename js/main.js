/* I CS YOU CAMP — home page enhancements, the page works without them. */

(function () {
  document.documentElement.classList.add("js");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var smooth = reduceMotion ? "auto" : "smooth";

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

  /* ---------- Section pager in the sidebar (01–05) ---------- */
  (function () {
    var pager = document.querySelector(".pager");
    if (!pager) return;

    var nums = Array.prototype.slice.call(pager.querySelectorAll(".pager__num"));
    var sections = nums.map(function (a) {
      return document.querySelector(a.getAttribute("href"));
    });
    var prevBtn = pager.querySelector(".pager__btn--prev");
    var nextBtn = pager.querySelector(".pager__btn--next");
    var label = pager.querySelector(".pager__label");
    var chevrons = document.querySelector(".chevrons");
    var active = -1;
    var lockUntil = 0; // while a click-scroll is gliding, keep showing its target
    var flashTimer = null;

    // height of the mobile top bar (0 on desktop), read from the sections' scroll-margin
    var topOffset = function () {
      return parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0;
    };

    // the section that owns the upper part of the screen
    var sectionAtScroll = function () {
      var line = topOffset() + window.innerHeight * 0.35;
      var idx = 0;
      sections.forEach(function (s, i) {
        if (s.getBoundingClientRect().top <= line) idx = i;
      });
      // at the very bottom, the last section counts even if it is short
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        idx = sections.length - 1;
      }
      return idx;
    };

    var setActive = function (i, flash) {
      if (i === active) return;
      active = i;
      pager.style.setProperty("--i", i);
      nums.forEach(function (a, n) {
        if (n === i) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
      if (label) {
        label.innerHTML = "<b>" + nums[i].textContent.replace(/\D/g, "") + "</b>" + nums[i].dataset.label;
      }
      if (flash && label) {
        pager.classList.add("is-flash");
        clearTimeout(flashTimer);
        flashTimer = setTimeout(function () { pager.classList.remove("is-flash"); }, 1600);
      }
      updateButtons();
    };

    var updateButtons = function () {
      var atTop = window.scrollY < 4;
      prevBtn.disabled = active <= 0 && atTop;
      nextBtn.disabled = active >= sections.length - 1;
      if (chevrons) {
        chevrons.classList.toggle("is-off", nextBtn.disabled);
        var next = sections[Math.min(active + 1, sections.length - 1)];
        chevrons.setAttribute("href", "#" + next.id);
      }
    };

    var goTo = function (i) {
      i = Math.max(0, Math.min(sections.length - 1, i));
      setActive(i, true);
      lockUntil = Date.now() + (reduceMotion ? 0 : 1200);
      sections[i].scrollIntoView({ behavior: smooth, block: "start" });
    };

    var goNext = function () {
      goTo(active + 1);
    };

    // ▲: back to the top of this section first if we are well inside it, otherwise the one before
    var goPrev = function () {
      var top = sections[active].getBoundingClientRect().top - topOffset();
      goTo(top < -window.innerHeight * 0.4 ? active : active - 1);
    };

    prevBtn.addEventListener("click", goPrev);
    nextBtn.addEventListener("click", goNext);

    nums.forEach(function (a, i) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        goTo(i);
      });
    });

    if (chevrons) {
      chevrons.addEventListener("click", function (e) {
        e.preventDefault();
        goNext();
      });
    }

    // scroll events already arrive at most once per frame, and this is only 5 rect reads
    var onScroll = function () {
      if (Date.now() >= lockUntil) setActive(sectionAtScroll(), true);
      updateButtons();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // the glide has ended: from here on the scroll position decides again
    window.addEventListener("scrollend", function () {
      lockUntil = 0;
      onScroll();
    });

    setActive(sectionAtScroll(), false);
  })();

  /* ---------- Activities carousel: endless, auto-advancing ---------- */
  (function () {
    var carousel = document.querySelector(".carousel");
    if (!carousel) return;

    var scope = carousel.closest("section") || document; // the controls live next to the card
    var track = carousel.querySelector(".carousel__track");
    var viewport = carousel.querySelector(".carousel__viewport");
    var dotsBox = scope.querySelector(".carousel__dots");
    var cPrev = scope.querySelector(".carousel__btn--prev");
    var cNext = scope.querySelector(".carousel__btn--next");
    var leads = Array.prototype.slice.call(scope.querySelectorAll(".activity__lead"));
    var originals = Array.prototype.slice.call(track.children);
    var count = originals.length;
    var DELAY = 4200; // a little longer than before: there is a description to read now

    // one copy before and one after, so there is always a card on both sides
    var makeClones = function () {
      return originals.map(function (slide) {
        var c = slide.cloneNode(true);
        c.setAttribute("aria-hidden", "true");
        c.setAttribute("inert", "");
        c.classList.add("is-clone");
        c.querySelectorAll("[aria-describedby]").forEach(function (el) { el.removeAttribute("aria-describedby"); });
        return c;
      });
    };
    makeClones().forEach(function (c) { track.insertBefore(c, originals[0]); });
    makeClones().forEach(function (c) { track.appendChild(c); });

    var slides = Array.prototype.slice.call(track.children);
    var index = count + (parseInt(carousel.dataset.start, 10) || 0);
    var shownReal = -1;
    var lastIndex = index;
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

    // the description on the left follows the card: it leaves the way the card leaves
    var showLead = function (real, dir) {
      if (!leads.length || real === shownReal) return;
      var incoming = leads[real];
      var outgoing = leads[shownReal];
      shownReal = real;
      if (!incoming) return;
      var shift = reduceMotion || !outgoing ? 0 : 48;
      incoming.classList.add("is-instant");
      incoming.style.translate = dir * shift + "px 0";
      void incoming.offsetWidth;
      incoming.classList.remove("is-instant");
      incoming.style.translate = "";
      incoming.classList.add("is-active");
      if (outgoing) {
        outgoing.classList.remove("is-active");
        outgoing.style.translate = -dir * shift + "px 0";
      }
    };

    var step = function () {
      return slides[1].getBoundingClientRect().left - slides[0].getBoundingClientRect().left;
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
      showLead(real, index >= lastIndex ? 1 : -1);
      lastIndex = index;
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

    if (cPrev) cPrev.addEventListener("click", function () { move(-1); restart(); });
    if (cNext) cNext.addEventListener("click", function () { move(1); restart(); });

    // hovering the card or the description, or focusing any control, pauses the auto-advance
    [viewport, leads.length ? leads[0].parentNode : null].forEach(function (el) {
      if (!el) return;
      el.addEventListener("mouseenter", pause);
      el.addEventListener("mouseleave", resume);
    });
    [carousel, dotsBox.parentNode].forEach(function (el) {
      el.addEventListener("focusin", pause);
      el.addEventListener("focusout", resume);
    });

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

    // the first description is already .is-active in the HTML
    shownReal = leads.indexOf(scope.querySelector(".activity__lead.is-active"));
    render();
    void track.offsetWidth;
    carousel.classList.add("is-ready");
    restart();
  })();

  /* ---------- Fade sections in as they scroll into view ---------- */
  var targets = document.querySelectorAll(
    ".about__title, .about__body, .about__art, .eyebrow, .activity__title, .activity__leads, .carousel__controls, .carousel, .timeline__head, .phase, .footer__box > *"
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
