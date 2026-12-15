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
      if (typeof closeQuizLockModal === 'function') closeQuizLockModal();
      if (typeof window.closeTranslitModal === 'function') window.closeTranslitModal();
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
  let ashiReaderPlaylistActive = false;

  const ASHI_QUIZ_KEY = 'ashi_quiz_state_v1';
  const quizState = {
    activeGroupId: 'g1',
    answers: {},
    responses: {},
    schemaOpen: {},
    endBoxOpen: {}
  };
  try {
    const savedQuiz = JSON.parse(localStorage.getItem(ASHI_QUIZ_KEY) || 'null');
    if (savedQuiz && typeof savedQuiz === 'object') {
      quizState.activeGroupId = savedQuiz.activeGroupId || 'g1';
      quizState.answers = savedQuiz.answers || {};
      quizState.responses = savedQuiz.responses || {};
      quizState.schemaOpen = savedQuiz.schemaOpen || {};
      quizState.endBoxOpen = savedQuiz.endBoxOpen || {};
    }
  } catch (e) {}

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
  const btnModeKuiz = document.getElementById('btnModeKuiz');
  const btnModeModul = document.getElementById('btnModeModul');
  const btnModeGlosari = document.getElementById('btnModeGlosari');
  const btnModeArkib = document.getElementById('btnModeArkib');

  const readerMain = document.getElementById('readerMain');
  const heroChBadge = document.getElementById('heroChBadge');
  const heroMainTitle = document.getElementById('heroMainTitle');
  const heroArabicTitle = document.getElementById('heroArabicTitle');
  const articleContent = document.getElementById('articleContent');
  const hikmahSection = document.getElementById('hikmahSection');
  const ringkasanSection = document.getElementById('ringkasanSection');
  const quizSection = document.getElementById('quizSection');
  const extrasSection = document.getElementById('extrasSection');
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

  function syncHeaderHeight() {
    const hdr = document.querySelector('.top-header');
    if (!hdr) return;
    const h = Math.ceil(hdr.getBoundingClientRect().height || 70);
    document.documentElement.style.setProperty('--header-height', `${h}px`);
  }
  syncHeaderHeight();
  if ('ResizeObserver' in window) {
    const hdrEl = document.querySelector('.top-header');
    if (hdrEl) new ResizeObserver(syncHeaderHeight).observe(hdrEl);
  }
  window.addEventListener('resize', syncHeaderHeight);

  function goHomeToFrontpage() {
    stopArabicSpeech();
    closeSidebarMobile();
    state.currentChapter = 0;
    state.currentSubtopic = 0;
    state.mode = 'layer1';
    if (btnModePenuh) btnModePenuh.classList.add('active');
    if (btnModeRingkasan) btnModeRingkasan.classList.remove('active');
    if (btnModeHikmah) btnModeHikmah.classList.remove('active');
    if (btnModeKuiz) btnModeKuiz.classList.remove('active');
    if (btnModeModul) btnModeModul.classList.remove('active');
    if (btnModeGlosari) btnModeGlosari.classList.remove('active');
    if (btnModeArkib) btnModeArkib.classList.remove('active');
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
    if (btnModeKuiz) btnModeKuiz.addEventListener('click', () => switchMode('layer4'));
    if (btnModeModul) btnModeModul.addEventListener('click', () => switchMode('layer5'));
    if (btnModeGlosari) btnModeGlosari.addEventListener('click', () => switchMode('layer6'));
    if (btnModeArkib) btnModeArkib.addEventListener('click', () => switchMode('layer7'));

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
    if (btnModeKuiz) btnModeKuiz.classList.toggle('active', newMode === 'layer4');
    if (btnModeModul) btnModeModul.classList.toggle('active', newMode === 'layer5');
    if (btnModeGlosari) btnModeGlosari.classList.toggle('active', newMode === 'layer6');
    if (btnModeArkib) btnModeArkib.classList.toggle('active', newMode === 'layer7');
    renderContent();
    renderSidebar();

    // Di telefon pintar (mobile <= 900px), tutup sidebar ke tepi apabila mod ditekan
    if (window.innerWidth <= 1024) {
      closeSidebarMobile();
    }
    if (newMode === 'layer2') {
      scrollToReadingTarget(ringkasanSection);
    } else if (newMode === 'layer3') {
      scrollToReadingTarget(hikmahSection);
    } else if (newMode === 'layer4') {
      scrollToReadingTarget(quizSection);
    } else if (['layer5', 'layer6', 'layer7'].includes(newMode) && extrasSection) {
      scrollToReadingTarget(extrasSection);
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

      if (window.innerWidth <= 1024) {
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
      if (window.innerWidth <= 1024) {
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
      if (window.innerWidth <= 1024) {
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

    if (state.mode === 'layer4') {
      const groups = Array.isArray(window.ASHI_QUIZ_GROUPS) ? window.ASHI_QUIZ_GROUPS : [];
      const totalQ = Array.isArray(window.ASHI_QUIZ) ? window.ASHI_QUIZ.length : 0;
      chapterAccordion.innerHTML = `
        <div style="padding: 12px; font-size: 0.88rem; color: var(--emerald-light); line-height: 1.6;">
          <div style="font-weight: 700; color: var(--gold-primary); margin-bottom: 4px;">📝 Mod Kuiz Interaktif</div>
          <p style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 10px;">${totalQ} soalan merangkumi ${groups.length} bahagian & 5 jenis soalan (Skema Terkunci).</p>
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
          if (window.innerWidth <= 1024) {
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
            if (btnModeKuiz) btnModeKuiz.classList.remove('active');
            if (btnModeModul) btnModeModul.classList.remove('active');
            if (btnModeGlosari) btnModeGlosari.classList.remove('active');
            if (btnModeArkib) btnModeArkib.classList.remove('active');
          }
          renderContent();
          renderSidebar();
          scrollToReadingTarget(articleContent);
          if (window.innerWidth <= 1024) {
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
    if (quizSection) quizSection.style.display = 'none';
    if (extrasSection) extrasSection.style.display = 'none';
    const rEnd = document.getElementById('readerEndQuiz');
    bottomNav.style.display = 'flex';

    if (['layer5', 'layer6', 'layer7'].includes(state.mode)) {
      applyAshiLangUi();
      if (rEnd) rEnd.innerHTML = '';
      renderExtrasLayer(state.mode);
      return;
    }

    if (state.mode === 'layer4') {
      applyAshiLangUi();
      if (rEnd) rEnd.innerHTML = '';
      renderQuizView();
      return;
    }

    if (state.mode === 'layer3') {
      // Mod Mutiara Kata Hikmah
      applyAshiLangUi();
      if (rEnd) rEnd.innerHTML = '';
      renderHikmahView();
      return;
    }

    if (state.mode === 'layer2') {
      // Mod Ringkasan
      applyAshiLangUi();
      if (rEnd) rEnd.innerHTML = '';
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
        const hdrTitle = document.createElement('span');
        hdrTitle.textContent = fmtAshiAr('النَّصُّ العَرَبِيُّ الأَصْلِيُّ');
        const hdrListen = document.createElement('button');
        hdrListen.type = 'button';
        hdrListen.id = 'btnPlayAllArSubtopicAshi';
        hdrListen.className = 'btn-listen-ar-para';
        hdrListen.textContent = '▶ Dengar Semua';
        hdrListen.title = 'Dengar keseluruhan teks Arab subtopik ini';
        const arParaControls = [];
        const playSubtopicAt = (pos) => {
          if (!ashiReaderPlaylistActive || pos >= arParaControls.length) {
            ashiReaderPlaylistActive = false;
            hdrListen.textContent = '▶ Dengar Semua';
            arCol.querySelectorAll('.btn-listen-ar-para.speaking').forEach(b => b.classList.remove('speaking'));
            return;
          }
          const cur = arParaControls[pos];
          arCol.querySelectorAll('.btn-listen-ar-para.speaking').forEach(b => b.classList.remove('speaking'));
          cur.btn.classList.add('speaking');
          try { cur.btn.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
          speakArabicText(cur.raw, { type: 'subtopic', id: sub.id }, () => {
            cur.btn.classList.remove('speaking');
            if (!ashiReaderPlaylistActive) {
              hdrListen.textContent = '▶ Dengar Semua';
              return;
            }
            playSubtopicAt(pos + 1);
          });
        };
        hdrListen.addEventListener('click', () => {
          if (ashiReaderPlaylistActive || (state.speakingScope && state.speakingScope.type === 'subtopic')) {
            stopArabicSpeech();
            return;
          }
          if (!arParaControls.length) return;
          ashiReaderPlaylistActive = true;
          hdrListen.textContent = '⏹ Henti';
          playSubtopicAt(0);
        });
        hdr.appendChild(hdrTitle);
        hdr.appendChild(hdrListen);
        arCol.appendChild(hdr);
        sub.arabic_paragraphs.forEach((arRaw, arIdx) => {
          const txt = fmtAshiAr(arRaw);
          if (!txt) return;
          const row = document.createElement('div');
          row.className = 'ashi-ar-para-row';
          const pBtn = document.createElement('button');
          pBtn.type = 'button';
          pBtn.className = 'btn-listen-ar-para';
          pBtn.textContent = '🔊';
          pBtn.title = 'Dengar perenggan Arab ini';
          arParaControls.push({ raw: arRaw, btn: pBtn });
          pBtn.addEventListener('click', () => {
            if (state.speakingScope && state.speakingScope.type === 'ar_para' && state.speakingScope.id === `${sub.id}_${arIdx}`) {
              stopArabicSpeech();
              pBtn.classList.remove('speaking');
              return;
            }
            ashiReaderPlaylistActive = false;
            hdrListen.textContent = '▶ Dengar Semua';
            arCol.querySelectorAll('.btn-listen-ar-para.speaking').forEach(b => b.classList.remove('speaking'));
            pBtn.classList.add('speaking');
            speakArabicText(arRaw, { type: 'ar_para', id: `${sub.id}_${arIdx}` }, () => {
              pBtn.classList.remove('speaking');
            });
          });
          const pAr = document.createElement('p');
          pAr.className = 'ashi-ar-para';
          pAr.setAttribute('dir', 'rtl');
          pAr.textContent = txt;
          row.appendChild(pBtn);
          row.appendChild(pAr);
          arCol.appendChild(row);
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

    renderChapterEndQuiz(ch);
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
      if (p.length <= 155) {
        out.push(p);
      } else {
        let buf = '';
        for (const w of p.split(' ')) {
          if ((buf + ' ' + w).length > 150) {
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

  var R2_AUDIO_BASE = 'https://pub-b787df2470f24616a37ee7897414a45b.r2.dev/05-ashi';
  var r2AudioKeys = new Set();
  var ttsAudio = null;

  function getTtsAudio() {
    if (!ttsAudio) {
      ttsAudio = new Audio();
      ttsAudio.preload = 'auto';
    }
    return ttsAudio;
  }

  function audioHashKey(raw) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    let h1 = 0x811c9dc5;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  async function loadR2AudioManifest() {
    try {
      const resp = await fetch(`${R2_AUDIO_BASE}/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return;
      const payload = await resp.json();
      if (payload && Array.isArray(payload.keys)) {
        r2AudioKeys = new Set(payload.keys);
        renderHikmahVoiceBar();
      }
    } catch (_) {}
  }

  function stopR2Audio() {
    if (!ttsAudio) return;
    ttsAudio.onended = null;
    ttsAudio.onerror = null;
    try {
      ttsAudio.pause();
      if (ttsAudio.getAttribute('src')) {
        ttsAudio.removeAttribute('src');
        ttsAudio.load();
      }
    } catch (_) {}
  }

  function stopArabicSpeech() {
    clearHikmahPlaylistTimer();
    hikmahPlaylist.active = false;
    ashiReaderPlaylistActive = false;
    state.ttsSessionId++;
    state.speakingScope = null;
    currentArabicUtterance = null;
    stopR2Audio();
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    const subBtn = document.getElementById('btnPlayAllArSubtopicAshi');
    if (subBtn) subBtn.textContent = '▶ Dengar Semua';
    document.querySelectorAll('.btn-listen-ar-para.speaking').forEach(b => b.classList.remove('speaking'));
    syncHikmahAudioUI();
  }

  function speakArabicText(arText, scope, onDone = null) {
    const key = audioHashKey(arText);
    const hasR2 = Boolean(key && r2AudioKeys.has(key));
    if (!hasR2 && !('speechSynthesis' in window)) {
      showToast('Pelayar ini tidak menyokong bacaan suara Arab.');
      return;
    }
    const voice = pickArabicVoice();
    const synth = ('speechSynthesis' in window) ? window.speechSynthesis : null;
    const wasBusy = synth ? (synth.speaking || synth.pending) : false;
    clearHikmahPlaylistTimer();
    state.ttsSessionId++;
    stopR2Audio();
    if (synth) {
      try { synth.cancel(); } catch (_) {}
      try { if (synth.paused) synth.resume(); } catch (_) {}
    }

    const myId = state.ttsSessionId;
    const startSynth = () => {
      if (!synth) { stopArabicSpeech(); return; }
      const isOnlineNeural = !!(voice && /online|natural/i.test(voice.name || ''));
      const chunks = splitSpeechChunks(arText, isOnlineNeural);
      if (!chunks.length) {
        state.speakingScope = null;
        syncHikmahAudioUI();
        return;
      }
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
        if (voice) u.voice = voice;
        u.lang = (voice && voice.lang) ? voice.lang : 'ar-SA';
        u.rate = isBasmalahText(chunkText) ? Math.min(state.ttsRate, 0.88) : state.ttsRate;
        u.onend = next;
        u.onerror = e => {
          if (currentArabicUtterance === u) currentArabicUtterance = null;
          if (myId !== state.ttsSessionId) return;
          if (e && (e.error === 'canceled' || e.error === 'interrupted')) return;
          stopArabicSpeech();
          showToast('Suara Arab gagal dimainkan. Guna Chrome, Firefox atau Edge (elak Samsung/Mi Browser) & aktifkan pek Arabic di Tetapan TTS telefon.');
        };
        try { if (synth.paused) synth.resume(); } catch (_) {}
        synth.speak(u);
      };
      if (wasBusy) { setTimeout(next, 60); } else { next(); }
    };

    if (hasR2) {
      state.speakingScope = scope;
      syncHikmahAudioUI();
      const audio = getTtsAudio();
      audio.src = `${R2_AUDIO_BASE}/${key}.mp3`;
      audio.playbackRate = state.ttsRate || 0.95;
      audio.onended = () => {
        if (myId === state.ttsSessionId) {
          state.speakingScope = null;
          syncHikmahAudioUI();
          if (typeof onDone === 'function') onDone();
        }
      };
      audio.onerror = () => {
        if (myId !== state.ttsSessionId) return;
        if (synth && getArabicVoices().length) {
          startSynth();
          return;
        }
        stopArabicSpeech();
        showToast('Gagal memuat audio Arab dari R2 — semak sambungan internet.');
      };
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => { if (audio.onerror) audio.onerror(); });
      return;
    }

    startSynth();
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
    const hasR2 = r2AudioKeys.size > 0;
    if (!('speechSynthesis' in window) && !hasR2) {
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
    const voiceHtml = (voices.length || hasR2)
      ? `<span>🎙️ <strong>Suara Arab:</strong></span>
         <select id="selAshiArVoice" aria-label="Pilih suara Arab">${voices.length
           ? voices.map(v => {
               const lbl = v.name.replace(/Microsoft |Online \(Natural\) - /g, '');
               const sel = chosen && v.name === chosen.name ? 'selected' : '';
               return `<option value="${v.name.replace(/"/g, '&quot;')}" ${sel}>${lbl} (${v.lang})</option>`;
             }).join('')
           : `<option value="">Audio Awan R2 (Hamed ar-SA · ${r2AudioKeys.size} segmen)</option>`}</select>
         <select id="selAshiArRate" aria-label="Kelajuan bacaan">${rateOpts}</select>`
      : '<span>ℹ️ Tip: Guna pelayar Chrome, Firefox atau Edge (elak Samsung/Mi Browser) &amp; aktifkan pek Arab di Tetapan TTS telefon.</span>';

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
      if (ttsAudio) ttsAudio.playbackRate = state.ttsRate;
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
  loadR2AudioManifest();

  // ==========================================================================
  // ENJIN KUIZ INTERAKTIF 5 JENIS (SEIMBANG + SKEMA JAWAPAN TERKUNCI)
  // ==========================================================================
  function saveQuizState() {
    try { localStorage.setItem(ASHI_QUIZ_KEY, JSON.stringify(quizState)); } catch (e) {}
  }

  function getQuizGroups() { return Array.isArray(window.ASHI_QUIZ_GROUPS) ? window.ASHI_QUIZ_GROUPS : []; }
  function getAllQuizItems() { return Array.isArray(window.ASHI_QUIZ) ? window.ASHI_QUIZ : []; }

  function getGroupItemsWithIndex(groupId) {
    const all = getAllQuizItems();
    const out = [];
    for (let i = 0; i < all.length; i++) {
      if (all[i].groupId === groupId) out.push({ item: all[i], idx: i });
    }
    return out;
  }

  function getGroupStats(groupId) {
    const list = getGroupItemsWithIndex(groupId);
    let answered = 0, correct = 0;
    list.forEach(({ idx }) => {
      if (Object.prototype.hasOwnProperty.call(quizState.answers, idx)) {
        answered++;
        if (quizState.answers[idx]) correct++;
      }
    });
    return { total: list.length, answered, correct };
  }

  function getOverallStats() {
    const all = getAllQuizItems();
    let answered = 0, correct = 0;
    for (let i = 0; i < all.length; i++) {
      if (Object.prototype.hasOwnProperty.call(quizState.answers, i)) {
        answered++;
        if (quizState.answers[i]) correct++;
      }
    }
    const pct = all.length ? Math.round((correct / all.length) * 100) : 0;
    return { total: all.length, answered, correct, pct };
  }

  function openQuizLockModal(answered, total) {
    const modal = document.getElementById('quizLockModal');
    const prog = document.getElementById('quizLockProgress');
    if (prog) prog.textContent = `${answered} / ${total} soalan dijawab`;
    if (modal) modal.style.display = 'flex';
  }

  function closeQuizLockModal() {
    const modal = document.getElementById('quizLockModal');
    if (modal) modal.style.display = 'none';
  }

  const quizLockCloseBtn = document.getElementById('quizLockCloseBtn');
  const quizLockModalEl = document.getElementById('quizLockModal');
  if (quizLockCloseBtn) quizLockCloseBtn.addEventListener('click', closeQuizLockModal);
  if (quizLockModalEl) quizLockModalEl.addEventListener('click', (e) => {
    if (e.target === quizLockModalEl) closeQuizLockModal();
  });

  const TRANSLIT_CONSONANTS = [
    ['ا / أ / إ', '— (awal) / ’', 'Aḥmad, Islām, al-Qur’ān, al-ams'],
    ['ب', 'b', 'bāb, bayn al-ams, al-Bannā'],
    ['ت', 't', 'al-Tawbah, tarbiyah, tawḥīd'],
    ['ث', 'th', 'thawābit, al-tsawrah, ḥadīth'],
    ['ج', 'j', 'jihād, jamā‘ah, al-Jāmi‘ah'],
    ['ح', 'ḥ', 'Ḥasan, al-Ḥijr, Muḥammad'],
    ['خ', 'kh', 'khātimah, khilāfah, akhlāq'],
    ['د', 'd', 'da‘wah, al-dīn, al-dunyā'],
    ['ذ', 'dh', 'al-dhikr, dhimmah, al-nadhīr'],
    ['ر', 'r', 'risālah, al-Rūm, raḥmah'],
    ['ز', 'z', 'zamān, zakāh, al-mīzān'],
    ['س', 's', 'siyāsah, al-salām, sakīnah'],
    ['ش', 'sy', 'syarī‘ah, al-syahīd, syūrā'],
    ['ص', 'ṣ', 'al-Ṣaff, ṣabr, maṣlaḥah'],
    ['ض', 'ḍ', 'farḍ, ḍarūrah, ḥaḍārah'],
    ['ط', 'ṭ', 'ṭarīq, ṭā‘ah, sulṭān'],
    ['ظ', 'ẓ', 'niẓām, ẓāhir, muḥāfaẓah'],
    ['ع', '‘', 'al-‘Ankabūt, al-A‘rāf, syar‘ī'],
    ['غ', 'gh', 'al-maghrib, ghāyah, ghuluw'],
    ['ف', 'f', 'fiqh, farḍ, falāsifah'],
    ['ق', 'q', 'al-Qaṣaṣ, al-Qur’ān, qiyādah'],
    ['ك', 'k', 'al-kitāb, kitāb, ḥikmah'],
    ['ل', 'l', 'li-llāh, al-‘adl, al-lughah'],
    ['م', 'm', 'ma‘rūf, ummah, madaniyyah'],
    ['ن', 'n', 'al-nūr, al-nās, naṣr'],
    ['هـ', 'h', 'himmah, hidāyah, hijrah'],
    ['و', 'w', 'waḥy, watan, al-yawm'],
    ['ي', 'y', 'al-yawm, islāmiyyah, yaqīn'],
    ['ة', 'h / t', 'risālah (waqaf) · risālat al-ummah (iḍāfah)'],
    ['ء', '’', 'al-Qur’ān, ‘ulamā’, syuhadā’'],
  ];

  function renderTranslitModal() {
    const body = document.getElementById('translitModalBody');
    if (!body) return;
    const half = Math.ceil(TRANSLIT_CONSONANTS.length / 2);
    const renderRows = (rows) => rows.map(([ar, rumi, ex]) => `
      <tr>
        <td class="translit-ar-glyph" dir="rtl" lang="ar">${escapeHtml(ar)}</td>
        <td><span class="translit-rumi-code">${escapeHtml(rumi)}</span></td>
        <td><em>${escapeHtml(ex)}</em></td>
      </tr>
    `).join('');
    body.innerHTML = `
      <div class="translit-intro">
        <h2>Piawaian Transliterasi Arab–Rumi <em>Bayn al-Ams wa al-Yawm (ASHI)</em></h2>
        <div class="translit-intro-p">Aplikasi ini menggunakan sistem transliterasi ilmiah <strong>Akademik Nusantara / JAKIM–DBP</strong> (berasaskan jadual Library of Congress dengan penyesuaian konsonan Melayu seperti <strong>sy</strong> bagi <em>ش</em>), agar bacaan istilah risalah Imam Ḥasan al-Bannā dan nama surah kekal seragam.</div>
      </div>
      <div>
        <h3 class="translit-section-title">1. Jadual Padanan Konsonan Arab – Rumi (30 Huruf &amp; Tanda)</h3>
        <div class="translit-two-col">
          <div class="translit-table-wrap"><table class="translit-table"><thead><tr><th>Huruf</th><th>Rumi</th><th>Contoh dalam Aplikasi</th></tr></thead><tbody>${renderRows(TRANSLIT_CONSONANTS.slice(0, half))}</tbody></table></div>
          <div class="translit-table-wrap"><table class="translit-table"><thead><tr><th>Huruf</th><th>Rumi</th><th>Contoh dalam Aplikasi</th></tr></thead><tbody>${renderRows(TRANSLIT_CONSONANTS.slice(half))}</tbody></table></div>
        </div>
      </div>
      <div>
        <h3 class="translit-section-title">2. Vokal Pendek, Vokal Panjang (Mad), Diftong &amp; Syaddah</h3>
        <div class="translit-table-wrap">
          <table class="translit-table">
            <thead><tr><th>Kategori</th><th>Tanda / Gabungan</th><th>Padanan Rumi</th><th>Contoh Penggunaan</th></tr></thead>
            <tbody>
              <tr><td>Vokal Pendek</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">فَتْحَة · كَسْرَة · ضَمَّة</span></td><td><span class="translit-rumi-code">a · i · u</span></td><td><em>bayn, al-ḥijr, ma‘rūf</em></td></tr>
              <tr><td>Vokal Panjang (Mad)</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">ا / ى · ي · و</span></td><td><span class="translit-rumi-code">ā · ī · ū</span></td><td><em>risālah, al-Rūm, syūrā</em></td></tr>
              <tr><td>Diftong</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">ـَوْ · ـَيْ</span></td><td><span class="translit-rumi-code">aw · ay</span></td><td><em>al-yawm, bayn, al-Tawbah</em></td></tr>
              <tr><td>Syaddah / Tasydīd</td><td>Huruf berganda</td><td><span class="translit-rumi-code">nn, ṣṣ, -iyy / -iyyah</span></td><td><em>al-Bannā, al-Ṣaff, islāmiyyah</em></td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div>
        <h3 class="translit-section-title">3. Kaedah Penulisan &amp; Penyelarasan Bahasa Melayu</h3>
        <ul class="translit-rules-list">
          <li><strong>Kata Sandang (<em>Alif-Lām</em> / الـ):</strong> Ditulis secara seragam dengan <strong>al-</strong> tanpa asimilasi syamsiah demi menjaga akar kata Arab (cth: <em>al-Rūm</em>, <em>al-Tawbah</em>, <em>al-Ṣaff</em>, <em>al-Syahīd</em>).</li>
          <li><strong>Pembezaan <em>‘Ayn</em> (‘) dan <em>Hamzah</em> (’):</strong> Konsonan <strong>ع</strong> diwakili koma terbalik membuka (<strong>‘</strong>, cth: <em>al-‘Ankabūt</em>, <em>ma‘rūf</em>, <em>syar‘ī</em>), manakala hamzah tengah/akhir <strong>ء</strong> diwakili apostrof menutup (<strong>’</strong>, cth: <em>al-Qur’ān</em>, <em>‘ulamā’</em>).</li>
          <li><strong>Kata Pinjaman DBP vs Istilah Teknikal:</strong> Kata serapan baku DBP dikekalkan selesa dibaca dalam prosa Melayu (<em>al-Quran, hadis, solat, jihad, dakwah, tarbiah</em>), manakala judul, nama surah, nama tokoh dan istilah khusus Arab menggunakan transliterasi penuh.</li>
        </ul>
      </div>
    `;
  }

  window.openTranslitModal = function () {
    renderTranslitModal();
    const modal = document.getElementById('translitModal');
    if (modal) {
      modal.style.display = 'flex';
      modal.classList.add('show');
      document.body.style.overflow = 'hidden';
    }
  };

  window.closeTranslitModal = function () {
    const modal = document.getElementById('translitModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }
  };

  const translitModalEl = document.getElementById('translitModal');
  if (translitModalEl) {
    translitModalEl.addEventListener('click', (e) => {
      if (e.target === translitModalEl) window.closeTranslitModal();
    });
  }

  function typeLabel(t) {
    if (t === 'single') return '1. MCQ Jawapan Tunggal';
    if (t === 'multi') return '2. MCQ Multi Jawapan';
    if (t === 'match') return '3. Padanan A - B';
    if (t === 'tf') return '4. Betul / Salah';
    if (t === 'fill') return '5. Isi Tempat Kosong';
    return 'Soalan';
  }

  function formatOfficialAnswer(q) {
    if (q.type === 'single') return q.opts[q.ans] || '';
    if (q.type === 'multi') return (q.ans || []).map(i => q.opts[i]).filter(Boolean).join('; ');
    if (q.type === 'tf') return q.ans ? 'BETUL' : 'SALAH';
    if (q.type === 'match') return (q.pairs || []).map(p => `${p.a} -> ${p.b}`).join(' | ');
    if (q.type === 'fill') return (q.blanks || []).map((b, i) => `[${i + 1}] ${b.opts[b.ans]}`).join('; ');
    return '';
  }

  function buildSchemaBoxHtml(groupId) {
    const list = getGroupItemsWithIndex(groupId);
    let rows = '';
    list.forEach(({ item }, n) => {
      rows += `<div class="quiz-schema-row"><strong>S${n + 1} (${escapeHtml(item.topic || typeLabel(item.type))}):</strong> ${escapeHtml(formatOfficialAnswer(item))}<div style="opacity:0.88;margin-top:2px;">Huraian: ${escapeHtml(item.exp || '')}</div></div>`;
    });
    return `<div class="quiz-schema-box" id="quizSchemaBox"><div class="quiz-schema-title">🔓 Skema Jawapan Rasmi Bahagian Ini (${list.length} Soalan)</div>${rows}</div>`;
  }

  function renderQuizCardsInto(containerEl, groupId, rerenderFn) {
    const list = getGroupItemsWithIndex(groupId);
    const matchTemp = {};

    list.forEach(({ item: q, idx }, n) => {
      const card = document.createElement('div');
      card.className = 'quiz-card';
      card.setAttribute('data-qidx', String(idx));

      const isDone = Object.prototype.hasOwnProperty.call(quizState.answers, idx);
      const isOk = !!quizState.answers[idx];
      const userResp = quizState.responses[idx];

      let bodyHtml = `<div class="quiz-card-head"><span class="quiz-num-badge">Soalan ${n + 1}</span><span class="quiz-type-badge">${typeLabel(q.type)}</span></div>`;
      if (q.topic) bodyHtml += `<div class="quiz-topic-label">${escapeHtml(q.topic)}</div>`;
      if (q.type !== 'fill') bodyHtml += `<div class="quiz-q-text">${escapeHtml(q.q)}</div>`;

      if (q.type === 'single') {
        bodyHtml += '<div class="quiz-opts">';
        q.opts.forEach((opt, oi) => {
          let cls = 'quiz-opt-btn';
          if (isDone) {
            if (oi === q.ans) cls += ' correct';
            else if (userResp === oi) cls += ' wrong';
          }
          bodyHtml += `<button type="button" class="${cls}" data-action="single" data-opt="${oi}" ${isDone ? 'disabled' : ''}>${String.fromCharCode(65 + oi)}. ${escapeHtml(opt)}</button>`;
        });
        bodyHtml += '</div>';
      } else if (q.type === 'tf') {
        bodyHtml += `<div class="quiz-tf-row">`;
        [{ val: true, label: 'BETUL' }, { val: false, label: 'SALAH' }].forEach(opt => {
          let cls = 'quiz-tf-btn';
          if (isDone) {
            if (opt.val === q.ans) cls += ' correct';
            else if (userResp === opt.val) cls += ' wrong';
          }
          bodyHtml += `<button type="button" class="${cls}" data-action="tf" data-val="${opt.val}" ${isDone ? 'disabled' : ''}>${opt.label}</button>`;
        });
        bodyHtml += `</div>`;
      } else if (q.type === 'multi') {
        const picked = Array.isArray(userResp) ? userResp : [];
        bodyHtml += '<div class="quiz-opts">';
        q.opts.forEach((opt, oi) => {
          let cls = 'quiz-multi-item';
          const chk = picked.includes(oi) ? 'checked' : '';
          if (isDone) {
            if (q.ans.includes(oi)) cls += ' correct';
            else if (picked.includes(oi)) cls += ' wrong';
          }
          bodyHtml += `<label class="${cls}"><input type="checkbox" value="${oi}" ${chk} ${isDone ? 'disabled' : ''}> <span>${escapeHtml(opt)}</span></label>`;
        });
        bodyHtml += '</div>';
        if (!isDone) {
          bodyHtml += `<div style="margin-top:0.65rem;"><button type="button" class="fq-btn primary" data-action="check-multi">✓ Semak Pilihan</button></div>`;
        }
      } else if (q.type === 'fill') {
        const savedVals = Array.isArray(userResp) ? userResp : [];
        const rawTpl = Array.isArray(q.parts) ? q.parts.join(' ') : String(q.template || q.q || '');
        const parts = rawTpl.split(/(\[\d+\]|\{\d+\})/);
        let fillHtml = '';
        if (q.q && Array.isArray(q.parts)) {
          fillHtml += `<div class="quiz-q-text" style="margin-bottom:0.45rem;">${escapeHtml(q.q)}</div>`;
        }
        parts.forEach(part => {
          const m = /^[\[{](\d+)[\]}]$/.exec(part);
          if (m) {
            const bi = parseInt(m[1], 10);
            const blank = (q.blanks || [])[bi];
            if (blank) {
              let selCls = 'quiz-fill-select';
              if (isDone) {
                selCls += (savedVals[bi] === blank.ans) ? ' correct' : ' wrong';
              }
              fillHtml += `<select class="${selCls}" data-blank="${bi}" ${isDone ? 'disabled' : ''}><option value="">-- pilih --</option>`;
              blank.opts.forEach((o, oi) => {
                const selectedAttr = (isDone && savedVals[bi] === oi) ? 'selected' : '';
                fillHtml += `<option value="${oi}" ${selectedAttr}>${escapeHtml(o)}</option>`;
              });
              fillHtml += `</select>`;
            }
          } else {
            fillHtml += escapeHtml(part);
          }
        });
        bodyHtml += `<div class="quiz-fill-wrap">${fillHtml}</div>`;
        if (!isDone) {
          bodyHtml += `<button type="button" class="fq-btn primary" data-action="check-fill">✓ Semak Isian</button>`;
        }
      } else if (q.type === 'match') {
        const pairs = q.pairs || [];
        const bIndices = pairs.map((_, bi) => bi);
        const rotatedB = bIndices.map((_, k) => (k + 1) % bIndices.length);
        const solvedMap = (userResp && typeof userResp === 'object') ? userResp : {};
        matchTemp[idx] = { selA: null, pairsMap: Object.assign({}, solvedMap) };

        let colA = `<div class="quiz-match-col-title">Kotak A (Konsep / Premis)</div>`;
        pairs.forEach((p, ai) => {
          const paired = Object.prototype.hasOwnProperty.call(solvedMap, ai);
          colA += `<button type="button" class="quiz-match-chip ${isDone || paired ? 'matched' : ''}" data-match-side="A" data-ai="${ai}" ${isDone || paired ? 'disabled' : ''}>${ai + 1}. ${escapeHtml(p.a)}</button>`;
        });

        let colB = `<div class="quiz-match-col-title">Kotak B (Padanan Tepat)</div>`;
        const usedBs = new Set(Object.values(solvedMap));
        rotatedB.forEach((bi) => {
          const pairedB = isDone || usedBs.has(bi);
          colB += `<button type="button" class="quiz-match-chip ${pairedB ? 'matched' : ''}" draggable="${!pairedB}" data-match-side="B" data-bi="${bi}" ${pairedB ? 'disabled' : ''}>${escapeHtml(pairs[bi].b)}</button>`;
        });
        bodyHtml += `<div class="quiz-match-grid"><div>${colA}</div><div>${colB}</div></div>`;
      }

      const expCls = isDone ? (isOk ? 'quiz-exp show ok' : 'quiz-exp show err') : 'quiz-exp';
      const expPrefix = isDone ? (isOk ? '✅ Tepat! ' : '❌ Kurang tepat. ') : '';
      bodyHtml += `<div class="${expCls}">${isDone ? expPrefix + escapeHtml(q.exp || '') : ''}</div>`;

      card.innerHTML = bodyHtml;

      if (!isDone) {
        if (q.type === 'single') {
          card.querySelectorAll('[data-action="single"]').forEach(btn => {
            btn.addEventListener('click', () => {
              const keepY = window.scrollY;
              const oi = parseInt(btn.getAttribute('data-opt'), 10);
              quizState.responses[idx] = oi;
              quizState.answers[idx] = (oi === q.ans);
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          });
        } else if (q.type === 'tf') {
          card.querySelectorAll('[data-action="tf"]').forEach(btn => {
            btn.addEventListener('click', () => {
              const keepY = window.scrollY;
              const val = (btn.getAttribute('data-val') === 'true');
              quizState.responses[idx] = val;
              quizState.answers[idx] = (val === q.ans);
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          });
        } else if (q.type === 'multi') {
          const checkBtn = card.querySelector('[data-action="check-multi"]');
          if (checkBtn) {
            checkBtn.addEventListener('click', () => {
              const checked = Array.from(card.querySelectorAll('input[type="checkbox"]:checked')).map(i => parseInt(i.value, 10)).sort((a, b) => a - b);
              if (checked.length === 0) {
                showToast('Sila tandakan sekurang-kurangnya satu jawapan sebelum menyemak.');
                return;
              }
              const keepY = window.scrollY;
              const ansSorted = (q.ans || []).slice().sort((a, b) => a - b);
              const ok = checked.length === ansSorted.length && checked.every((v, k) => v === ansSorted[k]);
              quizState.responses[idx] = checked;
              quizState.answers[idx] = ok;
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          }
        } else if (q.type === 'fill') {
          const checkFillBtn = card.querySelector('[data-action="check-fill"]');
          if (checkFillBtn) {
            checkFillBtn.addEventListener('click', () => {
              const selects = Array.from(card.querySelectorAll('select.quiz-fill-select'));
              const chosen = selects.map(s => s.value === '' ? -1 : parseInt(s.value, 10));
              if (chosen.some(v => v < 0)) {
                showToast('Sila lengkapkan semua tempat kosong sebelum menyemak.');
                return;
              }
              const keepY = window.scrollY;
              const ok = (q.blanks || []).every((b, bi) => chosen[bi] === b.ans);
              quizState.responses[idx] = chosen;
              quizState.answers[idx] = ok;
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          }
        } else if (q.type === 'match') {
          const pairs = q.pairs || [];
          const handlePairAttempt = (ai, bi, btnA, btnB) => {
            if (ai === bi) {
              matchTemp[idx].pairsMap[ai] = bi;
              matchTemp[idx].selA = null;
              if (btnA) { btnA.classList.remove('selected'); btnA.classList.add('matched'); btnA.disabled = true; }
              if (btnB) { btnB.classList.add('matched'); btnB.disabled = true; btnB.setAttribute('draggable', 'false'); }
              if (Object.keys(matchTemp[idx].pairsMap).length === pairs.length) {
                const keepY = window.scrollY;
                quizState.responses[idx] = Object.assign({}, matchTemp[idx].pairsMap);
                quizState.answers[idx] = true;
                saveQuizState();
                rerenderFn();
                requestAnimationFrame(() => window.scrollTo(0, keepY));
              }
            } else {
              if (btnB) {
                btnB.classList.add('wrong-flash');
                setTimeout(() => btnB.classList.remove('wrong-flash'), 450);
              }
              showToast('Padanan belum tepat — cuba padankan dengan konsep yang sepadan.');
            }
          };

          card.querySelectorAll('[data-match-side="A"]').forEach(btnA => {
            const ai = parseInt(btnA.getAttribute('data-ai'), 10);
            btnA.addEventListener('click', () => {
              card.querySelectorAll('[data-match-side="A"]').forEach(el => el.classList.remove('selected'));
              matchTemp[idx].selA = ai;
              btnA.classList.add('selected');
            });
            btnA.addEventListener('dragover', (e) => { e.preventDefault(); });
            btnA.addEventListener('drop', (e) => {
              e.preventDefault();
              const biStr = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
              const bi = parseInt(biStr, 10);
              if (!isNaN(bi)) {
                const btnB = card.querySelector(`[data-match-side="B"][data-bi="${bi}"]`);
                handlePairAttempt(ai, bi, btnA, btnB);
              }
            });
          });

          card.querySelectorAll('[data-match-side="B"]').forEach(btnB => {
            const bi = parseInt(btnB.getAttribute('data-bi'), 10);
            btnB.addEventListener('dragstart', (e) => {
              if (e.dataTransfer) e.dataTransfer.setData('text/plain', String(bi));
            });
            btnB.addEventListener('click', () => {
              const selA = matchTemp[idx].selA;
              if (selA === null || selA === undefined) {
                showToast('Pilih satu item daripada Kotak A dahulu.');
                return;
              }
              const btnA = card.querySelector(`[data-match-side="A"][data-ai="${selA}"]`);
              handlePairAttempt(selA, bi, btnA, btnB);
            });
          });
        }
      }

      containerEl.appendChild(card);
    });
  }

  function renderQuizView() {
    if (!quizSection) return;
    heroChBadge.textContent = 'MOD KUIZ INTERAKTIF';
    heroMainTitle.textContent = 'Kuiz 5 Jenis — Antara Semalam & Hari Ini';
    heroArabicTitle.className = 'hero-arabic-title hero-arabic-almarai';
    heroArabicTitle.textContent = 'اِخْتِبَارُ رِسَالَةِ بَيْنَ الْأَمْسِ وَالْيَوْمِ';
    articleContent.style.display = 'none';
    hikmahSection.style.display = 'none';
    ringkasanSection.style.display = 'none';
    bottomNav.style.display = 'none';
    quizSection.style.display = 'block';
    quizSection.innerHTML = '';

    const groups = getQuizGroups();
    if (!groups.length) {
      quizSection.innerHTML = '<div class="quiz-dash-card">Data kuiz belum dimuatkan.</div>';
      return;
    }
    if (!groups.some(g => g.id === quizState.activeGroupId)) {
      quizState.activeGroupId = groups[0].id;
    }

    const overall = getOverallStats();
    const activeGroup = groups.find(g => g.id === quizState.activeGroupId) || groups[0];
    const gStat = getGroupStats(activeGroup.id);
    const unlocked = gStat.total > 0 && gStat.answered >= gStat.total;
    const isSchemaOpen = unlocked && !!quizState.schemaOpen[activeGroup.id];

    const dash = document.createElement('div');
    dash.id = 'quizDashboard';
    dash.className = 'quiz-dash-card';

    let chipsHtml = '';
    groups.forEach(g => {
      const st = getGroupStats(g.id);
      const activeCls = g.id === activeGroup.id ? 'active' : '';
      chipsHtml += `<button type="button" class="quiz-group-chip ${activeCls}" data-group-id="${g.id}"><div class="quiz-group-chip-top"><span>${escapeHtml(g.short)}</span><span>${st.correct}/${st.total}</span></div><div class="quiz-group-chip-title">${escapeHtml(g.title)}</div></button>`;
    });

    dash.innerHTML = `
      <div class="quiz-dash-top">
        <div>
          <div class="quiz-dash-title">📊 Kemajuan Keseluruhan Kuiz Antara Semalam &amp; Hari Ini</div>
          <div class="quiz-dash-sub">5 Jenis Soalan Seimbang • Dijawab: ${overall.answered} / ${overall.total} soalan</div>
        </div>
        <div class="quiz-dash-score-pill" id="quizOverallScore">${overall.correct} / ${overall.total} (${overall.pct}%)</div>
      </div>
      <div class="quiz-dash-bar-wrap"><div class="quiz-dash-bar-fill" style="width:${overall.pct}%"></div></div>
      <div class="quiz-group-grid">${chipsHtml}</div>
    `;
    quizSection.appendChild(dash);

    const gPct = gStat.total ? Math.round((gStat.correct / gStat.total) * 100) : 0;
    const metaBox = document.createElement('div');
    metaBox.id = 'quizActiveMeta';
    metaBox.className = 'quiz-active-meta';
    metaBox.innerHTML = `
      <div>
        <div class="quiz-active-title">${escapeHtml(activeGroup.title)}</div>
        <div class="quiz-active-stat">Skor Bahagian: <strong>${gStat.correct} / ${gStat.total} (${gPct}%)</strong> • Dijawab: ${gStat.answered} / ${gStat.total}</div>
      </div>
      <div class="quiz-actions-row">
        <button type="button" class="fq-btn ${unlocked ? 'schema-open' : 'schema-locked'}" id="btnToggleQuizSchema" aria-disabled="${!unlocked}">
          ${unlocked ? (isSchemaOpen ? '🔓 Tutup Skema Jawapan' : '🔓 Buka Skema Jawapan') : '🔒 Buka Skema Jawapan'}
        </button>
        <button type="button" class="fq-btn" id="btnResetActiveQuizGroup">↺ Set Semula Bahagian</button>
      </div>
    `;
    quizSection.appendChild(metaBox);

    if (isSchemaOpen) {
      const schemaWrap = document.createElement('div');
      schemaWrap.innerHTML = buildSchemaBoxHtml(activeGroup.id);
      quizSection.appendChild(schemaWrap.firstChild);
    }

    const qContainer = document.createElement('div');
    qContainer.id = 'quizContainer';
    quizSection.appendChild(qContainer);
    renderQuizCardsInto(qContainer, activeGroup.id, renderQuizView);

    dash.querySelectorAll('.quiz-group-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const keepY = window.scrollY;
        quizState.activeGroupId = btn.getAttribute('data-group-id');
        saveQuizState();
        renderQuizView();
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    });

    const schemaBtn = metaBox.querySelector('#btnToggleQuizSchema');
    if (schemaBtn) {
      schemaBtn.addEventListener('click', () => {
        if (!unlocked) {
          openQuizLockModal(gStat.answered, gStat.total);
          return;
        }
        const keepY = window.scrollY;
        quizState.schemaOpen[activeGroup.id] = !quizState.schemaOpen[activeGroup.id];
        saveQuizState();
        renderQuizView();
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }

    const resetBtn = metaBox.querySelector('#btnResetActiveQuizGroup');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const keepY = window.scrollY;
        getGroupItemsWithIndex(activeGroup.id).forEach(({ idx }) => {
          delete quizState.answers[idx];
          delete quizState.responses[idx];
        });
        quizState.schemaOpen[activeGroup.id] = false;
        saveQuizState();
        renderQuizView();
        showToast('Bahagian kuiz berjaya ditetapkan semula.');
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }
  }

  function renderChapterEndQuiz(ch) {
    const mount = document.getElementById('readerEndQuiz');
    if (!mount) return;
    if (!ch || state.mode !== 'layer1') {
      mount.innerHTML = '';
      return;
    }
    const groups = getQuizGroups();
    const grp = groups.find(g => Array.isArray(g.chIds) && g.chIds.includes(ch.id));
    if (!grp) {
      mount.innerHTML = '';
      return;
    }

    const gStat = getGroupStats(grp.id);
    const gPct = gStat.total ? Math.round((gStat.correct / gStat.total) * 100) : 0;
    const isLastSub = ch.subtopics && state.currentSubtopic >= ch.subtopics.length - 1;
    const isOpen = Object.prototype.hasOwnProperty.call(quizState.endBoxOpen, grp.id) ? !!quizState.endBoxOpen[grp.id] : isLastSub;
    const unlocked = gStat.total > 0 && gStat.answered >= gStat.total;
    const isSchemaOpen = unlocked && !!quizState.schemaOpen[grp.id];

    mount.innerHTML = '';
    const box = document.createElement('section');
    box.className = 'chapter-end-quiz-box';
    box.innerHTML = `
      <div class="chapter-end-quiz-head">
        <div>
          <div class="chapter-end-quiz-title">📝 Kuiz Pengukuhan Bahagian: ${escapeHtml(grp.title)}</div>
          <div class="chapter-end-quiz-sub">Skor: <strong>${gStat.correct} / ${gStat.total} (${gPct}%)</strong> • Dijawab: ${gStat.answered} / ${gStat.total} • 5 Jenis Soalan</div>
        </div>
        <div class="quiz-actions-row">
          <button type="button" class="fq-btn ${unlocked ? 'schema-open' : 'schema-locked'}" id="btnReaderEndSchema" aria-disabled="${!unlocked}">
            ${unlocked ? (isSchemaOpen ? '🔓 Tutup Skema' : '🔓 Buka Skema Jawapan') : '🔒 Skema Jawapan'}
          </button>
          <button type="button" class="fq-btn primary" id="btnToggleReaderEndQuiz">${isOpen ? '▲ Sembunyikan Kuiz' : `▼ Buka Kuiz (${gStat.total} Soalan)`}</button>
        </div>
      </div>
    `;
    mount.appendChild(box);

    if (isOpen) {
      if (isSchemaOpen) {
        const scWrap = document.createElement('div');
        scWrap.style.marginTop = '0.9rem';
        scWrap.innerHTML = buildSchemaBoxHtml(grp.id);
        box.appendChild(scWrap);
      }
      const listEl = document.createElement('div');
      listEl.style.marginTop = '0.95rem';
      box.appendChild(listEl);
      renderQuizCardsInto(listEl, grp.id, () => renderChapterEndQuiz(ch));
    }

    const schemaBtn = box.querySelector('#btnReaderEndSchema');
    if (schemaBtn) {
      schemaBtn.addEventListener('click', () => {
        if (!unlocked) {
          openQuizLockModal(gStat.answered, gStat.total);
          return;
        }
        const keepY = window.scrollY;
        quizState.schemaOpen[grp.id] = !quizState.schemaOpen[grp.id];
        saveQuizState();
        renderChapterEndQuiz(ch);
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }

    const toggleBtn = box.querySelector('#btnToggleReaderEndQuiz');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const keepY = window.scrollY;
        quizState.endBoxOpen[grp.id] = !isOpen;
        saveQuizState();
        renderChapterEndQuiz(ch);
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }
  }

  function enableCopyProtection() {
    const isEditableTarget = (target) =>
      target instanceof Element &&
      Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

    const protectedMsg = 'ℹ️ Kandungan dilindungi. Sila baca secara terus dalam aplikasi 📖';

    ['copy', 'cut', 'contextmenu', 'dragstart'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (allowProgrammaticCopy || isEditableTarget(e.target)) return;
        if (evt === 'dragstart' && e.target instanceof Element && e.target.closest('[draggable="true"]')) return;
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

  // ==========================================================================
  // LAYER 5–7: MODUL & PETA · GLOSARI ISTILAH · ARKIB, DALIL & TOKOH
  // ==========================================================================
  const extrasState = {
    phase: 'all',
    glossaryQuery: '',
    glossaryCat: 'all',
    arkibView: 'references',
    arkibEra: 'all',
    arkibQuery: ''
  };

  window.navigateTo = function (chIdx, sIdx = 0, mode = 'layer1') {
    if (!appData || !appData.chapters || !appData.chapters[chIdx]) return;
    state.currentChapter = chIdx;
    state.currentSubtopic = Math.max(0, Math.min(sIdx, (appData.chapters[chIdx].subtopics || []).length - 1));
    switchMode(mode);
  };

  function escExtras(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function normExtrasSearch(s) {
    return String(s || '').toLowerCase().replace(ASHI_TASHKIL_RE, '').replace(/\s+/g, ' ').trim();
  }

  function fmtExtrasRich(s) {
    return escExtras(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function renderExtrasLayer(layerMode) {
    if (!extrasSection) return;
    articleContent.style.display = 'none';
    ringkasanSection.style.display = 'none';
    hikmahSection.style.display = 'none';
    if (quizSection) quizSection.style.display = 'none';
    bottomNav.style.display = 'none';
    extrasSection.style.display = 'block';
    extrasSection.innerHTML = '';

    const EXTRAS = window.ASHI_EXTRAS || {};
    if (layerMode === 'layer5') {
      heroChBadge.textContent = '🗺️ MODUL & PETA PERADABAN';
      heroMainTitle.textContent = '12 Modul & 6 Peta Infografik Kitab';
      heroArabicTitle.className = 'hero-arabic-title';
      heroArabicTitle.textContent = fmtAshiAr('خَرَائِطُ الرِّسَالَةِ وَالْمَحَاوِرُ');
      renderModulView(extrasSection, EXTRAS);
    } else if (layerMode === 'layer6') {
      heroChBadge.textContent = '📖 GLOSARI ISTILAH';
      heroMainTitle.textContent = 'Glosari Istilah Haraki, Sejarah & Ekonomi Islam';
      heroArabicTitle.className = 'hero-arabic-title';
      heroArabicTitle.textContent = fmtAshiAr('مُعْجَمُ الْمُصْطَلَحَاتِ');
      renderGlosariView(extrasSection, EXTRAS);
    } else if (layerMode === 'layer7') {
      heroChBadge.textContent = '🗂️ ARKIB & SUMBER';
      heroMainTitle.textContent = 'Dalil Al-Quran, Tokoh Sejarah & Bibliografi';
      heroArabicTitle.className = 'hero-arabic-title';
      heroArabicTitle.textContent = fmtAshiAr('الْمَصَادِرُ وَالْأَعْلَامُ وَالتَّخْرِيجُ');
      renderArkibView(extrasSection, EXTRAS);
    }
  }

  function openPosterZoom(src, title) {
    const modal = document.createElement('div');
    modal.className = 'poster-zoom-modal';
    modal.innerHTML = `
      <div class="poster-zoom-inner">
        <div class="poster-zoom-head">
          <strong style="color:var(--gold-light);">${escExtras(title)}</strong>
          <button type="button" class="hikmah-card-btn" aria-label="Tutup">✕ Tutup</button>
        </div>
        <img src="${escExtras(src)}" alt="${escExtras(title)}" />
      </div>
    `;
    const close = () => modal.remove();
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('button')) close(); });
    document.body.appendChild(modal);
  }

  function renderModulView(container, EXTRAS) {
    const posters = EXTRAS.infographics || [];
    const modules = EXTRAS.modules || [];
    const phases = ['all', ...Array.from(new Set(modules.map(m => m.phase)))];

    const hero = document.createElement('div');
    hero.className = 'extras-hero-card';
    hero.innerHTML = `
      <h3>🗺️ Peta Visual &amp; Struktur 12 Fasal <em>Antara Semalam dan Hari Ini</em></h3>
      <p>Gambaran menyeluruh risalah induk Imam al-Syahīd Ḥasan al-Bannā merentas 3 fasa: Fasa I (Asas Risalah &amp; Manhaj), Fasa II (Bedah Sejarah &amp; Penjajahan), dan Fasa III (Strategi Kebangkitan &amp; 27 Prinsip).</p>
    `;
    container.appendChild(hero);

    const pTitle = document.createElement('div');
    pTitle.className = 'extras-section-title';
    pTitle.innerHTML = `<span>🖼️ ${posters.length} Poster Infografik Dwi-Tulisan (Klik untuk Besarkan)</span>`;
    container.appendChild(pTitle);

    const pGrid = document.createElement('div');
    pGrid.className = 'posters-grid';
    pGrid.innerHTML = posters.map(p => `
      <article class="poster-card">
        <img src="${escExtras(p.src)}" alt="${escExtras(p.title)}" loading="lazy" />
        <div class="poster-card-body">
          <span class="extras-badge">${escExtras(p.badge)}</span>
          <h4>${escExtras(p.title)}</h4>
          <p>${escExtras(p.desc)}</p>
        </div>
      </article>
    `).join('');
    pGrid.querySelectorAll('.poster-card img').forEach((img, idx) => {
      img.addEventListener('click', () => openPosterZoom(posters[idx].src, posters[idx].title));
    });
    container.appendChild(pGrid);

    const mTitle = document.createElement('div');
    mTitle.className = 'extras-section-title';
    mTitle.innerHTML = `<span>📚 ${modules.length} Modul Fasal Lengkap (Bab 1 hingga Bab 12)</span>`;
    container.appendChild(mTitle);

    const filterBar = document.createElement('div');
    filterBar.className = 'hikmah-filter-chips';
    filterBar.style.marginBottom = '1rem';
    filterBar.innerHTML = phases.map(ph => `
      <button type="button" class="hikmah-chip-btn ${extrasState.phase === ph ? 'active' : ''}" data-phase="${escExtras(ph)}">
        ${ph === 'all' ? `Semua (${modules.length})` : escExtras(ph)}
      </button>
    `).join('');
    container.appendChild(filterBar);

    const modsGrid = document.createElement('div');
    modsGrid.className = 'extras-grid-2';
    container.appendChild(modsGrid);

    function paintModules() {
      const list = modules.filter(m => extrasState.phase === 'all' || m.phase === extrasState.phase);
      modsGrid.innerHTML = list.map(m => `
        <article class="extras-card">
          <div class="extras-card-meta">
            <span class="extras-badge">MODUL ${escExtras(m.num)} · ${escExtras(m.pages)}</span>
            <span class="extras-badge extras-badge-emerald">${escExtras(m.phase)}</span>
          </div>
          <p class="extras-card-ar" dir="rtl" lang="ar">${escExtras(fmtAshiAr(m.titleAr))}</p>
          <h4>${escExtras(m.title)}</h4>
          <p>${fmtExtrasRich(m.desc)}</p>
          <div class="extras-card-actions">
            <button type="button" class="hikmah-card-btn" data-jump-ch="${m.targetCh}" data-jump-st="${m.targetSt || 0}">Baca Bahagian →</button>
          </div>
        </article>
      `).join('');
      modsGrid.querySelectorAll('[data-jump-ch]').forEach(btn => {
        btn.addEventListener('click', () => window.navigateTo(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt || '0', 10), 'layer1'));
      });
    }
    filterBar.querySelectorAll('[data-phase]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.phase = btn.dataset.phase;
        filterBar.querySelectorAll('[data-phase]').forEach(b => b.classList.toggle('active', b === btn));
        paintModules();
      });
    });
    paintModules();
  }

  function renderGlosariView(container, EXTRAS) {
    const allTerms = EXTRAS.glossary || [];
    const cats = ['all', ...Array.from(new Set(allTerms.map(t => t.cat)))];

    const hero = document.createElement('div');
    hero.className = 'extras-hero-card';
    hero.innerHTML = `
      <h3>📖 Glosari Istilah Haraki &amp; Kebangkitan — <em>Bayna al-Ams wa al-Yawm</em></h3>
      <p>Himpunan ${allTerms.length} istilah teras dalam teks Arab asal berserta transliterasi JAKIM–DBP, huraian konteks sejarah, serta butang audio suara Arab.</p>
    `;
    container.appendChild(hero);

    const toolbar = document.createElement('div');
    toolbar.className = 'extras-toolbar';
    toolbar.innerHTML = `
      <search class="extras-search-wrap">
        <label for="glossaryFilterInput" class="sr-only">Cari istilah glosari Arab atau Rumi</label>
        <span class="extras-search-icon" aria-hidden="true">🔍</span>
        <input id="glossaryFilterInput" type="search" class="hikmah-search-input" placeholder="Cari istilah Arab (cth: تكوين), Rumi, atau maksud..." value="${escExtras(extrasState.glossaryQuery)}" autocomplete="off" />
      </search>
      <div class="hikmah-filter-chips">
        ${cats.map(c => `<button type="button" class="hikmah-chip-btn ${extrasState.glossaryCat === c ? 'active' : ''}" data-cat="${escExtras(c)}">${c === 'all' ? `Semua (${allTerms.length})` : escExtras(c)}</button>`).join('')}
      </div>
    `;
    container.appendChild(toolbar);

    const countEl = document.createElement('div');
    countEl.className = 'extras-count-meta';
    container.appendChild(countEl);

    const grid = document.createElement('div');
    grid.className = 'extras-grid-2';
    container.appendChild(grid);

    function paintGlossary() {
      const q = normExtrasSearch(extrasState.glossaryQuery);
      const filtered = allTerms.filter(item => {
        if (extrasState.glossaryCat !== 'all' && item.cat !== extrasState.glossaryCat) return false;
        if (!q) return true;
        return normExtrasSearch(item.ar).includes(q)
          || normExtrasSearch(item.term).includes(q)
          || normExtrasSearch(item.def).includes(q);
      });
      countEl.textContent = `Memaparkan ${filtered.length} daripada ${allTerms.length} istilah`;
      if (!filtered.length) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--text-muted);">Tiada istilah sepadan.</div>';
        return;
      }
      grid.innerHTML = filtered.map((item, idx) => `
        <article class="extras-card">
          <div class="extras-card-meta">
            <span class="extras-badge">${escExtras(item.cat)}</span>
            <span class="extras-badge extras-badge-emerald">${escExtras((appData.chapters[item.targetCh] || {}).number || 'BAB')}</span>
          </div>
          <div class="extras-card-ar-row">
            <button type="button" class="btn-listen-ar-para" data-speak-glos="${idx}" title="Dengar sebutan Arab">🔊</button>
            <p class="extras-card-ar" dir="rtl" lang="ar">${escExtras(fmtAshiAr(item.ar))}</p>
          </div>
          <h4>${escExtras(item.term)}</h4>
          <p>${fmtExtrasRich(item.def)}</p>
          <div class="extras-card-actions">
            <button type="button" class="hikmah-card-btn" data-jump-ch="${item.targetCh}" data-jump-st="${item.targetSt || 0}">📖 Lihat dalam Bab →</button>
          </div>
        </article>
      `).join('');
      grid.querySelectorAll('[data-speak-glos]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = filtered[parseInt(btn.dataset.speakGlos, 10)];
          if (!item) return;
          grid.querySelectorAll('.btn-listen-ar-para.speaking').forEach(b => b.classList.remove('speaking'));
          btn.classList.add('speaking');
          speakArabicText(item.ar, { type: 'extra', id: 'glos-' + btn.dataset.speakGlos }, () => btn.classList.remove('speaking'));
        });
      });
      grid.querySelectorAll('[data-jump-ch]').forEach(btn => {
        btn.addEventListener('click', () => window.navigateTo(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt || '0', 10), 'layer1'));
      });
    }
    toolbar.querySelector('#glossaryFilterInput')?.addEventListener('input', (e) => {
      extrasState.glossaryQuery = e.target.value;
      paintGlossary();
    });
    toolbar.querySelectorAll('[data-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.glossaryCat = btn.dataset.cat;
        toolbar.querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('active', b === btn));
        paintGlossary();
      });
    });
    paintGlossary();
  }

  function renderArkibView(container, EXTRAS) {
    const allRefs = EXTRAS.references || [];
    const allScholars = EXTRAS.scholars || [];
    const allBib = EXTRAS.bibliography || [];

    const hero = document.createElement('div');
    hero.className = 'extras-hero-card';
    hero.innerHTML = `
      <h3>🗂️ Indeks Dalil Al-Quran, Tokoh Sejarah &amp; Bibliografi Rujukan</h3>
      <p>Himpunan ${allRefs.length} sumber dalil ayat al-Quran serta peristiwa sejarah teras dalam risalah, ${allScholars.length} profil tokoh &amp; tonggak sejarah Islam, serta ${allBib.length} kategori rujukan utama.</p>
    `;
    container.appendChild(hero);

    const toolbar = document.createElement('div');
    toolbar.className = 'extras-toolbar';
    toolbar.innerHTML = `
      <search class="extras-search-wrap">
        <label for="arkibSearchInput" class="sr-only">Cari dalil, tokoh atau bibliografi</label>
        <span class="extras-search-icon" aria-hidden="true">🔍</span>
        <input id="arkibSearchInput" type="search" class="hikmah-search-input" placeholder="Cari surah (cth: al-Qasas), tokoh (cth: Salahuddin), atau kitab..." value="${escExtras(extrasState.arkibQuery)}" autocomplete="off" />
      </search>
      <div class="extras-filter-row">
        <div class="extras-seg-group" id="arkibViewSeg" role="group" aria-label="Pilih Paparan Arkib">
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibView === 'references' ? 'active' : ''}" data-aview="references">Dalil &amp; Sejarah (${allRefs.length})</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibView === 'scholars' ? 'active' : ''}" data-aview="scholars">Tokoh &amp; Fakta (${allScholars.length})</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibView === 'bibliography' ? 'active' : ''}" data-aview="bibliography">Bibliografi (${allBib.length})</button>
        </div>
        <div class="extras-seg-group" id="arkibEraSeg" role="group" aria-label="Tapis Era Tokoh" style="${extrasState.arkibView === 'scholars' ? '' : 'display:none;'}">
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibEra === 'all' ? 'active' : ''}" data-era="all">Semua</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibEra === 'klasik' ? 'active' : ''}" data-era="klasik">Klasik</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibEra === 'moden' ? 'active' : ''}" data-era="moden">Moden</button>
        </div>
      </div>
    `;
    container.appendChild(toolbar);

    const countEl = document.createElement('div');
    countEl.className = 'extras-count-meta';
    container.appendChild(countEl);

    const box = document.createElement('div');
    container.appendChild(box);

    function paintArkib() {
      const q = normExtrasSearch(extrasState.arkibQuery);
      if (extrasState.arkibView === 'references') {
        const filtered = allRefs.filter(r => !q || normExtrasSearch(r.source).includes(q) || normExtrasSearch(r.text).includes(q) || normExtrasSearch(r.section).includes(q));
        countEl.textContent = `Memaparkan ${filtered.length} daripada ${allRefs.length} indeks dalil & sejarah`;
        box.className = 'extras-fn-list';
        box.innerHTML = filtered.length ? filtered.map(r => `
          <article class="extras-fn-card">
            <div class="extras-card-meta">
              <span class="extras-badge">Rujukan [${escExtras(r.id)}] · ${escExtras(r.source)}</span>
              <span class="extras-badge extras-badge-emerald">${escExtras(r.section)}</span>
            </div>
            <div class="extras-fn-text">${fmtExtrasRich(r.text)}</div>
            <div><button type="button" class="hikmah-card-btn" data-jump-ch="${r.chIdx}" data-jump-st="${r.subIdx}">📖 Baca Bahagian →</button></div>
          </article>
        `).join('') : '<div style="text-align:center;padding:2rem;color:var(--text-muted);">Tiada rujukan sepadan.</div>';
        box.querySelectorAll('[data-jump-ch]').forEach(btn => {
          btn.addEventListener('click', () => window.navigateTo(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt || '0', 10), 'layer1'));
        });
        return;
      }

      if (extrasState.arkibView === 'scholars') {
        const filtered = allScholars.filter(s => (extrasState.arkibEra === 'all' || s.era === extrasState.arkibEra) && (!q || normExtrasSearch(s.name).includes(q) || normExtrasSearch(s.nameAr).includes(q) || normExtrasSearch(s.bio).includes(q)));
        countEl.textContent = `Memaparkan ${filtered.length} daripada ${allScholars.length} tokoh & peristiwa`;
        box.className = 'extras-grid-2';
        box.innerHTML = filtered.length ? filtered.map((s, idx) => `
          <article class="extras-card">
            <div class="extras-card-meta">
              <span class="extras-badge ${s.era === 'klasik' ? '' : 'extras-badge-emerald'}">${s.era === 'klasik' ? 'Era Klasik' : 'Era Moden'}</span>
              <span class="extras-badge">${escExtras(s.dates)}</span>
            </div>
            <div class="extras-card-ar-row">
              <button type="button" class="btn-listen-ar-para" data-speak-sch="${idx}" title="Dengar nama Arab">🔊</button>
              <p class="extras-card-ar" dir="rtl" lang="ar">${escExtras(fmtAshiAr(s.nameAr))}</p>
            </div>
            <h4>${escExtras(s.name)}</h4>
            <p style="font-size:0.82rem;color:var(--gold-light);font-weight:600;">${escExtras(s.field)} · ${escExtras(s.citations)}</p>
            <p><strong>Fokus Karya / Peristiwa:</strong> ${fmtExtrasRich(s.mainWorks)}</p>
            <p>${fmtExtrasRich(s.bio)}</p>
          </article>
        `).join('') : '<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--text-muted);">Tiada rekod sepadan.</div>';
        box.querySelectorAll('[data-speak-sch]').forEach(btn => {
          btn.addEventListener('click', () => {
            const s = filtered[parseInt(btn.dataset.speakSch, 10)];
            if (!s) return;
            box.querySelectorAll('.btn-listen-ar-para.speaking').forEach(b => b.classList.remove('speaking'));
            btn.classList.add('speaking');
            speakArabicText(s.nameAr, { type: 'extra', id: 'sch-' + btn.dataset.speakSch }, () => btn.classList.remove('speaking'));
          });
        });
        return;
      }

      const filteredBib = allBib.map(cat => ({
        cat: cat.cat,
        items: (cat.items || []).filter(it => !q || normExtrasSearch(it.title).includes(q) || normExtrasSearch(it.note).includes(q))
      })).filter(c => c.items.length > 0);
      countEl.textContent = `Memaparkan ${filteredBib.length} kategori bibliografi rujukan`;
      box.className = 'extras-grid-2';
      box.innerHTML = filteredBib.map(cat => `
        <article class="extras-card">
          <h4>${escExtras(cat.cat)}</h4>
          <ul class="extras-bib-list">${cat.items.map(it => `<li><strong>${fmtExtrasRich(it.title)}</strong> — ${fmtExtrasRich(it.note)}</li>`).join('')}</ul>
        </article>
      `).join('');
    }

    toolbar.querySelector('#arkibSearchInput')?.addEventListener('input', (e) => {
      extrasState.arkibQuery = e.target.value;
      paintArkib();
    });
    toolbar.querySelectorAll('[data-aview]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.arkibView = btn.dataset.aview;
        toolbar.querySelectorAll('[data-aview]').forEach(b => b.classList.toggle('active', b === btn));
        const eraSeg = toolbar.querySelector('#arkibEraSeg');
        if (eraSeg) eraSeg.style.display = extrasState.arkibView === 'scholars' ? '' : 'none';
        paintArkib();
      });
    });
    toolbar.querySelectorAll('[data-era]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.arkibEra = btn.dataset.era;
        toolbar.querySelectorAll('[data-era]').forEach(b => b.classList.toggle('active', b === btn));
        paintArkib();
      });
    });
    paintArkib();
  }
})();

