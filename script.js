"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const modalApi = initModals();
  const carouselApi = initHeroCarousel();

  initStickyHeader();
  initLensZoom(carouselApi);
  initTabs();
  initFAQ();
  initStripControls();
  initSmoothAnchors();
  initForms(modalApi);
  initImageFallbacks();
});

function initStickyHeader() {
  const stickyHeader = document.getElementById("topStickyHeader");
  const hero = document.getElementById("hero");

  if (!stickyHeader || !hero) {
    return;
  }

  let heroFold = 0;
  let lastY = window.scrollY;
  let visible = false;
  let ticking = false;

  const setStickyOffset = () => {
    const height = stickyHeader.offsetHeight || 0;
    document.documentElement.style.setProperty("--sticky-header-height", `${height}px`);
  };

  const updateMetrics = () => {
    heroFold = hero.offsetTop + hero.offsetHeight;
    setStickyOffset();
  };

  const render = () => {
    const currentY = Math.max(window.scrollY, 0);
    const movedDown = currentY > lastY + 2;
    const movedUp = currentY < lastY - 2;
    const passedFold = currentY > heroFold - 80;

    let shouldShow = visible;

    if (!passedFold || movedUp) {
      shouldShow = false;
    } else if (movedDown) {
      shouldShow = true;
    }

    if (shouldShow !== visible) {
      visible = shouldShow;
      stickyHeader.classList.toggle("is-visible", visible);
      stickyHeader.setAttribute("aria-hidden", visible ? "false" : "true");
      document.body.classList.toggle("has-top-header", visible);
    }

    lastY = currentY;
    ticking = false;
  };

  const onScroll = () => {
    if (!ticking) {
      window.requestAnimationFrame(render);
      ticking = true;
    }
  };

  updateMetrics();
  render();

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    updateMetrics();
    onScroll();
  });
}

function initHeroCarousel() {
  const root = document.getElementById("heroCarousel");

  if (!root) {
    return null;
  }

  const slides = Array.from(root.querySelectorAll("[data-slide]"));
  const thumbs = Array.from(root.querySelectorAll("[data-thumb]"));
  const prevButton = root.querySelector('[data-action="prev"]');
  const nextButton = root.querySelector('[data-action="next"]');
  const liveRegion = document.getElementById("liveRegion");

  if (!slides.length) {
    return null;
  }

  let activeIndex = Math.max(
    0,
    slides.findIndex((slide) => slide.classList.contains("is-active")),
  );

  let autoTimer = null;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const announce = () => {
    if (!liveRegion) {
      return;
    }

    liveRegion.textContent = `Showing image ${activeIndex + 1} of ${slides.length}.`;
  };

  const render = () => {
    slides.forEach((slide, index) => {
      const isActive = index === activeIndex;
      slide.classList.toggle("is-active", isActive);
      slide.setAttribute("aria-hidden", isActive ? "false" : "true");
    });

    thumbs.forEach((thumb, index) => {
      const isActive = index === activeIndex;
      thumb.classList.toggle("is-active", isActive);
      thumb.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    announce();

    root.dispatchEvent(
      new CustomEvent("carousel:change", {
        detail: { index: activeIndex },
      }),
    );
  };

  const setActive = (nextIndex) => {
    const normalized = (nextIndex + slides.length) % slides.length;
    if (normalized === activeIndex) {
      return;
    }

    activeIndex = normalized;
    render();
  };

  const startAuto = () => {
    if (reduceMotion || slides.length < 2) {
      return;
    }

    stopAuto();
    autoTimer = window.setInterval(() => {
      setActive(activeIndex + 1);
    }, 5600);
  };

  const stopAuto = () => {
    if (autoTimer) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
  };

  prevButton?.addEventListener("click", () => {
    setActive(activeIndex - 1);
  });

  nextButton?.addEventListener("click", () => {
    setActive(activeIndex + 1);
  });

  thumbs.forEach((thumb) => {
    const target = Number(thumb.dataset.thumb);

    thumb.addEventListener("click", () => {
      if (!Number.isNaN(target)) {
        setActive(target);
      }
    });
  });

  root.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActive(activeIndex - 1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      setActive(activeIndex + 1);
    }
  });

  root.addEventListener("mouseenter", stopAuto);
  root.addEventListener("mouseleave", startAuto);
  root.addEventListener("focusin", stopAuto);
  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget)) {
      startAuto();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAuto();
      return;
    }

    startAuto();
  });

  render();
  startAuto();

  return {
    root,
    getActiveImage() {
      const activeSlide = slides[activeIndex];
      return activeSlide?.querySelector("img") || null;
    },
  };
}

function initLensZoom(carouselApi) {
  if (!carouselApi) {
    return;
  }

  const pointerMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
  if (!pointerMedia.matches) {
    return;
  }

  const stage = carouselApi.root.querySelector(".hero-stage-wrapper");
  const lens = carouselApi.root.querySelector(".hero-lens");
  const preview = carouselApi.root.querySelector(".hero-zoom-preview");
  const pane = carouselApi.root.querySelector(".hero-zoom-pane");

  if (!stage || !lens || !preview || !pane) {
    return;
  }

  const zoomFactor = 2.2;
  const lensSize = 138;
  let active = false;

  const updatePaneImage = () => {
    const activeImage = carouselApi.getActiveImage();

    if (!activeImage) {
      return null;
    }

    const source =
      activeImage.getAttribute("data-zoom-src") ||
      activeImage.currentSrc ||
      activeImage.getAttribute("src");

    pane.style.backgroundImage = `url("${source}")`;
    return activeImage;
  };

  const hideZoom = () => {
    active = false;
    lens.style.display = "none";
    preview.classList.remove("is-visible");
    stage.classList.remove("is-zooming");
  };

  const moveLens = (event) => {
    if (!active) {
      return;
    }

    const activeImage = carouselApi.getActiveImage();
    if (!activeImage) {
      hideZoom();
      return;
    }

    const bounds = activeImage.getBoundingClientRect();
    let x = event.clientX - bounds.left;
    let y = event.clientY - bounds.top;

    if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) {
      hideZoom();
      return;
    }

    const half = lensSize / 2;
    x = Math.max(half, Math.min(bounds.width - half, x));
    y = Math.max(half, Math.min(bounds.height - half, y));

    lens.style.transform = `translate(${x - half}px, ${y - half}px)`;
    lens.style.width = `${lensSize}px`;
    lens.style.height = `${lensSize}px`;

    pane.style.backgroundSize = `${bounds.width * zoomFactor}px ${bounds.height * zoomFactor}px`;

    const paneWidth = pane.clientWidth;
    const paneHeight = pane.clientHeight;
    const offsetX = -(x * zoomFactor - paneWidth / 2);
    const offsetY = -(y * zoomFactor - paneHeight / 2);
    pane.style.backgroundPosition = `${offsetX}px ${offsetY}px`;
  };

  const showZoom = (event) => {
    const activeImage = updatePaneImage();
    if (!activeImage) {
      return;
    }

    const bounds = activeImage.getBoundingClientRect();
    if (bounds.width < 50 || bounds.height < 50) {
      return;
    }

    active = true;
    lens.style.display = "block";
    preview.classList.add("is-visible");
    stage.classList.add("is-zooming");
    moveLens(event);
  };

  stage.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      showZoom(event);
    }
  });

  stage.addEventListener("pointermove", (event) => {
    if (active) {
      moveLens(event);
    }
  });

  stage.addEventListener("pointerleave", hideZoom);
  stage.addEventListener("pointercancel", hideZoom);

  carouselApi.root.addEventListener("carousel:change", () => {
    updatePaneImage();
    if (active) {
      hideZoom();
    }
  });

  window.addEventListener("resize", () => {
    if (active) {
      hideZoom();
    }
  });
}

function initTabs() {
  const tabList = document.getElementById("processTabs");
  if (!tabList) {
    return;
  }

  const tabs = Array.from(tabList.querySelectorAll('[role="tab"]'));

  const activateTab = (targetTab) => {
    tabs.forEach((tab) => {
      const isActive = tab === targetTab;
      const panelId = tab.getAttribute("aria-controls");
      const panel = panelId ? document.getElementById(panelId) : null;

      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", isActive ? "true" : "false");
      tab.tabIndex = isActive ? 0 : -1;

      if (panel) {
        panel.hidden = !isActive;
        panel.classList.toggle("is-active", isActive);
      }
    });
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      activateTab(tab);
    });

    tab.addEventListener("keydown", (event) => {
      let nextIndex = index;

      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
      } else {
        return;
      }

      event.preventDefault();
      tabs[nextIndex].focus();
      activateTab(tabs[nextIndex]);
    });
  });

  const initialTab = tabs.find((tab) => tab.getAttribute("aria-selected") === "true") || tabs[0];
  activateTab(initialTab);
}

function initFAQ() {
  const faqItems = Array.from(document.querySelectorAll(".faq-item"));

  if (!faqItems.length) {
    return;
  }

  const setOpenState = (targetItem) => {
    faqItems.forEach((item) => {
      const trigger = item.querySelector(".faq-trigger");
      const panel = item.querySelector(".faq-panel");
      const shouldOpen = item === targetItem;

      item.classList.toggle("is-open", shouldOpen);
      trigger?.setAttribute("aria-expanded", shouldOpen ? "true" : "false");

      if (!panel) {
        return;
      }

      panel.hidden = false;
      panel.style.maxHeight = shouldOpen ? `${panel.scrollHeight}px` : "0px";
    });
  };

  faqItems.forEach((item) => {
    const trigger = item.querySelector(".faq-trigger");
    const panel = item.querySelector(".faq-panel");

    if (panel) {
      panel.hidden = false;
    }

    trigger?.addEventListener("click", () => {
      if (item.classList.contains("is-open")) {
        item.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
        if (panel) {
          panel.style.maxHeight = "0px";
        }
        return;
      }

      setOpenState(item);
    });
  });

  const initial = faqItems.find((item) => item.classList.contains("is-open")) || faqItems[0];
  setOpenState(initial);

  window.addEventListener("resize", () => {
    faqItems.forEach((item) => {
      if (!item.classList.contains("is-open")) {
        return;
      }

      const panel = item.querySelector(".faq-panel");
      if (panel) {
        panel.style.maxHeight = `${panel.scrollHeight}px`;
      }
    });
  });
}

function initModals() {
  const modalMap = {
    catalogue: document.getElementById("catalogueModal"),
    callback: document.getElementById("callbackModal"),
  };

  let activeModal = null;
  let lastFocused = null;

  const focusableSelector =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const getFocusableElements = (modal) =>
    Array.from(modal.querySelectorAll(focusableSelector)).filter(
      (element) => !element.hasAttribute("hidden"),
    );

  const open = (name, trigger = null) => {
    const modal = modalMap[name];

    if (!modal) {
      return;
    }

    if (activeModal && activeModal !== modal) {
      close();
    }

    lastFocused = trigger || document.activeElement;
    activeModal = modal;

    modal.hidden = false;
    requestAnimationFrame(() => {
      modal.classList.add("is-open");
    });

    document.body.classList.add("modal-open");

    const focusable = getFocusableElements(modal);
    if (focusable.length) {
      focusable[0].focus();
    } else {
      modal.querySelector(".modal-dialog")?.focus();
    }
  };

  const close = () => {
    if (!activeModal) {
      return;
    }

    const closingModal = activeModal;
    activeModal = null;

    closingModal.classList.remove("is-open");
    closingModal.hidden = true;

    document.body.classList.remove("modal-open");

    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
  };

  document.querySelectorAll("[data-open-modal]").forEach((button) => {
    button.addEventListener("click", () => {
      const modalName = button.getAttribute("data-open-modal");
      if (modalName) {
        open(modalName, button);
      }
    });
  });

  Object.values(modalMap).forEach((modal) => {
    if (!modal) {
      return;
    }

    modal.addEventListener("click", (event) => {
      const target = event.target;

      if (!(target instanceof HTMLElement)) {
        return;
      }

      if (target.hasAttribute("data-close-modal") || target === modal) {
        close();
      }
    });
  });

  document.addEventListener("keydown", (event) => {
    if (!activeModal) {
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const focusable = getFocusableElements(activeModal);

    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  return { open, close };
}

function initStripControls() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll(".strip-control").forEach((button) => {
    button.addEventListener("click", () => {
      const targetId = button.getAttribute("data-scroll-target");
      const direction = Number(button.getAttribute("data-scroll-dir")) || 1;

      if (!targetId) {
        return;
      }

      const target = document.getElementById(targetId);
      if (!target) {
        return;
      }

      target.scrollBy({
        left: direction * 360,
        behavior: prefersReduced ? "auto" : "smooth",
      });
    });
  });
}

function initSmoothAnchors() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const href = anchor.getAttribute("href");

      if (!href || href === "#") {
        return;
      }

      const target = document.querySelector(href);
      if (!target) {
        return;
      }

      event.preventDefault();

      const nav = document.getElementById("mainNav");
      const sticky = document.getElementById("topStickyHeader");
      const navHeight = nav?.offsetHeight || 0;
      const stickyHeight = document.body.classList.contains("has-top-header")
        ? sticky?.offsetHeight || 0
        : 0;

      const offset = navHeight + stickyHeight + 14;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;

      window.scrollTo({ top, behavior: "smooth" });
    });
  });
}

function initForms(modalApi) {
  const setMessage = (form, message, isError = false) => {
    const messageNode = form.querySelector(".form-message");
    if (!messageNode) {
      return;
    }

    messageNode.textContent = message;
    messageNode.classList.toggle("is-error", isError);
  };

  const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const catalogInline = document.getElementById("catalogInlineForm");
  if (catalogInline) {
    catalogInline.addEventListener("submit", (event) => {
      event.preventDefault();

      const input = catalogInline.querySelector('input[name="email"]');
      if (!(input instanceof HTMLInputElement)) {
        return;
      }

      if (!validEmail(input.value.trim())) {
        input.focus();
        return;
      }

      const modalEmail = document.getElementById("catalogueEmail");
      if (modalEmail instanceof HTMLInputElement) {
        modalEmail.value = input.value.trim();
      }

      modalApi?.open("catalogue", input);
      input.value = "";
    });
  }

  const submitWithMessage = (formId, message) => {
    const form = document.getElementById(formId);

    if (!(form instanceof HTMLFormElement)) {
      return;
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        setMessage(form, "Please complete all required fields.", true);
        return;
      }

      setMessage(form, message);
      form.reset();
    });
  };

  submitWithMessage("quoteForm", "Thank you. Our team will reach out shortly.");
  submitWithMessage("catalogueForm", "Catalog request received. We will email you shortly.");
  submitWithMessage("callbackForm", "Callback request received. Our expert will contact you soon.");
}

function initImageFallbacks() {
  document.querySelectorAll("img").forEach((image) => {
    image.addEventListener("error", () => {
      image.classList.add("is-missing");

      const fallbackParent =
        image.closest(".hero-stage-wrapper") ||
        image.closest(".media-card") ||
        image.closest(".portfolio-card");

      if (fallbackParent) {
        fallbackParent.classList.add("is-missing-image");
      }
    });
  });
}
