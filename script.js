// ===== ANIMAZIONI E NAVIGAZIONE =====
document.addEventListener("DOMContentLoaded", () => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scrollBehavior = () => reducedMotion.matches ? "instant" : "smooth";
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("show");
      if (entry.target.classList.contains("intro-text")) entry.target.classList.add("animate");
      revealObserver.unobserve(entry.target);
    }
  }, { threshold: 0.12 });

  document.querySelectorAll(".reveal, .reveal-img, .intro-text").forEach(el => revealObserver.observe(el));

  const floatingBtn = document.querySelector(".floating-btn");
  if (floatingBtn) {
    floatingBtn.addEventListener("click", event => {
      event.preventDefault();
      document.getElementById("rsvp")?.scrollIntoView({ behavior: scrollBehavior() });
    });
    let pending = false;
    const updateFloating = () => {
      floatingBtn.classList.toggle("show", window.scrollY > 300);
      pending = false;
    };
    window.addEventListener("scroll", () => {
      if (!pending) {
        pending = true;
        requestAnimationFrame(updateFloating);
      }
    }, { passive: true });
    updateFloating();
  }

  document.getElementById("scrollBtn")?.addEventListener("click", () => {
    window.scrollTo({ top: window.innerHeight, behavior: scrollBehavior() });
  });
  document.querySelectorAll(".scroll-next").forEach(arrow => {
    arrow.addEventListener("click", () => {
      const current = arrow.closest("section, .story-block, .intro-text");
      const next = arrow.dataset.scrollTarget
        ? document.querySelector(arrow.dataset.scrollTarget)
        : current?.nextElementSibling;
      next?.scrollIntoView({ behavior: scrollBehavior() });
    });
  });

  // ===== AVANZAMENTO DELLA LETTURA =====
  const readingProgress = document.getElementById("readingProgress");
  const progressFill = readingProgress?.querySelector(".reading-progress-fill");
  const storyStart = document.querySelector(".intro-text");
  if (readingProgress && progressFill && storyStart) {
    let scheduled = false;
    const updateProgress = () => {
      scheduled = false;
      const start = storyStart.offsetTop;
      const end = Math.max(start + 1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, (window.scrollY - start) / (end - start)));
      progressFill.style.transform = "scaleX(" + ratio + ")";
      readingProgress.classList.toggle("is-visible", window.scrollY >= start - 2 && end > start + 1);
    };
    const scheduleProgress = () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(updateProgress);
      }
    };
    window.addEventListener("scroll", scheduleProgress, { passive: true });
    window.addEventListener("resize", scheduleProgress, { passive: true });
    window.addEventListener("load", scheduleProgress);
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(scheduleProgress).observe(document.body);
    scheduleProgress();
  }

  // Timeline: leggi la geometria stabile delle carte, poi aggiorna solo
  // opacità e trasformazioni. Nessun filtro blur durante lo swipe.
  const container = document.querySelector(".timeline-scroll");
  const cards = [...document.querySelectorAll(".timeline-scroll .timeline-card")];
  const dots = [...document.querySelectorAll(".timeline-dots .dot")];
  if (container && cards.length) {
    let pending = false;
    let activeIndex = -1;
    const updateTimeline = () => {
      pending = false;
      const center = container.scrollLeft + container.clientWidth / 2;
      const maxDist = Math.max(container.clientWidth * 0.55, 1);
      const distances = cards.map(card => Math.abs(card.offsetLeft + card.offsetWidth / 2 - center));
      let closest = 0;
      distances.forEach((distance, i) => {
        if (distance < distances[closest]) closest = i;
        const factor = Math.min(distance / maxDist, 1);
        cards[i].style.opacity = reducedMotion.matches ? "1" : String(1 - factor * 0.32);
        cards[i].style.transform = reducedMotion.matches ? "none" : "scale(" + (1 - factor * 0.045) + ")";
      });
      if (closest !== activeIndex) {
        dots.forEach((dot, i) => {
          dot.classList.toggle("active", i === closest);
          if (i === closest) dot.setAttribute("aria-current", "true");
          else dot.removeAttribute("aria-current");
        });
        cards.forEach((card, i) => card.classList.toggle("is-current", i === closest));
        activeIndex = closest;
      }
    };
    const schedule = () => {
      if (!pending) {
        pending = true;
        requestAnimationFrame(updateTimeline);
      }
    };
    dots.forEach((dot, i) => {
      dot.addEventListener("click", () => {
        const card = cards[i];
        if (!card) return;
        const left = card.offsetLeft + card.offsetWidth / 2 - container.clientWidth / 2;
        container.scrollTo({ left: Math.max(0, left), behavior: scrollBehavior() });
        schedule();
      });
    });
    container.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(schedule).observe(container);
    schedule();
  }

  const rowsObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        rowsObserver.unobserve(entry.target);
      }
    }
  });
  document.querySelectorAll(".timeline-row").forEach(row => rowsObserver.observe(row));

  // ===== COUNTDOWN: orario italiano della cerimonia =====
  const weddingTime = Date.parse("2027-05-07T13:00:00+02:00");
  const countdownFields = ["days", "hours", "minutes", "seconds"].map(id => document.getElementById(id));
  const countdownNote = document.getElementById("countdownNote");
  function updateCountdown() {
    const total = Math.max(0, Math.floor((weddingTime - Date.now()) / 1000));
    const values = [Math.floor(total / 86400), Math.floor(total / 3600) % 24, Math.floor(total / 60) % 60, total % 60];
    countdownFields.forEach((field, i) => {
      const value = String(values[i]).padStart(2, "0");
      if (field && field.textContent !== value) field.textContent = value;
    });
    if (total === 0 && countdownNote) countdownNote.textContent = "Il nostro grande giorno è arrivato!";
  }

  // ===== LOCATION: dissolvenze senza fotogrammi vuoti =====
  const locationCarousel = document.querySelector(".location-carousel");
  const slides = [...document.querySelectorAll(".location-carousel .carousel-track img")];
  const toggleCarousel = locationCarousel?.querySelector(".location-carousel-toggle");
  if (locationCarousel && slides.length && toggleCarousel) {
    let index = 0;
    let timer = null;
    let fadeTimer = null;
    let visible = false;
    let paused = reducedMotion.matches;
    const ready = img => img.complete && img.naturalWidth > 0;
    const setToggle = () => {
      toggleCarousel.textContent = paused ? "Riprendi" : "Pausa";
      toggleCarousel.setAttribute("aria-label", paused ? "Riprendi le foto della location" : "Metti in pausa le foto della location");
    };

    const showNext = () => {
      if (fadeTimer !== null) return;
      let nextIndex = index;
      for (let n = 1; n < slides.length; n++) {
        const candidate = (index + n) % slides.length;
        if (ready(slides[candidate])) {
          nextIndex = candidate;
          break;
        }
      }
      if (nextIndex === index) return;
      const old = slides[index];
      const incoming = slides[nextIndex];
      old.classList.add("is-outgoing");
      old.classList.remove("is-active");
      old.setAttribute("aria-hidden", "true");
      incoming.classList.add("is-active");
      incoming.removeAttribute("aria-hidden");
      index = nextIndex;
      if (reducedMotion.matches) old.classList.remove("is-outgoing");
      else {
        fadeTimer = setTimeout(() => {
          old.classList.remove("is-outgoing");
          fadeTimer = null;
        }, 950);
      }
    };

    const syncCarousel = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
      if (!visible || document.hidden || paused) return;
      timer = setInterval(showNext, 4500);
    };
    const carouselObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncCarousel();
    }, { threshold: 0.25 });
    carouselObserver.observe(locationCarousel);
    toggleCarousel.addEventListener("click", () => {
      paused = !paused;
      setToggle();
      syncCarousel();
    });
    document.addEventListener("visibilitychange", syncCarousel);
    const onMotionChange = () => {
      if (reducedMotion.matches) {
        paused = true;
        setToggle();
        syncCarousel();
      }
    };
    if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", onMotionChange);
    else reducedMotion.addListener(onMotionChange);
    setToggle();
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

  

});
// ===== CHAT: messaggi animati senza spostare il layout =====
document.addEventListener("DOMContentLoaded", () => {
  const chatSection = document.querySelector(".reveal-chat");
  if (!chatSection) return;
  const messages = [...chatSection.querySelectorAll(".msg")];
  const typing = chatSection.querySelector(".typing");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let started = false;
  const chatObserver = new IntersectionObserver(entries => {
    if (started || !entries.some(entry => entry.isIntersecting)) return;
    started = true;
    chatObserver.disconnect();
    if (reduced.matches || !typing) {
      messages.forEach(msg => msg.classList.add("is-visible"));
      return;
    }
    let i = 0;
    const next = () => {
      if (i >= messages.length) return;
      const msg = messages[i++];
      const show = () => {
        typing.style.display = "none";
        msg.classList.add("is-visible");
        setTimeout(next, 350);
      };
      if (msg.classList.contains("system") || msg.classList.contains("highlight")) {
        show();
        return;
      }
      typing.classList.toggle("right", msg.classList.contains("right"));
      typing.classList.toggle("left", !msg.classList.contains("right"));
      typing.style.top = (msg.offsetTop + 1) + "px";
      typing.style.display = "block";
      setTimeout(show, 650);
    };
    next();
  }, { threshold: 0.15 });
  chatObserver.observe(chatSection);
});

// ===== GALLERIA: foto a schermo intero, swipe e tastiera =====
document.addEventListener("DOMContentLoaded", () => {
  const grid = document.querySelector("#gallery .gallery-grid");
  if (!grid) return;
  const items = [...grid.querySelectorAll(".gallery-item")].filter(item => item.querySelector("img"));
  if (!items.length) return;

  // Conserva tutte le foto già definite nell'HTML. Le foto aggiunte restano
  // nell'album, ma non allungano la pagina né creano miniature inutili.
  const previewCount = Math.min(3, items.length);
  const remaining = items.length - previewCount;
  const photoSource = item => {
    const image = item.querySelector("img");
    return image.getAttribute("data-src") || image.currentSrc || image.src;
  };
  const photos = items.map(photoSource);
  const previews = items.slice(0, previewCount);
  grid.classList.add("is-album");
  previews.forEach(item => {
    const img = item.querySelector("img");
    if (img.getAttribute("data-src") && !img.getAttribute("src")) {
      img.loading = "lazy";
      img.src = img.getAttribute("data-src");
    }
  });
  items.slice(previewCount).forEach(item => item.remove());

  if (remaining > 0) {
    const more = document.createElement("span");
    more.className = "album-more";
    more.setAttribute("aria-hidden", "true");
    const number = document.createElement("strong");
    number.textContent = "+" + remaining;
    const label = document.createElement("span");
    label.textContent = remaining === 1 ? "Altra foto" : "Altre foto";
    more.append(number, label);
    previews[previewCount - 1].appendChild(more);
  }
  const albumButton = document.createElement("button");
  albumButton.type = "button";
  albumButton.className = "album-open";
  albumButton.textContent = "Sfoglia l’album";
  albumButton.setAttribute("aria-label", "Sfoglia l’album di " + items.length + " fotografie");
  grid.insertAdjacentElement("afterend", albumButton);

  const viewer = document.createElement("dialog");
  viewer.className = "gallery-viewer";
  viewer.setAttribute("aria-label", "Galleria Pre-Wedding");
  viewer.innerHTML = `
    <div class="gallery-viewer-header">
      <span class="gallery-viewer-title">Pre-Wedding</span>
      <span class="gallery-viewer-count" aria-live="polite"></span>
      <button class="gallery-viewer-close" type="button" aria-label="Chiudi galleria">×</button>
    </div>
    <div class="gallery-viewer-stage">
      <div class="gallery-viewer-image"></div>
      <p class="gallery-viewer-status" role="status"></p>
      <button class="gallery-viewer-prev" type="button" aria-label="Foto precedente">‹</button>
      <button class="gallery-viewer-next" type="button" aria-label="Foto successiva">›</button>
    </div>
    <p class="gallery-viewer-hint">Scorri o usa le frecce</p>
  `;
  document.body.appendChild(viewer);

  const imageFrame = viewer.querySelector(".gallery-viewer-image");
  const status = viewer.querySelector(".gallery-viewer-status");
  const counter = viewer.querySelector(".gallery-viewer-count");
  const stage = viewer.querySelector(".gallery-viewer-stage");
  const closeButton = viewer.querySelector(".gallery-viewer-close");
  const prev = viewer.querySelector(".gallery-viewer-prev");
  const next = viewer.querySelector(".gallery-viewer-next");
  let current = 0;
  let opener = null;
  let gesture = null;

  function showPhoto(index) {
    current = (index + items.length) % items.length;
    const img = document.createElement("img");
    img.alt = "Foto Pre-Wedding " + (current + 1);
    img.draggable = false;
    img.decoding = "async";
    counter.textContent = (current + 1) + " / " + items.length;
    status.textContent = "Caricamento…";
    imageFrame.replaceChildren(img);
    img.addEventListener("load", () => {
      if (imageFrame.firstElementChild === img) {
        status.textContent = "";
        img.classList.add("is-loaded");
      }
    });
    img.addEventListener("error", () => {
      if (imageFrame.firstElementChild === img) status.textContent = "Foto non disponibile";
    });
    img.src = photos[current];
  }

  function openViewer(index, item) {
    if (viewer.open) return;
    opener = item;
    if (typeof viewer.showModal === "function") viewer.showModal();
    else viewer.setAttribute("open", "");
    document.documentElement.classList.add("gallery-viewer-open");
    showPhoto(index);
    closeButton.focus({ preventScroll: true });
  }
  function finishClose() {
    document.documentElement.classList.remove("gallery-viewer-open");
    imageFrame.replaceChildren();
    gesture = null;
    opener?.focus({ preventScroll: true });
  }
  function closeViewer() {
    if (!viewer.open) return;
    if (typeof viewer.close === "function") viewer.close();
    else {
      viewer.removeAttribute("open");
      finishClose();
    }
  }

  previews.forEach((item, index) => {
    const isMore = remaining > 0 && index === previewCount - 1;
    const targetIndex = isMore ? previewCount : index;
    item.setAttribute("role", "button");
    item.setAttribute("tabindex", "0");
    item.setAttribute("aria-label", isMore
      ? "Scopri le altre " + remaining + " fotografie"
      : "Apri foto " + (index + 1) + " di " + items.length);
    item.addEventListener("click", () => openViewer(targetIndex, item));
    item.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openViewer(targetIndex, item);
      }
    });
  });
  albumButton.addEventListener("click", () => openViewer(0, albumButton));
  prev.addEventListener("click", () => showPhoto(current - 1));
  next.addEventListener("click", () => showPhoto(current + 1));
  closeButton.addEventListener("click", closeViewer);
  viewer.addEventListener("close", finishClose);
  viewer.addEventListener("cancel", event => {
    event.preventDefault();
    closeViewer();
  });
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showPhoto(current - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      showPhoto(current + 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeViewer();
    }
  });

  // Tocchi orizzontali: una foto per gesto, senza interferire con pinch zoom.
  stage.addEventListener("pointerdown", event => {
    if (!event.isPrimary) { gesture = null; return; }
    if (event.target.closest("button")) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    stage.setPointerCapture?.(event.pointerId);
  });
  stage.addEventListener("pointerup", event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = null;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      showPhoto(current + (dx < 0 ? 1 : -1));
    }
  });
  stage.addEventListener("pointercancel", () => { gesture = null; });
});

// ===== APERTURA CINEMATOGRAFICA =====
// Il file video resta orizzontale: è il dispositivo a cambiare orientamento.
(() => {
  const byId = id => document.getElementById(id);
  const intro = byId("intro");
  const seal = byId("sealBtn");
  const hero = byId("cinemaHero");
  const video = byId("bg-video");
  if (!intro || !seal || !hero || !video) return;

  const rotate = byId("cinemaRotate");
  const play = byId("cinemaPlay");
  const error = byId("cinemaError");
  const end = byId("cinemaEnd");
  const controls = byId("cinemaControls");
  const playBtn = byId("cinemaPlayBtn");
  const pauseBtn = byId("cinemaPause");
  const continueBtn = byId("cinemaContinue");
  const endMessage = byId("cinemaEndMessage");
  const returnSkip = byId("cinemaReturnSkip");
  const storageKey = "dk-wedding-film-v1";
  function rememberFilm() {
    try { window.localStorage.setItem(storageKey, "1"); } catch (error) { /* storage unavailable */ }
  }
  function returningVisitor() {
    try { return window.localStorage.getItem(storageKey) === "1"; } catch (error) { return false; }
  }
  const portrait = window.matchMedia("(orientation: portrait)");
  const handheld = () => window.matchMedia("(pointer: coarse)").matches ||
    window.matchMedia("(max-width: 760px)").matches;
  const panels = [rotate, play, error, end, controls];
  let state = "intro";
  let attempt = 0;
  let waitForPortrait = false;
  let locked = false;
  const rest = [];
  for (let el = hero.nextElementSibling; el; el = el.nextElementSibling) {
    if (!["SCRIPT", "STYLE"].includes(el.tagName)) rest.push(el);
  }

  function lockPage() {
    if (locked) return;
    locked = true;
    document.documentElement.classList.add("cinema-locked");
    rest.forEach(el => { el.inert = true; });
  }

  function unlockPage() {
    locked = false;
    document.documentElement.classList.remove("cinema-locked");
    rest.forEach(el => { el.inert = false; });
  }

  function show(next) {
    state = next;
    hero.dataset.cinemaState = next;
    const visible = { rotate, play, error, playing: controls, end, home: end }[next];
    panels.forEach(panel => {
      panel.hidden = panel !== visible;
    });
  }

  function closeIntro() {
    if (intro.hidden || intro.classList.contains("reveal")) return;
    seal.classList.add("open");
    intro.classList.add("reveal");
    setTimeout(() => { intro.hidden = true; }, 750);
  }

  function fail() {
    attempt++;
    video.pause();
    waitForPortrait = false;
    show("error");
    byId("cinemaErrorContinue").focus({ preventScroll: true });
  }

  function startPlayback() {
    const currentAttempt = ++attempt;
    waitForPortrait = false;
    if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      fail();
      return;
    }
    video.muted = false;
    video.defaultMuted = false;
    video.playsInline = true;
    pauseBtn.textContent = "Pausa";
    show("playing");

    // play() called directly from click where possible. After rotation,
    // a browser may require a new explicit gesture to enable sound.
    Promise.resolve(video.play()).then(() => {
      if (currentAttempt === attempt && state === "playing") {
        pauseBtn.textContent = "Pausa";
      }
    }).catch(err => {
      if (currentAttempt !== attempt || state !== "playing") return;
      if (video.error || err.name === "NotSupportedError") {
        fail();
      } else {
        show("play");
        playBtn.focus({ preventScroll: true });
      }
    });
  }

  function begin() {
    attempt++;
    lockPage();
    window.scrollTo({ top: 0, behavior: "instant" });
    closeIntro();
    if (video.ended || video.currentTime > 0) video.currentTime = 0;
    if (handheld() && portrait.matches) {
      show("rotate");
      byId("cinemaPortrait").focus({ preventScroll: true });
    } else {
      startPlayback();
    }
  }

  function showEnding() {
    rememberFilm();
    attempt++;
    video.pause();
    waitForPortrait = handheld() && !portrait.matches;
    endMessage.textContent = waitForPortrait
      ? "Riporta il telefono in verticale per continuare."
      : "Continua a scoprire la nostra storia.";
    show("end");
    continueBtn.focus({ preventScroll: true });
  }

  function continueSite(scroll = true) {
    if (["rotate", "play", "playing", "end"].includes(state)) rememberFilm();
    attempt++;
    video.pause();
    waitForPortrait = false;
    closeIntro();
    endMessage.textContent = "Continua a scoprire la nostra storia.";
    show("home");
    unlockPage();
    if (scroll) {
      const next = hero.nextElementSibling;
      if (next) {
        next.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    }
  }

  seal.addEventListener("click", begin);
  returnSkip?.addEventListener("click", () => continueSite());
  byId("cinemaPortrait").addEventListener("click", startPlayback);
  playBtn.addEventListener("click", startPlayback);
  byId("cinemaReplay").addEventListener("click", begin);
  [byId("cinemaSkipIntro"), byId("cinemaSkipPlay"), byId("cinemaSkip"),
    byId("cinemaErrorContinue"), continueBtn].forEach(button => {
      button.addEventListener("click", () => continueSite());
    });

  pauseBtn.addEventListener("click", () => {
    if (video.paused) startPlayback();
    else {
      attempt++;
      video.pause();
      pauseBtn.textContent = "Riprendi";
    }
  });

  video.addEventListener("ended", () => {
    if (state === "playing") showEnding();
  });
  const onMediaError = () => {
    if (state === "playing" || state === "play") fail();
  };
  video.addEventListener("error", onMediaError);
  video.querySelectorAll("source").forEach(source => source.addEventListener("error", onMediaError));
  video.addEventListener("pause", () => {
    if (state === "playing" && !video.ended) pauseBtn.textContent = "Riprendi";
  });
  video.addEventListener("playing", () => {
    if (state === "playing") pauseBtn.textContent = "Pausa";
  });
  function orientationChanged() {
    if (state === "rotate" && !portrait.matches) startPlayback();
    else if (state === "end" && waitForPortrait && portrait.matches) continueSite();
  }
  if (portrait.addEventListener) portrait.addEventListener("change", orientationChanged);
  else portrait.addListener(orientationChanged);

  // I link diretti a sezioni del sito continuano a saltare l'apertura.
  if (window.location.hash) {
    intro.hidden = true;
    continueSite(false);
  } else {
    lockPage();
    show("intro");
    if (returnSkip && returningVisitor()) {
      intro.classList.add("intro-returning");
      byId("sealInvitation").textContent = "Tocca il logo per rivedere il film";
      seal.setAttribute("aria-label", "Rivedi il film");
      returnSkip.hidden = false;
    }
  }
})();


// ===== RSVP: invio reale e conferma con busta animata =====
function initializeRsvp() {
  const form = document.getElementById("form");
  if (!form) return;
  const name = form.elements.namedItem("nome");
  const attendance = form.elements.namedItem("presenza");
  const guests = form.elements.namedItem("partecipanti");
  const allergies = form.elements.namedItem("allergie");
  const button = document.getElementById("rsvpSubmit");
  const status = document.getElementById("rsvpStatus");
  const dialog = document.getElementById("rsvpConfirmation");
  const title = document.getElementById("rsvpConfirmationTitle");
  const message = document.getElementById("rsvpConfirmationText");
  const closeButton = document.getElementById("rsvpConfirmationClose");
  let sending = false;
  let initialized = false;

  function syncFields() {
    const declined = attendance.value === "No";
    guests.required = !declined;
    guests.disabled = declined;
    allergies.disabled = declined;
    document.getElementById("rsvpGuestsGroup").hidden = declined;
    document.getElementById("rsvpAllergiesGroup").hidden = declined;
  }

  function showStatus(text, error = false) {
    status.textContent = text;
    status.classList.toggle("is-error", error);
  }

  attendance.addEventListener("change", syncFields);
  syncFields();
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("rsvp-dialog-open");
    button.focus({ preventScroll: true });
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    if (!name.value.trim()) {
      name.focus();
      showStatus("Inserisci nome e cognome.", true);
      return;
    }

    const accepted = attendance.value === "Sì";
    const payload = {
      nome: name.value.trim(),
      partecipanti: accepted ? guests.value : "0",
      presenza: attendance.value,
      allergie: accepted ? allergies.value.trim() : ""
    };

    sending = true;
    button.disabled = true;
    button.textContent = "Invio in corso…";
    form.setAttribute("aria-busy", "true");
    showStatus("");

    try {
      // Mantiene il servizio, il template e i parametri originali.
      if (!window.emailjs) throw new Error("EmailJS non disponibile");
      if (!initialized) {
        window.emailjs.init("mVNh9ENXU_PMGMlPn");
        initialized = true;
      }
      await window.emailjs.send("service_t4h35gq", "template_03xpiaa", payload);
    } catch (error) {
      showStatus("Non siamo riusciti a inviare la risposta. Controlla la connessione e riprova.", true);
      return;
    } finally {
      sending = false;
      button.disabled = false;
      button.textContent = "Conferma presenza";
      form.removeAttribute("aria-busy");
    }

    // Solo dopo il successo: reset e messaggio adatto alla risposta.
    form.reset();
    syncFields();
    title.textContent = accepted ? "Conferma ricevuta!" : "Risposta ricevuta!";
    message.textContent = accepted
      ? "Non vediamo l’ora di festeggiare con te!"
      : "Grazie per avercelo fatto sapere. Ci mancherai!";
    showStatus("Risposta inviata con successo.");
    if (typeof dialog.showModal === "function") {
      try {
        dialog.showModal();
        document.documentElement.classList.add("rsvp-dialog-open");
      } catch (error) {
        showStatus(title.textContent + " " + message.textContent);
      }
    } else {
      showStatus(title.textContent + " " + message.textContent);
    }
  });
}
document.addEventListener("DOMContentLoaded", initializeRsvp);
