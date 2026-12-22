let posts = [];
let activeCategory = '';

const categoryIcon = {
  'AI Tips': 'fa-solid fa-wand-magic-sparkles',
  'Design Prompts': 'fa-solid fa-palette',
  'Crazy Reel': 'fa-solid fa-clapperboard',
  'Other': 'fa-solid fa-star'
};

const toolGlossary = {
  'Midjourney': { icon: 'fa-solid fa-image', desc: 'AI image generator — best for cinematic, stylized visuals from a text prompt.' },
  'ChatGPT': { icon: 'fa-solid fa-comment-dots', desc: 'Used for writing, refining prompts, and research.' },
  'Photoshop': { icon: 'fa-solid fa-crop-simple', desc: 'Final touch-ups — text placement, color correction, compositing.' },
  'Runway': { icon: 'fa-solid fa-film', desc: 'AI video generation and editing.' },
  'CapCut': { icon: 'fa-solid fa-scissors', desc: 'Mobile editing — cuts, captions, transitions for reels.' },
  'DALL-E': { icon: 'fa-solid fa-image', desc: 'AI image generator built into ChatGPT.' }
};

const SAVED_KEY = 'vault-saved-v1';
const COPY_COUNT_KEY = 'vault-copy-count-v1';
const INTRO_SEEN_KEY = 'vault-intro-seen-v1';
const THEME_KEY = 'vault-theme-v1';

function getSaved() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; } catch (e) { return []; }
}
function setSaved(arr) { localStorage.setItem(SAVED_KEY, JSON.stringify(arr)); }
function isSaved(id) { return getSaved().includes(id); }
function toggleSaved(id) {
  const arr = getSaved();
  const i = arr.indexOf(id);
  if (i > -1) arr.splice(i, 1); else arr.push(id);
  setSaved(arr);
}

function getCopyCount() { return parseInt(localStorage.getItem(COPY_COUNT_KEY) || '0', 10); }
function bumpCopyCount() {
  const n = getCopyCount() + 1;
  localStorage.setItem(COPY_COUNT_KEY, String(n));
  return n;
}

async function loadPosts() {
  try {
    const res = await fetch('posts.json');
    posts = await res.json();
  } catch (e) {
    posts = [];
  }
  posts.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  renderStats();
  renderGlossary();
  renderGrid();
  handleDeepLink();
}

function animateCount(el, target) {
  const start = 0;
  const duration = 700;
  const startTime = performance.now();
  function step(now) {
    const p = Math.min(1, (now - startTime) / duration);
    el.textContent = Math.round(start + (target - start) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function renderStats() {
  animateCount(document.getElementById('statCount'), posts.length);
  const toolSet = new Set();
  posts.forEach(p => (p.tools || []).forEach(t => toolSet.add(t)));
  animateCount(document.getElementById('statTools'), toolSet.size);
  animateCount(document.getElementById('statCopies'), getCopyCount());
}

function renderGlossary() {
  const toolSet = new Set();
  posts.forEach(p => (p.tools || []).forEach(t => toolSet.add(t)));
  const grid = document.getElementById('glossaryGrid');
  grid.innerHTML = '';
  if (toolSet.size === 0) {
    document.getElementById('glossary').style.display = 'none';
    return;
  }
  toolSet.forEach(t => {
    const info = toolGlossary[t] || { icon: 'fa-solid fa-wrench', desc: 'One of the tools used to make this content.' };
    const item = document.createElement('div');
    item.className = 'glossary-item';
    item.innerHTML = `<h4><i class="${info.icon}"></i> ${t}</h4><p>${info.desc}</p>`;
    grid.appendChild(item);
  });
}

function categoryShort(c) {
  return { 'AI Tips': 'AI Tips', 'Design Prompts': 'Design', 'Crazy Reel': 'Crazy Reel', 'Other': 'Other' }[c] || c;
}

function renderGrid() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const grid = document.getElementById('vaultGrid');
  const emptyMsg = document.getElementById('emptyMsg');
  grid.innerHTML = '';

  const filtered = posts.filter(p => {
    if (activeCategory === 'saved') { if (!isSaved(p.id)) return false; }
    else if (activeCategory && p.category !== activeCategory) return false;
    if (q) {
      const hay = [p.title, p.prompt, p.notes, ...(p.tools || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  emptyMsg.style.display = filtered.length ? 'none' : 'block';
  if (!posts.length) {
    emptyMsg.textContent = "First breakdown drops soon — check back shortly.";
  } else if (activeCategory === 'saved' && !filtered.length) {
    emptyMsg.textContent = "You haven't saved anything yet — tap the bookmark on a card to save it.";
  } else {
    emptyMsg.textContent = 'No entries match that search.';
  }

  filtered.forEach((post, idx) => {
    const card = document.createElement('div');
    card.className = 'post-card' + (idx === 0 && !activeCategory && !q ? ' featured' : '');
    card.style.animationDelay = (idx * 40) + 'ms';
    const saved = isSaved(post.id);
    card.innerHTML = `
      ${idx === 0 && !activeCategory && !q ? '<span class="featured-badge">Latest</span>' : ''}
      <div class="post-cover">${post.cover ? `<img src="${post.cover}" alt="">` : `<i class="${categoryIcon[post.category] || 'fa-solid fa-star'}"></i>`}</div>
      <div class="post-body">
        <div class="post-top-row">
          <div>
            <span class="post-category"></span>
            <h3></h3>
          </div>
          <div class="post-date-row">
            <span class="post-date"></span>
            <button class="bookmark-btn ${saved ? 'saved' : ''}"><i class="fa-${saved ? 'solid' : 'regular'} fa-bookmark"></i></button>
          </div>
        </div>
        <div class="post-preview"></div>
        <div class="post-bottom-row">
          <div class="post-tools"></div>
          <button class="quick-copy"><i class="fa-solid fa-copy"></i> Copy prompt</button>
        </div>
      </div>
    `;
    card.querySelector('.post-category').textContent = categoryShort(post.category);
    card.querySelector('h3').textContent = post.title;
    card.querySelector('.post-date').textContent = formatDate(post.date);
    card.querySelector('.post-preview').textContent = post.notes || '';
    const toolsBox = card.querySelector('.post-tools');
    (post.tools || []).forEach(t => {
      const chip = document.createElement('span');
      chip.className = 'tool-chip';
      chip.textContent = t;
      toolsBox.appendChild(chip);
    });

    card.querySelector('.quick-copy').addEventListener('click', e => {
      e.stopPropagation();
      navigator.clipboard.writeText(post.prompt || '').then(() => {
        const n = bumpCopyCount();
        document.getElementById('statCopies').textContent = n;
        showToast('Prompt copied ✨');
      });
    });

    card.querySelector('.bookmark-btn').addEventListener('click', e => {
      e.stopPropagation();
      toggleSaved(post.id);
      renderGrid();
    });

    card.addEventListener('click', () => openDetail(post));
    grid.appendChild(card);
  });
}

function formatDate(d) {
  if (!d) return '';
  const date = new Date(d + 'T00:00:00');
  if (isNaN(date)) return d;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function openDetail(post, pushUrl = true) {
  document.getElementById('detailCategory').textContent = categoryShort(post.category);
  document.getElementById('detailTitle').textContent = post.title;
  document.getElementById('detailDate').textContent = formatDate(post.date);
  document.getElementById('detailPrompt').textContent = post.prompt || '(no prompt for this one)';
  document.getElementById('detailNotes').textContent = post.notes || '';

  const toolsBox = document.getElementById('detailTools');
  toolsBox.innerHTML = '';
  (post.tools || []).forEach(t => {
    const chip = document.createElement('span');
    chip.className = 'tool-chip';
    chip.textContent = t;
    toolsBox.appendChild(chip);
  });

  const reelLink = document.getElementById('detailReelLink');
  if (post.reelUrl) {
    reelLink.href = post.reelUrl;
    reelLink.style.display = 'inline-flex';
  } else {
    reelLink.style.display = 'none';
  }

  const bookmarkBtn = document.getElementById('detailBookmarkBtn');
  function refreshBookmarkBtn() {
    const saved = isSaved(post.id);
    bookmarkBtn.innerHTML = `<i class="fa-${saved ? 'solid' : 'regular'} fa-bookmark"></i>`;
    bookmarkBtn.classList.toggle('saved', saved);
  }
  refreshBookmarkBtn();
  bookmarkBtn.onclick = () => { toggleSaved(post.id); refreshBookmarkBtn(); renderGrid(); };

  document.getElementById('copyPromptBtn').onclick = () => {
    navigator.clipboard.writeText(post.prompt || '').then(() => {
      const n = bumpCopyCount();
      document.getElementById('statCopies').textContent = n;
      showToast('Prompt copied ✨');
    });
  };

  document.getElementById('shareBtn').onclick = () => {
    const url = `${location.origin}${location.pathname}?post=${encodeURIComponent(post.id)}`;
    navigator.clipboard.writeText(url).then(() => showToast('Link copied — share it anywhere'));
  };

  const related = posts.filter(p => p.id !== post.id && p.category === post.category).slice(0, 2);
  const relatedBox = document.getElementById('relatedBox');
  const relatedList = document.getElementById('relatedList');
  relatedList.innerHTML = '';
  if (related.length) {
    relatedBox.style.display = 'block';
    related.forEach(r => {
      const item = document.createElement('div');
      item.className = 'related-item';
      item.innerHTML = `<span>${r.title}</span><span class="cat">${categoryShort(r.category)}</span>`;
      item.addEventListener('click', () => openDetail(r));
      relatedList.appendChild(item);
    });
  } else {
    relatedBox.style.display = 'none';
  }

  document.getElementById('detailOverlay').classList.add('active');
  if (pushUrl) {
    history.replaceState(null, '', `?post=${encodeURIComponent(post.id)}`);
  }
}

function closeDetail() {
  document.getElementById('detailOverlay').classList.remove('active');
  history.replaceState(null, '', location.pathname);
}

document.getElementById('closeDetailBtn').addEventListener('click', closeDetail);
document.getElementById('detailOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('detailOverlay')) closeDetail();
});

function handleDeepLink() {
  const params = new URLSearchParams(location.search);
  const id = params.get('post');
  if (id) {
    const post = posts.find(p => p.id === id);
    if (post) openDetail(post, false);
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

document.getElementById('searchInput').addEventListener('input', renderGrid);
document.querySelectorAll('.pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeCategory = btn.dataset.cat;
    renderGrid();
  });
});

document.getElementById('randomBtn').addEventListener('click', () => {
  if (!posts.length) return;
  const pick = posts[Math.floor(Math.random() * posts.length)];
  openDetail(pick);
});

/* Intro banner */
if (!localStorage.getItem(INTRO_SEEN_KEY)) {
  document.getElementById('introBanner').style.display = 'flex';
}
document.getElementById('introClose').addEventListener('click', () => {
  document.getElementById('introBanner').style.display = 'none';
  localStorage.setItem(INTRO_SEEN_KEY, '1');
});

/* Theme toggle */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('themeToggle').innerHTML = theme === 'light'
    ? '<i class="fa-solid fa-sun"></i>'
    : '<i class="fa-solid fa-moon"></i>';
}
applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
document.getElementById('themeToggle').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const next = current === 'light' ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
});

/* Sticky follow bar on scroll */
window.addEventListener('scroll', () => {
  const hero = document.querySelector('.hero');
  const bar = document.getElementById('stickyFollow');
  if (!hero) return;
  const past = window.scrollY > hero.offsetTop + hero.offsetHeight;
  bar.classList.toggle('show', past);
});

loadPosts();
