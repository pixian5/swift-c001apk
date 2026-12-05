const pageCopy = {
  home: ["酷安首页", "正在浏览酷安公开推荐动态。"],
  headline: ["酷安头条", "酷安公开头条动态。"],
  ranking: ["酷安热榜", "正在浏览酷安公开热门动态。"],
  apps: ["应用与游戏", "发现酷安公开应用与游戏推荐。"],
  pictures: ["酷图", "浏览酷安公开图片动态。"],
  dyh: ["看看号", "浏览酷安公开看看号内容。"],
  questions: ["酷安问答", "浏览公开问题与社区问答动态。"],
  reviews: ["数码评测", "浏览公开数码评测动态。"],
  discover: ["发现", "浏览发现频道，或搜索已同步的动态与应用。"],
  following: ["关注动态", "关注流需要登录酷安账号，网页端暂不提供账号登录。"],
  favorites: ["我的收藏", "收藏内容仅保存在当前浏览器中。"],
  profile: ["欢迎来到 S001 Web", "账号登录和个人主页请前往酷安官方客户端或网站。"]
};

const state = {
  page: "home",
  query: "",
  posts: [],
  feeds: {},
  apps: [],
  channels: [],
  topicTabs: [],
  productTabs: [],
  productCategories: [],
  hotWords: [],
  hotResults: {},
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
  const allItems = [...new Map([...Object.values(state.feeds).flat(), ...state.apps].map((item) => [item.id, item])).values()];
  const useHotResults = state.page === "discover" && Boolean(state.query)
    && Array.isArray(state.hotResults[state.query]);
  let items = state.page === "favorites"
    ? allItems.filter((item) => state.favorites.has(item.id))
    : state.page === "discover"
      ? (state.query ? (useHotResults ? state.hotResults[state.query] : allItems) : [])
      : state.page === "apps"
        ? state.apps
      : (state.feeds[state.page] || []);
  if (state.page === "following" || state.page === "profile") items = [];
  if (state.query && !useHotResults) {
    const query = state.query.toLocaleLowerCase();
    items = items.filter((post) =>
      `${post.username} ${post.tag} ${post.messageTitle} ${post.description || ""} ${plainText(post.message)}`
        .toLocaleLowerCase().includes(query)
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
  if (post.kind === "app" || post.kind === "dyh") {
    const imageURL = safeURL(post.avatar);
    const image = imageURL
      ? `<img src="${escapeHTML(imageURL)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
      : escapeHTML((post.messageTitle || "应").slice(0, 1));
    const details = post.kind === "app"
      ? [post.version, post.score ? `评分 ${post.score}` : ""].filter(Boolean).join(" · ")
      : (post.username || "酷安看看号");
    return `<article class="feed-card app-card">
      <a class="app-logo" href="${postURL}" target="_blank" rel="noopener noreferrer">${image}</a>
      <div class="app-details">
        <div class="app-heading"><strong>${escapeHTML(post.messageTitle)}</strong><span class="post-tag">${escapeHTML(post.tag)}</span></div>
        <p>${escapeHTML(post.description || post.message || post.username || "")}</p>
        <small>${escapeHTML(details || post.username || "")}</small>
      </div>
      <a class="app-open" href="${postURL}" target="_blank" rel="noopener noreferrer">查看详情 ↗</a>
      <button class="action-button ${saved ? "is-active" : ""}" data-action="save" data-id="${id}" aria-pressed="${saved}">${saved ? "★ 已收藏" : "☆ 收藏"}</button>
    </article>`;
  }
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
  if (state.hotWords.length) {
    document.querySelector("#trending-list").innerHTML = state.hotWords.slice(0, 8).map((word, index) =>
      `<button class="trend-item" data-query="${escapeHTML(word)}">
        <span class="trend-rank ${index === 0 ? "hot" : ""}">${String(index + 1).padStart(2, "0")}</span>
        <span><strong>${escapeHTML(word)}</strong><small>酷安热搜</small></span>
      </button>`
    ).join("");
    return;
  }
  const counts = new Map();
  for (const post of Object.values(state.feeds).flat()) {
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

function renderChannels(channels, emptyText) {
  return channels.length
    ? channels.map((channel) => {
      const url = safeURL(channel.url);
      if (!url) return "";
      const image = safeURL(channel.image);
      return `<a class="channel-link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">
        ${image ? `<img src="${escapeHTML(image)}" alt="" loading="lazy">` : ""}
        <span><strong>${escapeHTML(channel.title)}</strong><small>${escapeHTML(channel.subtitle || "浏览频道")}</small></span><b>↗</b>
      </a>`;
    }).join("")
    : `<span class="trend-empty">${escapeHTML(emptyText)}</span>`;
}

function render() {
  const [title, subtitle] = pageCopy[state.page] || pageCopy.home;
  document.querySelector("#page-title").textContent = title;
  document.querySelector("#page-subtitle").textContent = subtitle;
  const allItems = visiblePosts();
  const items = allItems.slice(0, state.visibleCount);
  const showDiscovery = state.page === "discover" && !state.query;
  document.querySelector("#discovery-tools").hidden = !showDiscovery;
  document.querySelector("#hot-words").innerHTML = state.hotWords.length
    ? state.hotWords.map((word) => `<button class="chip" data-query="${escapeHTML(word)}">${escapeHTML(word)}</button>`).join("")
    : '<span class="trend-empty">暂无热搜词</span>';
  document.querySelector("#channel-list").innerHTML = renderChannels(state.channels, "暂无可用频道");
  document.querySelector("#topic-list").innerHTML = renderChannels(state.topicTabs, "暂无话题分类");
  document.querySelector("#product-list").innerHTML = renderChannels(state.productTabs, "暂无数码分类");
  document.querySelector("#product-category-list").innerHTML = state.productCategories.length
    ? state.productCategories.map((item) => {
      const url = safeURL(item.url);
      return url
        ? `<a class="chip category-chip" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.title)}</a>`
        : "";
    }).join("")
    : '<span class="trend-empty">暂无产品分类</span>';
  document.querySelector("#feed-list").innerHTML = items.map(renderPost).join("");
  document.querySelector("#feed-list").hidden = items.length === 0;
  document.querySelector("#load-more-wrap").hidden = items.length >= allItems.length || items.length === 0;
  const empty = document.querySelector("#empty-state");
  empty.hidden = items.length > 0 || showDiscovery;
  if (!items.length) {
    const [emptyTitle, emptySubtitle] = state.page === "following" || state.page === "profile"
      ? ["此功能暂未接入", "网页端目前提供无需登录的公开首页动态。"]
      : state.page === "favorites" && !state.query
        ? ["还没有收藏内容", "点击动态下方的星标，即可在本浏览器中保存。"]
        : Object.values(state.feeds).every((feed) => feed.length === 0) && state.apps.length === 0
          ? ["暂时无法读取酷安动态", "自动更新任务运行后，重新打开或刷新此页面。"]
          : ["没有找到相关内容", "试试其他关键词，或切换公开频道。"];
    empty.querySelector("strong").textContent = emptyTitle;
    empty.querySelector("p").textContent = emptySubtitle;
  }
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === state.page);
  });
  document.querySelectorAll(".feed-tab").forEach((button) => {
    button.classList.toggle("selected", button.dataset.feed === state.page);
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
    if (!Array.isArray(snapshot.home) || snapshot.home.length === 0 || !snapshot.updatedAt) {
      throw new Error("暂时没有可展示的公开动态");
    }
    state.feeds = Object.fromEntries(["home", "headline", "ranking", "pictures", "dyh", "questions", "reviews"].map((key) => [
      key,
      (Array.isArray(snapshot[key]) ? snapshot[key] : []).filter((item) => item && item.id && item.url)
    ]));
    state.posts = state.feeds.home;
    state.apps = (Array.isArray(snapshot.apps) ? snapshot.apps : []).filter((item) => item && item.id && item.url).map((app) => ({
      ...app,
      id: `app-${app.id}`,
      kind: "app",
      username: app.category,
      tag: app.category,
      avatar: app.image,
      message: app.description,
      messageTitle: app.title
    }));
    state.channels = Array.isArray(snapshot.channels) ? snapshot.channels : [];
    state.topicTabs = Array.isArray(snapshot.topicTabs) ? snapshot.topicTabs : [];
    state.productTabs = Array.isArray(snapshot.productTabs) ? snapshot.productTabs : [];
    state.productCategories = Array.isArray(snapshot.productCategories) ? snapshot.productCategories : [];
    state.hotWords = Array.isArray(snapshot.hotWords) ? snapshot.hotWords.filter((word) => typeof word === "string" && word) : [];
    state.hotResults = snapshot.hotResults && typeof snapshot.hotResults === "object" ? snapshot.hotResults : {};
    state.visibleCount = 8;
    state.updatedAt = snapshot.updatedAt;
    const updatedAt = new Date(snapshot.updatedAt);
    const time = Number.isNaN(updatedAt.valueOf())
      ? snapshot.updatedAt
      : updatedAt.toLocaleString("zh-CN", { dateStyle: "short", timeStyle: "short" });
    const total = Object.values(state.feeds).reduce((count, feed) => count + feed.length, 0);
    setFeedStatus(`已接入酷安公开动态 ${total} 条、应用 ${state.apps.length} 款 · 数据更新于 ${time} · 每小时自动同步。`);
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
  const queryButton = event.target.closest("[data-query]");
  if (queryButton) {
    state.query = queryButton.dataset.query;
    document.querySelector("#search-input").value = state.query;
    state.page = "discover";
    state.visibleCount = 8;
    render();
    return;
  }

  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    state.page = pageButton.dataset.page;
    state.query = "";
    document.querySelector("#search-input").value = "";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const feedButton = event.target.closest("[data-feed]");
  if (feedButton) {
    state.page = feedButton.dataset.feed;
    state.query = "";
    document.querySelector("#search-input").value = "";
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
    const post = Object.values(state.feeds).flat().find((item) => item.id === action.dataset.id);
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
