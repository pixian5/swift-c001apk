const posts = [
  {
    id: "desk-01", author: "像素生活家", initial: "像", color: "linear-gradient(145deg,#8b9b78,#c4a47d)",
    time: "刚刚 · 来自网页体验版", category: "life", tag: "桌面搭配", likes: 128, comments: 26,
    text: "把桌面收拾干净之后，连打开电脑都变得更有仪式感了。分享一下最近的工作区搭配，简单舒服最重要。 #桌面搭配 #生活记录",
    art: "desk", artTitle: "留一点空间给灵感", artMeta: "桌面灵感 · 本地演示"
  },
  {
    id: "phone-01", author: "数码观察员", initial: "数", color: "linear-gradient(145deg,#7685a7,#b1a0bd)",
    time: "12 分钟前 · 来自网页体验版", category: "digital", tag: "数码", likes: 86, comments: 14,
    text: "最近几款折叠屏的外屏体验都进步不少。你更看重轻薄手感，还是展开后的大屏效率？ #折叠屏 #数码体验",
    art: "phone", artTitle: "折叠之后，也有大视野", artMeta: "新品观察 · 本地演示"
  },
  {
    id: "photo-01", author: "周末去散步", initial: "周", color: "linear-gradient(145deg,#c88367,#e5b47c)",
    time: "1 小时前 · 来自网页体验版", category: "photo", tag: "酷图", likes: 203, comments: 31,
    text: "天气刚刚好，带上相机去公园绕了一圈。绿色和阳光，是最好的周末滤镜。 #手机影像 #周末",
    art: "photo", artTitle: "把阳光装进口袋", artMeta: "影像分享 · 本地演示"
  }
];

const pageCopy = {
  home: ["发现有趣的数码生活", "无需下载 App，在浏览器里体验 S001。"],
  discover: ["发现有趣的数码生活", "浏览数码、生活与影像主题的演示动态。"],
  following: ["关注动态", "这里会汇集你关注的创作者。当前为网页体验版。"],
  favorites: ["我的收藏", "收藏内容仅保存在当前浏览器中。"],
  profile: ["欢迎来到 S001 Web", "网页体验版暂不提供酷安账号登录。"]
};

const state = {
  page: "home",
  category: "all",
  query: "",
  likes: loadSet("s001-web-likes"),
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
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatText(text) {
  return escapeHTML(text).replace(/(#[^\\s#]+)/g, '<span class="hashtag">$1</span>');
}

function visiblePosts() {
  let items = [...posts];
  if (state.page === "favorites") items = items.filter((post) => state.favorites.has(post.id));
  if (state.page === "following") items = items.filter((post) => post.category === "digital" || post.category === "life");
  if (state.category !== "all" && state.page !== "favorites") items = items.filter((post) => post.category === state.category);
  if (state.query) {
    const query = state.query.toLocaleLowerCase();
    items = items.filter((post) => `${post.author} ${post.tag} ${post.text}`.toLocaleLowerCase().includes(query));
  }
  return items;
}

function renderPost(post) {
  const liked = state.likes.has(post.id);
  const saved = state.favorites.has(post.id);
  return `<article class="feed-card">
    <div class="author-row">
      <span class="avatar" style="background:${post.color}">${escapeHTML(post.initial)}</span>
      <div class="author-info"><div class="author-name">${escapeHTML(post.author)}</div><div class="author-meta">${escapeHTML(post.time)}</div></div>
      <span class="post-tag">${escapeHTML(post.tag)}</span>
    </div>
    <p class="post-copy">${formatText(post.text)}</p>
    <div class="post-art ${post.art}"><strong>${escapeHTML(post.artTitle)}</strong><span>${escapeHTML(post.artMeta)}</span></div>
    <div class="post-actions">
      <button class="action-button ${liked ? "is-active" : ""}" data-action="like" data-id="${post.id}" aria-pressed="${liked}"><span class="action-icon">${liked ? "♥" : "♡"}</span><span>${post.likes + Number(liked)}</span></button>
      <button class="action-button" data-action="comment" data-id="${post.id}"><span class="action-icon">◌</span><span>${post.comments}</span></button>
      <button class="action-button ${saved ? "is-active" : ""}" data-action="save" data-id="${post.id}" aria-pressed="${saved}"><span class="action-icon">${saved ? "★" : "☆"}</span><span>${saved ? "已收藏" : "收藏"}</span></button>
    </div>
  </article>`;
}

function render() {
  const [title, subtitle] = pageCopy[state.page];
  document.querySelector("#page-title").textContent = title;
  document.querySelector("#page-subtitle").textContent = subtitle;
  const items = visiblePosts();
  document.querySelector("#feed-list").innerHTML = items.map(renderPost).join("");
  document.querySelector("#empty-state").hidden = items.length > 0;
  document.querySelector("#feed-list").hidden = items.length === 0;
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === state.page);
  });
  document.querySelectorAll(".feed-tab").forEach((button) => {
    button.classList.toggle("selected", button.dataset.filter === state.category);
  });
}

let toastTimer;
function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("visible"), 2200);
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
    render();
    return;
  }

  const trend = event.target.closest("[data-query]");
  if (trend) {
    state.query = trend.dataset.query;
    document.querySelector("#search-input").value = state.query;
    state.page = "discover";
    render();
    return;
  }

  const action = event.target.closest("[data-action]");
  if (!action) return;
  const { id } = action.dataset;
  if (action.dataset.action === "like") {
    state.likes.has(id) ? state.likes.delete(id) : state.likes.add(id);
    saveSet("s001-web-likes", state.likes);
    render();
  } else if (action.dataset.action === "save") {
    state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id);
    saveSet("s001-web-favorites", state.favorites);
    render();
    toast(state.favorites.has(id) ? "已保存到本地收藏" : "已取消收藏");
  } else if (action.dataset.action === "comment") {
    toast("评论功能尚未接入酷安账号");
  }
});

document.querySelector("#search-input").addEventListener("input", (event) => {
  state.query = event.target.value.trim();
  if (state.query) state.page = "discover";
  render();
});

document.querySelector("#refresh-feed").addEventListener("click", () => {
  state.category = "all";
  state.query = "";
  document.querySelector("#search-input").value = "";
  render();
  toast("已重置动态筛选");
});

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
