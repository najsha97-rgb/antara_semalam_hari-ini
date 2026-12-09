/* ==========================================================================
   ANTARA SEMALAM DAN HARI INI - PWA CLIENT SCRIPT (app.js)
   ========================================================================== */

(function () {
  'use strict';

  // Wawasan Peradaban & Ummah Fadhilah Modal Handlers
  window.openPeradabanModal = function () {
    const m = document.getElementById('modalPeradabanSpotlight');
    if (m) {
      m.classList.add('show');
      m.style.setProperty('display', 'flex', 'important');
      document.body.style.overflow = 'hidden';
      const b = m.querySelector('.peradaban-modal-body, .tarbiah-modal-body');
      if (b) b.scrollTop = 0;
    }
  };

  window.closePeradabanModal = function () {
    const m = document.getElementById('modalPeradabanSpotlight');
    if (m) {
      m.classList.remove('show');
      m.style.setProperty('display', 'none', 'important');
      document.body.style.overflow = '';
    }
  };

  window.togglePeradabanModal = function (show) {
    if (show) window.openPeradabanModal();
    else window.closePeradabanModal();
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.closePeradabanModal();
    }
  });

  let appData = window.ANTARA_SEMALAM_DATA || null;

  const state = {
    currentChapter: 0,
    currentSubtopic: 0,
    mode: 'layer1', // 'layer1' (Penuh), 'layer2' (Ringkasan), 'layer3' (Mutiara)
    langMode: ['bilingual', 'melayu', 'arab'].includes(localStorage.getItem('ashi_lang_mode'))
      ? localStorage.getItem('ashi_lang_mode')
      : 'bilingual',
    showTasykil: localStorage.getItem('ashi_tasykil') !== 'off',
    fontScale: 1.0,
    theme: localStorage.getItem('antara_semalam_theme') || 'dark',
    searchQuery: '',
    lastRead: (() => { try { return JSON.parse(localStorage.getItem('antara_semalam_last_read') || 'null'); } catch (e) { return null; } })(),
    arVoice: localStorage.getItem('ashi_ar_voice') || '',
    ttsRate: parseFloat(localStorage.getItem('ashi_tts_rate') || '0.95') || 0.95,
    ttsSessionId: 0,
    speakingScope: null // { type: 'card', id }
  };
  let currentArabicUtterance = null;
  const hikmahPlaylist = { active: false, list: [], index: 0, timer: null };

  // DOM Elements
  const appSidebar = document.getElementById('appSidebar');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const themeToggle = document.getElementById('themeToggle');
  const btnFontInc = document.getElementById('btnFontInc');
  const btnFontDec = document.getElementById('btnFontDec');
  const searchInput = document.getElementById('searchInput');
  const btnClearSearch = document.getElementById('btnClearSearch');
  const btnHeaderSearch = document.getElementById('btnHeaderSearch');
  const chapterAccordion = document.getElementById('chapterAccordion');

  const btnModePenuh = document.getElementById('btnModePenuh');
  const btnModeRingkasan = document.getElementById('btnModeRingkasan');
  const btnModeHikmah = document.getElementById('btnModeHikmah');

  const readerMain = document.getElementById('readerMain');
  const heroChBadge = document.getElementById('heroChBadge');
  const heroMainTitle = document.getElementById('heroMainTitle');
  const heroArabicTitle = document.getElementById('heroArabicTitle');
  const articleContent = document.getElementById('articleContent');
  const hikmahSection = document.getElementById('hikmahSection');
  const ringkasanSection = document.getElementById('ringkasanSection');
  const readerHero = document.getElementById('readerHero');

  const btnPrevSub = document.getElementById('btnPrevSub');
  const btnNextSub = document.getElementById('btnNextSub');
  const bottomNav = document.getElementById('bottomNav');
  const btnCopyChapter = document.getElementById('btnCopyChapter');
  const btnPrintSection = document.getElementById('btnPrintSection');
  const heroReadingTime = document.getElementById('heroReadingTime');
  const resumeReadingPill = document.getElementById('resumeReadingPill');
  const resumeReadingText = document.getElementById('resumeReadingText');
  const statMutiaraCount = document.getElementById('statMutiaraCount');

  const ASHI_TASHKIL_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
  function fmtAshiAr(raw) {
    const s = (raw || '').trim();
    if (!s) return '';
    return state.showTasykil ? s : s.replace(ASHI_TASHKIL_RE, '');
  }

  function applyAshiLangUi() {
    document.body.classList.toggle('ashi-lang-bilingual', state.langMode === 'bilingual');
    document.body.classList.toggle('ashi-lang-melayu', state.langMode === 'melayu');
    document.body.classList.toggle('ashi-lang-arab', state.langMode === 'arab');
    const langBar = document.getElementById('ashiLangBar');
    if (langBar) {
      langBar.style.display = state.mode === 'layer1' ? 'flex' : 'none';
    }
    document.querySelectorAll('#ashiLangGroup .lang-mode-btn').forEach(btn => {
      const isAct = btn.getAttribute('data-lang') === state.langMode;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
    const tBtn = document.getElementById('tasykilToggleBtn');
    if (tBtn) {
      tBtn.classList.toggle('active', state.showTasykil);
      tBtn.setAttribute('aria-pressed', state.showTasykil ? 'true' : 'false');
      tBtn.textContent = state.showTasykil ? 'Tasykil: HIDUP' : 'Tasykil: PADAM';
      tBtn.style.display = state.langMode === 'melayu' ? 'none' : '';
    }
  }

  window.setAshiLangMode = function (mode) {
    if (!['bilingual', 'melayu', 'arab'].includes(mode)) return;
    state.langMode = mode;
    localStorage.setItem('ashi_lang_mode', mode);
    applyAshiLangUi();
    renderContent();
  };

  window.toggleAshiTasykil = function () {
    state.showTasykil = !state.showTasykil;
    localStorage.setItem('ashi_tasykil', state.showTasykil ? 'on' : 'off');
    applyAshiLangUi();
    renderContent();
  };

  applyAshiLangUi();

  let allowProgrammaticCopy = false;

  // Clipboard & Toast Utilities
  function showToast(message, isNotice = false) {
    let toast = document.getElementById('copyToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'copyToast';
      toast.className = 'app-toast';
      document.body.appendChild(toast);
    }
    if (isNotice || String(message).startsWith('ℹ️')) {
      toast.textContent = message;
    } else {
      toast.innerHTML = `<span style="color: var(--emerald-light); margin-right: 8px; font-size: 1.1rem;">✓</span> ${message}`;
    }
    toast.classList.add('show');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 2800);
  }

  function copyToClipboard(text, successMsg = 'Teks berjaya disalin!') {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => {
        showToast(successMsg);
      }).catch(() => {
        fallbackCopy(text, successMsg);
      });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    allowProgrammaticCopy = true;
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (err) {
      console.error('Copy failed:', err);
      showToast('Sila salin teks secara manual.');
    } finally {
      allowProgrammaticCopy = false;
    }
    document.body.removeChild(textArea);
  }

  function copyCurrentSubtopicText() {
    if (!appData) return;
    const ch = appData.chapters[state.currentChapter];
    if (!ch) return;
    const sub = ch.subtopics[state.currentSubtopic];
    if (!sub) return;

    let textToCopy = `📖 ANTARA SEMALAM DAN HARI INI (بَيْنَ الْأَمْسِ وَالْيَوْمِ)\n`;
    textToCopy += `Al-Imam Asy-Syahid Hasan al-Banna\n`;
    textToCopy += `────────────────────────────────\n`;
    textToCopy += `${ch.number}: ${ch.title.toUpperCase()}\n`;
    if (sub.title && sub.title !== `Teks Utama: ${ch.title}`) {
      textToCopy += `Subtopik: ${sub.title}\n`;
    }
    textToCopy += `────────────────────────────────\n\n`;

    const cleanParagraphs = sub.paragraphs.filter(p => !p.trim().startsWith('<!-- PAGE'));
    textToCopy += cleanParagraphs.join('\n\n');
    textToCopy += `\n\n🔗 Sumber: ${getShareOriginUrl()}`;

    copyToClipboard(textToCopy, `Teks ${sub.menu_title || 'bab'} berjaya disalin!`);
  }

  function downloadRingkasanFile() {
    if (!appData) return;
    const items = (appData.ringkasan_27 && appData.ringkasan_27.length > 0) ? appData.ringkasan_27 : [];
    if (!items.length) {
      showToast('Tiada data ringkasan untuk dimuat turun.');
      return;
    }

    let content = `========================================================================\n`;
    content += `        INTISARI ILMIAH: ANTARA SEMALAM DAN HARI INI                    \n`;
    content += `        (Bayna al-Amsi wa al-Yawm - بَيْنَ الْأَمْسِ وَالْيَوْمِ)                   \n`;
    content += `   Ringkasan 27 Prinsip Kebangkitan & Penyelamat Umat Islam             \n`;
    content += `        Pengarang: Al-Imam Asy-Syahid Hasan al-Banna                    \n`;
    content += `========================================================================\n\n`;

    items.forEach(it => {
      content += `${it.num}. ${it.text}\n\n`;
    });

    content += `========================================================================\n`;
    content += `Diterbitkan melalui Aplikasi Rasmi PWA:                                \n`;
    content += `${getShareOriginUrl()}                 \n`;
    content += `Tarikh Muat Turun: ${new Date().toLocaleDateString('ms-MY')}           \n`;
    content += `========================================================================\n`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Ringkasan_27_Prinsip_Antara_Semalam_dan_Hari_Ini.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Fail Ringkasan berjaya dimuat turun!');
  }

  // Initialize Theme
  document.documentElement.setAttribute('data-theme', state.theme);

  // Initialize Font
  const savedScale = localStorage.getItem('antara_semalam_font_scale');
  if (savedScale) {
    state.fontScale = parseFloat(savedScale);
    document.documentElement.style.setProperty('--font-scale', state.fontScale);
  }

  // Load Data
  if (!appData) {
    fetch('./data/antara_semalam_data.json')
      .then(res => res.json())
      .then(data => {
        appData = data;
        initApp();
      })
      .catch(err => {
        console.error('Failed to load data json:', err);
        articleContent.innerHTML = '<p style="color:red;">Ralat memuatkan pangkalan data. Sila muat semula halaman.</p>';
      });
  } else {
    initApp();
  }

  function getShareOriginUrl() {
    try { return window.location.origin + window.location.pathname; } catch (e) { return ''; }
  }

  function computeReadingMinutes(sub) {
    if (!sub || !sub.paragraphs) return 1;
    const plain = sub.paragraphs.join(' ').replace(/<[^>]+>|<!--.*?-->/g, ' ').replace(/\s+/g, ' ').trim();
    const words = plain ? plain.split(' ').length : 0;
    return Math.max(1, Math.round(words / 180));
  }

  function updateResumePill() {
    if (!resumeReadingPill || !resumeReadingText || !appData) return;
    const lr = state.lastRead;
    if (!lr || lr.ch === undefined) { resumeReadingPill.style.display = 'none'; return; }
    const ch = appData.chapters[lr.ch];
    if (!ch) return;
    const isSame = (lr.ch === state.currentChapter && lr.sub === state.currentSubtopic && state.mode === 'layer1');
    resumeReadingText.textContent = isSame
      ? `Sedang Dibaca: ${ch.number}`
      : `Sambung Terakhir: ${ch.number}`;
    resumeReadingPill.style.display = 'inline-flex';
  }

  function saveLastRead(chIdx, subIdx) {
    state.lastRead = { ch: chIdx, sub: subIdx, updatedAt: Date.now() };
    try { localStorage.setItem('antara_semalam_last_read', JSON.stringify(state.lastRead)); } catch (e) { }
    updateResumePill();
  }

  function initApp() {
    if (state.lastRead && appData && appData.chapters[state.lastRead.ch]) {
      state.currentChapter = state.lastRead.ch;
      const maxSub = (appData.chapters[state.currentChapter].subtopics || []).length - 1;
      state.currentSubtopic = Math.min(Math.max(0, state.lastRead.sub || 0), Math.max(0, maxSub));
    }
    if (statMutiaraCount && appData && appData.quotes) {
      statMutiaraCount.textContent = `${appData.quotes.length} Mutiara Kata`;
    }
    renderSidebar();
    renderContent();
    setupEventListeners();
  }

  // Mobile Sidebar Controls
  function closeSidebarMobile() {
    if (appSidebar) {
      appSidebar.classList.remove('open');
    }
    if (sidebarBackdrop) {
      sidebarBackdrop.classList.remove('show');
    }
  }

  function toggleSidebarMobile() {
    if (!appSidebar) return;
    const isOpen = appSidebar.classList.toggle('open');
    if (sidebarBackdrop) {
      sidebarBackdrop.classList.toggle('show', isOpen);
    }
  }

  function smartScrollToY(targetY) {
    const clamped = Math.max(0, Math.round(targetY));
    const dist = Math.abs(clamped - window.scrollY);
    window.scrollTo({ top: clamped, behavior: dist > 2200 ? 'instant' : 'smooth' });
  }

  function scrollToReadingTarget(preferredEl) {
    requestAnimationFrame(() => {
      const header = document.querySelector('.top-header');
      const headerH = header ? header.getBoundingClientRect().height : 68;
      const anchor = preferredEl || articleContent || readerHero;
      if (anchor && anchor.style.display !== 'none') {
        const y = anchor.getBoundingClientRect().top + window.scrollY;
        smartScrollToY(y - headerH - 12);
      } else {
        smartScrollToY(0);
      }
    });
  }

  function goHomeToFrontpage() {
    stopArabicSpeech();
    closeSidebarMobile();
    state.currentChapter = 0;
    state.currentSubtopic = 0;
    state.mode = 'layer1';
    if (btnModePenuh) btnModePenuh.classList.add('active');
    if (btnModeRingkasan) btnModeRingkasan.classList.remove('active');
    if (btnModeHikmah) btnModeHikmah.classList.remove('active');
    renderContent();
    renderSidebar();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function setupEventListeners() {
    // Mobile Menu Toggle
    if (mobileMenuToggle) {
      mobileMenuToggle.addEventListener('click', toggleSidebarMobile);
    }

    // Backdrop Click to close sidebar
    if (sidebarBackdrop) {
      sidebarBackdrop.addEventListener('click', closeSidebarMobile);
    }

    // Theme Toggle
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', state.theme);
        localStorage.setItem('antara_semalam_theme', state.theme);
        themeToggle.textContent = state.theme === 'dark' ? '🌙' : '☀️';
      });
    }

    // Font Sizing
    if (btnFontInc) {
      btnFontInc.addEventListener('click', () => {
        if (state.fontScale < 1.4) {
          state.fontScale += 0.08;
          document.documentElement.style.setProperty('--font-scale', state.fontScale);
          localStorage.setItem('antara_semalam_font_scale', state.fontScale);
        }
      });
    }

    if (btnFontDec) {
      btnFontDec.addEventListener('click', () => {
        if (state.fontScale > 0.85) {
          state.fontScale -= 0.08;
          document.documentElement.style.setProperty('--font-scale', state.fontScale);
          localStorage.setItem('antara_semalam_font_scale', state.fontScale);
        }
      });
    }

    // Mode Buttons
    btnModePenuh.addEventListener('click', () => switchMode('layer1'));
    btnModeRingkasan.addEventListener('click', () => switchMode('layer2'));
    btnModeHikmah.addEventListener('click', () => switchMode('layer3'));

    // Search Input & Controls
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const q = e.target.value.trim();
        state.searchQuery = q.toLowerCase();
        if (btnClearSearch) {
          btnClearSearch.style.display = q ? 'block' : 'none';
        }
        if (q.length >= 2) {
          const results = executeSearch(q);
          renderSearchResultsView(results, q);
        } else {
          renderSidebar();
        }
      });
    }

    if (btnClearSearch) {
      btnClearSearch.addEventListener('click', clearSearchState);
    }

    if (btnHeaderSearch) {
      btnHeaderSearch.addEventListener('click', () => {
        if (appSidebar) {
          appSidebar.classList.add('open');
        }
        if (sidebarBackdrop) {
          sidebarBackdrop.classList.add('show');
        }
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
      });
    }

    // Bottom Navigation & Home
    if (btnPrevSub) {
      btnPrevSub.addEventListener('click', navigatePrev);
    }
    if (btnNextSub) {
      btnNextSub.addEventListener('click', navigateNext);
    }
    const footerHomeBtn = document.getElementById('footerHomeBtn');
    if (footerHomeBtn) {
      footerHomeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        goHomeToFrontpage();
      });
    }
    const brandHomeBtn = document.getElementById('brandHomeBtn');
    if (brandHomeBtn) {
      brandHomeBtn.style.cursor = 'pointer';
      brandHomeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        goHomeToFrontpage();
      });
    }

    // Copy Section Button
    if (btnCopyChapter) {
      btnCopyChapter.addEventListener('click', copyCurrentSubtopicText);
    }
    if (btnPrintSection) {
      btnPrintSection.addEventListener('click', () => window.print());
    }
    if (resumeReadingPill) {
      resumeReadingPill.addEventListener('click', () => {
        if (!state.lastRead) return;
        state.currentChapter = state.lastRead.ch || 0;
        state.currentSubtopic = state.lastRead.sub || 0;
        switchMode('layer1');
      });
    }
  }

  function switchMode(newMode) {
    if (newMode !== state.mode) stopArabicSpeech();
    state.mode = newMode;
    btnModePenuh.classList.toggle('active', newMode === 'layer1');
    btnModeRingkasan.classList.toggle('active', newMode === 'layer2');
    btnModeHikmah.classList.toggle('active', newMode === 'layer3');
    renderContent();
    renderSidebar();

    // Di telefon pintar (mobile <= 900px), tutup sidebar ke tepi apabila mod ditekan
    if (window.innerWidth <= 900) {
      closeSidebarMobile();
    }
    if (newMode === 'layer2') {
      scrollToReadingTarget(ringkasanSection);
    } else if (newMode === 'layer3') {
      scrollToReadingTarget(hikmahSection);
    } else {
      scrollToReadingTarget(articleContent);
    }
  }

  // ==========================================================================
  // ENJIN CARIAN PINTAR (FULL-TEXT SEARCH ENGINE)
  // ==========================================================================

  function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function highlightMatches(text, query) {
    if (!query || !text) return escapeHtml(text);
    const escapedText = escapeHtml(text);
    const escapedQuery = escapeHtml(query);
    const regex = new RegExp(`(${escapeRegExp(escapedQuery)})`, 'gi');
    return escapedText.replace(regex, '<mark class="search-match">$1</mark>');
  }

  function getSnippet(fullText, query, length = 110) {
    if (!fullText) return '';
    const cleanText = fullText.replace(/<!--.*?-->/g, '').replace(/^\[(?:KOTAK_HIJAU|HIJAU)\]\s*/g, '').replace(/^>\s*/, '').trim();
    const lower = cleanText.toLowerCase();
    const qLower = query.toLowerCase();
    const idx = lower.indexOf(qLower);

    let start = 0;
    let end = cleanText.length;

    if (idx !== -1) {
      start = Math.max(0, idx - 25);
      end = Math.min(cleanText.length, idx + query.length + 65);
    } else {
      end = Math.min(cleanText.length, length);
    }

    let snippet = cleanText.substring(start, end);
    if (start > 0) snippet = '...' + snippet;
    if (end < cleanText.length) snippet = snippet + '...';

    return highlightMatches(snippet, query);
  }

  function executeSearch(query) {
    if (!query || query.length < 2 || !appData) return [];
    const q = query.toLowerCase().replace(ASHI_TASHKIL_RE, '');
    const results = [];

    // 1. Cari dalam Bab & Subtopik (Versi Penuh)
    if (appData.chapters) {
      appData.chapters.forEach((ch, chIdx) => {
        ch.subtopics.forEach((sub, sIdx) => {
          const subTitleMatch = (sub.title && sub.title.toLowerCase().includes(q)) || 
                                (sub.menu_title && sub.menu_title.toLowerCase().includes(q));

          let matchedParagraphs = 0;
          if (sub.paragraphs) {
            sub.paragraphs.forEach((p, pIdx) => {
              const pClean = p.trim();
              if (!pClean || pClean === '[PEMBUKAAN_RASMI]' || pClean.startsWith('<!-- PAGE') || (pClean.startsWith('*<!--') && pClean.endsWith('-->*'))) return;

              const rawForSearch = pClean.replace(/^\[(?:KOTAK_HIJAU|HIJAU)\]\s*/g, '');
              if (rawForSearch.toLowerCase().replace(ASHI_TASHKIL_RE, '').includes(q)) {
                matchedParagraphs++;
                results.push({
                  type: 'bab',
                  badge: ch.number,
                  title: `${ch.title} — ${sub.menu_title || sub.title}`,
                  chIdx: chIdx,
                  sIdx: sIdx,
                  pIdx: pIdx,
                  snippet: getSnippet(rawForSearch, query),
                  rawText: rawForSearch
                });
              }
            });
          }

          // Cari dalam arabic_paragraphs juga
          if (sub.arabic_paragraphs && matchedParagraphs === 0) {
            sub.arabic_paragraphs.forEach((ap, pIdx) => {
              const normAp = (ap || '').toLowerCase().replace(ASHI_TASHKIL_RE, '');
              if (normAp.includes(q)) {
                matchedParagraphs++;
                results.push({
                  type: 'bab',
                  badge: ch.number,
                  title: `${ch.title} — ${sub.menu_title || sub.title}`,
                  chIdx: chIdx,
                  sIdx: sIdx,
                  pIdx: pIdx,
                  snippet: `<span dir="rtl">${getSnippet(fmtAshiAr(ap), query)}</span>`,
                  rawText: ap
                });
              }
            });
          }

          // Jika hanya tajuk subtopik yang sepadan
          if (subTitleMatch && matchedParagraphs === 0) {
            results.push({
              type: 'bab',
              badge: ch.number,
              title: `${ch.title} — ${sub.menu_title || sub.title}`,
              chIdx: chIdx,
              sIdx: sIdx,
              pIdx: 0,
              snippet: highlightMatches(sub.title, query),
              rawText: sub.title
            });
          }
        });
      });
    }

    // 2. Cari dalam Ringkasan 27 Prinsip
    if (appData.ringkasan_27) {
      appData.ringkasan_27.forEach((item) => {
        if (item.text.toLowerCase().includes(q)) {
          results.push({
            type: 'ringkasan',
            badge: `Prinsip ${item.num}`,
            title: `Ringkasan Prinsip ke-${item.num}`,
            ringkasanNum: item.num,
            snippet: getSnippet(item.text, query),
            rawText: item.text
          });
        }
      });
    }

    // 3. Cari dalam Mutiara Kata (Quotes)
    if (appData.quotes) {
      appData.quotes.forEach((item) => {
        const full = `${item.topic} ${item.text} ${item.lesson} ${item.author}`;
        if (full.toLowerCase().includes(q)) {
          results.push({
            type: 'hikmah',
            badge: item.topic || 'Mutiara',
            title: `Mutiara Hikmah — ${item.topic}`,
            quoteId: item.id,
            snippet: getSnippet(`"${item.text}" — Iktibar: ${item.lesson}`, query),
            rawText: item.text
          });
        }
      });
    }

    return results;
  }

  function renderSearchResultsView(results, query) {
    chapterAccordion.innerHTML = '';

    const summaryBox = document.createElement('div');
    summaryBox.className = 'search-results-summary';
    summaryBox.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span style="font-size: 0.8rem; font-weight: 700; color: var(--gold-primary);">
          HASIL CARIAN (${results.length})
        </span>
        <button class="btn-clear-results" id="btnDismissSearch">Kosongkan</button>
      </div>
      <div style="font-size: 0.78rem; color: var(--text-secondary); margin-top: 4px;">
        Kata kunci: <strong>"${escapeHtml(query)}"</strong>
      </div>
    `;
    chapterAccordion.appendChild(summaryBox);

    const btnDismiss = summaryBox.querySelector('#btnDismissSearch');
    if (btnDismiss) {
      btnDismiss.addEventListener('click', clearSearchState);
    }

    if (results.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'search-empty-box';
      emptyBox.innerHTML = `
        <div style="font-size: 1.8rem; margin-bottom: 8px;">🔍</div>
        <div style="font-size: 0.9rem; font-weight: 600; color: var(--text-primary); margin-bottom: 4px;">Tiada Padanan Ditemui</div>
        <div style="font-size: 0.78rem; color: var(--text-muted); line-height: 1.4;">
          Cuba gunakan perkataan yang lebih umum seperti <em>dakwah</em>, <em>jihad</em>, <em>iman</em>, atau <em>umat</em>.
        </div>
      `;
      chapterAccordion.appendChild(emptyBox);
      return;
    }

    const listContainer = document.createElement('div');
    listContainer.className = 'search-results-list';

    results.forEach((res) => {
      const card = document.createElement('div');
      card.className = 'search-result-card';
      card.tabIndex = 0;

      let typeLabel = 'Perenggan Teks';
      if (res.type === 'ringkasan') typeLabel = '27 Prinsip';
      else if (res.type === 'hikmah') typeLabel = 'Mutiara Kata';

      card.innerHTML = `
        <div class="search-card-header">
          <span class="search-badge">${escapeHtml(res.badge)}</span>
          <span class="search-match-type">${typeLabel}</span>
        </div>
        <div class="search-card-title">${escapeHtml(res.title)}</div>
        <div class="search-card-snippet">${res.snippet}</div>
      `;

      card.addEventListener('click', () => {
        navigateToSearchResult(res, query);
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          navigateToSearchResult(res, query);
        }
      });

      listContainer.appendChild(card);
    });

    chapterAccordion.appendChild(listContainer);
  }

  function clearSearchState() {
    state.searchQuery = '';
    if (searchInput) searchInput.value = '';
    if (btnClearSearch) btnClearSearch.style.display = 'none';
    renderSidebar();
    if (searchInput) searchInput.focus();
  }

  function highlightTargetElementContent(targetEl, query) {
    if (!targetEl || !query) return;
    const bq = targetEl.querySelector('blockquote');
    if (bq) {
      const arEl = bq.querySelector('.ar-quote');
      const transEl = bq.querySelector('.hikmah-trans-text');
      if (arEl || transEl) {
        if (arEl) arEl.innerHTML = highlightMatches(arEl.textContent, query);
        if (transEl) transEl.innerHTML = highlightMatches(transEl.textContent, query);
      } else {
        bq.innerHTML = highlightMatches(bq.textContent, query);
      }
    } else if (targetEl.classList.contains('emerald-callout-box')) {
      targetEl.querySelectorAll('p').forEach(p => {
        p.innerHTML = highlightMatches(p.textContent, query);
      });
    } else if (targetEl.tagName === 'P' || targetEl.tagName === 'H4') {
      targetEl.innerHTML = highlightMatches(targetEl.textContent, query);
    }
  }

  function navigateToSearchResult(res, query) {
    if (res.type === 'bab') {
      if (state.mode !== 'layer1') {
        state.mode = 'layer1';
        btnModePenuh.classList.add('active');
        btnModeRingkasan.classList.remove('active');
        btnModeHikmah.classList.remove('active');
      }
      state.currentChapter = res.chIdx;
      state.currentSubtopic = res.sIdx;
      renderContent();

      if (window.innerWidth <= 900) {
        closeSidebarMobile();
      }

      setTimeout(() => {
        const targetEl = articleContent.querySelector(`[data-pidx="${res.pIdx}"]`);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          targetEl.classList.remove('pulse-highlight');
          void targetEl.offsetWidth;
          targetEl.classList.add('pulse-highlight');
          highlightTargetElementContent(targetEl, query);
          setTimeout(() => targetEl.classList.remove('pulse-highlight'), 3500);
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);

    } else if (res.type === 'ringkasan') {
      switchMode('layer2');
      if (window.innerWidth <= 900) {
        closeSidebarMobile();
      }
      setTimeout(() => {
        const card = ringkasanSection.querySelector(`[data-ringkasan-num="${res.ringkasanNum}"]`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.remove('pulse-highlight');
          void card.offsetWidth;
          card.classList.add('pulse-highlight');
          const txtEl = card.querySelector('.ringkasan-text');
          if (txtEl) {
            txtEl.innerHTML = highlightMatches(txtEl.textContent, query);
          }
          setTimeout(() => card.classList.remove('pulse-highlight'), 3500);
        }
      }, 100);

    } else if (res.type === 'hikmah') {
      switchMode('layer3');
      if (window.innerWidth <= 900) {
        closeSidebarMobile();
      }
      setTimeout(() => {
        const card = hikmahSection.querySelector(`[data-quote-id="${res.quoteId}"]`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.remove('pulse-highlight');
          void card.offsetWidth;
          card.classList.add('pulse-highlight');
          const qText = card.querySelector('.hikmah-quote-text');
          if (qText) {
            qText.innerHTML = `"${highlightMatches(qText.textContent.replace(/^"|"$/g, ''), query)}"`;
          }
          setTimeout(() => card.classList.remove('pulse-highlight'), 3500);
        }
      }, 100);
    }
  }

  // Render Sidebar Tree
  function renderSidebar() {
    chapterAccordion.innerHTML = '';

    if (!appData || !appData.chapters) return;

    if (state.mode === 'layer3') {
      // Mod Mutiara Kata
      chapterAccordion.innerHTML = `
        <div style="padding: 10px; font-size: 0.88rem; color: var(--gold-primary);">
          ✨ <strong>Koleksi Mutiara Kata</strong> (${appData.quotes ? appData.quotes.length : 0} Kalam Pilihan Imam Hasan al-Banna)
        </div>
      `;
      return;
    }

    if (state.mode === 'layer2') {
      // Mod Ringkasan
      chapterAccordion.innerHTML = `
        <div style="padding: 12px; font-size: 0.88rem; color: var(--emerald-light); line-height: 1.6;">
          <div style="font-weight: 700; color: var(--gold-primary); margin-bottom: 4px;">📋 27 Prinsip Risalah</div>
          <p style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 12px;">Peta panduan kebangkitan umat oleh Al-Imam Hasan al-Banna.</p>
          <button class="btn-sidebar-download" id="sidebarDownloadBtn" title="Muat turun fail ringkasan">
            <span>📥</span> Muat Turun Fail
          </button>
        </div>
      `;
      const sBtn = document.getElementById('sidebarDownloadBtn');
      if (sBtn) {
        sBtn.addEventListener('click', () => {
          downloadRingkasanFile();
          if (window.innerWidth <= 900) {
            closeSidebarMobile();
          }
        });
      }
      return;
    }

    appData.chapters.forEach((ch, chIdx) => {
      // Filter search jika ada
      let matches = true;
      if (state.searchQuery) {
        const query = state.searchQuery;
        const matchTitle = ch.title.toLowerCase().includes(query) || ch.number.toLowerCase().includes(query);
        const matchSubs = ch.subtopics.some(s => s.title.toLowerCase().includes(query) || (s.paragraphs && s.paragraphs.some(p => p.toLowerCase().includes(query))));
        matches = matchTitle || matchSubs;
      }

      if (!matches) return;

      const itemEl = document.createElement('div');
      itemEl.className = `chapter-nav-item ${chIdx === state.currentChapter ? 'open' : ''}`;

      const headerEl = document.createElement('div');
      headerEl.className = 'chapter-nav-header';
      headerEl.innerHTML = `
        <div style="display: flex; align-items: center;">
          <span class="ch-badge">${ch.number}</span>
          <span>${ch.title}</span>
        </div>
        <span class="chevron" style="transition: transform 0.25s ease;">▼</span>
      `;

      headerEl.addEventListener('click', () => {
        itemEl.classList.toggle('open');
      });

      const subListEl = document.createElement('div');
      subListEl.className = 'subtopic-menu-list';

      ch.subtopics.forEach((sub, sIdx) => {
        const subBtn = document.createElement('button');
        subBtn.className = `subtopic-nav-btn ${chIdx === state.currentChapter && sIdx === state.currentSubtopic ? 'active' : ''}`;
        
        // Paparan ringkas dan kemas di menu skrol
        const displayMenuTitle = sub.menu_title || sub.title;
        const isMarked = state.lastRead && state.lastRead.ch === chIdx && state.lastRead.sub === sIdx;
        subBtn.innerHTML = `<span>•</span> <span style="flex:1">${displayMenuTitle}</span>${isMarked ? '<span title="Terakhir Dibaca" style="font-size:0.75rem;">🔖</span>' : ''}`;
        subBtn.title = sub.title;

        subBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.currentChapter = chIdx;
          state.currentSubtopic = sIdx;
          if (state.mode !== 'layer1') {
            state.mode = 'layer1';
            if (btnModePenuh) btnModePenuh.classList.add('active');
            if (btnModeRingkasan) btnModeRingkasan.classList.remove('active');
            if (btnModeHikmah) btnModeHikmah.classList.remove('active');
          }
          renderContent();
          renderSidebar();
          scrollToReadingTarget(articleContent);
          if (window.innerWidth <= 900) {
            closeSidebarMobile();
          }
        });

        subListEl.appendChild(subBtn);
      });

      itemEl.appendChild(headerEl);
      itemEl.appendChild(subListEl);
      chapterAccordion.appendChild(itemEl);
    });
  }

  // Render Reader Content
  function renderContent() {
    if (!appData) return;

    // Reset visibility
    readerHero.style.display = 'block';
    articleContent.style.display = 'block';
    hikmahSection.style.display = 'none';
    ringkasanSection.style.display = 'none';
    bottomNav.style.display = 'flex';

    if (state.mode === 'layer3') {
      // Mod Mutiara Kata Hikmah
      applyAshiLangUi();
      renderHikmahView();
      return;
    }

    if (state.mode === 'layer2') {
      // Mod Ringkasan
      applyAshiLangUi();
      renderRingkasanView();
      return;
    }

    applyAshiLangUi();

    // Mod Versi Penuh
    const ch = appData.chapters[state.currentChapter];
    if (!ch) return;
    const sub = ch.subtopics[state.currentSubtopic];
    if (!sub) return;

    heroChBadge.textContent = `${ch.number} • SUBTOPIK ${state.currentSubtopic + 1}`;
    if (heroReadingTime) {
      heroReadingTime.textContent = `⏱️ ~${computeReadingMinutes(sub)} minit bacaan`;
    }
    saveLastRead(state.currentChapter, state.currentSubtopic);
    heroMainTitle.textContent = sub.title;
    heroArabicTitle.className = 'hero-arabic-title';
    heroArabicTitle.textContent = fmtAshiAr(ch.title_ar || '');

    // Render Perenggan (Dwibahasa Selari M/A · BM · BA)
    articleContent.innerHTML = '';
    const hasArabic = Array.isArray(sub.arabic_paragraphs) && sub.arabic_paragraphs.length > 0;
    const biGrid = document.createElement('div');
    biGrid.className = 'ashi-bi-grid' + (state.langMode === 'bilingual' && hasArabic ? ' two-cols' : '');
    const msCol = document.createElement('div');
    msCol.className = 'ashi-col-ms';

    if (state.langMode === 'bilingual' || state.langMode === 'melayu') {
      sub.paragraphs.forEach((p, pIdx) => {
        const pClean = p.trim();
        if (!pClean) return;

        if (pClean.startsWith('<!-- PAGE') || (pClean.startsWith('*<!--') && pClean.endsWith('-->*'))) {
          const pageBadge = document.createElement('div');
          pageBadge.setAttribute('data-pidx', pIdx);
          pageBadge.style.margin = '2rem 0 1rem 0';
          pageBadge.style.textAlign = 'center';
          pageBadge.innerHTML = `<span style="background: rgba(52, 211, 153, 0.15); color: var(--emerald-light); font-size: 0.76rem; font-weight: 700; padding: 3px 12px; border-radius: 9999px; border: 1px solid rgba(52, 211, 153, 0.3);">${pClean.replace(/\*|<!--|-->/g, '').trim()}</span>`;
          msCol.appendChild(pageBadge);
        } else if (pClean.startsWith('[KOTAK_HIJAU]') || pClean.startsWith('[HIJAU]')) {
          const boxWrapper = document.createElement('div');
          boxWrapper.setAttribute('data-pidx', pIdx);
          boxWrapper.className = 'emerald-callout-box';

          const rawContent = pClean.replace(/^\[(?:KOTAK_HIJAU|HIJAU)\]\s*/, '');
          const paras = rawContent.split(/\n\s*\n/);

          paras.forEach(paraText => {
            const pText = paraText.trim();
            if (pText) {
              const pElem = document.createElement('p');
              pElem.textContent = pText;
              boxWrapper.appendChild(pElem);
            }
          });

          const copyBoxBtn = document.createElement('button');
          copyBoxBtn.className = 'btn-quote-copy';
          copyBoxBtn.title = 'Salin petikan ini';
          copyBoxBtn.innerHTML = '📋 <span>Salin</span>';
          copyBoxBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            copyToClipboard(`${rawContent}\n\n— Antara Semalam dan Hari Ini (Imam Hasan al-Banna)`, 'Petikan berjaya disalin!');
          });

          boxWrapper.appendChild(copyBoxBtn);
          msCol.appendChild(boxWrapper);
        } else if (pClean.startsWith('[PEMBUKAAN_RASMI]')) {
          const openingWrapper = document.createElement('div');
          openingWrapper.setAttribute('data-pidx', pIdx);
          openingWrapper.className = 'risalah-opening-banner';
          openingWrapper.innerHTML = `
            <div class="ar-basmallah" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>
            <div class="ar-tahmid" dir="rtl">الحمد لله و صلى الله على سيدنا محمد الفاتح الخاتم , و على آله و صحبه وسلم تسليما كثيرا</div>
          `;
          msCol.appendChild(openingWrapper);
        } else if (pClean.startsWith('"') || pClean.startsWith('“') || pClean.startsWith('”') || pClean.startsWith('«') || pClean.startsWith('> ') || pClean.includes('«')) {
          const quoteWrapper = document.createElement('div');
          quoteWrapper.setAttribute('data-pidx', pIdx);
          quoteWrapper.className = 'quote-wrapper';

          const quoteBox = document.createElement('blockquote');
          const cleanText = pClean.replace(/^>\s*/, '');

          if (cleanText.includes('«') && cleanText.includes('»')) {
            // Asingkan teks Arab « ... » bertashkeel (font Amiri Gold, RTL) dan terjemahan rumi (Italic)
            let htmlContent = cleanText.replace(/«\s*([\s\S]*?)\s*»/g, (match, arText) => {
              return `<div class="ar-quote" dir="rtl">${arText.trim()}</div>`;
            });

            const parts = htmlContent.split(/\n\s*\n/);
            if (parts.length > 1) {
              const arPart = parts[0];
              const transPart = parts.slice(1).join('<br><br>').trim();
              // Formatkan teks terjemahan secara Italic
              const cleanTrans = transPart
                .replace(/^\*\\?"?([\s\S]*?)\\?"?\*\s*(\([^)]+\))?$/, (m, t, ref) => {
                  return `<em>"${t.replace(/\\"/g, '"').trim()}"</em> ${ref || ''}`;
                })
                .replace(/\*([^*]+)\*/g, '<em>$1</em>');

              quoteBox.innerHTML = `${arPart}<div class="hikmah-trans-text">${cleanTrans}</div>`;
            } else {
              quoteBox.innerHTML = htmlContent;
            }
          } else {
            quoteBox.textContent = cleanText;
          }

          const copyQuoteBtn = document.createElement('button');
          copyQuoteBtn.className = 'btn-quote-copy';
          copyQuoteBtn.title = 'Salin petikan ini';
          copyQuoteBtn.innerHTML = '📋 <span>Salin</span>';
          copyQuoteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            copyToClipboard(`${cleanText}\n\n— Antara Semalam dan Hari Ini (Imam Hasan al-Banna)`, 'Petikan berjaya disalin!');
          });

          quoteWrapper.appendChild(quoteBox);
          quoteWrapper.appendChild(copyQuoteBtn);
          msCol.appendChild(quoteWrapper);
        } else if (/^(?:i|ii|iii|iv|v|vi|vii)\)/i.test(pClean)) {
          const h4El = document.createElement('h4');
          h4El.setAttribute('data-pidx', pIdx);
          h4El.style.color = 'var(--gold-primary)';
          h4El.style.fontSize = '1.1rem';
          h4El.style.fontWeight = '700';
          h4El.style.margin = '2.2rem 0 0.75rem 0';
          h4El.style.paddingBottom = '6px';
          h4El.style.borderBottom = '1px solid rgba(245, 197, 66, 0.25)';
          h4El.textContent = pClean;
          msCol.appendChild(h4El);
        } else {
          const paraEl = document.createElement('p');
          paraEl.setAttribute('data-pidx', pIdx);
          paraEl.textContent = pClean;
          msCol.appendChild(paraEl);
        }
      });
      biGrid.appendChild(msCol);
    }

    if ((state.langMode === 'bilingual' && hasArabic) || state.langMode === 'arab') {
      const arCol = document.createElement('div');
      arCol.className = 'ashi-col-ar';
      arCol.setAttribute('dir', 'rtl');
      arCol.setAttribute('lang', 'ar');
      if (hasArabic) {
        const hdr = document.createElement('div');
        hdr.className = 'ashi-ar-panel-hdr';
        hdr.textContent = fmtAshiAr('النَّصُّ العَرَبِيُّ الأَصْلِيُّ');
        arCol.appendChild(hdr);
        sub.arabic_paragraphs.forEach(arRaw => {
          const txt = fmtAshiAr(arRaw);
          if (!txt) return;
          const pAr = document.createElement('p');
          pAr.className = 'ashi-ar-para';
          pAr.setAttribute('dir', 'rtl');
          pAr.textContent = txt;
          arCol.appendChild(pAr);
        });
      } else {
        arCol.innerHTML = '<div class="bi-ar-missing-note" dir="ltr">Bahagian ini ialah ringkasan 27 prinsip penterjemah dalam Bahasa Melayu. Pilih <strong>Selari M/A</strong> atau <strong>BM</strong> untuk membacanya.</div>';
      }
      biGrid.appendChild(arCol);
    }

    articleContent.appendChild(biGrid);

    if (sub.infographic) {
      const infContainer = document.createElement('div');
      infContainer.className = 'ashi-infographic-wrap';
      infContainer.innerHTML = sub.infographic;
      articleContent.appendChild(infContainer);
    }

    updateBottomNav();
  }

  function renderRingkasanView() {
    heroChBadge.textContent = 'RINGKASAN EKSEKUTIF';
    heroMainTitle.textContent = '27 Prinsip Kebangkitan & Penyelamat';
    heroArabicTitle.className = 'hero-arabic-title hero-arabic-almarai';
    heroArabicTitle.textContent = 'خُلَاصَةُ الرِّسَالَةِ: دَعْوَتُنَا دَعْوَةُ بَعْثٍ وَإِنْقَاذٍ';
    articleContent.style.display = 'none';
    hikmahSection.style.display = 'none';
    ringkasanSection.style.display = 'block';
    bottomNav.style.display = 'none';

    ringkasanSection.innerHTML = '';

    const introBox = document.createElement('div');
    introBox.style.background = 'rgba(5, 150, 105, 0.1)';
    introBox.style.border = '1px solid rgba(52, 211, 153, 0.3)';
    introBox.style.borderRadius = '14px';
    introBox.style.padding = '1.25rem 1.5rem';
    introBox.style.marginBottom = '2rem';
    introBox.innerHTML = `
      <p style="font-weight: 700; color: var(--gold-primary); margin-bottom: 0.4rem; font-size: 1.05rem;">💡 Rumusan 27 Prinsip Kebangkitan:</p>
      <p style="font-size: 0.95rem; color: var(--text-secondary); line-height: 1.6;">Berikut adalah rumusan padat 27 prinsip yang digariskan oleh Al-Imam Hasan al-Banna di bahagian akhir risalah 'Antara Semalam dan Hari Ini' sebagai panduan kebangkitan umat, tersusun rapi dari nombor 1 hingga 27 dari atas ke bawah.</p>
    `;

    const items = (appData.ringkasan_27 && appData.ringkasan_27.length > 0) 
      ? appData.ringkasan_27 
      : [];

    const actionBar = document.createElement('div');
    actionBar.className = 'ringkasan-action-bar';
    actionBar.innerHTML = `
      <button class="btn-action-pill btn-wa-pill" id="btnCopyAllRingkasan" title="Salin semua 27 prinsip format mesra WhatsApp / Telegram">
        <span>📋</span> Salin Semua
      </button>
      <button class="btn-action-pill btn-primary-pill" id="btnDownloadRingkasan" title="Muat turun ringkasan dalam format fail teks">
        <span>📥</span> Muat Turun Fail (.txt)
      </button>
      <button class="btn-action-pill" id="btnPrintRingkasan" title="Cetak atau simpan sebagai dokumen PDF">
        <span>🖨️</span> Cetak / Simpan PDF
      </button>
    `;
    introBox.appendChild(actionBar);

    const btnCopyAll = actionBar.querySelector('#btnCopyAllRingkasan');
    const btnDown = actionBar.querySelector('#btnDownloadRingkasan');
    const btnPrint = actionBar.querySelector('#btnPrintRingkasan');

    btnCopyAll.addEventListener('click', () => {
      let allText = `📋 RINGKASAN 27 PRINSIP: ANTARA SEMALAM DAN HARI INI\n`;
      allText += `Al-Imam Asy-Syahid Hasan al-Banna\n`;
      allText += `────────────────────────────────\n\n`;
      items.forEach(it => {
        allText += `${it.num}. ${it.text}\n\n`;
      });
      allText += `━━━━━━━━━━━━━━━━━━\n_Sumber: Risalah Antara Semalam & Hari Ini — Al-Imam Hasan al-Banna_\n🔗 ${getShareOriginUrl()}`;
      copyToClipboard(allText, 'Semua 27 Prinsip berjaya disalin!');
    });

    btnDown.addEventListener('click', downloadRingkasanFile);
    btnPrint.addEventListener('click', () => window.print());

    ringkasanSection.appendChild(introBox);

    const listContainer = document.createElement('div');
    listContainer.className = 'ringkasan-list';
    listContainer.style.display = 'flex';
    listContainer.style.flexDirection = 'column';
    listContainer.style.gap = '1rem';

    if (items.length > 0) {
      items.forEach(it => {
        const card = document.createElement('div');
        card.className = 'ringkasan-item';
        card.setAttribute('data-ringkasan-num', it.num);
        card.innerHTML = `
          <div class="ringkasan-num-badge">${it.num}</div>
          <div class="ringkasan-text" style="color: var(--text-primary); font-size: 1rem; line-height: 1.8; flex: 1;">
            ${it.text}
          </div>
        `;
        const copyItemBtn = document.createElement('button');
        copyItemBtn.className = 'btn-item-copy';
        copyItemBtn.title = 'Salin prinsip ini';
        copyItemBtn.innerHTML = '📋';
        copyItemBtn.addEventListener('click', () => {
          copyToClipboard(`${it.num}. ${it.text}\n\n— 27 Prinsip Risalah Antara Semalam dan Hari Ini`, `Prinsip ${it.num} berjaya disalin!`);
        });
        card.appendChild(copyItemBtn);
        listContainer.appendChild(card);
      });
    } else {
      // Fallback sekiranya tiada array ringkasan_27
      const lastCh = appData.chapters[appData.chapters.length - 1];
      if (lastCh && lastCh.subtopics) {
        let count = 1;
        lastCh.subtopics.forEach(st => {
          st.paragraphs.forEach(p => {
            const pClean = p.trim();
            if (pClean && !pClean.startsWith('<!-- PAGE')) {
              const card = document.createElement('div');
              card.className = 'ringkasan-item';
              card.innerHTML = `
                <div class="ringkasan-num-badge">${count++}</div>
                <div class="ringkasan-text" style="color: var(--text-primary); font-size: 1rem; line-height: 1.8; flex: 1;">${pClean}</div>
              `;
              listContainer.appendChild(card);
            }
          });
        });
      }
    }

    ringkasanSection.appendChild(listContainer);
  }

  // ==========================================================================
  // ENJIN BACAAN ARAB FUSHA + 32 MUTIARA HIKMAH PLAYLIST
  // ==========================================================================
  function getVoiceScore(v) {
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase().replace('_', '-');
    const isOnline = /online|natural/.test(name);
    if (/hamed/.test(name) && isOnline) return 1;
    if (/zariyah|salma|shakir|bassel|hamdan|omar|layla/.test(name) && isOnline) return 2;
    if (isOnline) return 3;
    if (/maged|tarik|laila/.test(name)) return 4;
    if (/google/.test(name)) return 5;
    if (/hamed/.test(name)) return 6;
    if (/naayf|zariyah|salma|shakir/.test(name)) return 7;
    if (lang === 'ar-sa') return 8;
    return 9;
  }

  function getArabicVoices() {
    if (!('speechSynthesis' in window)) return [];
    return (window.speechSynthesis.getVoices() || [])
      .filter(v => {
        const lang = (v.lang || '').toLowerCase().replace('_', '-');
        const name = (v.name || '').toLowerCase();
        return lang.startsWith('ar') || /arabic|hamed|zariyah|shakir|naayf|tariq|salma/.test(name);
      })
      .sort((a, b) => getVoiceScore(a) - getVoiceScore(b));
  }

  function pickArabicVoice() {
    const list = getArabicVoices();
    if (!list.length) return null;
    if (state.arVoice) {
      const match = list.find(v => v.name === state.arVoice);
      if (match) return match;
    }
    return list[0];
  }

  function stripTtsHarakat(text) {
    return String(text || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  }

  function isBasmalahText(text) {
    const plain = stripTtsHarakat(text).replace(/[^\u0621-\u064A\s]/g, '').trim();
    return plain === 'بسم الله الرحمن الرحيم' || plain === 'بسم الله الرحمان الرحيم';
  }

  function cleanTtsArabic(raw, isOnlineNeural = false) {
    let s = String(raw || '')
      .replace(/\u0640\u0670/g, 'ا')
      .replace(/\u0640\u0654/g, 'ئ')
      .replace(/\u0640\u0655/g, 'إ')
      .replace(/[\u0640\u0653\u06D6-\u06ED\u06DD﴿﴾۝«»*•\[\]()]/g, ' ')
      .replace(/\u0671/g, '\u0627')
      .replace(/إِلَ?\u0670ه/g, 'إِلَاه')
      .replace(/\u0649\u0670/g, '\u0649')
      .replace(/([\u064B-\u0650])\u0651/g, '\u0651$1')
      .replace(/\u0627\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E?\u0670\u0646([\u064E\u064F\u0650]?)/g, isOnlineNeural ? 'الرَّحْمَن$1' : 'الرَّحْمَان$1')
      .replace(/\u064E?\u0670/g, '\u064E')
      .replace(/\u0627\u064B/g, '\u064B\u0627')
      .replace(/\.{2,}|…|—|–/g, '، ')
      .replace(/([،؛:؟!.])([^\s])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim();

    if (isBasmalahText(s)) {
      s = isOnlineNeural
        ? 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمْ.'
        : 'بِسْمِ اللَّهِ الرَّحْمَانِ الرَّحِيمْ.';
    }

    if (!isOnlineNeural) {
      s = s
        .replace(/\u0629\u064B(?=\s+[\u0621-\u064A])/g, '\u062A\u064B\u0627')
        .replace(/\u0629([\u064E\u064F\u0650\u064C\u064D])(?=\s+[\u0621-\u064A])/g, '\u062A$1');
    }
    return s;
  }

  function splitSpeechChunks(text, isOnlineNeural = false) {
    const cleaned = cleanTtsArabic(text, isOnlineNeural);
    if (!cleaned) return [];
    const parts = cleaned.split(/(?<=[.!?؟،؛:])\s+/);
    const out = [];
    for (const p of parts) {
      if (p.length <= 210) {
        out.push(p);
      } else {
        let buf = '';
        for (const w of p.split(' ')) {
          if ((buf + ' ' + w).length > 200) {
            if (buf) out.push(buf.trim());
            buf = w;
          } else {
            buf = buf ? `${buf} ${w}` : w;
          }
        }
        if (buf) out.push(buf.trim());
      }
    }
    return out;
  }

  function clearHikmahPlaylistTimer() {
    if (hikmahPlaylist.timer) {
      clearTimeout(hikmahPlaylist.timer);
      hikmahPlaylist.timer = null;
    }
  }

  function syncHikmahAudioUI() {
    const sc = state.speakingScope;
    document.querySelectorAll('.hikmah-card[data-quote-id]').forEach(card => {
      const qid = card.getAttribute('data-quote-id');
      const on = Boolean(sc && sc.type === 'card' && String(sc.id) === String(qid));
      card.classList.toggle('is-speaking', on);
      const btn = card.querySelector('.btn-listen-card');
      if (btn) {
        btn.classList.toggle('speaking', on);
        btn.innerHTML = on ? '<span>⏹</span><span>Henti</span>' : '<span>🔊</span><span>Dengar Arab</span>';
      }
    });

    const total = document.querySelectorAll('.hikmah-card[data-quote-id][data-has-ar="1"]').length;
    const playAllBtn = document.getElementById('btnPlayAllHikmah');
    const prevBtn = document.getElementById('btnPrevHikmahAudio');
    const nextBtn = document.getElementById('btnNextHikmahAudio');
    const statusEl = document.getElementById('hikmahAudioStatus');
    if (playAllBtn) {
      const active = hikmahPlaylist.active || Boolean(sc && sc.type === 'card');
      playAllBtn.classList.toggle('speaking', active);
      playAllBtn.textContent = active ? '⏹ Henti Bacaan' : `▶ Dengar Semua (${total})`;
    }
    if (prevBtn) prevBtn.disabled = !total;
    if (nextBtn) nextBtn.disabled = !total;
    if (statusEl) {
      if (hikmahPlaylist.active && hikmahPlaylist.list.length) {
        const cur = hikmahPlaylist.list[hikmahPlaylist.index];
        statusEl.textContent = `Sedang membaca #${hikmahPlaylist.index + 1}/${hikmahPlaylist.list.length} (Mutiara #${cur.id})`;
      } else if (sc && sc.type === 'card') {
        statusEl.textContent = `Sedang membaca Mutiara #${sc.id}`;
      } else {
        statusEl.textContent = `${total} mutiara Arab bertasykil sedia didengar`;
      }
    }
  }

  function stopArabicSpeech() {
    clearHikmahPlaylistTimer();
    hikmahPlaylist.active = false;
    state.ttsSessionId++;
    state.speakingScope = null;
    currentArabicUtterance = null;
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    syncHikmahAudioUI();
  }

  function speakArabicText(arText, scope, onDone = null) {
    if (!('speechSynthesis' in window)) {
      showToast('Pelayar ini tidak menyokong bacaan suara Arab.');
      return;
    }
    const voice = pickArabicVoice();
    if (!voice) {
      showToast('Suara Arab (ar-SA) belum ditemui. Buka di Microsoft Edge atau aktifkan pek bahasa Arab Windows.');
      return;
    }
    const synth = window.speechSynthesis;
    const wasBusy = synth.speaking || synth.pending;
    clearHikmahPlaylistTimer();
    state.ttsSessionId++;
    try { synth.cancel(); } catch (_) {}
    try { if (synth.paused) synth.resume(); } catch (_) {}

    const isOnlineNeural = /online|natural/i.test(voice.name || '');
    const chunks = splitSpeechChunks(arText, isOnlineNeural);
    if (!chunks.length) {
      state.speakingScope = null;
      syncHikmahAudioUI();
      return;
    }
    const myId = state.ttsSessionId;
    state.speakingScope = scope;
    syncHikmahAudioUI();

    let ci = 0;
    const next = () => {
      if (myId !== state.ttsSessionId || ci >= chunks.length) {
        currentArabicUtterance = null;
        if (myId === state.ttsSessionId) {
          state.speakingScope = null;
          syncHikmahAudioUI();
          if (typeof onDone === 'function') onDone();
        }
        return;
      }
      const chunkText = chunks[ci++];
      const u = new SpeechSynthesisUtterance(chunkText);
      currentArabicUtterance = u;
      u.voice = voice;
      u.lang = voice.lang || 'ar-SA';
      u.rate = isBasmalahText(chunkText) ? Math.min(state.ttsRate, 0.88) : state.ttsRate;
      u.onend = next;
      u.onerror = e => {
        if (currentArabicUtterance === u) currentArabicUtterance = null;
        if (myId !== state.ttsSessionId) return;
        if (e && (e.error === 'canceled' || e.error === 'interrupted')) return;
        stopArabicSpeech();
      };
      try { if (synth.paused) synth.resume(); } catch (_) {}
      synth.speak(u);
    };
    if (wasBusy) {
      setTimeout(next, 60);
    } else {
      next();
    }
  }

  function getPlayableHikmahItems() {
    const out = [];
    document.querySelectorAll('.hikmah-card[data-quote-id][data-has-ar="1"]').forEach(card => {
      out.push({
        id: card.getAttribute('data-quote-id'),
        text: card.getAttribute('data-ar-text') || ''
      });
    });
    return out;
  }

  function playHikmahPlaylistAt(pos) {
    if (!hikmahPlaylist.list.length) return;
    const bounded = Math.max(0, Math.min(pos, hikmahPlaylist.list.length - 1));
    hikmahPlaylist.index = bounded;
    const item = hikmahPlaylist.list[bounded];
    const card = document.querySelector(`.hikmah-card[data-quote-id="${CSS.escape(String(item.id))}"]`);
    if (card) {
      try { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
    }
    speakArabicText(item.text, { type: 'card', id: String(item.id) }, () => {
      if (!hikmahPlaylist.active) return;
      const nxt = hikmahPlaylist.index + 1;
      if (nxt >= hikmahPlaylist.list.length) {
        hikmahPlaylist.active = false;
        syncHikmahAudioUI();
        showToast('Selesai membacakan semua mutiara hikmah.');
        return;
      }
      clearHikmahPlaylistTimer();
      hikmahPlaylist.timer = setTimeout(() => {
        if (hikmahPlaylist.active) playHikmahPlaylistAt(nxt);
      }, 650);
    });
  }

  function renderHikmahVoiceBar(barEl) {
    const bar = barEl || document.getElementById('hikmahVoiceBar');
    if (!bar) return;
    if (!('speechSynthesis' in window)) {
      bar.style.display = 'none';
      return;
    }
    bar.style.display = 'flex';
    const voices = getArabicVoices();
    const chosen = pickArabicVoice();
    const total = getPlayableHikmahItems().length;
    const rateOpts = [0.85, 0.95, 1.1].map(r =>
      `<option value="${r}" ${state.ttsRate === r ? 'selected' : ''}>${r === 0.85 ? 'Perlahan' : r === 0.95 ? 'Biasa' : 'Pantas'} (${r}x)</option>`
    ).join('');
    const voiceHtml = voices.length
      ? `<span>🎙️ <strong>Suara Arab:</strong></span>
         <select id="selAshiArVoice" aria-label="Pilih suara Arab">${voices.map(v => {
           const lbl = v.name.replace(/Microsoft |Online \(Natural\) - /g, '');
           const sel = chosen && v.name === chosen.name ? 'selected' : '';
           return `<option value="${v.name.replace(/"/g, '&quot;')}" ${sel}>${lbl} (${v.lang})</option>`;
         }).join('')}</select>
         <select id="selAshiArRate" aria-label="Kelajuan bacaan">${rateOpts}</select>`
      : '<span>ℹ️ Tip: Buka di Microsoft Edge atau aktifkan suara Arab (ar-SA) untuk bacaan Fusha.</span>';

    bar.innerHTML = `
      <div class="hikmah-voice-controls">
        <button type="button" class="hikmah-voice-btn" id="btnPrevHikmahAudio" title="Mutiara sebelumnya">⏮</button>
        <button type="button" class="hikmah-voice-btn" id="btnPlayAllHikmah">▶ Dengar Semua (${total})</button>
        <button type="button" class="hikmah-voice-btn" id="btnNextHikmahAudio" title="Mutiara seterusnya">⏭</button>
      </div>
      <span class="hikmah-audio-status" id="hikmahAudioStatus"></span>
      ${voiceHtml}
    `;

    document.getElementById('selAshiArVoice')?.addEventListener('change', e => {
      state.arVoice = e.target.value;
      localStorage.setItem('ashi_ar_voice', state.arVoice);
    });
    document.getElementById('selAshiArRate')?.addEventListener('change', e => {
      state.ttsRate = Number(e.target.value) || 0.95;
      localStorage.setItem('ashi_tts_rate', String(state.ttsRate));
    });
    document.getElementById('btnPlayAllHikmah')?.addEventListener('click', () => {
      if (hikmahPlaylist.active || (state.speakingScope && state.speakingScope.type === 'card')) {
        stopArabicSpeech();
        return;
      }
      const list = getPlayableHikmahItems();
      if (!list.length) {
        showToast('Tiada teks Arab untuk dibacakan.');
        return;
      }
      hikmahPlaylist.list = list;
      hikmahPlaylist.active = true;
      playHikmahPlaylistAt(0);
    });
    document.getElementById('btnPrevHikmahAudio')?.addEventListener('click', () => {
      const list = getPlayableHikmahItems();
      if (!list.length) return;
      hikmahPlaylist.list = list;
      const pos = hikmahPlaylist.active ? Math.max(0, hikmahPlaylist.index - 1) : 0;
      hikmahPlaylist.active = true;
      playHikmahPlaylistAt(pos);
    });
    document.getElementById('btnNextHikmahAudio')?.addEventListener('click', () => {
      const list = getPlayableHikmahItems();
      if (!list.length) return;
      hikmahPlaylist.list = list;
      const pos = hikmahPlaylist.active ? Math.min(list.length - 1, hikmahPlaylist.index + 1) : 0;
      hikmahPlaylist.active = true;
      playHikmahPlaylistAt(pos);
    });
    syncHikmahAudioUI();
  }

  function renderHikmahView() {
    heroChBadge.textContent = 'KOLEKSI EMAS DAKWAH';
    heroMainTitle.textContent = 'Mutiara Hikmah Imam Hasan al-Banna';
    heroArabicTitle.className = 'hero-arabic-title';
    heroArabicTitle.textContent = 'دُرَرُ الْحِكْمَةِ وَالْجِهَادِ';
    articleContent.style.display = 'none';
    ringkasanSection.style.display = 'none';
    hikmahSection.style.display = 'block';
    bottomNav.style.display = 'none';

    hikmahSection.innerHTML = '';

    const voiceBar = document.createElement('div');
    voiceBar.className = 'hikmah-voice-bar';
    voiceBar.id = 'hikmahVoiceBar';
    hikmahSection.appendChild(voiceBar);

    const grid = document.createElement('div');
    grid.className = 'hikmah-grid';

    if (appData.quotes) {
      appData.quotes.forEach(q => {
        const qId = String(q.id || '');
        const arRaw = (q.arabic || q.quote_ar || '').trim();
        const card = document.createElement('div');
        card.className = 'hikmah-card';
        card.setAttribute('data-quote-id', qId);
        card.setAttribute('data-has-ar', arRaw ? '1' : '0');
        if (arRaw) card.setAttribute('data-ar-text', arRaw);
        card.innerHTML = `
          <div>
            <div class="hikmah-card-top">
              <span class="hikmah-card-speaker">👤 ${q.author || 'Imam Hasan al-Banna'}</span>
              <span class="hikmah-card-index">#${q.id}</span>
            </div>
            <div class="hikmah-badge">${q.topic}</div>
            <div class="hikmah-card-body">
              ${arRaw ? `<div class="ar-quote" dir="rtl" style="direction: rtl !important; text-align: right !important;">« ${arRaw} »</div>` : ''}
              <div class="hikmah-trans-text hikmah-quote-text">"${q.text}"</div>
              ${q.lesson ? `
                <div class="hikmah-fiqh-box">
                  <span class="hikmah-fiqh-badge">⚔️ Fiqh Haraki</span>
                  <div class="hikmah-fiqh-text">${q.lesson}</div>
                </div>
              ` : ''}
            </div>
          </div>
        `;

        const actionsRow = document.createElement('div');
        actionsRow.className = 'hikmah-card-actions';

        if (arRaw) {
          const listenBtn = document.createElement('button');
          listenBtn.type = 'button';
          listenBtn.className = 'btn-quote-copy-bottom btn-listen-card';
          listenBtn.title = 'Dengar bacaan teks Arab Fusha';
          listenBtn.innerHTML = '<span>🔊</span><span>Dengar Arab</span>';
          listenBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (state.speakingScope && state.speakingScope.type === 'card' && String(state.speakingScope.id) === qId) {
              stopArabicSpeech();
              return;
            }
            hikmahPlaylist.active = false;
            speakArabicText(arRaw, { type: 'card', id: qId });
          });
          actionsRow.appendChild(listenBtn);
        }

        const copyHikmahBtn = document.createElement('button');
        copyHikmahBtn.type = 'button';
        copyHikmahBtn.className = 'btn-quote-copy-bottom';
        copyHikmahBtn.innerHTML = '<span>📱 Salin Teks Usrah</span>';
        copyHikmahBtn.addEventListener('click', () => {
          const qText = `✨ *MUTIARA HIKMAH PERJUANGAN #${q.id}*\n👤 _${q.author}_ | 📌 *${q.topic}*\n` +
            `────────────────────\n\n` +
            (arRaw ? `« ${arRaw} »\n\n` : '') +
            `"${q.text}"\n\n` +
            `⚔️ Fiqh Haraki: ${q.lesson}\n\n` +
            `📖 Risalah Antara Semalam dan Hari Ini\n` +
            `🌐 ${getShareOriginUrl()}`;
          copyToClipboard(qText, 'Mutiara kata berjaya disalin!');
        });
        actionsRow.appendChild(copyHikmahBtn);
        card.appendChild(actionsRow);

        grid.appendChild(card);
      });
    }

    hikmahSection.appendChild(grid);
    renderHikmahVoiceBar(voiceBar);
  }

  function updateBottomNav() {
    const ch = appData.chapters[state.currentChapter];
    if (!ch) return;

    // Previous Button
    if (state.currentSubtopic > 0) {
      btnPrevSub.disabled = false;
      const prevSub = ch.subtopics[state.currentSubtopic - 1];
      btnPrevSub.textContent = `← ${prevSub.menu_title || prevSub.title}`;
    } else if (state.currentChapter > 0) {
      const prevCh = appData.chapters[state.currentChapter - 1];
      btnPrevSub.disabled = false;
      btnPrevSub.textContent = `← ${prevCh.number}`;
    } else {
      btnPrevSub.disabled = true;
      btnPrevSub.textContent = '← Awal Risalah';
    }

    // Next Button
    if (state.currentSubtopic < ch.subtopics.length - 1) {
      btnNextSub.disabled = false;
      const nextSub = ch.subtopics[state.currentSubtopic + 1];
      btnNextSub.textContent = `${nextSub.menu_title || nextSub.title} →`;
    } else if (state.currentChapter < appData.chapters.length - 1) {
      const nextCh = appData.chapters[state.currentChapter + 1];
      btnNextSub.disabled = false;
      btnNextSub.textContent = `${nextCh.number} →`;
    } else {
      btnNextSub.disabled = true;
      btnNextSub.textContent = 'Tamat Risalah →';
    }
  }

  function navigatePrev() {
    if (state.currentSubtopic > 0) {
      state.currentSubtopic--;
    } else if (state.currentChapter > 0) {
      state.currentChapter--;
      const prevCh = appData.chapters[state.currentChapter];
      state.currentSubtopic = prevCh.subtopics.length - 1;
    }
    renderContent();
    renderSidebar();
    scrollToReadingTarget(articleContent);
  }

  function navigateNext() {
    const ch = appData.chapters[state.currentChapter];
    if (state.currentSubtopic < ch.subtopics.length - 1) {
      state.currentSubtopic++;
    } else if (state.currentChapter < appData.chapters.length - 1) {
      state.currentChapter++;
      state.currentSubtopic = 0;
    }
    renderContent();
    renderSidebar();
    scrollToReadingTarget(articleContent);
  }

  if ('speechSynthesis' in window) {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      if (state.mode === 'layer3') renderHikmahVoiceBar();
    });
  }

  function enableCopyProtection() {
    const isEditableTarget = (target) =>
      target instanceof Element &&
      Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

    const protectedMsg = 'ℹ️ Kandungan dilindungi. Sila baca secara terus dalam aplikasi 📖';

    ['copy', 'cut', 'contextmenu', 'dragstart'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (allowProgrammaticCopy || isEditableTarget(e.target)) return;
        e.preventDefault();
        if (evt === 'copy' || evt === 'cut' || evt === 'contextmenu') {
          showToast(protectedMsg, true);
        }
      });
    });

    document.addEventListener('selectstart', (e) => {
      if (allowProgrammaticCopy || isEditableTarget(e.target)) return;
      e.preventDefault();
    });

    document.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = String(e.key || '').toLowerCase();
      if (['c', 'x', 'a', 's', 'u'].includes(key)) {
        if ((key === 'c' || key === 'x' || key === 'a') && isEditableTarget(e.target)) {
          return;
        }
        e.preventDefault();
        showToast(protectedMsg, true);
      }
    });
  }

  enableCopyProtection();
})();

