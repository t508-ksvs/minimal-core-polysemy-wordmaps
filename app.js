(function () {
  "use strict";

  const data = window.POLYSEMY_DATA;
  const app = document.getElementById("app");
  const dialog = document.getElementById("image-dialog");
  const dialogImage = document.getElementById("dialog-image");
  const dialogTitle = document.getElementById("dialog-title");
  const zoomReadout = document.getElementById("zoom-readout");
  const speechStatus = document.getElementById("speech-status");
  const zoomLevels = [1, 1.5, 2, 3];
  let zoomIndex = 0;
  let searchText = "";

  if (!data || !Array.isArray(data.words) || !Array.isArray(data.comparisons)) {
    app.textContent = "單字資料暫時無法載入。";
    return;
  }

  const words = [...data.words].sort((a, b) => a.word.localeCompare(b.word, "en"));
  const comparisons = data.comparisons;
  const particleIndexEntries = comparisons.flatMap((comp) =>
    Array.isArray(comp.indexTerms)
      ? comp.indexTerms.map((term) => ({
          kind: "particle",
          word: term.word,
          concept: term.concept || comp.description || "",
          slug: comp.slug,
          pronunciation: [{ label: "單字發音", text: term.word }],
        }))
      : []
  );
  const indexEntries = [
    ...words.map((item) => ({ ...item, kind: "word" })),
    ...particleIndexEntries,
  ].sort((a, b) => a.word.localeCompare(b.word, "en"));
  const phrasalWords = words.filter((item) => item.phrasalFamily);
  const phrasalComparisons = comparisons.filter((item) => item.phrasalFamily);
  const phrasalTotal = phrasalWords.length + phrasalComparisons.length;
  const extraImageCount = words.reduce((sum, item) => sum + (Array.isArray(item.extraImages) ? item.extraImages.length : 0), 0);
  document.getElementById("catalog-count").textContent = `${words.length} 字 · ${words.length + comparisons.length + extraImageCount} 圖`;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function volumeIcon() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  }

  function soundButton(text, visibleLabel, className = "sound-button", ariaLabel = "") {
    const label = ariaLabel || `播放 ${text} 發音`;
    return `<button type="button" class="${className}" data-speak="${escapeHtml(text)}" aria-label="${escapeHtml(label)}">${volumeIcon()}<span>${escapeHtml(visibleLabel)}</span></button>`;
  }

  function filteredIndexEntries() {
    return indexEntries.filter((item) =>
      item.word.toLocaleLowerCase("en").includes(searchText) ||
      (item.concept || "").toLocaleLowerCase().includes(searchText) ||
      (item.kind === "particle" && "介副詞".includes(searchText))
    );
  }

  function formatResultCount(filtered, matchedCompares) {
    const wordCount = filtered.filter((item) => item.kind === "word").length;
    const particleCount = filtered.length - wordCount;
    const parts = [];
    if (wordCount) parts.push(`${wordCount} 個單字`);
    if (particleCount) parts.push(`${particleCount} 個介副詞`);
    if (matchedCompares.length) parts.push(`${matchedCompares.length} 組易混淆／比較字圖`);
    return parts.length ? `找到 ${parts.join("、")}` : "找到 0 個單字";
  }

  function filteredComparisons() {
    if (!searchText) return [];
    return comparisons.filter((item) => {
      const pronText = Array.isArray(item.pronunciation)
        ? item.pronunciation.map((entry) => entry.text).join(" ")
        : "";
      return (
        item.title.toLocaleLowerCase("en").includes(searchText) ||
        (item.description || "").toLocaleLowerCase().includes(searchText) ||
        pronText.toLocaleLowerCase("en").includes(searchText)
      );
    });
  }

  function renderComparisonCard(item) {
    return `
      <article class="compare-card">
        <div class="compare-card-head">
          <span class="compare-tag">易混淆・比較</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.description)}</p>
        </div>
        <a class="card-link" href="#compare/${encodeURIComponent(item.slug)}" aria-label="查看 ${escapeHtml(item.title)} 比較圖">查看比較圖 <span aria-hidden="true">↗</span></a>
      </article>
    `;
  }

  function renderGroups() {
    const filtered = filteredIndexEntries();
    const matchedCompares = filteredComparisons();
    const count = document.getElementById("result-count");
    if (count) {
      count.textContent = formatResultCount(filtered, matchedCompares);
    }
    if (!filtered.length && !matchedCompares.length) {
      return '<p class="empty-state">沒有找到符合的單字或比較字圖，試試其他關鍵字。</p>';
    }

    const compareBlock = matchedCompares.length
      ? `
        <section class="compare-search-section" aria-labelledby="compare-search-heading">
          <h3 class="letter-header compare-search-header" id="compare-search-heading"><span>⚖</span><strong>符合的易混淆字・比較字圖</strong></h3>
          <div class="compare-grid">${matchedCompares.map(renderComparisonCard).join("")}</div>
        </section>
      `
      : "";

    const groups = new Map();
    for (const item of filtered) {
      const letter = item.word[0].toUpperCase();
      if (!groups.has(letter)) groups.set(letter, []);
      groups.get(letter).push(item);
    }
    const wordBlocks = [...groups.entries()].map(([letter, items]) => `
      <section class="letter-section" id="letter-${escapeHtml(letter)}" aria-labelledby="heading-${escapeHtml(letter)}">
        <h3 class="letter-header" id="heading-${escapeHtml(letter)}"><span>${escapeHtml(letter)}</span><button type="button" class="top-button" data-top>回到頂端 ↑</button></h3>
        <div class="word-grid">
          ${items.map((item) => {
            const isParticle = item.kind === "particle";
            const href = isParticle
              ? `#compare/${encodeURIComponent(item.slug)}`
              : `#word/${encodeURIComponent(item.slug)}`;
            const linkLabel = isParticle
              ? '查看對照圖 <span aria-hidden="true">↗</span>'
              : '查看字圖 <span aria-hidden="true">→</span>';
            const aria = isParticle
              ? `查看 ${escapeHtml(item.word)} 對照圖`
              : `查看 ${escapeHtml(item.word)} 字圖`;
            const badge = isParticle ? '<span class="particle-tag">介副詞</span>' : "";
            return `
            <article class="word-card${isParticle ? " particle-index-card" : ""}">
              <div class="card-top">
                <div><h3>${escapeHtml(item.word)}${badge}</h3>${item.concept ? `<p>${escapeHtml(item.concept)}</p>` : ""}</div>
                ${soundButton(item.pronunciation[0].text, "發音", "sound-button", `播放 ${item.word} 發音`)}
              </div>
              <a class="card-link" href="${href}" aria-label="${aria}">${linkLabel}</a>
            </article>
          `;
          }).join("")}
        </div>
      </section>
    `).join("");

    return compareBlock + wordBlocks;
  }

  function renderHome() {
    const letters = [...new Set(indexEntries.map((item) => item.word[0].toUpperCase()))];
    app.innerHTML = `
      <section class="hero" aria-labelledby="hero-title">
        <div>
          <p class="eyebrow">Visual vocabulary · Polysemy</p>
          <h1 id="hero-title">一個核心畫面，<br><em>看懂</em>多個意思。</h1>
          <p class="hero-lead">從 A–Z 索引與易混淆字專區找到單字、片語，先聽發音，再打開張老師的字圖。把不同用法連回同一個核心概念。</p>
        </div>
        <div class="hero-art" aria-hidden="true"><span>A<small>ONE WORD</small></span></div>
      </section>
      <section class="source-section" aria-labelledby="source-title">
        <h2 id="source-title">參考資料</h2>
        <ul class="source-list">
          <li><a href="https://isbn.ncl.edu.tw/FCKEDITOR_UploadFiles/1591341900.pdf" target="_blank" rel="noopener noreferrer">《超圖解秒懂核心英單》</a>，田中茂範、中村俊佑著；劉芳英譯；語研學院，2020。</li>
          <li>《看圖、秒懂、不用錯的英文介系詞》，WIT HOUSE 著；林芳兒譯；語研學院，2016。</li>
        </ul>
      </section>
      <section class="index-panel" aria-labelledby="index-title">
        <div class="index-heading"><h2 id="index-title">單字索引</h2><span id="result-count" class="result-count"></span></div>
        <label class="search-label" for="word-search">搜尋單字、片語或易混淆字</label>
        <div class="search-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
          <input id="word-search" class="search-input" type="search" autocomplete="off" placeholder="輸入單字、片語或易混淆字，例如 frame、take place、adopt" value="${escapeHtml(searchText)}">
        </div>
        <p class="alpha-heading">依字母快速找字</p>
        <nav class="alphabet" aria-label="單字字母與比較專區索引">
          ${letters.map((letter) => `<button class="letter-chip" type="button" data-letter="${escapeHtml(letter)}">${escapeHtml(letter)}</button>`).join("")}
          <button class="letter-chip phrasal-chip" type="button" data-jump-phrasal>🧩 動詞片語・介副詞 (${phrasalTotal})</button>
          <button class="letter-chip compare-chip" type="button" data-jump-compare>⚖ 易混淆字・比較 (${comparisons.length})</button>
        </nav>
        <div id="word-groups" class="word-groups">${renderGroups()}</div>
      </section>
      <section class="phrasal-panel" id="phrasal-section" aria-labelledby="phrasal-title">
        <div class="extras-head">
          <div><p class="eyebrow">PHRASAL VERBS &amp; PARTICLES</p><h2 id="phrasal-title">動詞片語家族・介副詞空間對照 (${phrasalTotal})</h2><p>先看空間密碼與跨動詞對照，再用同一個核心中文字串起 20 大高頻動詞片語家族。</p></div>
          <button type="button" class="top-button" data-top>回到頂端 ↑</button>
        </div>
        <h3 class="phrasal-subhead">空間密碼與跨動詞對照（${phrasalComparisons.length} 張）</h3>
        <div class="compare-grid">
          ${phrasalComparisons.map(renderComparisonCard).join("")}
        </div>
        <h3 class="phrasal-subhead">高頻動詞片語家族（${phrasalWords.length} 組）</h3>
        <div class="phrasal-word-grid">
          ${phrasalWords.map((item) => `
            <article class="word-card phrasal-card">
              <div class="card-top">
                <div><h3>${escapeHtml(item.word)}</h3>${item.concept ? `<p>${escapeHtml(item.concept)}</p>` : ""}</div>
                ${soundButton(item.pronunciation[0].text, "發音", "sound-button", `播放 ${item.word} 發音`)}
              </div>
              <a class="card-link" href="#word/${encodeURIComponent(item.slug)}" aria-label="查看 ${escapeHtml(item.word)} 片語家族圖">查看片語圖 <span aria-hidden="true">→</span></a>
            </article>
          `).join("")}
        </div>
      </section>
      <section class="extras-panel" id="compare-section" aria-labelledby="extras-title">
        <div class="extras-head">
          <div><p class="eyebrow">CONFUSABLE WORDS &amp; COMPARISONS</p><h2 id="extras-title">易混淆字・比較字圖</h2><p>把容易搞混或相關的單字放在一起看，點卡片可聽發音並放大比較圖。</p></div>
          <button type="button" class="top-button" data-top>回到頂端 ↑</button>
        </div>
        <div class="compare-grid">
          ${comparisons.map(renderComparisonCard).join("")}
        </div>
      </section>
    `;
    const count = document.getElementById("result-count");
    const matchedCompares = filteredComparisons();
    count.textContent = formatResultCount(filteredIndexEntries(), matchedCompares);
    updateAlphabetAvailability();
  }

  function updateAlphabetAvailability() {
    document.querySelectorAll(".letter-chip[data-letter]").forEach((button) => {
      button.disabled = !document.getElementById(`letter-${button.dataset.letter}`);
    });
  }

  function figureMarkup(item, label, captionPrefix = "") {
    const width = item.width || 1448;
    const height = item.height || 1086;
    const captionText = captionPrefix ? `${captionPrefix} · 點「放大閱讀」可查看圖片細節。` : "點「放大閱讀」可查看圖片細節。";
    return `
      <figure class="figure-frame">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.alt)}" width="${width}" height="${height}">
        <figcaption class="figure-caption">
          <span>${escapeHtml(captionText)}</span>
          <button type="button" class="zoom-button" data-open-image="${escapeHtml(item.image)}" data-image-alt="${escapeHtml(item.alt)}" data-image-title="${escapeHtml(label)}">放大閱讀 ↗</button>
        </figcaption>
      </figure>
    `;
  }

  function renderWord(item) {
    const position = words.findIndex((word) => word.slug === item.slug);
    const extraSound = item.pronunciation.slice(1);
    const extraImages = Array.isArray(item.extraImages) ? item.extraImages : [];
    const comparison = comparisons.find((entry) => entry.slug === item.comparison);
    const previous = words[position - 1];
    const next = words[position + 1];
    app.innerHTML = `
      <article class="detail-page">
        <div class="detail-top"><a class="back-link" href="#home">← 返回單字索引</a><span>${position + 1} / ${words.length}</span></div>
        <div class="detail-heading">
          <div><p class="eyebrow">核心字圖</p><h1>${escapeHtml(item.word)}</h1>${item.concept ? `<p>${escapeHtml(item.concept)}</p>` : ""}</div>
          ${soundButton(item.pronunciation[0].text, "聽單字發音", "detail-sound", `播放 ${item.word} 發音`)}
        </div>
        ${extraSound.length ? `<div class="speech-options" aria-label="不同詞性的搭配詞發音">${extraSound.map((entry) => soundButton(entry.text, entry.label, "sound-button", `播放${entry.label} ${entry.text}`)).join("")}</div><p class="speech-note">聽搭配詞，留意不同詞性的讀法。</p>` : ""}
        ${figureMarkup(item, `${item.word} 字圖`, extraImages.length ? "4:3 極簡字根版" : "")}
        ${extraImages.map((extra) => figureMarkup(extra, `${item.word}｜${extra.label}`, extra.label)).join("")}
        ${comparison ? `<aside class="related-card"><div><strong>延伸比較｜${escapeHtml(comparison.title)}</strong><p>${escapeHtml(comparison.description)}</p></div><a href="#compare/${encodeURIComponent(comparison.slug)}">查看比較圖 →</a></aside>` : ""}
        <nav class="detail-nav" aria-label="前後單字">
          ${previous ? `<a class="nav-link" href="#word/${encodeURIComponent(previous.slug)}"><small>← 上一字</small><strong>${escapeHtml(previous.word)}</strong></a>` : '<span class="nav-placeholder"></span>'}
          ${next ? `<a class="nav-link" href="#word/${encodeURIComponent(next.slug)}"><small>下一字 →</small><strong>${escapeHtml(next.word)}</strong></a>` : '<span class="nav-placeholder"></span>'}
        </nav>
      </article>
    `;
  }

  function renderComparison(item) {
    const related = words.filter((word) => word.comparison === item.slug);
    app.innerHTML = `
      <article class="detail-page">
        <div class="detail-top"><a class="back-link" href="#home">← 返回單字索引</a></div>
        <div class="detail-heading">
          <div><p class="eyebrow">延伸比較圖</p><h1>${escapeHtml(item.title)}</h1><p>${escapeHtml(item.description)}</p></div>
        </div>
        <div class="speech-options" aria-label="比較圖單字發音">${item.pronunciation.map((entry) => soundButton(entry.text, entry.label, "sound-button")).join("")}</div>
        ${figureMarkup(item, `${item.title} 比較圖`)}
        ${related.length ? `<aside class="related-card"><div><strong>回看單字圖</strong><p>比較後再看各字的核心概念。</p></div><div class="related-links">${related.map((word) => `<a href="#word/${encodeURIComponent(word.slug)}">${escapeHtml(word.word)} →</a>`).join("")}</div></aside>` : ""}
      </article>
    `;
  }

  function render() {
    let path;
    try { path = decodeURIComponent(window.location.hash.slice(1)); }
    catch { renderMissing(); return; }
    speechStatus.textContent = "";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if (!path || path === "home") {
      renderHome();
    } else if (path.startsWith("word/")) {
      const item = words.find((word) => word.slug === path.slice(5));
      item ? renderWord(item) : renderMissing();
    } else if (path.startsWith("compare/")) {
      const item = comparisons.find((entry) => entry.slug === path.slice(8));
      item ? renderComparison(item) : renderMissing();
    } else {
      renderMissing();
    }
    window.scrollTo(0, 0);
  }

  function renderMissing() {
    app.innerHTML = '<section class="detail-page"><h1>找不到這張字圖</h1><p><a class="back-link" href="#home">← 返回單字索引</a></p></section>';
  }

  function updateZoom() {
    const zoom = zoomLevels[zoomIndex];
    dialogImage.style.width = `${zoom * 100}%`;
    zoomReadout.textContent = `${zoom * 100}%`;
  }

  function speak(text) {
    if (!("speechSynthesis" in window)) {
      speechStatus.textContent = "這個瀏覽器目前不支援語音播放。";
      return;
    }
    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.88;
    const voices = synthesis.getVoices();
    utterance.voice = voices.find((voice) => voice.lang.toLowerCase() === "en-us") || voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) || null;
    utterance.onerror = () => { speechStatus.textContent = `無法播放 ${text}，請稍後再試。`; };
    speechStatus.textContent = `播放 ${text}`;
    synthesis.speak(utterance);
  }

  document.addEventListener("input", (event) => {
    if (event.target.id !== "word-search") return;
    searchText = event.target.value.trim().toLocaleLowerCase();
    document.getElementById("word-groups").innerHTML = renderGroups();
    updateAlphabetAvailability();
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    const speechButton = target.closest("[data-speak]");
    if (speechButton) { speak(speechButton.dataset.speak); return; }

    const letterButton = target.closest("[data-letter]");
    if (letterButton) {
      document.getElementById(`letter-${letterButton.dataset.letter}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (target.closest("[data-jump-phrasal]")) {
      document.getElementById("phrasal-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (target.closest("[data-jump-compare]")) {
      document.getElementById("compare-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (target.closest("[data-top]")) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const imageButton = target.closest("[data-open-image]");
    if (imageButton) {
      dialogImage.src = imageButton.dataset.openImage;
      dialogImage.alt = imageButton.dataset.imageAlt;
      dialogTitle.textContent = imageButton.dataset.imageTitle;
      zoomIndex = 0;
      updateZoom();
      dialog.showModal();
      return;
    }

    const zoomButton = target.closest("[data-zoom-step]");
    if (zoomButton) {
      zoomIndex = Math.max(0, Math.min(zoomLevels.length - 1, zoomIndex + Number(zoomButton.dataset.zoomStep)));
      updateZoom();
      return;
    }
    if (target.closest("[data-close-dialog]")) dialog.close();
  });

  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  window.addEventListener("hashchange", render);
  render();
})();
