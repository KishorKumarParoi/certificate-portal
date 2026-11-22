(function () {
  "use strict";

  const state = {
    all: [],
    filtered: [],
    category: "ALL",
    query: "",
    sort: "featured",
    modalIndex: -1,
  };

  const gridEl = document.getElementById("cert-grid");
  const countEl = document.getElementById("results-count");
  const searchEl = document.getElementById("search-input");
  const sortEl = document.getElementById("sort-select");
  const pillsEl = document.getElementById("filter-pills");

  const modalEl = document.getElementById("pdf-modal");
  const modalTitleEl = document.getElementById("modal-title");
  const modalSubEl = document.getElementById("modal-sub");
  const modalFrameEl = document.getElementById("modal-frame");
  const modalVerifyEl = document.getElementById("modal-verify");
  const modalDownloadEl = document.getElementById("modal-download");
  const modalPrevEl = document.getElementById("modal-prev");
  const modalNextEl = document.getElementById("modal-next");
  const modalCloseEl = document.getElementById("modal-close");

  function parseDateValue(dateStr) {
    const cleaned = String(dateStr || "").replace(/\./g, "");
    const ts = Date.parse(cleaned);
    return Number.isNaN(ts) ? 0 : ts;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function applyFilters() {
    const q = state.query.trim().toLowerCase();
    let list = state.all.filter((cert) => {
      if (state.category === "TOP10") {
        if (!cert.topRank) return false;
      } else if (state.category !== "ALL" && cert.category !== state.category) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        cert.title,
        cert.instructors,
        cert.category,
        cert.credentialId,
        cert.summary,
        ...(cert.tags || []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    list = list.slice().sort((a, b) => {
      if (state.sort === "featured") {
        const aTop = a.topRank ?? 999;
        const bTop = b.topRank ?? 999;
        if (aTop !== bTop) return aTop - bTop;
        if (b.hours !== a.hours) return b.hours - a.hours;
        return a.title.localeCompare(b.title);
      }
      if (state.sort === "hours-desc") {
        return b.hours - a.hours || a.title.localeCompare(b.title);
      }
      if (state.sort === "date-desc") {
        return parseDateValue(b.date) - parseDateValue(a.date) || b.hours - a.hours;
      }
      return a.title.localeCompare(b.title);
    });

    state.filtered = list;
    render();
  }

  function render() {
    const shownHours = state.filtered.reduce((acc, c) => acc + (c.hours || 0), 0);
    countEl.textContent = `Showing ${state.filtered.length} of ${state.all.length} credentials (${shownHours.toFixed(1)} hrs matched)`;

    if (!state.filtered.length) {
      gridEl.innerHTML = `<div class="empty-state">No certificates matched "${escapeHtml(state.query)}". Try clearing search or selecting All (34).</div>`;
      return;
    }

    gridEl.innerHTML = state.filtered
      .map((cert, idx) => {
        const topBadge = cert.topRank
          ? `<span class="top-badge">★ PROFILE PICK #${cert.topRank}</span>`
          : "";
        const tagsHtml = (cert.tags || [])
          .map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`)
          .join("");
        return `
          <article class="cert-card ${cert.topRank ? "is-top" : ""}">
            <div>
              <div class="card-top-row">
                <span class="cat-badge">${escapeHtml(cert.category)}</span>
                ${topBadge}
              </div>
              <h2 class="cert-title">${escapeHtml(cert.title)}</h2>
              <div class="cert-instructor">Instructor: ${escapeHtml(cert.instructors)}</div>
              <p class="cert-summary">${escapeHtml(cert.summary)}</p>
            </div>

            <div style="display:flex;flex-direction:column;gap:0.65rem;">
              <div class="tag-row">${tagsHtml}</div>
              <div class="cert-meta-row">
                <span>⏱ ${escapeHtml(cert.hoursLabel)}</span>
                <span>📅 ${escapeHtml(cert.date)}</span>
              </div>
              <div class="cert-id-row">
                <span class="cert-id-code" title="${escapeHtml(cert.credentialId)}">ID: ${escapeHtml(cert.credentialId)}</span>
                <button type="button" class="copy-id-btn" data-copy-id="${escapeHtml(cert.credentialId)}">Copy ID</button>
              </div>
              <div class="card-actions">
                <button type="button" class="btn-action btn-preview" data-preview-idx="${idx}">📄 Inspect PDF</button>
                <a href="${escapeHtml(cert.verifyUrl)}" target="_blank" rel="noopener noreferrer" class="btn-action btn-verify">Verify on Udemy ↗</a>
                <a href="${escapeHtml(cert.pdfUrl)}" download="${escapeHtml(cert.originalFile)}" class="btn-action btn-download">⬇ Download Original PDF</a>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function openModal(index) {
    if (index < 0 || index >= state.filtered.length) return;
    state.modalIndex = index;
    const cert = state.filtered[index];
    modalTitleEl.textContent = cert.title;
    modalSubEl.textContent = `${cert.instructors} • ${cert.hoursLabel} • ${cert.date} • ${cert.credentialId}`;
    modalFrameEl.src = `${cert.pdfUrl}#view=FitH`;
    modalVerifyEl.href = cert.verifyUrl;
    modalDownloadEl.href = cert.pdfUrl;
    modalDownloadEl.setAttribute("download", cert.originalFile);
    modalPrevEl.disabled = index === 0;
    modalNextEl.disabled = index === state.filtered.length - 1;
    modalEl.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    modalEl.classList.remove("open");
    modalFrameEl.src = "about:blank";
    document.body.style.overflow = "";
    state.modalIndex = -1;
  }

  function hydrateCategoryCounts() {
    const counts = { ALL: state.all.length, TOP10: 0 };
    state.all.forEach((c) => {
      if (c.topRank) counts.TOP10 += 1;
      counts[c.category] = (counts[c.category] || 0) + 1;
    });

    pillsEl.querySelectorAll(".filter-btn").forEach((btn) => {
      const cat = btn.getAttribute("data-category");
      if (cat === "ALL") btn.textContent = `All (${counts.ALL})`;
      else if (cat === "TOP10") btn.textContent = `★ Top 10 Profile Picks (${counts.TOP10})`;
      else if (counts[cat]) btn.textContent = `${cat} (${counts[cat]})`;
    });
  }

  // Event delegation
  gridEl.addEventListener("click", (e) => {
    const previewBtn = e.target.closest("[data-preview-idx]");
    if (previewBtn) {
      openModal(Number(previewBtn.getAttribute("data-preview-idx")));
      return;
    }

    const copyBtn = e.target.closest("[data-copy-id]");
    if (copyBtn) {
      const id = copyBtn.getAttribute("data-copy-id");
      navigator.clipboard?.writeText(id).then(() => {
        const prev = copyBtn.textContent;
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
          copyBtn.textContent = prev;
        }, 1400);
      });
    }
  });

  pillsEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    pillsEl.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.category = btn.getAttribute("data-category") || "ALL";
    applyFilters();
  });

  searchEl.addEventListener("input", () => {
    state.query = searchEl.value;
    applyFilters();
  });

  sortEl.addEventListener("change", () => {
    state.sort = sortEl.value;
    applyFilters();
  });

  modalCloseEl.addEventListener("click", closeModal);
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) closeModal();
  });
  modalPrevEl.addEventListener("click", () => openModal(state.modalIndex - 1));
  modalNextEl.addEventListener("click", () => openModal(state.modalIndex + 1));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalEl.classList.contains("open")) {
      closeModal();
      return;
    }
    if (modalEl.classList.contains("open")) {
      if (e.key === "ArrowLeft" && state.modalIndex > 0) openModal(state.modalIndex - 1);
      if (e.key === "ArrowRight" && state.modalIndex < state.filtered.length - 1) openModal(state.modalIndex + 1);
      return;
    }
    if (e.key === "/" && document.activeElement !== searchEl && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      searchEl.focus();
    }
  });

  // Check URL query param (?q=... or ?cert=...) for direct deep links from portfolios
  const params = new URLSearchParams(window.location.search);
  const initialQuery = params.get("q") || params.get("filter") || "";
  if (initialQuery) {
    searchEl.value = initialQuery;
    state.query = initialQuery;
  }
  const initialCategory = params.get("category");

  fetch("/certs.json")
    .then((r) => r.json())
    .then((data) => {
      state.all = data.certificates || [];
      document.getElementById("stat-total").textContent = String(data.totalCount || state.all.length);
      document.getElementById("stat-hours").textContent = `${data.totalHours || 1172.5}h`;
      document.getElementById("stat-top").textContent = String(data.topPickCount || 10);
      hydrateCategoryCounts();

      if (initialCategory) {
        const targetBtn = Array.from(pillsEl.querySelectorAll(".filter-btn")).find(
          (b) => b.getAttribute("data-category") === initialCategory
        );
        if (targetBtn) {
          pillsEl.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
          targetBtn.classList.add("active");
          state.category = initialCategory;
        }
      }

      applyFilters();

      const openSlug = params.get("pdf") || params.get("cert");
      if (openSlug) {
        const idx = state.filtered.findIndex(
          (c) => c.slug === openSlug || c.credentialId === openSlug
        );
        if (idx >= 0) openModal(idx);
      }
    })
    .catch((err) => {
      countEl.textContent = "Failed to load certificate registry.";
      gridEl.innerHTML = `<div class="empty-state">Error loading certs.json: ${escapeHtml(err.message)}</div>`;
    });

  (function initVisitorTelemetry() {
    const vCountEl = document.getElementById("visitor-count");
    const vLatEl = document.getElementById("edge-latency");
    if (!vCountEl) return;
    try {
      const cached = localStorage.getItem("kishor_visitor_telemetry");
      if (cached) vCountEl.textContent = cached;
    } catch (_) {}
    const t0 = performance.now();
    fetch("https://macos.kishor.tech/api/visitors?inc=true", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw new Error("Telemetry unreachable");
        const ms = Math.max(8, Math.round(performance.now() - t0));
        if (vLatEl) vLatEl.textContent = `${ms}ms`;
        return r.json();
      })
      .then((data) => {
        if (data && (data.formatted || data.count)) {
          const val = data.formatted || Number(data.count).toLocaleString();
          vCountEl.textContent = val;
          try {
            localStorage.setItem("kishor_visitor_telemetry", val);
          } catch (_) {}
        }
      })
      .catch(() => {});
  })();
})();
