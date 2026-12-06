/* 界面逻辑：导航、展项卡片、AI 对话与快捷键 */
(function () {
  'use strict';

  var DATA = window.AQUARIUM_DATA;
  var visited = {};
  var currentId = null;
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function buildExhibitList() {
    var list = $('exhibit-list');
    list.innerHTML = '';
    DATA.exhibits.forEach(function (ex, i) {
      var btn = document.createElement('button');
      btn.className = 'exhibit-item';
      btn.dataset.id = ex.id;
      btn.innerHTML =
        '<span class="e-icon">' + ex.icon + '</span>' +
        '<span><span class="e-name">' + (i + 1) + '. ' + ex.name + '</span>' +
        '<span class="e-zone">' + ex.zone + '</span></span>' +
        '<span class="e-visited">✓</span>';
      btn.addEventListener('click', function () {
        window.AquariumScene.focusExhibit(ex.id);
        openInfo(ex.id);
        toast('已定位到 ' + ex.name);
      });
      list.appendChild(btn);
    });
  }

  function markVisited(id) {
    if (!visited[id]) {
      visited[id] = true;
      var item = document.querySelector('.exhibit-item[data-id="' + id + '"]');
      if (item) item.classList.add('visited');
      var n = Object.keys(visited).length;
      $('progress-ring').textContent = n + '/' + DATA.exhibits.length;
    }
  }

  function openInfo(id) {
    var ex = DATA.exhibits.filter(function (e) { return e.id === id; })[0];
    if (!ex) return;
    currentId = id;
    $('info-icon').textContent = ex.icon;
    $('info-zone').textContent = ex.zone;
    $('info-name').textContent = ex.name;
    $('info-en').textContent = ex.en;
    var photo = document.querySelector('.info-photo');
    if (ex.photo) {
      $('info-photo-img').src = ex.photo;
      $('info-photo-img').alt = ex.name + '（' + ex.photoCaption + '真实照片）';
      $('info-photo-caption').textContent = '真实照片 · ' + ex.photoCaption;
      $('info-photo-credit').textContent = '© ' + ex.photoCredit;
      photo.classList.remove('hidden');
    } else {
      photo.classList.add('hidden');
    }
    $('info-desc').textContent = ex.desc;
    $('info-facts').innerHTML = ex.facts.map(function (f) { return '<li>' + f + '</li>'; }).join('');
    $('info-panel').classList.remove('hidden');
    markVisited(id);
    document.querySelectorAll('.exhibit-item').forEach(function (el) {
      el.classList.toggle('active', el.dataset.id === id);
    });
  }

  function closeInfo() {
    $('info-panel').classList.add('hidden');
    currentId = null;
    document.querySelectorAll('.exhibit-item').forEach(function (el) { el.classList.remove('active'); });
  }

  /* ---------- AI 聊天 ---------- */
  function scrollChat() {
    var body = $('chat-body');
    body.scrollTop = body.scrollHeight;
  }

  function appendMessage(text, who, name) {
    var body = $('chat-body');
    var quick = $('quick-questions');
    if (quick) quick.style.display = 'none';
    var div = document.createElement('div');
    div.className = 'msg ' + who;
    var label = who === 'ai' ? (name || '小深 · AI 导览员') : '我';
    div.innerHTML = '<div class="msg-name">' + label + '</div><div class="msg-bubble"></div>';
    div.querySelector('.msg-bubble').textContent = text;
    body.appendChild(div);
    scrollChat();
    return div;
  }

  function showTyping() {
    var body = $('chat-body');
    var div = document.createElement('div');
    div.className = 'msg ai typing';
    div.id = 'typing-msg';
    div.innerHTML = '<div class="msg-name">小深 · AI 导览员</div><div class="msg-bubble">正在思考···</div>';
    body.appendChild(div);
    scrollChat();
  }

  function hideTyping() {
    var t = $('typing-msg');
    if (t) t.parentNode.removeChild(t);
  }

  function askAI(question) {
    var q = String(question || '').trim();
    if (!q) return;
    appendMessage(q, 'user');
    showTyping();
    window.AIGuide.ask(q).then(function (answer) {
      hideTyping();
      if (/自动漫游|带我逛|导览一下/.test(q) && !window.AquariumScene.isTouring()) {
        window.AquariumScene.setAutoTour(true);
        updateTourButton();
      }
      appendMessage(answer, 'ai');
    });
  }

  function updateTourButton() {
    var on = window.AquariumScene.isTouring();
    $('btn-tour').textContent = on ? '⏸️ 停止漫游' : '▶️ 自动漫游';
    $('btn-tour').classList.toggle('active', on);
  }

  /* ---------- 初始化 ---------- */
  function initUI() {
    buildExhibitList();

    $('start-btn').addEventListener('click', function () {
      $('intro').classList.add('hidden');
      toast('欢迎来到深蓝之境，点击鱼缸或左侧展区开始探索');
    });

    $('info-close').addEventListener('click', closeInfo);
    $('info-focus').addEventListener('click', function () {
      if (currentId) window.AquariumScene.focusExhibit(currentId);
    });
    $('info-ai').addEventListener('click', function () {
      if (!currentId) return;
      var ex = DATA.exhibits.filter(function (e) { return e.id === currentId; })[0];
      showTyping();
      window.AIGuide.getExhibitScript(currentId).then(function (text) {
        hideTyping();
        appendMessage(text, 'ai');
      });
      toast('小深正在讲解「' + ex.name + '」');
    });

    $('btn-mode').addEventListener('click', function () {
      var next = window.AquariumScene.getMode() === 'orbit' ? 'walk' : 'orbit';
      window.AquariumScene.setCameraMode(next);
      $('btn-mode').textContent = next === 'walk' ? '🚶 漫游视角' : '🛰️ 全景视角';
      toast(next === 'walk' ? '漫游视角：W A S D 移动，拖拽环顾' : '全景视角：拖拽旋转，滚轮缩放');
    });
    $('btn-night').addEventListener('click', function () {
      var on = !window.AquariumScene.isNight();
      window.AquariumScene.setNight(on);
      $('btn-night').textContent = on ? '☀️ 日间模式' : '🌙 夜间模式';
      $('btn-night').classList.toggle('active', on);
      toast(on ? '已切换夜间模式 · 展缸灯光增强' : '已切换日间模式');
    });
    $('btn-tour').addEventListener('click', function () {
      window.AquariumScene.setAutoTour(!window.AquariumScene.isTouring());
      updateTourButton();
      toast(window.AquariumScene.isTouring() ? '自动漫游已开启' : '自动漫游已停止');
    });
    $('btn-fullscreen').addEventListener('click', function () {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      } else {
        document.exitFullscreen && document.exitFullscreen();
      }
    });
    $('btn-help').addEventListener('click', function () { $('help-modal').classList.remove('hidden'); });
    $('help-close').addEventListener('click', function () { $('help-modal').classList.add('hidden'); });
    $('help-modal').addEventListener('click', function (e) {
      if (e.target === $('help-modal')) $('help-modal').classList.add('hidden');
    });

    $('chat-toggle').addEventListener('click', function () {
      var p = $('chat-panel');
      p.classList.toggle('collapsed');
      $('chat-toggle').textContent = p.classList.contains('collapsed') ? '+' : '−';
    });
    $('chat-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('chat-input');
      askAI(input.value);
      input.value = '';
    });
    document.querySelectorAll('#quick-questions button').forEach(function (b) {
      b.addEventListener('click', function () { askAI(b.dataset.q); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      var k = e.key.toLowerCase();
      if (k === 'h') $('help-modal').classList.toggle('hidden');
      if (k === 'n') $('btn-night').click();
      if (k === 't') $('btn-tour').click();
      if (k === '1' && window.AquariumScene.getMode() === 'walk') $('btn-mode').click();
      if (k === '2' && window.AquariumScene.getMode() === 'orbit') $('btn-mode').click();
      if (k === 'escape') {
        $('help-modal').classList.add('hidden');
        closeInfo();
      }
    });
  }

  function boot() {
    var fill = $('loading-bar-fill');
    var p = 0;
    var timer = setInterval(function () {
      p += 12 + Math.random() * 18;
      if (p >= 100) {
        p = 100; clearInterval(timer);
        fill.style.width = '100%';
        setTimeout(function () {
          window.AquariumScene.init($('scene-container'), {
            onSelect: function (id) { openInfo(id); },
            onModeChange: function (mode) {
              $('btn-mode').textContent = mode === 'walk' ? '🚶 漫游视角' : '🛰️ 全景视角';
              $('btn-mode').classList.toggle('active', mode === 'walk');
            }
          });
          initUI();
          // 支持 ?exhibit=reef 之类的深链接，便于分享与核对单个展区
          try {
            var deepId = new URLSearchParams(window.location.search).get('exhibit');
            if (deepId && DATA.exhibits.some(function (e) { return e.id === deepId; })) {
              window.AquariumScene.focusExhibit(deepId);
              openInfo(deepId);
            }
          } catch (err) { /* 老浏览器忽略深链接 */ }
          $('loading').classList.add('hidden');
          $('app').classList.remove('hidden');
          $('intro').classList.remove('hidden');
        }, 260);
      } else {
        fill.style.width = p + '%';
      }
    }, 130);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
