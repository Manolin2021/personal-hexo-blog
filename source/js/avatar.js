/*!
 * Twikoo 评论头像：按昵称本地生成（零网络请求）
 * 昵称为纯数字（5–11 位）时，优先使用 QQ 头像，失败回退本地生成。
 * 依赖：无
 */
(function () {
  'use strict';

  var QQ_RE = /^[1-9]\d{4,10}$/;
  var QQ_AVATAR = 'https://q1.qlogo.cn/g?b=qq&nk=';
  var INK = '#332b2b';

  var CFG = {
    eyeGap: 24,        // 两眼中心距
    eyeY: 41,
    eyeR: 6.4,         // 眼白半径
    pupilR: 2.8,       // 瞳孔半径
    pupilMax: 2.4,     // 瞳孔最大偏移（< eyeR - pupilR）

    glassesRatio: 0.5,   // 眼镜占比
    squareGlasses: 0.5,  // 眼镜里方形占比

    extraRatio: 2 / 3,   // 腮红/星星/雀斑合计占比
    wStar: 0.15,         // 三者权重
    wBlush: 0.425,
    wFreckle: 0.425,

    blinkRatio: 0.22,    // 闭眼占比
    winkShare: 0.45      // 闭眼中单眼占比
  };

  /* ---------------- 哈希 ---------------- */
  function hash(str, seed) {
    var h = (Math.imul(seed, 2654435761)) >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }

  function r01(str, seed) {
    return (hash(str, seed) % 10000) / 10000;
  }

  /* ---------------- 绘制 ---------------- */
  function avatarSvg(nick) {
    var h1 = hash(nick, 21), h2 = hash(nick, 22), h3 = hash(nick, 23);

    var bodyHue = h1 % 360;
    var bgHue = (bodyHue + 150 + (h2 % 60)) % 360;
    var bg = 'hsl(' + bgHue + ',88%,87%)';
    var body = 'hsl(' + bodyHue + ',72%,60%)';
    var bodyDark = 'hsl(' + bodyHue + ',72%,46%)';

    var rBody = 27 + (h3 % 3);
    var eyeY = CFG.eyeY, eyeR = CFG.eyeR, pupilR = CFG.pupilR;
    var cxL = 48 - CFG.eyeGap / 2;
    var cxR = 48 + CFG.eyeGap / 2;

    var ang = (hash(nick, 31) % 360) * Math.PI / 180;
    var rad = 0.8 + r01(nick, 32) * (CFG.pupilMax - 0.8);
    var px = Math.cos(ang) * rad;
    var py = Math.sin(ang) * rad;

    var hasGlasses = r01(nick, 51) < CFG.glassesRatio;
    var isSquare = r01(nick, 54) < CFG.squareGlasses;

    var hasExtra = r01(nick, 52) < CFG.extraRatio;
    var pick = r01(nick, 53);
    var extraKind = pick < CFG.wStar ? 'star'
      : pick < CFG.wStar + CFG.wBlush ? 'blush' : 'freckle';

    var isBlink = r01(nick, 55) < CFG.blinkRatio;
    var isWink = isBlink && r01(nick, 56) < CFG.winkShare;
    var closedL = isBlink && (!isWink || (hash(nick, 57) % 2 === 0));
    var closedR = isBlink && (!isWink || !closedL);

    var p = [];
    p.push('<rect width="96" height="96" rx="48" fill="' + bg + '"/>');
    p.push('<circle cx="48" cy="50" r="' + rBody + '" fill="' + body + '" stroke="' + bodyDark + '" stroke-width="1.6"/>');

    // 眼睛
    var eyes = [[cxL, closedL], [cxR, closedR]];
    for (var i = 0; i < eyes.length; i++) {
      var cx = eyes[i][0], closed = eyes[i][1];
      if (closed) {
        p.push('<path d="M' + (cx - 5) + ' ' + (eyeY + 1) + ' Q' + cx + ' ' + (eyeY - 3.4) + ' ' + (cx + 5) + ' ' + (eyeY + 1) +
          '" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>');
      } else {
        p.push('<circle cx="' + cx + '" cy="' + eyeY + '" r="' + eyeR + '" fill="#fff"/>');
        p.push('<circle cx="' + (cx + px) + '" cy="' + (eyeY + py) + '" r="' + pupilR + '" fill="' + INK + '"/>');
        p.push('<circle cx="' + (cx + px - 0.9) + '" cy="' + (eyeY + py - 0.9) + '" r="0.9" fill="#fff" opacity="0.85"/>');
      }
    }

    // 嘴（7 种）
    var mouths = [
      'M40 63 Q48 71 56 63',
      'M41 66 H55',
      'M40 64 Q44 68.5 48 64 Q52 68.5 56 64',
      'M48 66 m-3.4 0 a3.4 3.8 0 1 0 6.8 0 a3.4 3.8 0 1 0 -6.8 0',
      'M41 67 Q48 67 55 62',
      'M39 61 Q48 75 57 61 Z',
      'M45 66 Q48 68.5 51 66'
    ];
    var m = h1 % 7;
    if (m === 5) {
      p.push('<path d="' + mouths[m] + '" fill="' + INK + '"/>');
    } else if (m === 3) {
      p.push('<path d="' + mouths[m] + '" fill="none" stroke="' + INK + '" stroke-width="2.2"/>');
    } else {
      p.push('<path d="' + mouths[m] + '" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
    }

    // 配件（下层）
    if (hasExtra) {
      if (extraKind === 'blush') {
        p.push('<ellipse cx="29.5" cy="60" rx="5.2" ry="3.4" fill="#ff9aa8" opacity="0.82"/>');
        p.push('<ellipse cx="66.5" cy="60" rx="5.2" ry="3.4" fill="#ff9aa8" opacity="0.82"/>');
      } else if (extraKind === 'star') {
        var sx = hasGlasses ? 69 : 67, sy = hasGlasses ? 60 : 51;
        p.push('<path d="M' + sx + ' ' + (sy - 4) +
          ' l1.5 3.1 3.4 .4 -2.5 2.3 .7 3.3 -3.1 -1.7 -3.1 1.7 .7 -3.3 -2.5 -2.3 3.4 -.4 Z" fill="#ffd43b" stroke="#e0a800" stroke-width="0.7"/>');
      } else {
        [24.5, 28.5, 32.5, 63.5, 67.5, 71.5].forEach(function (x) {
          p.push('<circle cx="' + x + '" cy="58.5" r="1.05" fill="' + bodyDark + '"/>');
        });
        p.push('<circle cx="43" cy="55" r="0.95" fill="' + bodyDark + '"/>');
        p.push('<circle cx="53" cy="55" r="0.95" fill="' + bodyDark + '"/>');
      }
    }

    // 眼镜（上层）
    if (hasGlasses) {
      var gr = eyeR + 3.4;
      if (isSquare) {
        var w = gr * 1.85, hh = gr * 1.55;
        p.push('<rect x="' + (cxL - w / 2) + '" y="' + (eyeY - hh / 2) + '" width="' + w + '" height="' + hh + '" rx="3.2" fill="none" stroke="' + INK + '" stroke-width="1.7"/>');
        p.push('<rect x="' + (cxR - w / 2) + '" y="' + (eyeY - hh / 2) + '" width="' + w + '" height="' + hh + '" rx="3.2" fill="none" stroke="' + INK + '" stroke-width="1.7"/>');
        p.push('<line x1="' + (cxL + w / 2) + '" y1="' + eyeY + '" x2="' + (cxR - w / 2) + '" y2="' + eyeY + '" stroke="' + INK + '" stroke-width="1.7"/>');
        p.push('<line x1="' + (cxL - w / 2) + '" y1="' + eyeY + '" x2="' + (cxL - w / 2 - 2.6) + '" y2="' + (eyeY - 1.4) + '" stroke="' + INK + '" stroke-width="1.7" stroke-linecap="round"/>');
        p.push('<line x1="' + (cxR + w / 2) + '" y1="' + eyeY + '" x2="' + (cxR + w / 2 + 2.6) + '" y2="' + (eyeY - 1.4) + '" stroke="' + INK + '" stroke-width="1.7" stroke-linecap="round"/>');
      } else {
        p.push('<circle cx="' + cxL + '" cy="' + eyeY + '" r="' + gr + '" fill="none" stroke="' + INK + '" stroke-width="1.7"/>');
        p.push('<circle cx="' + cxR + '" cy="' + eyeY + '" r="' + gr + '" fill="none" stroke="' + INK + '" stroke-width="1.7"/>');
        p.push('<line x1="' + (cxL + gr) + '" y1="' + eyeY + '" x2="' + (cxR - gr) + '" y2="' + eyeY + '" stroke="' + INK + '" stroke-width="1.7"/>');
        p.push('<line x1="' + (cxL - gr) + '" y1="' + eyeY + '" x2="' + (cxL - gr - 2.6) + '" y2="' + (eyeY - 1.4) + '" stroke="' + INK + '" stroke-width="1.7" stroke-linecap="round"/>');
        p.push('<line x1="' + (cxR + gr) + '" y1="' + eyeY + '" x2="' + (cxR + gr + 2.6) + '" y2="' + (eyeY - 1.4) + '" stroke="' + INK + '" stroke-width="1.7" stroke-linecap="round"/>');
      }
    }

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' + p.join('') + '</svg>';
  }

  /* ---------------- 缓存与注入 ---------------- */
  var uriCache = Object.create(null);

  function dataUri(nick) {
    if (!uriCache[nick]) {
      uriCache[nick] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSvg(nick));
    }
    return uriCache[nick];
  }

  function paint(box, url, fallback) {
    var img = box.querySelector('img');
    if (img) {
      if (img.getAttribute('src') === url) return;
      img.removeAttribute('srcset');
      img.onerror = function () { img.onerror = null; img.src = fallback; };
      img.src = url;
      return;
    }
    // Twikoo 部分版本用 background-image 渲染
    box.style.backgroundSize = 'cover';
    box.style.backgroundPosition = 'center';
    if (url === fallback) {
      box.style.backgroundImage = 'url("' + fallback + '")';
      return;
    }
    var probe = new Image();
    probe.onload = function () { box.style.backgroundImage = 'url("' + url + '")'; };
    probe.onerror = function () { box.style.backgroundImage = 'url("' + fallback + '")'; };
    probe.src = url;
  }

  function handle(comment) {
    var nickEl = comment.querySelector('.tk-nick');
    if (!nickEl) return;
    var nick = (nickEl.textContent || '').trim();
    if (!nick) return;

    var box = comment.querySelector('.tk-avatar');
    if (!box || box.getAttribute('data-avatar') === '1') return;
    box.setAttribute('data-avatar', '1');

    var fallback = dataUri(nick);
    var url = QQ_RE.test(nick) ? (QQ_AVATAR + nick + '&s=100') : fallback;
    paint(box, url, fallback);
  }

  function scan() {
    var list = document.querySelectorAll('#twikoo .tk-comment');
    for (var i = 0; i < list.length; i++) handle(list[i]);
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || function (fn) { setTimeout(fn, 16); })(function () {
      queued = false;
      scan();
    });
  }

  function boot() {
    if (!document.querySelector('#twikoo')) {
      // Twikoo 可能还没挂载，稍后再试
      setTimeout(boot, 300);
      return;
    }
    scan();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('pjax:complete', schedule);
    document.addEventListener('pjax:end', schedule);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
