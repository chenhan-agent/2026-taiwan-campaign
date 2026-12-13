/**
 * 2026 臺灣縣市長選舉 | 主應用程式邏輯 (App Logic)
 * 對齊通用網頁可讀性與易用性設計指南（鍵盤焦點維持、Modal Focus Trap、100-200% 縮放與誠實回饋）
 */

const PARTY_CLASS_MAP = {
  '民主進步黨': 'party-dpp',
  '中國國民黨': 'party-kmt',
  '台灣民眾黨': 'party-tpp',
  '時代力量': 'party-npp',
  '無黨籍': 'party-ind'
};

const VALID_SCALES = [1, 1.3, 1.6, 2];
const SCALE_LABELS = {
  '1': '標準 (100%)',
  '1.3': '大 (130%)',
  '1.6': '特大 (160%)',
  '2': '最大 (200%)'
};

let allEvents = [...EVENTS_DATA];
let allCandidates = [...CANDIDATES_DATA];
let bookmarkedEventIds = [];
let lastModalTrigger = null;
let currentModalEventId = null;
let toastTimer = null;

try {
  const raw = JSON.parse(localStorage.getItem('elect_bookmarks') || '[]');
  if (Array.isArray(raw)) bookmarkedEventIds = raw;
} catch (e) {
  bookmarkedEventIds = [];
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initScaleControls();
  initNavTabs();
  initFilterListeners();
  initQuickRegionPills();
  initCardDelegation();
  initModals();
  initBackToTop();

  updateStats();
  renderEvents();
  renderCandidates();
  renderBookmarks();
  initCountdown();

  refreshLucideIcons();
});

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPartyClass(party) {
  return PARTY_CLASS_MAP[party] || 'party-ind';
}

function getStatusMeta(dateStr) {
  if (dateStr > '2026-09-11') {
    return { cls: 'status-upcoming', icon: 'calendar-clock', label: '即將舉行' };
  }
  if (dateStr === '2026-09-11') {
    return { cls: 'status-today', icon: 'flame', label: '今日動態' };
  }
  return { cls: 'status-completed', icon: 'check-circle-2', label: '已舉行實錄' };
}

function refreshLucideIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    try {
      window.lucide.createIcons();
    } catch (e) {}
  }
}

function announceStatus(message) {
  const el = document.getElementById('status-announcer');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => {
    el.textContent = message;
  });
}

function showToast(message) {
  const toast = document.getElementById('action-toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2400);
}

/* --- Theme Handler --- */
function syncThemeButtonUI() {
  const btn = document.getElementById('theme-toggle');
  const label = document.getElementById('theme-toggle-label');
  if (!btn || !label) return;
  const isDark = document.documentElement.classList.contains('dark');
  btn.setAttribute('aria-pressed', String(isDark));
  label.textContent = isDark ? '淺色模式' : '深色模式';
  btn.setAttribute('aria-label', isDark ? '切換為淺色模式' : '切換為深色模式');
}

function initTheme() {
  const themeToggleBtn = document.getElementById('theme-toggle');
  if (!themeToggleBtn) return;

  let savedTheme = 'dark';
  try {
    savedTheme = localStorage.getItem('elect_theme') || 'dark';
  } catch (e) {}

  if (savedTheme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  syncThemeButtonUI();

  themeToggleBtn.addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    try {
      localStorage.setItem('elect_theme', isDark ? 'dark' : 'light');
    } catch (e) {}
    syncThemeButtonUI();
    if (typeof updateTileLayer === 'function') {
      updateTileLayer();
    }
    announceStatus(isDark ? '已切換為深色模式' : '已切換為淺色模式');
  });
}

/* --- Text Scale Switcher (100% / 130% / 160% / 200%) --- */
function applyScale(scaleValue, announce = false) {
  const num = parseFloat(scaleValue);
  const valid = VALID_SCALES.includes(num) ? num : 1;
  document.documentElement.style.setProperty('--scale', String(valid));
  if (valid >= 1.6) {
    document.documentElement.setAttribute('data-large-scale', 'true');
  } else {
    document.documentElement.removeAttribute('data-large-scale');
  }

  try {
    localStorage.setItem('elect_scale', String(valid));
  } catch (e) {}

  document.querySelectorAll('.scale-btn').forEach(btn => {
    const active = parseFloat(btn.getAttribute('data-scale')) === valid;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (typeof resizeMap === 'function') {
    resizeMap();
  }

  if (announce) {
    announceStatus(`文字大小已調整為 ${SCALE_LABELS[String(valid)] || `${valid * 100}%`}`);
  }
}

function initScaleControls() {
  let savedScale = 1;
  try {
    const parsed = parseFloat(localStorage.getItem('elect_scale') || '1');
    if (VALID_SCALES.includes(parsed)) savedScale = parsed;
  } catch (e) {}
  applyScale(savedScale, false);

  document.querySelectorAll('.scale-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyScale(btn.getAttribute('data-scale'), true);
    });
  });
}

/* --- Countdown Timer --- */
function initCountdown() {
  const countdownEl = document.getElementById('hero-countdown-days');
  if (!countdownEl) return;

  const electionDate = new Date('2026-11-28T08:00:00+08:00');
  const currentDate = new Date('2026-09-11T15:00:00+08:00');
  const diffTime = electionDate - currentDate;
  const diffDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  countdownEl.textContent = String(diffDays);
}

/* --- Navigation Tabs Handler (ARIA Tabs + Keyboard Arrow Navigation) --- */
function switchToTab(targetId) {
  const tabs = Array.from(document.querySelectorAll('.nav-tab'));
  const panes = Array.from(document.querySelectorAll('.tab-pane'));
  const filterToolbar = document.getElementById('filter-toolbar');

  tabs.forEach(t => {
    const isMatch = t.getAttribute('data-target') === targetId;
    t.classList.toggle('active', isMatch);
    t.setAttribute('aria-selected', String(isMatch));
  });

  panes.forEach(p => {
    const isMatch = p.id === targetId;
    p.classList.toggle('active', isMatch);
    if (isMatch) {
      p.removeAttribute('hidden');
    } else {
      p.setAttribute('hidden', '');
    }
  });

  if (filterToolbar) {
    const showFilters = targetId === 'tab-schedule' || targetId === 'tab-map';
    filterToolbar.classList.toggle('hidden', !showFilters);
  }

  if (targetId === 'tab-map' && typeof resizeMap === 'function' && typeof updateMapMarkers === 'function') {
    resizeMap();
    updateMapMarkers(getFilteredEvents());
  }

  refreshLucideIcons();
}

function initNavTabs() {
  const tabs = Array.from(document.querySelectorAll('.nav-tab'));

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => {
      switchToTab(tab.getAttribute('data-target'));
    });

    tab.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;

      if (nextIdx >= 0) {
        e.preventDefault();
        const nextTab = tabs[nextIdx];
        nextTab.focus();
        switchToTab(nextTab.getAttribute('data-target'));
      }
    });
  });

  const browseBtn = document.getElementById('btn-bookmarks-browse');
  if (browseBtn) {
    browseBtn.addEventListener('click', () => {
      switchToTab('tab-schedule');
      const searchInput = document.getElementById('input-search');
      if (searchInput) searchInput.focus();
    });
  }
}

/* --- Filter & Search Logic --- */
function initFilterListeners() {
  const searchInput = document.getElementById('input-search');
  const btnClearSearch = document.getElementById('btn-clear-search');
  const selectRegion = document.getElementById('select-region');
  const selectParty = document.getElementById('select-party');
  const selectType = document.getElementById('select-type');
  const selectDate = document.getElementById('select-date');
  const selectSort = document.getElementById('select-sort');
  const btnReset = document.getElementById('btn-reset-filters');
  const btnEmptyReset = document.getElementById('btn-empty-reset');
  const btnToggleAdvanced = document.getElementById('btn-toggle-advanced');
  const filterControls = document.getElementById('filter-controls');

  if (btnToggleAdvanced && filterControls) {
    btnToggleAdvanced.addEventListener('click', () => {
      const isOpen = filterControls.classList.toggle('is-open');
      btnToggleAdvanced.setAttribute('aria-expanded', String(isOpen));
      announceStatus(isOpen ? '已展開進階篩選選項' : '已收合進階篩選選項');
    });
  }

  const onFilterChange = () => {
    if (searchInput.value.trim().length > 0) {
      btnClearSearch.classList.remove('hidden');
    } else {
      btnClearSearch.classList.add('hidden');
    }
    syncQuickPills(selectRegion.value);
    const count = renderEvents();
    announceStatus(`已更新篩選，共 ${count} 場符合行程`);
  };

  searchInput.addEventListener('input', onFilterChange);
  selectRegion.addEventListener('change', onFilterChange);
  selectParty.addEventListener('change', onFilterChange);
  selectType.addEventListener('change', onFilterChange);
  selectDate.addEventListener('change', onFilterChange);
  selectSort.addEventListener('change', onFilterChange);

  btnClearSearch.addEventListener('click', () => {
    searchInput.value = '';
    btnClearSearch.classList.add('hidden');
    const count = renderEvents();
    searchInput.focus();
    announceStatus(`已清除搜尋關鍵字，顯示 ${count} 場行程`);
  });

  btnReset.addEventListener('click', () => resetAllFilters(btnReset));
  if (btnEmptyReset) {
    btnEmptyReset.addEventListener('click', () => resetAllFilters(document.getElementById('input-search')));
  }
}

function initQuickRegionPills() {
  const pills = document.querySelectorAll('.quick-pill');
  const selectRegion = document.getElementById('select-region');

  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      const region = pill.getAttribute('data-region');
      syncQuickPills(region);
      if (selectRegion) {
        selectRegion.value = region;
      }
      const count = renderEvents();
      announceStatus(`已切換至${region === 'all' ? '全台 22 縣市' : region}，共 ${count} 場行程`);
    });
  });
}

function syncQuickPills(currentRegion) {
  const pills = document.querySelectorAll('.quick-pill');
  pills.forEach(pill => {
    const isMatch = pill.getAttribute('data-region') === currentRegion;
    pill.classList.toggle('active', isMatch);
    pill.setAttribute('aria-pressed', String(isMatch));
  });
}

function resetAllFilters(focusTarget) {
  document.getElementById('input-search').value = '';
  document.getElementById('select-region').value = 'all';
  document.getElementById('select-party').value = 'all';
  document.getElementById('select-type').value = 'all';
  document.getElementById('select-date').value = 'all';
  document.getElementById('select-sort').value = 'date-desc';
  document.getElementById('btn-clear-search').classList.add('hidden');
  syncQuickPills('all');
  const count = renderEvents();
  if (focusTarget && typeof focusTarget.focus === 'function') {
    focusTarget.focus();
  }
  announceStatus(`已重置所有篩選條件，顯示全部 ${count} 場行程`);
}

function parseTimeScore(timeStr) {
  if (!timeStr) return 1200;
  if (/(\d{1,2}):(\d{2})/.test(timeStr)) {
    const match = timeStr.match(/(\d{1,2}):(\d{2})/);
    return parseInt(match[1], 10) * 100 + parseInt(match[2], 10);
  }
  if (timeStr.includes('早市') || timeStr.includes('上午') || timeStr.includes('晨間')) return 830;
  if (timeStr.includes('中午')) return 1200;
  if (timeStr.includes('下午') || timeStr.includes('授證') || timeStr.includes('健走')) return 1430;
  if (timeStr.includes('黃昏') || timeStr.includes('傍晚')) return 1700;
  if (timeStr.includes('晚間') || timeStr.includes('夜市') || timeStr.includes('開講') || timeStr.includes('大會')) return 1900;
  return 1000;
}

function getFilteredEvents() {
  const query = document.getElementById('input-search').value.toLowerCase().trim();
  const region = document.getElementById('select-region').value;
  const party = document.getElementById('select-party').value;
  const type = document.getElementById('select-type').value;
  const dateFilter = document.getElementById('select-date').value;
  const sort = document.getElementById('select-sort').value;

  const todayStr = '2026-09-11';

  const filtered = allEvents.filter(evt => {
    if (query) {
      const matchSearch =
        evt.title.toLowerCase().includes(query) ||
        evt.candidateName.toLowerCase().includes(query) ||
        evt.party.toLowerCase().includes(query) ||
        evt.region.toLowerCase().includes(query) ||
        evt.locationName.toLowerCase().includes(query) ||
        evt.district.toLowerCase().includes(query) ||
        evt.address.toLowerCase().includes(query);
      if (!matchSearch) return false;
    }

    if (region !== 'all' && evt.region !== region) return false;
    if (party !== 'all' && evt.party !== party) return false;
    if (type !== 'all' && evt.type !== type) return false;

    if (dateFilter === 'upcoming') return evt.date > todayStr;
    if (dateFilter === 'today') return evt.date === todayStr;
    if (dateFilter === 'completed') return evt.date < todayStr;
    if (dateFilter === 'this-week') return evt.date >= todayStr && evt.date <= '2026-09-18';

    return true;
  });

  filtered.sort((a, b) => {
    if (sort === 'date-desc') {
      const dateDiff = b.date.localeCompare(a.date);
      if (dateDiff !== 0) return dateDiff;
      return parseTimeScore(b.time) - parseTimeScore(a.time);
    }
    if (sort === 'date-asc') {
      const dateDiff = a.date.localeCompare(b.date);
      if (dateDiff !== 0) return dateDiff;
      return parseTimeScore(a.time) - parseTimeScore(b.time);
    }
    if (sort === 'candidate') {
      return a.region.localeCompare(b.region, 'zh-TW') || a.candidateName.localeCompare(b.candidateName, 'zh-TW');
    }
    return 0;
  });

  return filtered;
}

/* --- Candidate Avatar Badge Generator --- */
function getCandidateAvatarHTML(cand, size = 'md') {
  const name = cand?.name || cand?.candidateName || '選';
  const initial = cand?.initials || name.substring(0, 1);
  const party = cand?.party || '無黨籍';
  const partyCls = getPartyClass(party);

  return `
    <div class="cand-avatar-frame size-${size} ${partyCls}" aria-hidden="true">
      <span class="cand-char">${escapeHTML(initial)}</span>
    </div>
  `;
}

/* --- Render Functions --- */
function updateStats() {
  document.getElementById('stat-total-events').textContent = String(allEvents.length);
  document.getElementById('stat-total-candidates').textContent = String(allCandidates.length);
}

function renderEvents() {
  const events = getFilteredEvents();
  const grid = document.getElementById('events-grid');
  const emptyState = document.getElementById('no-events-placeholder');
  const resultCount = document.getElementById('result-count');

  resultCount.textContent = `${events.length} 場行程`;

  if (events.length === 0) {
    grid.innerHTML = '';
    emptyState.classList.remove('hidden');
    refreshLucideIcons();
    const activeTab = document.querySelector('.nav-tab.active')?.getAttribute('data-target');
    if (activeTab === 'tab-map' && typeof updateMapMarkers === 'function') {
      updateMapMarkers([]);
    }
    return 0;
  }

  emptyState.classList.add('hidden');
  grid.innerHTML = events.map(evt => createEventCardHTML(evt)).join('');
  refreshLucideIcons();

  const activeTab = document.querySelector('.nav-tab.active')?.getAttribute('data-target');
  if (activeTab === 'tab-map' && typeof updateMapMarkers === 'function') {
    updateMapMarkers(events);
  }

  return events.length;
}

function createEventCardHTML(evt) {
  const isBookmarked = bookmarkedEventIds.includes(evt.id);
  const partyCls = getPartyClass(evt.party);
  const st = getStatusMeta(evt.date);
  const cand = allCandidates.find(c => c.id === evt.candidateId) || {
    name: evt.candidateName,
    party: evt.party,
    position: evt.position,
    initials: evt.candidateName.substring(0, 1)
  };

  return `
    <article class="event-card card" data-card-event-id="${escapeHTML(evt.id)}">
      <div class="event-card-header">
        <div class="badge-group">
          <span class="party-badge ${partyCls}">${escapeHTML(evt.party)}</span>
          <span class="type-badge"><i data-lucide="tag" aria-hidden="true"></i> ${escapeHTML(evt.type)}</span>
          <span class="status-badge ${st.cls}"><i data-lucide="${st.icon}" aria-hidden="true"></i> ${st.label}</span>
        </div>
        ${evt.verified ? `<span class="status-badge status-verified"><i data-lucide="badge-check" aria-hidden="true"></i> 出處查核</span>` : ''}
      </div>

      <button type="button" class="event-title-btn" data-open-event="${escapeHTML(evt.id)}">${escapeHTML(evt.title)}</button>

      <div class="candidate-mini-info">
        ${getCandidateAvatarHTML(cand, 'md')}
        <div class="cand-meta">
          <span class="cand-name">${escapeHTML(evt.candidateName)}</span>
          <span class="cand-pos">${escapeHTML(evt.position)} · ${escapeHTML(evt.region)} ${escapeHTML(evt.district)}</span>
        </div>
      </div>

      <div class="event-info-list">
        <div class="event-info-item">
          <i data-lucide="calendar" aria-hidden="true"></i>
          <span>${escapeHTML(evt.date)} (${getWeekday(evt.date)})</span>
        </div>
        <div class="event-info-item">
          <i data-lucide="clock" aria-hidden="true"></i>
          <span>${escapeHTML(evt.time)}</span>
        </div>
        <div class="event-info-item">
          <i data-lucide="map-pin" aria-hidden="true"></i>
          <span>${escapeHTML(evt.locationName)}</span>
        </div>
      </div>

      ${evt.sourceUrl ? `
        <div class="event-source-row">
          <i data-lucide="link-2" aria-hidden="true"></i>
          <span>情報來源：</span>
          <a href="${escapeHTML(evt.sourceUrl)}" target="_blank" rel="noopener" class="source-link">
            ${escapeHTML(evt.sourceName || '公開媒體報導／官方公告')} <i data-lucide="external-link" aria-hidden="true"></i>
          </a>
        </div>
      ` : ''}

      <div class="event-card-actions">
        <button type="button" class="btn btn-soft" data-open-event="${escapeHTML(evt.id)}">
          <i data-lucide="arrow-up-right" aria-hidden="true"></i> 看行程詳情
        </button>
        <button type="button" class="btn-bookmark ${isBookmarked ? 'bookmarked' : ''}" data-toggle-bookmark="${escapeHTML(evt.id)}" aria-pressed="${isBookmarked}">
          <i data-lucide="bookmark" aria-hidden="true"></i>
          <span class="bookmark-label">${isBookmarked ? '已關注' : '關注行程'}</span>
        </button>
      </div>
    </article>
  `;
}

function renderCandidates() {
  const grid = document.getElementById('candidates-grid');
  grid.innerHTML = allCandidates.map(cand => {
    const partyCls = getPartyClass(cand.party);
    const candEvents = allEvents.filter(e => e.candidateId === cand.id);
    const countEvents = candEvents.length;

    candEvents.sort((a, b) => {
      const dateDiff = b.date.localeCompare(a.date);
      if (dateDiff !== 0) return dateDiff;
      return parseTimeScore(b.time) - parseTimeScore(a.time);
    });
    const candUpcoming = candEvents.slice(0, 2);

    const upcomingHTML = candUpcoming.length > 0 ? `
      <div class="cand-events-preview">
        <div class="preview-title"><i data-lucide="calendar" aria-hidden="true"></i> 最新造勢與公開動態：</div>
        <div class="preview-event-list">
          ${candUpcoming.map(e => `
            <button type="button" class="preview-event-item" data-open-event="${escapeHTML(e.id)}">
              <span class="preview-event-date">${escapeHTML(e.date.substring(5))}</span>
              <span class="preview-event-title">${escapeHTML(e.title)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    ` : `
      <div class="cand-events-preview">
        <div class="preview-title"><i data-lucide="calendar" aria-hidden="true"></i> 近期公開造勢與行程：</div>
        <p class="preview-empty-text">目前尚無已登錄之公開行程。</p>
      </div>
    `;

    return `
      <article class="candidate-card card">
        <div>
          <div class="cand-card-top">
            ${getCandidateAvatarHTML(cand, 'lg')}
            <div class="cand-details">
              <h4>${escapeHTML(cand.name)} <span class="cand-region-tag">${escapeHTML(cand.region)}</span></h4>
              <span class="party-badge ${partyCls}">${escapeHTML(cand.party)}</span>
              <div class="cand-pos-chip">${escapeHTML(cand.position)}</div>
            </div>
          </div>

          <div class="cand-slogan-box" style="margin-top:0.75rem;">
            「${escapeHTML(cand.slogan)}」
          </div>

          <div style="margin-top:0.75rem;">
            ${upcomingHTML}
          </div>
        </div>

        <div>
          <div class="cand-card-footer">
            <span class="sub-text"><i data-lucide="calendar" aria-hidden="true"></i> 登錄行程：<strong>${countEvents} 場</strong></span>
            <button type="button" class="btn btn-outline" data-filter-candidate="${escapeHTML(cand.name)}">
              <i data-lucide="calendar" aria-hidden="true"></i> 看全部行程
            </button>
          </div>

          <div class="cand-socials-row">
            <span class="cand-socials-label">官方社群</span>
            <div class="cand-socials">
              ${cand.socials?.facebook ? `
                <a href="${escapeHTML(cand.socials.facebook)}" target="_blank" rel="noopener" class="social-link" aria-label="${escapeHTML(cand.name)} Facebook 官方專頁">
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
                  <span>FB</span>
                </a>` : ''
              }
              ${cand.socials?.instagram ? `
                <a href="${escapeHTML(cand.socials.instagram)}" target="_blank" rel="noopener" class="social-link" aria-label="${escapeHTML(cand.name)} Instagram 官方帳號">
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
                  <span>IG</span>
                </a>` : ''
              }
              ${cand.socials?.threads ? `
                <a href="${escapeHTML(cand.socials.threads)}" target="_blank" rel="noopener" class="social-link" aria-label="${escapeHTML(cand.name)} Threads 官方動態">
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/></svg>
                  <span>Threads</span>
                </a>` : ''
              }
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');

  refreshLucideIcons();
}

function initCardDelegation() {
  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-event]');
    if (openBtn) {
      openEventDetailModal(openBtn.getAttribute('data-open-event'), openBtn);
      return;
    }

    const bookmarkBtn = e.target.closest('[data-toggle-bookmark]');
    if (bookmarkBtn) {
      toggleBookmark(bookmarkBtn.getAttribute('data-toggle-bookmark'), bookmarkBtn);
      return;
    }

    const candBtn = e.target.closest('[data-filter-candidate]');
    if (candBtn) {
      filterByCandidate(candBtn.getAttribute('data-filter-candidate'));
    }
  });
}

function filterByCandidate(candidateName) {
  document.getElementById('select-region').value = 'all';
  document.getElementById('select-party').value = 'all';
  document.getElementById('select-type').value = 'all';
  document.getElementById('select-date').value = 'all';
  document.getElementById('select-sort').value = 'date-desc';
  syncQuickPills('all');

  const searchInput = document.getElementById('input-search');
  searchInput.value = candidateName;
  document.getElementById('btn-clear-search').classList.remove('hidden');

  switchToTab('tab-schedule');
  const count = renderEvents();
  searchInput.focus();
  announceStatus(`已篩選 ${candidateName} 的全部行程，共 ${count} 場`);
}

function renderBookmarks() {
  const grid = document.getElementById('bookmarks-grid');
  const emptyState = document.getElementById('no-bookmarks-placeholder');
  const countBadge = document.getElementById('bookmark-count-badge');

  countBadge.textContent = String(bookmarkedEventIds.length);

  const bookmarkedEvents = allEvents.filter(evt => bookmarkedEventIds.includes(evt.id));

  if (bookmarkedEvents.length === 0) {
    grid.innerHTML = '';
    emptyState.classList.remove('hidden');
    refreshLucideIcons();
    return;
  }

  emptyState.classList.add('hidden');
  grid.innerHTML = bookmarkedEvents.map(evt => createEventCardHTML(evt)).join('');
  refreshLucideIcons();
}

function toggleBookmark(eventId, triggerBtn) {
  const index = bookmarkedEventIds.indexOf(eventId);
  const adding = index < 0;
  if (adding) {
    bookmarkedEventIds.push(eventId);
  } else {
    bookmarkedEventIds.splice(index, 1);
  }

  try {
    localStorage.setItem('elect_bookmarks', JSON.stringify(bookmarkedEventIds));
  } catch (e) {}

  // In-place DOM update in schedule grid so keyboard focus never drops
  document.querySelectorAll(`#events-grid [data-toggle-bookmark="${eventId}"]`).forEach(btn => {
    btn.classList.toggle('bookmarked', adding);
    btn.setAttribute('aria-pressed', String(adding));
    const lbl = btn.querySelector('.bookmark-label');
    if (lbl) lbl.textContent = adding ? '已關注' : '關注行程';
  });

  // Update modal bookmark button in-place if open for this event
  if (currentModalEventId === eventId) {
    const modalBookmarkBtn = document.getElementById('btn-modal-bookmark');
    if (modalBookmarkBtn) {
      modalBookmarkBtn.setAttribute('aria-pressed', String(adding));
      modalBookmarkBtn.innerHTML = `<i data-lucide="bookmark" aria-hidden="true"></i> ${adding ? '已關注此行程' : '關注行程'}`;
      refreshLucideIcons();
    }
  }

  // Handle focus gracefully if user unbookmarked inside #tab-bookmarks
  const bookmarksGrid = document.getElementById('bookmarks-grid');
  const removedFromBookmarksTab = Boolean(triggerBtn && bookmarksGrid && bookmarksGrid.contains(triggerBtn) && !adding);
  let fallbackIndex = 0;
  if (removedFromBookmarksTab) {
    const cards = Array.from(bookmarksGrid.querySelectorAll('article[data-card-event-id]'));
    fallbackIndex = cards.findIndex(c => c.getAttribute('data-card-event-id') === eventId);
  }

  renderBookmarks();

  if (removedFromBookmarksTab) {
    const remainingBtns = Array.from(bookmarksGrid.querySelectorAll('[data-toggle-bookmark]'));
    if (remainingBtns.length > 0) {
      const target = remainingBtns[Math.min(fallbackIndex, remainingBtns.length - 1)];
      target.focus();
    } else {
      const browseBtn = document.getElementById('btn-bookmarks-browse');
      if (browseBtn) browseBtn.focus();
    }
  }

  const msg = adding ? '已加入關注行程' : '已取消關注行程';
  showToast(msg);
  announceStatus(msg);
}

/* --- Accessible Modal + Focus Trap --- */
function getModalFocusableElements(container) {
  const selector = [
    'a[href]:not([disabled])',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');
  return Array.from(container.querySelectorAll(selector)).filter(el => !el.closest('.hidden') && el.offsetParent !== null);
}

function initModals() {
  const detailModal = document.getElementById('modal-event-detail');
  const closeBtn = document.getElementById('modal-close-btn');

  if (closeBtn) {
    closeBtn.addEventListener('click', closeEventDetailModal);
  }

  detailModal.addEventListener('click', (e) => {
    if (e.target === detailModal) {
      closeEventDetailModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (detailModal.classList.contains('hidden')) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      closeEventDetailModal();
      return;
    }

    if (e.key === 'Tab') {
      const modalCard = detailModal.querySelector('.modal-card');
      const focusables = getModalFocusableElements(modalCard);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !modalCard.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !modalCard.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

function openEventDetailModal(eventId, triggerEl) {
  const evt = allEvents.find(e => e.id === eventId);
  if (!evt) return;

  lastModalTrigger = triggerEl || document.activeElement;
  currentModalEventId = eventId;

  const partyCls = getPartyClass(evt.party);
  const st = getStatusMeta(evt.date);

  const partyBadge = document.getElementById('modal-party-badge');
  partyBadge.className = `party-badge ${partyCls}`;
  partyBadge.textContent = evt.party;

  document.getElementById('modal-event-type').textContent = evt.type;

  const verifiedBadge = document.getElementById('modal-verified-badge');
  if (verifiedBadge) {
    verifiedBadge.className = `status-badge ${st.cls}`;
    verifiedBadge.innerHTML = `<i data-lucide="${st.icon}" aria-hidden="true"></i> ${st.label}`;
  }

  document.getElementById('modal-event-title').textContent = evt.title;
  document.getElementById('modal-candidate-name').textContent = evt.candidateName;
  document.getElementById('modal-candidate-position').textContent = `${evt.position} (${evt.region} ${evt.district})`;
  document.getElementById('modal-event-time').textContent = `${evt.date} (${getWeekday(evt.date)}) ${evt.time}`;
  document.getElementById('modal-event-location').textContent = evt.locationName;
  document.getElementById('modal-event-address').textContent = evt.address;
  document.getElementById('modal-event-desc').textContent = evt.description;

  const cand = allCandidates.find(c => c.id === evt.candidateId) || {
    name: evt.candidateName,
    party: evt.party,
    position: evt.position,
    initials: evt.candidateName.substring(0, 1)
  };
  document.getElementById('modal-candidate-avatar').innerHTML = getCandidateAvatarHTML(cand, 'lg');

  const sourceRow = document.getElementById('modal-source-row');
  const sourceLink = document.getElementById('modal-event-source');
  if (evt.sourceUrl && sourceRow && sourceLink) {
    sourceRow.classList.remove('hidden');
    sourceLink.setAttribute('href', evt.sourceUrl);
    sourceLink.innerHTML = `<i data-lucide="link-2" aria-hidden="true"></i> ${escapeHTML(evt.sourceName || '檢視來源報導／官方公告')}`;
  } else if (sourceRow) {
    sourceRow.classList.add('hidden');
  }

  document.getElementById('btn-add-gcal').setAttribute('href', generateGoogleCalendarUrl(evt));

  const bookmarkBtn = document.getElementById('btn-modal-bookmark');
  const isBookmarked = bookmarkedEventIds.includes(evt.id);
  bookmarkBtn.setAttribute('aria-pressed', String(isBookmarked));
  bookmarkBtn.innerHTML = `<i data-lucide="bookmark" aria-hidden="true"></i> ${isBookmarked ? '已關注此行程' : '關注行程'}`;
  bookmarkBtn.onclick = () => {
    toggleBookmark(evt.id, bookmarkBtn);
  };

  const detailModal = document.getElementById('modal-event-detail');
  const appShell = document.getElementById('app');
  if (appShell) appShell.setAttribute('inert', '');
  document.body.classList.add('modal-open');
  detailModal.classList.remove('hidden');
  const modalCard = detailModal.querySelector('.modal-card');
  if (modalCard) modalCard.scrollTop = 0;

  refreshLucideIcons();

  const closeBtn = document.getElementById('modal-close-btn');
  if (closeBtn) closeBtn.focus();
}

function closeEventDetailModal() {
  const detailModal = document.getElementById('modal-event-detail');
  const appShell = document.getElementById('app');
  detailModal.classList.add('hidden');
  document.body.classList.remove('modal-open');
  if (appShell) appShell.removeAttribute('inert');
  currentModalEventId = null;

  if (lastModalTrigger && document.contains(lastModalTrigger) && typeof lastModalTrigger.focus === 'function') {
    lastModalTrigger.focus();
    if (typeof lastModalTrigger.scrollIntoView === 'function') {
      lastModalTrigger.scrollIntoView({ block: 'nearest' });
    }
  }
  lastModalTrigger = null;
}

/* --- Back to Top --- */
function initBackToTop() {
  const btn = document.getElementById('btn-back-to-top');
  if (!btn) return;

  const updateVisibility = () => {
    btn.classList.toggle('hidden', window.scrollY < 360);
  };
  window.addEventListener('scroll', updateVisibility, { passive: true });
  updateVisibility();

  btn.addEventListener('click', () => {
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    const skip = document.querySelector('.skip-link');
    if (skip) skip.focus();
  });
}

function generateGoogleCalendarUrl(evt) {
  const cleanDate = evt.date.replace(/-/g, '');
  let startHour = '090000';
  let endHour = '120000';

  if (evt.time) {
    if (evt.time.includes('晚間') || evt.time.includes('夜市') || evt.time.includes('開講') || evt.time.includes('大會')) {
      startHour = '183000';
      endHour = '213000';
    } else if (evt.time.includes('下午') || evt.time.includes('授證') || evt.time.includes('健走')) {
      startHour = '140000';
      endHour = '170000';
    } else if (evt.time.includes('上午') || evt.time.includes('早市') || evt.time.includes('晨間') || evt.time.includes('登記')) {
      startHour = '083000';
      endHour = '113000';
    }
  }

  const startTimeStr = cleanDate + 'T' + startHour;
  const endTimeStr = cleanDate + 'T' + endHour;

  const title = encodeURIComponent(`【2026百里侯大選】${evt.candidateName} - ${evt.title}`);
  const details = encodeURIComponent(`參選人：${evt.candidateName} (${evt.party})\n活動類型：${evt.type}\n時間：${evt.time}\n出處：${evt.sourceName || ''}\n說明：${evt.description}`);
  const location = encodeURIComponent(`${evt.locationName}, ${evt.address}`);

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startTimeStr}/${endTimeStr}&details=${details}&location=${location}`;
}

/* --- Helpers --- */
function getWeekday(dateStr) {
  if (!dateStr) return '';
  const days = ['日', '一', '二', '三', '四', '五', '六'];
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return days[d.getDay()] || '';
  }
  return '';
}
