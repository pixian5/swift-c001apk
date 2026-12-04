const pageCopy = {
  home: ["酷安首页", "正在浏览酷安公开推荐动态。"],
  discover: ["发现", "搜索酷安公开动态中的内容和话题。"],
  following: ["关注动态", "关注流需要登录酷安账号，网页端暂不提供账号登录。"],
  favorites: ["我的收藏", "收藏内容仅保存在当前浏览器中。"],
  profile: ["欢迎来到 S001 Web", "账号登录和个人主页请前往酷安官方客户端或网站。"]
};

const state = {
  page: "home",
  category: "all",
  query: "",
  posts: [],
  visibleCount: 8,
  updatedAt: "",
  favorites: loadSet("s001-web-favorites")
};

function loadSet(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(stored) ? stored : []);
  } catch {
    return new Set();
  }
}

function saveSet(key, value) {
  localStorage.setItem(key, JSON.stringify([...value]));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function safeURL(value) {
  try {
    const url = new URL(value, location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function plainText(markup) {
  const parsed = new DOMParser().parseFromString(String(markup ?? ""), "text/html");
  return parsed.body.textContent || "";
}

function formatText(markup) {
  const text = plainText(markup).trim().slice(0, 900);
  return escapeHTML(text).replace(/(#[^\s#]+)/g, '<span class="hashtag">$1</span>');
}

function visiblePosts() {
  let items = [...state.posts];
  if (state.page === "favorites") items = items.filter((post) => state.favorites.has(post.id));
  if (state.page === "following" || state.page === "profile") items = [];
  if (state.category !== "all" && state.page !== "favorites") {
    items = items.filter((post) => post.category === state.category);
  }
  if (state.query) {
    const query = state.query.toLocaleLowerCase();
    items = items.filter((post) =>
      `${post.username} ${post.tag} ${plainText(post.message)}`.toLocaleLowerCase().includes(query)
    );
  }
  return items;
}

function renderMedia(post) {
  const images = Array.isArray(post.images) ? post.images.map(safeURL).filter(Boolean).slice(0, 4) : [];
  if (!images.length) return "";
  return `<div class="post-media count-${images.length}">${images.map((image) =>
    `<img src="${escapeHTML(image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
  ).join("")}</div>`;
}

function renderPost(post) {
  const id = escapeHTML(post.id);
  const saved = state.favorites.has(post.id);
  const postURL = safeURL(post.url) || "https://www.coolapk.com/";
  const avatarURL = safeURL(post.avatar);
  const initial = escapeHTML((post.username || "酷").trim().slice(0, 1));
  const avatar = avatarURL
    ? `<img src="${escapeHTML(avatarURL)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : initial;
  const message = formatText(post.message);
  const title = plainText(post.messageTitle || "").trim();
  const copy = message || escapeHTML(title || "查看动态详情");
  const when = escapeHTML(post.time || "");
  const tag = escapeHTML(post.tag || "动态");
  const likes = Number.isFinite(Number(post.likes)) ? Number(post.likes) : 0;
  const comments = Number.isFinite(Number(post.comments)) ? Number(post.comments) : 0;
  return `<article class="feed-card">
    <div class="author-row">
      <a class="avatar" href="${postURL}" target="_blank" rel="noopener noreferrer" aria-label="在酷安查看动态">${avatar}</a>
      <div class="author-info"><div class="author-name">${escapeHTML(post.username || "匿名酷友")}</div><div class="author-meta">${when}</div></div>
      <span class="post-tag">${tag}</span>
    </div>
    <p class="post-copy">${copy}</p>
    ${renderMedia(post)}
    <div class="post-actions">
      <a class="action-button" href="${postURL}" target="_blank" rel="noopener noreferrer"><span class="action-icon">♡</span><span>${likes}</span></a>
      <a class="action-button" href="${postURL}" target="_blank" rel="noopener noreferrer"><span class="action-icon">◌</span><span>${comments}</span></a>
      <button class="action-button ${saved ? "is-active" : ""}" data-action="save" data-id="${id}" aria-pressed="${saved}"><span class="action-icon">${saved ? "★" : "☆"}</span><span>${saved ? "已收藏" : "收藏"}</span></button>
      <button class="action-button share-post" data-action="share" data-id="${id}"><span class="action-icon">↗</span><span>分享</span></button>
      <a class="action-button open-post" href="${postURL}" target="_blank" rel="noopener noreferrer">查看原帖 ↗</a>
    </div>
  </article>`;
}

function renderTrending() {
  const counts = new Map();
  for (const post of state.posts) {
    const text = plainText(post.message);
    for (const tag of text.match(/#[^\s#，。！？、]+/g) || []) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  const trending = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  document.querySelector("#trending-list").innerHTML = trending.length
    ? trending.map(([tag, count], index) => `<div class="trend-item">
        <span class="trend-rank ${index === 0 ? "hot" : ""}">${String(index + 1).padStart(2, "0")}</span>
        <span><strong>${escapeHTML(tag)}</strong><small>${count} 条相关动态</small></span>
      </div>`).join("")
    : '<p class="trend-empty">加载动态后显示话题</p>';
}

function render() {
  const [title, subtitle] = pageCopy[state.page];
  document.querySelector("#page-title").textContent = title;
  document.querySelector("#page-subtitle").textContent = subtitle;
  const allItems = visiblePosts();
  const items = allItems.slice(0, state.visibleCount);
  document.querySelector("#feed-list").innerHTML = items.map(renderPost).join("");
  document.querySelector("#feed-list").hidden = items.length === 0;
  document.querySelector("#load-more-wrap").hidden = items.length >= allItems.length;
  const empty = document.querySelector("#empty-state");
  empty.hidden = items.length > 0;
  if (!items.length) {
    const [emptyTitle, emptySubtitle] = state.page === "following" || state.page === "profile"
      ? ["此功能暂未接入", "网页端目前提供无需登录的公开首页动态。"]
      : state.page === "favorites" && !state.query
        ? ["还没有收藏内容", "点击动态下方的星标，即可在本浏览器中保存。"]
        : state.posts.length === 0
          ? ["暂时无法读取酷安动态", "自动更新任务运行后，重新打开或刷新此页面。"]
          : ["没有找到相关内容", "试试其他关键词，或切换动态分类。"];
    empty.querySelector("strong").textContent = emptyTitle;
    empty.querySelector("p").textContent = emptySubtitle;
  }
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === state.page);
  });
  document.querySelectorAll(".feed-tab").forEach((button) => {
    button.classList.toggle("selected", button.dataset.filter === state.category);
  });
  renderTrending();
}

function setFeedStatus(message, failed = false) {
  const status = document.querySelector("#feed-status");
  status.classList.toggle("is-error", failed);
  status.querySelector(".notice-icon").textContent = failed ? "!" : "i";
  status.querySelector("p").textContent = message;
}

async function loadFeed() {
  const refresh = document.querySelector("#refresh-feed");
  refresh.disabled = true;
  setFeedStatus("正在连接酷安，读取最新公开动态。");
  try {
    const response = await fetch(`./live-feed.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`动态服务返回 HTTP ${response.status}`);
    const snapshot = await response.json();
    if (!Array.isArray(snapshot.items) || snapshot.items.length === 0 || !snapshot.updatedAt) {
      throw new Error("暂时没有可展示的公开动态");
    }
    state.posts = snapshot.items.filter((item) => item && item.id && item.url);
    state.visibleCount = 8;
    state.updatedAt = snapshot.updatedAt;
    const updatedAt = new Date(snapshot.updatedAt);
    const time = Number.isNaN(updatedAt.valueOf())
      ? snapshot.updatedAt
      : updatedAt.toLocaleString("zh-CN", { dateStyle: "short", timeStyle: "short" });
    const pageLabel = snapshot.fetchedPages > 1 ? ` · 已同步 ${snapshot.fetchedPages} 页` : "";
    setFeedStatus(`已接入酷安公开首页动态 · 数据更新于 ${time}${pageLabel} · 每小时自动同步。`);
    render();
  } catch (error) {
    state.posts = [];
    setFeedStatus(`酷安动态暂不可用：${error.message}。稍后可重新载入。`, true);
    render();
  } finally {
    refresh.disabled = false;
  }
}

let toastTimer;
function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("visible"), 2200);
}

async function sharePost(post) {
  const url = safeURL(post.url);
  if (!url) {
    toast("动态链接无效，无法分享");
    return;
  }
  const text = plainText(post.message || post.messageTitle).trim().slice(0, 120);
  const shareData = {
    title: `${post.username || "酷安动态"} · S001`,
    text: text || "来看看这条酷安动态",
    url
  };
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${shareData.text}\n${url}`);
    toast("动态内容和链接已复制");
  } catch {
    toast("分享不可用，请点击“查看原帖”复制链接");
  }
}

document.addEventListener("click", (event) => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    state.page = pageButton.dataset.page;
    state.category = "all";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const filterButton = event.target.closest("[data-filter]");
  if (filterButton) {
    state.page = "home";
    state.category = filterButton.dataset.filter;
    state.visibleCount = 8;
    render();
    return;
  }

  const action = event.target.closest("[data-action]");
  if (action?.dataset.action === "save") {
    const { id } = action.dataset;
    state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id);
    saveSet("s001-web-favorites", state.favorites);
    render();
    toast(state.favorites.has(id) ? "已保存到本地收藏" : "已取消收藏");
  } else if (action?.dataset.action === "share") {
    const post = state.posts.find((item) => item.id === action.dataset.id);
    if (post) void sharePost(post);
  }
});

document.querySelector("#search-input").addEventListener("input", (event) => {
  state.query = event.target.value.trim();
  state.visibleCount = 8;
  if (state.query) state.page = "discover";
  render();
});

document.querySelector("#load-more").addEventListener("click", () => {
  state.visibleCount += 8;
  render();
});

document.querySelector("#refresh-feed").addEventListener("click", loadFeed);

document.querySelector("#theme-toggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const dark = document.body.classList.contains("dark");
  localStorage.setItem("s001-web-theme", dark ? "dark" : "light");
  document.querySelector("#theme-label").textContent = dark ? "切换浅色模式" : "切换深色模式";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#14161a" : "#f5f6f8";
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.querySelector("#search-input").focus();
  }
  if (event.key === "Escape") {
    document.querySelector("#search-input").value = "";
    state.query = "";
    render();
  }
});

if (localStorage.getItem("s001-web-theme") === "dark") {
  document.body.classList.add("dark");
  document.querySelector("#theme-label").textContent = "切换浅色模式";
  document.querySelector('meta[name="theme-color"]').content = "#14161a";
}

render();
loadFeed();
