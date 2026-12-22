let posts = [];
let activeCategory = '';

const categoryIcon = {
  'AI Tips': 'fa-solid fa-wand-magic-sparkles',
  'Design Prompts': 'fa-solid fa-palette',
  'Crazy Reel': 'fa-solid fa-clapperboard',
  'Other': 'fa-solid fa-star'
};

async function loadPosts() {
  try {
    const res = await fetch('posts.json');
    posts = await res.json();
  } catch (e) {
    posts = [];
  }
  posts.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  renderStats();
  renderGrid();
}

function renderStats() {
  document.getElementById('statCount').textContent = posts.length;
  const toolSet = new Set();
  posts.forEach(p => (p.tools || []).forEach(t => toolSet.add(t)));
  document.getElementById('statTools').textContent = toolSet.size;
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
    if (activeCategory && p.category !== activeCategory) return false;
    if (q) {
      const hay = [p.title, p.prompt, p.notes, ...(p.tools || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  emptyMsg.style.display = filtered.length ? 'none' : 'block';

  filtered.forEach(post => {
    const card = document.createElement('div');
    card.className = 'post-card';
    card.innerHTML = `
      <div class="post-cover">${post.cover ? `<img src="${post.cover}" alt="">` : `<i class="${categoryIcon[post.category] || 'fa-solid fa-star'}"></i>`}</div>
      <div class="post-body">
        <div class="post-top-row">
          <div>
            <span class="post-category"></span>
            <h3></h3>
          </div>
          <span class="post-date"></span>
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
      navigator.clipboard.writeText(post.prompt || '').then(() => showToast('Prompt copied ✨'));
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

function openDetail(post) {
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

  document.getElementById('copyPromptBtn').onclick = () => {
    navigator.clipboard.writeText(post.prompt || '').then(() => showToast('Prompt copied ✨'));
  };

  document.getElementById('detailOverlay').classList.add('active');
}

document.getElementById('closeDetailBtn').addEventListener('click', () => {
  document.getElementById('detailOverlay').classList.remove('active');
});
document.getElementById('detailOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('detailOverlay')) {
    document.getElementById('detailOverlay').classList.remove('active');
  }
});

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

loadPosts();
