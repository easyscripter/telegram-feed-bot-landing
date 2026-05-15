const revealElements = document.querySelectorAll(".reveal");

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.16 }
);

revealElements.forEach((element) => {
  if (!element.classList.contains("is-visible")) {
    revealObserver.observe(element);
  }
});

const formatNumber = (value) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(value);

const animateValue = (element, target) => {
  const duration = 1200;
  const start = performance.now();
  const initial = Number(element.textContent.replace(/\s/g, "")) || 0;

  const tick = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const value = Math.floor(initial + (target - initial) * progress);
    element.textContent = formatNumber(value);

    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      element.textContent = formatNumber(target);
    }
  };

  requestAnimationFrame(tick);
};

const statElements = {
  users: document.querySelector('[data-stat="users"]'),
  channels: document.querySelector('[data-stat="channels"]'),
  subscriptions: document.querySelector('[data-stat="subscriptions"]'),
};

const applyStats = (stats) => {
  const mapping = {
    users: Number(stats.total_users ?? stats.users ?? 0),
    channels: Number(stats.total_channels ?? stats.channels ?? 0),
    subscriptions: Number(stats.total_subscriptions ?? stats.subscriptions ?? 0),
  };

  Object.entries(statElements).forEach(([key, element]) => {
    if (!element) return;
    animateValue(element, mapping[key]);
  });
};

const applyFallbackStats = () => {
  Object.values(statElements).forEach((element) => {
    if (!element) return;
    const fallback = Number(element.dataset.fallback ?? 0);
    element.textContent = formatNumber(fallback);
  });
};

const loadStats = async () => {
  const config = window.FEEDFUSION_CONFIG ?? {};
  const endpoint = config.statsEndpoint?.trim();

  if (!endpoint) {
    applyFallbackStats();
    return;
  }

  try {
    const response = await fetch(endpoint);
    if (!response.ok) {
      throw new Error(`Stats request failed: ${response.status}`);
    }

    const payload = await response.json();
    applyStats(payload);
  } catch (error) {
    console.warn("Failed to load FeedFusion stats", error);
    applyFallbackStats();
  }
};

const timeline = document.querySelector("[data-timeline]");
const timelineSteps = timeline ? Array.from(timeline.querySelectorAll("[data-timeline-step]")) : [];
const timelineProgress = document.querySelector("[data-timeline-progress]");
let timelineInterval = null;
let timelineStarted = false;

const isPhoneTimeline = () => window.matchMedia("(max-width: 640px)").matches;
const isTabletTimeline = () =>
  window.matchMedia("(max-width: 1024px) and (min-width: 641px)").matches;

const setTimelineState = (progress) => {
  if (!timelineProgress || timelineSteps.length === 0) {
    return;
  }

  const clamped = Math.max(0, Math.min(progress, 1));
  const segment = 1 / timelineSteps.length;

  timelineSteps.forEach((step, index) => {
    const stepStart = index * segment;
    const stepVisible = clamped >= stepStart + segment * 0.35;
    const stepComplete = clamped >= stepStart + segment;

    step.classList.toggle("is-active", stepVisible && !stepComplete);
    step.classList.toggle("is-complete", stepComplete);
  });

  if (isPhoneTimeline()) {
    timelineProgress.style.width = "100%";
    timelineProgress.style.height = "0";
  } else if (isTabletTimeline()) {
    timelineProgress.style.width = "100%";
    timelineProgress.style.height = `${clamped * 100}%`;
  } else {
    timelineProgress.style.height = "100%";
    timelineProgress.style.width = `${clamped * 100}%`;
  }
};

const startTimeline = () => {
  if (!timeline || timelineSteps.length === 0 || timelineInterval || timelineStarted) {
    return;
  }

  timelineStarted = true;
  const cycleDuration = 4800;
  const frameDuration = 1000 / 60;
  let elapsed = 0;

  timelineInterval = window.setInterval(() => {
    elapsed += frameDuration;
    const progress = Math.min(elapsed / cycleDuration, 1);
    setTimelineState(progress);

    if (progress >= 1) {
      window.clearInterval(timelineInterval);
      timelineInterval = null;
    }
  }, frameDuration);
};

const prepareTimeline = () => setTimelineState(0);

const navLinks = Array.from(document.querySelectorAll("[data-nav-link]"));
const topbar = document.querySelector(".topbar");
const burger = document.querySelector(".burger");
const topnav = document.querySelector(".topnav");
const trackedSections = ["features", "flow", "faq"]
  .map((id) => document.getElementById(id))
  .filter(Boolean);

const updateActiveNav = () => {
  const probe = window.innerHeight * 0.2;
  let activeId = trackedSections[0]?.id ?? "";

  trackedSections.forEach((section) => {
    const rect = section.getBoundingClientRect();
    if (rect.top <= probe && rect.bottom > probe) {
      activeId = section.id;
    }
  });

  navLinks.forEach((link) => {
    const href = link.getAttribute("href")?.replace("#", "");
    link.classList.toggle("is-active", href === activeId);
  });
};

const setMenuState = (opened) => {
  if (!topbar || !burger) return;

  topbar.classList.toggle("menu-open", opened);
  document.body.classList.toggle("menu-open", opened);
  burger.setAttribute("aria-expanded", opened ? "true" : "false");
  burger.setAttribute("aria-label", opened ? "Закрыть меню" : "Открыть меню");
  topnav?.setAttribute("aria-hidden", opened ? "false" : "true");
};

const closeMenu = () => setMenuState(false);

if (burger && topbar) {
  topnav?.setAttribute("aria-hidden", "true");

  burger.addEventListener("click", () => {
    const opened = !topbar.classList.contains("menu-open");
    setMenuState(opened);
  });
}

navLinks.forEach((link) => {
  link.addEventListener("click", closeMenu);
});

document.querySelector(".mobile-menu-cta")?.addEventListener("click", closeMenu);

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMenu();
  }
});

window.addEventListener("scroll", updateActiveNav, { passive: true });
window.addEventListener("resize", () => {
  updateActiveNav();
  prepareTimeline();
  if (window.innerWidth > 860) {
    closeMenu();
  }
});

if (timeline) {
  const timelineObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          startTimeline();
          timelineObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.45 }
  );

  timelineObserver.observe(timeline);
}

loadStats();
updateActiveNav();
prepareTimeline();
