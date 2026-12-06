/* 3D 展厅核心（优化版）：共享几何体/材质、真实感鱼体、首屏提速、WASD 直接漫游 */
(function () {
  'use strict';

  var T = window.THREE;
  var DATA = window.AQUARIUM_DATA;

  var renderer, scene, camera, clock;
  var interactables = [];
  var tanks = [];
  var fishes = [];
  var bubbles = [];
  var seaweeds = [];
  var causticTextures = [];
  var lightStrips = [];
  var tankLights = [];
  var rays = [];
  var plankton;
  var callbackSelect = function () {};
  var callbackMode = function () {};

  /* ---------- 资源缓存：避免首屏重复创建几何体与纹理 ---------- */
  var geoCache = {};
  var matCache = {};
  var texCache = {};
  function geo(key, make) { if (!geoCache[key]) geoCache[key] = make(); return geoCache[key]; }
  function mat(key, make) { if (!matCache[key]) matCache[key] = make(); return matCache[key]; }
  function tex(key, make) { if (!texCache[key]) texCache[key] = make(); return texCache[key]; }

  function shapeGeo(points) {
    var s = new T.Shape();
    s.moveTo(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
    s.closePath();
    return new T.ShapeGeometry(s);
  }

  /* ---------- 纹理 ---------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function makeTextTexture(title, sub, accent) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    var ctx = c.getContext('2d');
    roundRect(ctx, 8, 8, 496, 144, 22);
    ctx.fillStyle = 'rgba(4,22,38,0.86)'; ctx.fill();
    ctx.strokeStyle = accent || 'rgba(120,215,245,0.6)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf9ff';
    ctx.font = 'bold 52px "Microsoft YaHei", sans-serif';
    ctx.fillText(title, 256, sub ? 82 : 98);
    if (sub) {
      ctx.fillStyle = 'rgba(160,210,232,0.85)';
      ctx.font = '24px "Microsoft YaHei", sans-serif';
      ctx.fillText(sub, 256, 124);
    }
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }

  // 写实鱼皮纹理：反荫蔽渐变 + 重叠鳞片 + 侧线 + 按物种绘制的斑纹
  // UV 约定：u 沿躯干 0=尾柄 1=吻端；v 环向 0=背 0.25=右侧 0.5=腹 0.75=左侧
  function makeFishTexture(hex, pattern) {
    return tex('fish_' + hex + '_' + pattern, function () {
      var c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      var ctx = c.getContext('2d');
      var W = 512, H = 256;
      var col = new T.Color(hex);
      var white = new T.Color(0xffffff);
      var darkSea = new T.Color(0x07131d);
      var back = col.clone().lerp(darkSea, 0.48);
      var belly = col.clone().lerp(white, 0.26);
      var mid = col.clone().lerp(white, 0.10);

      // 反荫蔽：背深腹浅，左右对称
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#' + back.getHexString());
      g.addColorStop(0.22, '#' + mid.getHexString());
      g.addColorStop(0.5, '#' + belly.getHexString());
      g.addColorStop(0.78, '#' + mid.getHexString());
      g.addColorStop(1, '#' + back.getHexString());
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // 鳞片：错行排列，每片带高光弧与暗边
      var rowH = 12, colW = 16;
      for (var row = -rowH; row < H + rowH; row += rowH) {
        var shift = (Math.round(row / rowH) % 2) ? colW * 0.5 : 0;
        for (var sx = -colW; sx < W + colW; sx += colW) {
          var cx = sx + shift, cy = row;
          var shade = 0.05 + ((row * 7 + sx * 13) % 9) / 220;
          ctx.fillStyle = 'rgba(255,255,255,' + shade.toFixed(3) + ')';
          ctx.beginPath(); ctx.ellipse(cx, cy, colW * 0.56, rowH * 0.74, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(cx, cy - rowH * 0.16, colW * 0.48, 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.beginPath(); ctx.arc(cx, cy + rowH * 0.30, colW * 0.48, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.strokeStyle = 'rgba(0,0,0,0.10)'; ctx.lineWidth = 1; ctx.stroke();
        }
      }

      // 侧线：身体两侧各一条纵线
      [0.25, 0.75].forEach(function (v) {
        ctx.beginPath();
        for (var x = 0; x <= W; x += 8) {
          var y = v * H + Math.sin(x * 0.025) * 2.5;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.stroke();
      });

      // 物种斑纹：边缘柔化，避免卡通硬边
      function softBand(x, w, color, alpha) {
        var bg = ctx.createLinearGradient(x - w, 0, x + w, 0);
        bg.addColorStop(0, 'rgba(0,0,0,0)');
        bg.addColorStop(0.28, color);
        bg.addColorStop(0.72, color);
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha; ctx.fillStyle = bg;
        ctx.fillRect(x - w, 0, w * 2, H); ctx.globalAlpha = 1;
      }
      if (pattern === 'stripes') {              // 小丑鱼：白带 + 细黑边
        [0.20, 0.48, 0.78].forEach(function (u) {
          softBand(u * W, 22, 'rgba(255,250,242,0.96)', 1);
          softBand(u * W - 20, 5, 'rgba(6,14,20,0.75)', 1);
          softBand(u * W + 20, 5, 'rgba(6,14,20,0.75)', 1);
        });
      } else if (pattern === 'band') {          // 蝴蝶鱼：眼带 + 细竖纹
        softBand(0.84 * W, 18, 'rgba(12,20,26,0.78)', 1);
        for (var x = 0.1 * W; x < 0.7 * W; x += 34) softBand(x, 7, 'rgba(18,26,32,0.26)', 1);
      } else if (pattern === 'neon') {          // 霓虹灯鱼：侧线荧光带 + 红腹
        ctx.fillStyle = 'rgba(80,250,225,0.88)'; ctx.fillRect(0, H * 0.23, W, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.fillRect(0, H * 0.22, W, 2);
        ctx.fillStyle = 'rgba(240,70,80,0.55)'; ctx.fillRect(0, H * 0.42, W, 20);
      } else if (pattern === 'silver') {        // 银鱼 / 金枪鱼：背部斑纹
        for (var k = 0; k < 26; k++) {
          var px = Math.random() * W, py = Math.random() * H * 0.34;
          ctx.beginPath(); ctx.ellipse(px, py, 4 + Math.random() * 8, 2, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(8,24,36,0.16)'; ctx.fill();
        }
      }

      // 鳃盖线：靠近吻端的弧形暗线
      ctx.beginPath(); ctx.moveTo(0.79 * W, 0.16 * H);
      ctx.quadraticCurveTo(0.745 * W, 0.5 * H, 0.79 * W, 0.84 * H);
      ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2; ctx.stroke();

      var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4; return t;
    });
  }

  // 鳍膜纹理：半透明 + 放射鳍条
  function makeFinTexture(hex) {
    return tex('finmem_' + hex, function () {
      var c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      var ctx = c.getContext('2d');
      var col = new T.Color(colorSafe(hex)).lerp(new T.Color(0xffffff), 0.12);
      var rgb = Math.round(col.r * 255) + ',' + Math.round(col.g * 255) + ',' + Math.round(col.b * 255);
      var g = ctx.createLinearGradient(0, 0, 128, 0);
      g.addColorStop(0, 'rgba(' + rgb + ',0.96)');
      g.addColorStop(1, 'rgba(' + rgb + ',0.58)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.6;
      for (var i = 0; i <= 11; i++) {
        var y = i / 11 * 128;
        ctx.beginPath(); ctx.moveTo(2, 64); ctx.quadraticCurveTo(58, y, 126, y * 0.86 + 9); ctx.stroke();
      }
      var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    });
  }

  // 归一化 ShapeGeometry 的 UV，让鳍膜纹理正确铺满
  function normalizeUV(g) {
    var p = g.attributes.position, uv = g.attributes.uv;
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < p.count; i++) {
      minX = Math.min(minX, p.getX(i)); maxX = Math.max(maxX, p.getX(i));
      minY = Math.min(minY, p.getY(i)); maxY = Math.max(maxY, p.getY(i));
    }
    var sx = (maxX - minX) || 1, sy = (maxY - minY) || 1;
    for (var j = 0; j < p.count; j++) {
      uv.setXY(j, (p.getX(j) - minX) / sx, (p.getY(j) - minY) / sy);
    }
    uv.needsUpdate = true;
    return g;
  }

  function makeCausticTexture() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var ctx = c.getContext('2d');
    for (var i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(150,230,255,' + (0.06 + Math.random() * 0.1) + ')';
      ctx.lineWidth = 2 + Math.random() * 3;
      var y0 = Math.random() * 256;
      for (var x = 0; x <= 256; x += 8) {
        var y = y0 + Math.sin(x * 0.045 + i) * 9 + Math.sin(x * 0.09 + i * 2) * 4;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }

  /* ---------- 共享材质 / 几何体 ---------- */
  function bodyMaterial(hex, pattern, isShark) {
    return mat('body_' + hex + '_' + pattern + '_' + isShark, function () {
      if (isShark) {
        return new T.MeshPhysicalMaterial({ color: hex, roughness: 0.52, metalness: 0.05,
          clearcoat: 0.35, clearcoatRoughness: 0.38,
          emissive: new T.Color(hex).multiplyScalar(0.035) });
      }
      // 降低自发光：真实鱼靠环境光反射，不靠自身发光
      return new T.MeshPhysicalMaterial({ map: makeFishTexture(hex, pattern), color: 0xffffff,
        roughness: 0.44, metalness: 0.02, clearcoat: 0.62, clearcoatRoughness: 0.22,
        emissive: new T.Color(hex).multiplyScalar(0.045) });
    });
  }
  function finMaterial(hex) {
    return mat('fin_' + hex, function () {
      return new T.MeshStandardMaterial({ map: makeFinTexture(hex), color: 0xffffff,
        roughness: 0.66, metalness: 0.0, transparent: true, opacity: 0.86,
        side: T.DoubleSide, depthWrite: false,
        emissive: new T.Color(colorSafe(hex)).multiplyScalar(0.02) });
    });
  }
  function colorSafe(hex) { return typeof hex === 'number' ? hex : 0x88ccdd; }
  var mouthMat = new T.MeshStandardMaterial({ color: 0x2a1216, roughness: 0.9 });

  // 单层眼罩纹理：暗眼窝 + 虹膜细纹 + 瞳孔 + 柔和角膜高光，外缘渐隐融入体色
  // 全部层次画在同一张贴图上，不再用多层同心球往外叠
  function makeEyeTexture() {
    return tex('eyeCap', function () {
      var c = document.createElement('canvas');
      c.width = c.height = 128;
      var ctx = c.getContext('2d');
      var R = 64;
      var rim = ctx.createRadialGradient(R, R, 28, R, R, 62);
      rim.addColorStop(0, 'rgba(6,12,18,0.96)');
      rim.addColorStop(0.70, 'rgba(10,18,26,0.86)');
      rim.addColorStop(1, 'rgba(12,20,28,0)');
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(R, R, 62, 0, Math.PI * 2); ctx.fill();

      var iris = ctx.createRadialGradient(R - 5, R - 6, 4, R, R, 40);
      iris.addColorStop(0, '#e6d7a4');
      iris.addColorStop(0.45, '#b3a575');
      iris.addColorStop(0.82, '#666551');
      iris.addColorStop(1, '#272a25');
      ctx.fillStyle = iris; ctx.beginPath(); ctx.arc(R, R, 37, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
      for (var i = 0; i < 24; i++) {
        var a = i / 24 * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(R + Math.cos(a) * 15, R + Math.sin(a) * 15);
        ctx.lineTo(R + Math.cos(a) * 34, R + Math.sin(a) * 34);
        ctx.stroke();
      }

      var pup = ctx.createRadialGradient(R, R, 2, R, R, 23);
      pup.addColorStop(0, '#010305'); pup.addColorStop(1, '#05090d');
      ctx.fillStyle = pup; ctx.beginPath(); ctx.arc(R, R, 22, 0, Math.PI * 2); ctx.fill();

      var hl = ctx.createRadialGradient(R - 12, R - 14, 1, R - 12, R - 14, 10);
      hl.addColorStop(0, 'rgba(255,255,255,0.82)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(R - 12, R - 14, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(210,232,245,0.28)';
      ctx.beginPath(); ctx.arc(R + 12, R + 11, 4, 0, Math.PI * 2); ctx.fill();

      var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    });
  }
  // FrontSide 是关键：远侧眼罩法线朝外，从另一侧看是背面，直接剔除，不再"透出"
  function eyeCapMaterial() {
    return mat('eyeCap', function () {
      return new T.MeshStandardMaterial({ map: makeEyeTexture(), color: 0xffffff,
        roughness: 0.30, metalness: 0.04, transparent: true,
        side: T.FrontSide, depthWrite: false, alphaTest: 0.015 });
    });
  }

  // 参数化鱼体：背部隆起、腹部略平、吻端收窄、尾柄细；并生成 6 相位行波 morph
  function fishBodyGeometry(kind) {
    return geo('fishBody_' + kind, function () {
      var isShark = kind === 'shark';
      var L = 34, R = 18;
      var profile = isShark
        ? [[0, 0.055], [0.08, 0.12], [0.22, 0.24], [0.42, 0.36], [0.58, 0.40],
           [0.72, 0.35], [0.84, 0.25], [0.93, 0.13], [1, 0.015]]
        : [[0, 0.05], [0.08, 0.13], [0.20, 0.26], [0.36, 0.37], [0.52, 0.42],
           [0.66, 0.38], [0.78, 0.30], [0.88, 0.20], [0.95, 0.11], [1, 0.025]];
      function radius(t) {
        for (var i = 0; i < profile.length - 1; i++) {
          if (t <= profile[i + 1][0]) {
            var f = (t - profile[i][0]) / (profile[i + 1][0] - profile[i][0]);
            f = f * f * (3 - 2 * f);
            return profile[i][1] * (1 - f) + profile[i + 1][1] * f;
          }
        }
        return profile[profile.length - 1][1];
      }
      var pos = [], uv = [], idx = [];
      for (var i = 0; i <= L; i++) {
        var t = i / L, r = radius(t), x = t - 0.5;
        for (var j = 0; j <= R; j++) {
          var v = j / R, th = v * Math.PI * 2;
          var ct = Math.cos(th);
          var vertR = r * (ct > 0 ? 1.14 : 0.86);
          pos.push(x, ct * vertR, Math.sin(th) * r * 0.62);
          uv.push(t, v);
        }
      }
      for (var a = 0; a < L; a++) {
        for (var b = 0; b < R; b++) {
          var p0 = a * (R + 1) + b, p1 = p0 + (R + 1);
          idx.push(p0, p1, p0 + 1, p1, p1 + 1, p0 + 1);
        }
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();

      // 行波：振幅从头部到尾部递增，这是鱼类真正的推进方式
      var morphs = [];
      for (var m = 0; m < 6; m++) {
        var phase = m / 6 * Math.PI * 2, arr = [];
        for (var q = 0; q <= L; q++) {
          var tq = q / L;
          var amp = 0.008 + (isShark ? 0.10 : 0.155) * Math.pow(1 - tq, 1.8);
          var wave = Math.sin(phase - tq * 7.2) * amp;
          for (var k = 0; k <= R; k++) {
            var base = (q * (R + 1) + k) * 3;
            arr.push(pos[base], pos[base + 1], pos[base + 2] + wave);
          }
        }
        morphs.push(new T.Float32BufferAttribute(arr, 3));
      }
      g.morphAttributes.position = morphs;
      return g;
    });
  }

  // 新月形尾鳍：上下叶带弧度、后缘内凹，不像三角旗
  function tailGeo(kind) {
    return geo('tail_' + kind, function () {
      var s = kind === 'shark' ? 1.55 : 1;
      var upper = kind === 'shark' ? 0.62 : 0.46;
      var lower = kind === 'shark' ? 0.28 : 0.34;
      var sh = new T.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(-0.16, 0.18, -0.34, 0.38, -0.52, upper);
      sh.bezierCurveTo(-0.38, 0.20, -0.30, 0.08, -0.26, 0);
      sh.bezierCurveTo(-0.30, -0.08, -0.38, -0.18, -0.50, -lower);
      sh.bezierCurveTo(-0.30, -0.24, -0.14, -0.14, 0, 0);
      var g = normalizeUV(new T.ShapeGeometry(sh, 18));
      var p = g.attributes.position;
      for (var i = 0; i < p.count; i++) p.setZ(i, Math.sin(-p.getX(i) * 2.4) * 0.055);
      g.computeVertexNormals();
      return g;
    });
  }
  // 背鳍：硬骨鱼是沿背脊的长条软鳍；鲨鱼才是标志性的三角背鳍
  function dorsalGeo(kind) {
    return geo('dorsal_' + kind, function () {
      var sh = new T.Shape();
      if (kind === 'shark') {
        sh.moveTo(0.42, 0);
        sh.bezierCurveTo(0.24, 0.22, 0.06, 0.40, -0.10, 0.44);
        sh.bezierCurveTo(-0.26, 0.32, -0.40, 0.12, -0.44, 0.02);
        sh.lineTo(0.42, 0);
      } else {
        sh.moveTo(0.32, 0);
        sh.bezierCurveTo(0.30, 0.12, 0.20, 0.20, 0.08, 0.22);
        sh.bezierCurveTo(-0.06, 0.24, -0.22, 0.18, -0.34, 0.04);
        sh.lineTo(-0.30, 0);
        sh.lineTo(0.32, 0);
      }
      var g = normalizeUV(new T.ShapeGeometry(sh, 16));
      var p = g.attributes.position;
      for (var i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3) * 0.03);
      g.computeVertexNormals(); return g;
    });
  }
  // 臀鳍：短一些的软鳍，贴着腹部后段
  function analGeo() {
    return geo('anal', function () {
      var sh = new T.Shape();
      sh.moveTo(0.06, 0);
      sh.bezierCurveTo(0.04, -0.10, -0.04, -0.16, -0.14, -0.17);
      sh.bezierCurveTo(-0.24, -0.17, -0.31, -0.10, -0.34, -0.01);
      sh.lineTo(-0.30, 0);
      sh.lineTo(0.06, 0);
      return normalizeUV(new T.ShapeGeometry(sh, 14));
    });
  }
  // 胸鳍：圆润叶形，后缘收成圆弧
  function pectoralGeo(kind) {
    return geo('pectoral_' + kind, function () {
      var s = kind === 'shark' ? 1.55 : 1;
      var sh = new T.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(-0.08 * s, 0.16 * s, -0.24 * s, 0.22 * s, -0.38 * s, 0.16 * s);
      sh.bezierCurveTo(-0.48 * s, 0.10 * s, -0.46 * s, -0.02 * s, -0.34 * s, -0.10 * s);
      sh.bezierCurveTo(-0.20 * s, -0.16 * s, -0.06 * s, -0.10 * s, 0, 0);
      var g = normalizeUV(new T.ShapeGeometry(sh, 16));
      var p = g.attributes.position;
      for (var i = 0; i < p.count; i++) p.setZ(i, Math.sin(-p.getX(i) * 4) * 0.045);
      g.computeVertexNormals(); return g;
    });
  }
  // 极浅的球冠贴片：嵌入头部表面，只露一点点弧面
  function eyeCapGeo() {
    return geo('eyeCap', function () {
      var r = 0.045;
      var g = new T.CircleGeometry(r, 20);
      var p = g.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var d = Math.sqrt(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)) / r;
        p.setZ(i, (1 - d * d) * 0.009);
      }
      g.computeVertexNormals();
      return g;
    });
  }
  function mouthGeo() { return geo('mouth', function () { return new T.SphereGeometry(0.052, 12, 8); }); }
  function gillGeo() { return geo('gill', function () { return new T.TorusGeometry(0.14, 0.012, 5, 14, Math.PI * 0.72); }); }

  /* ---------- 生物生成（共享资源 + 写实结构） ---------- */
  // 单层嵌入式眼罩：一个 mesh、一张纹理、只朝外可见
  function addEye(group, side, x, y, z, scale) {
    var eye = new T.Mesh(eyeCapGeo(), eyeCapMaterial());
    eye.position.set(x, y, z);
    eye.scale.setScalar(scale || 1);
    if (side < 0) eye.rotation.y = Math.PI;   // 法线翻向 -z，背面被剔除
    group.add(eye);
  }

  function createFish(spec, bounds) {
    var size = (spec.size || 0.8) * 1.12;
    var group = new T.Group();
    var kind = spec.kind || 'fish';
    var color = spec.color;

    if (kind === 'jelly') return createJelly(color, size);
    if (kind === 'star') return createStar(color, size);
    if (kind === 'penguin') return createPenguin(size);

    var isShark = kind === 'shark';
    var isRay = kind === 'ray';
    var pattern = spec.pattern || (isShark || isRay ? 'plain' : 'silver');
    var bodyMat = bodyMaterial(color, pattern, isShark || isRay);
    var finMat = finMaterial(color);
    var body = new T.Mesh(fishBodyGeometry(isShark || isRay ? 'shark' : 'fish'), bodyMat);

    if (isRay) {
      body.scale.set(1.75, 0.13, 1.30);
    } else if (isShark) {
      body.scale.set(2.55, 0.58, 0.75);
    } else {
      body.scale.set(1.95, 0.72, 0.72);
    }
    group.add(body);

    // 尾鳍：尾柄在躯干末端，摆动幅度小于旧版（身体行波承担主要推进）
    var rear = isShark ? -0.48 : -0.48;
    var tailPivot = new T.Group();
    tailPivot.position.x = rear;
    var tail = new T.Mesh(tailGeo(isShark || isRay ? 'shark' : 'fish'), finMat);
    tail.scale.y = isShark ? 0.85 : 0.72;
    tail.position.x = -0.02;
    tailPivot.add(tail); group.add(tailPivot);

    var pectorals = [];
    if (!isRay) {
      var dorsal = new T.Mesh(dorsalGeo(isShark ? 'shark' : 'fish'), finMat);
      dorsal.position.set(isShark ? -0.04 : 0.0, isShark ? 0.28 : 0.30, 0);
      dorsal.scale.set(isShark ? 1.15 : 1, isShark ? 1.10 : 0.95, 1);
      group.add(dorsal);
      var anal = new T.Mesh(analGeo(), finMat);
      anal.position.set(isShark ? -0.06 : -0.04, -0.31, 0); group.add(anal);

      // 鲨鱼的第二背鳍与 5 条鳃缝
      if (isShark) {
        var dorsal2 = new T.Mesh(dorsalGeo('shark'), finMat);
        dorsal2.scale.set(0.42, 0.30, 1); dorsal2.position.set(-0.30, 0.22, 0);
        group.add(dorsal2);
        var gillMat = mat('gillLine', function () {
          return new T.MeshBasicMaterial({ color: 0x17232b, transparent: true, opacity: 0.6, side: T.DoubleSide });
        });
        [-1, 1].forEach(function (side) {
          for (var gi = 0; gi < 5; gi++) {
            var gill = new T.Mesh(gillGeo(), gillMat);
            gill.position.set(0.20 - gi * 0.045, 0, side * 0.195);
            gill.rotation.y = Math.PI / 2; gill.scale.setScalar(0.55);
            group.add(gill);
          }
        });
      }
    }

    // 胸鳍：水平展开，带弧度，可轻微划水
    [-1, 1].forEach(function (side) {
      var fin = new T.Mesh(pectoralGeo(isShark ? 'shark' : 'fish'), finMat);
      // 硬骨鱼胸鳍贴在体侧竖直展开；鲨鱼/鳐鱼才是水平"翅膀"
      if (isShark || isRay) fin.rotation.x = Math.PI / 2;
      fin.rotation.y = side * (isShark ? 0.18 : 0.12);
      fin.position.set(isShark ? 0.14 : 0.08, -0.07, side * (isShark ? 0.19 : 0.165));
      group.add(fin); pectorals.push(fin);
    });

    // 眼睛：按头部实际横截面定位，贴着体表而不是悬在体外
    // 旧版 x=0.33 / z=0.17 已超出头部收窄后的轮廓，是"突兀"和"看到后眼"的根因
    var headX = isShark ? 0.29 : (isRay ? 0.27 : 0.26);
    var headZ = isShark ? 0.14 : (isRay ? 0.22 : 0.145);
    [-1, 1].forEach(function (side) {
      addEye(group, side, headX, isShark || isRay ? 0.045 : 0.10, side * headZ,
        isShark ? 0.78 : 1);
    });
    var mouth = new T.Mesh(mouthGeo(), mouthMat);
    mouth.position.set(isShark ? 0.44 : 0.46, -0.062, 0);
    mouth.scale.set(isShark ? 1.3 : 0.85, 0.2, 0.5);
    group.add(mouth);

    group.scale.setScalar(size);
    var morph = body.morphTargetInfluences;
    if (!morph || morph.length !== 6) {
      body.updateMorphTargets(); morph = body.morphTargetInfluences;
    }
    group.userData = {
      kind: kind, phase: Math.random() * 6.28, speed: spec.speed || 0.6,
      radiusX: Math.max(0.6, bounds.rx * (0.45 + Math.random() * 0.5)),
      radiusZ: Math.max(0.4, bounds.rz * (0.4 + Math.random() * 0.5)),
      yBase: bounds.yMin + Math.random() * (bounds.yMax - bounds.yMin),
      tailPivot: tailPivot, body: body, morph: morph, pectorals: pectorals,
      swimRate: isShark ? 2.4 : (isRay ? 2.0 : 4.6)
    };
    return group;
  }

  function createJelly(color, size) {
    var group = new T.Group();
    var bellMat = mat('jellyBell_' + color, function () {
      return new T.MeshPhysicalMaterial({ color: color, emissive: color, emissiveIntensity: 0.4,
        transparent: true, opacity: 0.62, roughness: 0.12, side: T.DoubleSide, depthWrite: false });
    });
    var bell = new T.Mesh(geo('jellyBell', function () {
      return new T.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    }), bellMat);
    group.add(bell);

    var inner = new T.Mesh(geo('jellyInner', function () {
      return new T.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
    }), mat('jellyInner_' + color, function () {
      return new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.45, depthWrite: false });
    }));
    inner.position.y = -0.04; group.add(inner);

    var tentacleGroup = new T.Group();
    var tentMat = mat('tentacle_' + color, function () {
      return new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.55, depthWrite: false });
    });
    var tentGeo = geo('tentacleTube', function () {
      var pts = [];
      for (var j = 0; j <= 6; j++) {
        var f = j / 6;
        pts.push(new T.Vector3(Math.sin(f * 6) * 0.07, -f * 1.5, Math.cos(f * 5) * 0.05));
      }
      return new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, 0.012, 4, false);
    });
    for (var i = 0; i < 7; i++) {
      var t = new T.Mesh(tentGeo, tentMat);
      t.rotation.y = (i / 7) * Math.PI * 2;
      t.position.set(Math.cos(t.rotation.y) * 0.34, -0.02, Math.sin(t.rotation.y) * 0.34);
      tentacleGroup.add(t);
    }
    group.add(tentacleGroup);
    group.scale.setScalar(size);
    group.userData = { kind: 'jelly', phase: Math.random() * 6.28, bell: bell,
      tentacles: tentacleGroup, yBase: 0 };
    return group;
  }

  function createStar(color, size) {
    var shape = new T.Shape();
    for (var s = 0; s < 10; s++) {
      var ang = (s / 10) * Math.PI * 2 - Math.PI / 2;
      var r = (s % 2 === 0) ? 0.52 : 0.22;
      var px = Math.cos(ang) * r, py = Math.sin(ang) * r;
      if (s === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
    }
    shape.closePath();
    var g = geo('starShape', function () {
      return new T.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03,
        bevelThickness: 0.02, bevelSegments: 2 });
    });
    g.rotateX(-Math.PI / 2);
    var mesh = new T.Mesh(g, mat('star_' + color, function () {
      return new T.MeshStandardMaterial({ color: color, roughness: 0.85,
        emissive: new T.Color(colorSafe(color)).multiplyScalar(0.08) });
    }));
    var group = new T.Group(); group.add(mesh); group.scale.setScalar(size);
    group.userData = { kind: 'star', phase: Math.random() * 6.28, yBase: 0 };
    return group;
  }

  function createPenguin(size) {
    var group = new T.Group();
    var black = mat('pgBlack', function () { return new T.MeshStandardMaterial({ color: 0x202e3d, roughness: 0.8 }); });
    var white = mat('pgWhite', function () { return new T.MeshStandardMaterial({ color: 0xf2f7fa, roughness: 0.85 }); });
    var sphere = geo('pgSphere', function () { return new T.SphereGeometry(0.5, 14, 10); });
    var body = new T.Mesh(sphere, black); body.scale.set(0.8, 1.15, 0.65); group.add(body);
    var belly = new T.Mesh(sphere, white); belly.scale.set(0.6, 0.95, 0.5); belly.position.set(0.2, -0.05, 0); group.add(belly);
    var head = new T.Mesh(sphere, black); head.scale.setScalar(0.6); head.position.y = 0.62; group.add(head);
    var face = new T.Mesh(sphere, white); face.scale.setScalar(0.42); face.position.set(0.15, 0.6, 0); group.add(face);
    var beak = new T.Mesh(geo('pgBeak', function () { return new T.ConeGeometry(0.1, 0.35, 8); }),
      mat('pgBeakMat', function () { return new T.MeshStandardMaterial({ color: 0xffa93b }); }));
    beak.rotation.z = -Math.PI / 2; beak.position.set(0.45, 0.6, 0); group.add(beak);
    group.scale.setScalar(size);
    group.userData = { kind: 'penguin', phase: Math.random() * 6.28, yBase: 0 };
    return group;
  }

  function addCoral(parent, x, y, z, color, scale) {
    var m = mat('coral_' + color, function () {
      return new T.MeshStandardMaterial({ color: color, roughness: 0.78,
        emissive: new T.Color(colorSafe(color)).multiplyScalar(0.18) });
    });
    var g = new T.Group();
    var cyl = geo('coralCyl', function () { return new T.CylinderGeometry(0.07, 0.12, 1, 7); });
    var tip = geo('coralTip', function () { return new T.SphereGeometry(0.075, 8, 6); });
    var trunk = new T.Mesh(cyl, m); trunk.scale.y = 0.9 * scale;
    trunk.position.y = 0.45 * scale; g.add(trunk);
    for (var i = 0; i < 4; i++) {
      var a = (i / 4) * Math.PI * 2 + Math.random() * 0.4;
      var br = new T.Mesh(cyl, m);
      br.scale.set(0.7, (0.5 + Math.random() * 0.3) * scale, 0.7);
      br.position.set(Math.cos(a) * 0.18 * scale, (0.75 + Math.random() * 0.2) * scale, Math.sin(a) * 0.18 * scale);
      br.rotation.z = Math.cos(a) * 0.65; br.rotation.x = -Math.sin(a) * 0.65;
      g.add(br);
      var tp = new T.Mesh(tip, m);
      tp.scale.setScalar(scale);
      tp.position.set(br.position.x * 1.7, br.position.y + 0.22 * scale, br.position.z * 1.7);
      g.add(tp);
    }
    g.position.set(x, y, z); parent.add(g);
  }

  function addSeaweed(parent, x, y, z, color, height) {
    var mesh = new T.Mesh(
      geo('seaweed', function () { return new T.PlaneGeometry(0.2, 1, 1, 5); }),
      mat('seaweed_' + color, function () {
        return new T.MeshStandardMaterial({ color: color, side: T.DoubleSide, transparent: true,
          opacity: 0.9, roughness: 0.9, emissive: new T.Color(colorSafe(color)).multiplyScalar(0.1) });
      })
    );
    mesh.scale.y = height;
    mesh.position.set(x, y + height / 2, z);
    mesh.userData = { phase: Math.random() * 6.28 };
    parent.add(mesh); seaweeds.push(mesh);
  }

  function addBubbles(parent, bounds, count) {
    var g = geo('bubble', function () { return new T.SphereGeometry(0.055, 8, 6); });
    var m = mat('bubbleMat', function () {
      return new T.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.42, depthWrite: false });
    });
    for (var i = 0; i < count; i++) {
      var b = new T.Mesh(g, m);
      var bx = bounds.cx + (Math.random() - 0.5) * bounds.rx * 1.6;
      var bz = bounds.cz + (Math.random() - 0.5) * bounds.rz * 1.6;
      b.position.set(bx, bounds.yMin + Math.random() * (bounds.yMax - bounds.yMin), bz);
      b.scale.setScalar(0.6 + Math.random() * 1.2);
      b.userData = { baseX: bx, baseZ: bz, speed: 0.35 + Math.random() * 0.7,
        phase: Math.random() * 6.28, bottom: bounds.yMin, top: bounds.yMax };
      parent.add(b); bubbles.push(b);
    }
  }

  /* ---------- 展厅与展缸 ---------- */
  function buildHall() {
    var floor = new T.Mesh(new T.PlaneGeometry(60, 40),
      mat('floor', function () { return new T.MeshStandardMaterial({ color: 0x18384a, roughness: 0.42, metalness: 0.22 }); }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);

    var grid = new T.GridHelper(60, 30, 0x1b5a76, 0x10384a);
    grid.position.y = 0.015; grid.material.transparent = true; grid.material.opacity = 0.38; scene.add(grid);

    var wallMat = mat('wall', function () { return new T.MeshStandardMaterial({ color: 0x123045, roughness: 0.85, metalness: 0.1 }); });
    [[60, 12, 0.4, 0, 6, -20.2], [60, 12, 0.4, 0, 6, 20.2],
     [0.4, 12, 40, -30.2, 6, 0], [0.4, 12, 40, 30.2, 6, 0]].forEach(function (w) {
      var m = new T.Mesh(new T.BoxGeometry(w[0], w[1], w[2]), wallMat);
      m.position.set(w[3], w[4], w[5]); scene.add(m);
    });

    // 单面材质：从下方可见，从上方被背面剔除，避免相机升高时挡住全场
    var ceil = new T.Mesh(new T.PlaneGeometry(60, 40),
      mat('ceil', function () { return new T.MeshStandardMaterial({ color: 0x0c2333, roughness: 0.9 }); }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = 12; scene.add(ceil);

    var stripMat = mat('wallStrip', function () { return new T.MeshBasicMaterial({ color: 0x3bb8e8, transparent: true, opacity: 0.35 }); });
    for (var x = -26; x <= 26; x += 6.5) {
      var s1 = new T.Mesh(new T.BoxGeometry(0.06, 8, 0.06), stripMat);
      s1.position.set(x, 5, -19.95); scene.add(s1);
      var s2 = s1.clone(); s2.position.z = 19.95; scene.add(s2);
    }
    var lampMat = mat('lamp', function () { return new T.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.55 }); });
    var lampGeo = geo('lampGeo', function () { return new T.BoxGeometry(0.18, 0.06, 34); });
    [-20, -10, 0, 10, 20].forEach(function (lx) {
      var lamp = new T.Mesh(lampGeo, lampMat.clone());
      lamp.position.set(lx, 11.65, 0); scene.add(lamp); lightStrips.push(lamp);
    });

    var frameMat = mat('arch', function () { return new T.MeshStandardMaterial({ color: 0x14394f, roughness: 0.5, metalness: 0.4 }); });
    var pillarGeo = geo('pillar', function () { return new T.BoxGeometry(0.6, 6, 0.6); });
    [-6, 6].forEach(function (px) {
      var p = new T.Mesh(pillarGeo, frameMat); p.position.set(px, 3, 18.5); scene.add(p);
    });
    var beam = new T.Mesh(geo('beam', function () { return new T.BoxGeometry(12.6, 0.7, 0.6); }), frameMat);
    beam.position.set(0, 6.1, 18.5); scene.add(beam);
    var sign = new T.Mesh(new T.PlaneGeometry(7.2, 2.25),
      new T.MeshBasicMaterial({ map: makeTextTexture('深蓝之境', 'DEEP BLUE REALM · AI AQUARIUM', '#4dd8ff'), transparent: true }));
    sign.position.set(0, 6.1, 18.15); scene.add(sign);

    state.amb = new T.AmbientLight(0x6bb8dc, 0.6); scene.add(state.amb);
    state.hemi = new T.HemisphereLight(0xbfeaff, 0x0a2030, 0.95); scene.add(state.hemi);
    state.dir = new T.DirectionalLight(0xe0f4ff, 1.4);
    state.dir.position.set(10, 18, 12); scene.add(state.dir);

    var pts = [];
    for (var i = 0; i < 320; i++) {
      pts.push((Math.random() - 0.5) * 56, Math.random() * 10 + 0.5, (Math.random() - 0.5) * 38);
    }
    var pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    plankton = new T.Points(pg, mat('planktonMat', function () {
      return new T.PointsMaterial({ color: 0xa8e6ff, size: 0.055, transparent: true, opacity: 0.5, depthWrite: false });
    }));
    scene.add(plankton);
  }

  function buildTank(ex) {
    var group = new T.Group();
    group.position.set(ex.position[0], ex.position[1], ex.position[2]);
    scene.add(group);

    var w = ex.size[0], h = ex.size[1], d = ex.size[2];
    var isCyl = ex.type === 'cylinder';
    var r = w / 2;

    // 用轻量透明材质替代 transmission，省掉一遍离屏渲染
    var glassMat = mat('glass', function () {
      return new T.MeshPhongMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.16,
        shininess: 90, specular: 0xffffff, side: T.DoubleSide, depthWrite: false });
    });
    var waterMat = mat('water_' + ex.color, function () {
      return new T.MeshBasicMaterial({ color: ex.color, transparent: true, opacity: 0.09,
        side: T.DoubleSide, depthWrite: false });
    });
    var frameMat = new T.LineBasicMaterial({ color: 0x79d9ff, transparent: true, opacity: 0.55 });

    var glass, water, frame;
    if (isCyl) {
      glass = new T.Mesh(geo('cylGlass_' + r + '_' + h, function () { return new T.CylinderGeometry(r, r, h, 28, 1, true); }), glassMat);
      water = new T.Mesh(geo('cylWater_' + r + '_' + h, function () { return new T.CylinderGeometry(r - 0.1, r - 0.1, h - 0.15, 28, 1, true); }), waterMat);
      frame = new T.Group();
      [h / 2, -h / 2].forEach(function (yy) {
        var ring = new T.Mesh(geo('ring_' + r, function () { return new T.TorusGeometry(r, 0.045, 6, 32); }),
          mat('ringMat', function () { return new T.MeshStandardMaterial({ color: 0x5fc8ee, emissive: 0x1b6b8d, metalness: 0.6, roughness: 0.3 }); }));
        ring.rotation.x = Math.PI / 2; ring.position.y = yy; frame.add(ring);
      });
    } else {
      var boxGeo = geo('box_' + w + '_' + h + '_' + d, function () { return new T.BoxGeometry(w, h, d); });
      glass = new T.Mesh(boxGeo, glassMat);
      water = new T.Mesh(geo('waterBox_' + w + '_' + h + '_' + d, function () {
        return new T.BoxGeometry(w - 0.14, h - 0.14, d - 0.14);
      }), waterMat);
      frame = new T.LineSegments(geo('boxEdges_' + w + '_' + h + '_' + d, function () {
        return new T.EdgesGeometry(boxGeo);
      }), frameMat);
    }
    group.add(glass); group.add(water); group.add(frame);
    glass.userData.exhibitId = ex.id; interactables.push(glass);

    var sandGeo = isCyl
      ? geo('sandCyl_' + r, function () { return new T.CircleGeometry(r - 0.12, 28); })
      : geo('sandBox_' + w + '_' + d, function () { return new T.PlaneGeometry(w - 0.2, d - 0.2); });
    var sand = new T.Mesh(sandGeo, mat('sand', function () { return new T.MeshStandardMaterial({ color: 0x2b4a52, roughness: 1 }); }));
    sand.rotation.x = -Math.PI / 2; sand.position.y = -h / 2 + 0.12; group.add(sand);

    var caustic = makeCausticTexture(); causticTextures.push(caustic);
    var surfaceGeo = isCyl
      ? geo('surfCyl_' + r, function () { return new T.CircleGeometry(r - 0.15, 28); })
      : geo('surfBox_' + w + '_' + d, function () { return new T.PlaneGeometry(w - 0.25, d - 0.25); });
    var surface = new T.Mesh(surfaceGeo, new T.MeshBasicMaterial({ map: caustic, transparent: true,
      opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    surface.rotation.x = -Math.PI / 2; surface.position.y = h / 2 - 0.12; group.add(surface);

    var baseW = isCyl ? r * 1.5 : w * 0.82;
    var baseD = isCyl ? r * 1.5 : d * 0.8;
    var base = new T.Mesh(geo('base_' + baseW + '_' + baseD, function () { return new T.BoxGeometry(baseW, 0.7, baseD); }),
      mat('baseMat', function () { return new T.MeshStandardMaterial({ color: 0x102d40, roughness: 0.65, metalness: 0.3 }); }));
    base.position.y = -h / 2 - 0.38; group.add(base);
    var plaque = new T.Mesh(new T.PlaneGeometry(2.6, 0.81),
      new T.MeshBasicMaterial({ map: makeTextTexture(ex.name, ex.en, '#79d9ff'), transparent: true }));
    plaque.position.set(0, -h / 2 - 0.38, baseD / 2 + 0.02); group.add(plaque);
    plaque.userData.exhibitId = ex.id; interactables.push(plaque);

    var label = new T.Sprite(new T.SpriteMaterial({
      map: makeTextTexture('✦ ' + ex.name, '点击了解详情', '#8ae9ff'), transparent: true, depthTest: false
    }));
    label.scale.set(3.6, 1.125, 1); label.position.set(0, h / 2 + 1.1, 0); group.add(label);

    var light = new T.PointLight(ex.color, 2.6, 20, 2);
    light.position.set(0, h * 0.1, 0); group.add(light); tankLights.push(light);

    if (ex.id === 'jelly' || ex.id === 'shark') {
      var rayGeo = geo('rayCone_' + (isCyl ? 1 : 2), function () {
        return new T.ConeGeometry(isCyl ? 1.1 : 1.8, 9, 14, 1, true);
      });
      for (var ri = 0; ri < 3; ri++) {
        var ray = new T.Mesh(rayGeo, new T.MeshBasicMaterial({ color: 0xbfefff, transparent: true,
          opacity: 0.045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
        ray.position.set((ri - 1) * (isCyl ? 1.2 : 3.5), 3.5, 0);
        ray.rotation.z = (ri - 1) * 0.16;
        group.add(ray); rays.push(ray);
      }
    }

    var bounds = {
      cx: 0, cz: 0,
      rx: Math.max(0.8, (isCyl ? r : w / 2) - 0.9),
      rz: Math.max(0.6, (isCyl ? r : d / 2) - 0.6),
      yMin: -h / 2 + 0.45, yMax: h / 2 - 0.45
    };
    var rockGeo = geo('rock', function () { return new T.DodecahedronGeometry(0.5, 0); });
    var rockMat = mat('rockMat', function () { return new T.MeshStandardMaterial({ color: 0x27424c, roughness: 1 }); });
    for (var k = 0; k < 4; k++) {
      var rock = new T.Mesh(rockGeo, rockMat);
      rock.position.set((Math.random() - 0.5) * bounds.rx * 1.7, bounds.yMin + 0.15,
        (Math.random() - 0.5) * bounds.rz * 1.7);
      rock.scale.set(0.7 + Math.random() * 0.5, 0.4 + Math.random() * 0.4, 0.7 + Math.random() * 0.5);
      rock.rotation.set(Math.random(), Math.random(), Math.random()); group.add(rock);
    }
    for (var ci = 0; ci < 4; ci++) {
      addCoral(group, (Math.random() - 0.5) * bounds.rx * 1.5, bounds.yMin + 0.15,
        (Math.random() - 0.5) * bounds.rz * 1.5, ex.coralColors[ci % ex.coralColors.length],
        0.7 + Math.random() * 0.5);
    }
    if (ex.id !== 'polar' && ex.id !== 'shark') {
      for (var si = 0; si < 5; si++) {
        addSeaweed(group, (Math.random() - 0.5) * bounds.rx * 1.8, bounds.yMin + 0.1,
          (Math.random() - 0.5) * bounds.rz * 1.8, 0x3f9d72, 0.9 + Math.random() * 1.1);
      }
    }
    addBubbles(group, bounds, ex.id === 'jelly' ? 7 : 11);

    (ex.species || []).forEach(function (spec) {
      for (var i = 0; i < spec.count; i++) {
        var fish = createFish(spec, bounds);
        group.add(fish); fishes.push(fish);
      }
    });

    tanks.push({ id: ex.id, group: group, glass: glass, frame: frame, light: light, ex: ex });
  }

  /* ---------- 镜头与交互 ---------- */
  var state = {
    mode: 'orbit',
    orbit: { target: new T.Vector3(0, 2.8, -3), radius: 20, theta: 0.12, phi: 1.4 },
    walk: { pos: new T.Vector3(0, 1.7, 16), yaw: 0, pitch: -0.04 },
    keys: {}, dragging: false, pointerMoved: false, lastX: 0, lastY: 0,
    tween: null, lookTarget: new T.Vector3(0, 2.8, -3),
    autoTour: false, tourIndex: 0, tourT: 0, night: false, selected: null, elapsed: 0
  };

  var TOUR_POINTS = [{ pos: [0, 2.6, 17], target: [0, 2.8, -4], hold: 1.0 }];

  function changeMode(mode) {
    if (state.mode === mode) return;
    var dir = new T.Vector3(); camera.getWorldDirection(dir);
    if (mode === 'walk') {
      var p = camera.position.clone(); p.y = 1.7;
      state.walk.pos.copy(p);
      state.walk.yaw = Math.atan2(-dir.x, -dir.z);
      state.walk.pitch = Math.max(-0.8, Math.min(0.8, Math.asin(Math.max(-1, Math.min(1, dir.y)))));
    } else {
      var target = camera.position.clone().add(dir.multiplyScalar(12));
      var off = camera.position.clone().sub(target);
      var radius = Math.max(8, Math.min(40, off.length()));
      state.orbit.target.copy(target); state.orbit.radius = radius;
      state.orbit.phi = Math.acos(Math.max(-1, Math.min(1, off.y / radius)));
      state.orbit.theta = Math.atan2(off.x, off.z);
    }
    state.mode = mode; state.tween = null;
    callbackMode(mode);
  }
  function setCameraMode(mode) { changeMode(mode); }

  function focusExhibit(id) {
    var ex = null;
    for (var i = 0; i < DATA.exhibits.length; i++) if (DATA.exhibits[i].id === id) ex = DATA.exhibits[i];
    if (!ex) return;
    state.autoTour = false;
    var toPos = new T.Vector3(ex.camera[0], ex.camera[1], ex.camera[2]);
    var toTarget = new T.Vector3(ex.target[0], ex.target[1], ex.target[2]);
    state.tween = { fromPos: camera.position.clone(), toPos: toPos,
      fromTarget: state.lookTarget.clone(), toTarget: toTarget, t: 0, duration: 1.1 };
    var off = toPos.clone().sub(toTarget);
    var radius = off.length();
    state.orbit.target.copy(toTarget); state.orbit.radius = radius;
    state.orbit.phi = Math.acos(Math.max(-1, Math.min(1, off.y / radius)));
    state.orbit.theta = Math.atan2(off.x, off.z);
    var dir = toTarget.clone().sub(toPos).normalize();
    state.walk.pos.copy(toPos); state.walk.pos.y = 1.7;
    state.walk.yaw = Math.atan2(-dir.x, -dir.z);
    state.walk.pitch = Math.max(-0.8, Math.min(0.8, Math.asin(dir.y)));
    setSelected(id);
  }

  function setSelected(id) {
    state.selected = id;
    tanks.forEach(function (t) {
      var active = t.id === id;
      if (t.frame.material) {
        t.frame.material.color.setHex(active ? 0xffffff : 0x79d9ff);
        t.frame.material.opacity = active ? 0.95 : 0.55;
      }
      t.light.intensity = state.night ? (active ? 4.6 : 3.8) : (active ? 3.4 : 2.6);
    });
  }

  function setNight(on) {
    state.night = on;
    state.amb.intensity = on ? 0.25 : 0.6;
    state.hemi.intensity = on ? 0.38 : 0.95;
    state.dir.intensity = on ? 0.35 : 1.4;
    renderer.toneMappingExposure = on ? 1.25 : 1.38;
    scene.background.setHex(on ? 0x040d18 : 0x0a1c2b);
    scene.fog.density = on ? 0.016 : 0.012;
    lightStrips.forEach(function (l) { l.material.opacity = on ? 0.9 : 0.55; });
    rays.forEach(function (r) { r.material.opacity = on ? 0.085 : 0.045; });
    tankLights.forEach(function (l) { l.intensity = on ? 3.8 : 2.6; });
    if (state.selected) setSelected(state.selected);
  }

  function setAutoTour(on) {
    state.autoTour = on; state.tourIndex = 0; state.tourT = 0;
    if (on) {
      state.tween = null;
      TOUR_POINTS = [{ pos: [0, 2.6, 17], target: [0, 2.8, -4], hold: 1.0 }];
      DATA.exhibits.forEach(function (ex) { TOUR_POINTS.push({ pos: ex.camera, target: ex.target, hold: 1.6 }); });
    }
  }
  function cancelTour() { if (state.autoTour) { state.autoTour = false; state.tourT = 0; } }

  function raycastFromEvent(e) {
    var rect = renderer.domElement.getBoundingClientRect();
    var mouse = new T.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    var ray = new T.Raycaster(); ray.setFromCamera(mouse, camera);
    var hits = ray.intersectObjects(interactables, false);
    return hits.length ? hits[0].object.userData.exhibitId : null;
  }

  var MOVE_KEYS = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1,
    ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };

  function bindEvents() {
    var el = renderer.domElement;
    el.addEventListener('pointerdown', function (e) {
      state.dragging = true; state.pointerMoved = false;
      state.lastX = e.clientX; state.lastY = e.clientY;
      cancelTour();
      if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', function (e) {
      if (state.dragging) {
        var dx = e.clientX - state.lastX, dy = e.clientY - state.lastY;
        if (Math.abs(dx) + Math.abs(dy) > 2) state.pointerMoved = true;
        state.lastX = e.clientX; state.lastY = e.clientY;
        if (state.mode === 'orbit') {
          state.orbit.theta -= dx * 0.005;
          state.orbit.phi = Math.max(0.35, Math.min(1.55, state.orbit.phi - dy * 0.005));
        } else {
          state.walk.yaw -= dx * 0.0032;
          state.walk.pitch = Math.max(-0.8, Math.min(0.8, state.walk.pitch - dy * 0.0032));
        }
        state.tween = null;
      } else {
        el.style.cursor = raycastFromEvent(e) ? 'pointer' : 'grab';
      }
    });
    el.addEventListener('pointerup', function (e) {
      state.dragging = false;
      if (!state.pointerMoved) {
        var id = raycastFromEvent(e); if (id) callbackSelect(id);
      }
    });
    el.addEventListener('pointerleave', function () { state.dragging = false; });
    el.addEventListener('wheel', function (e) {
      e.preventDefault(); cancelTour();
      if (state.mode === 'orbit') {
        state.orbit.radius = Math.max(7, Math.min(46, state.orbit.radius + e.deltaY * 0.022));
      } else {
        var dir = new T.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
        state.walk.pos.addScaledVector(dir, -e.deltaY * 0.012);
      }
      state.tween = null;
    }, { passive: false });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    window.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (MOVE_KEYS[e.code]) {
        // 直接按 WASD 即进入漫游视角，不再要求先点按钮
        if (state.mode === 'orbit') changeMode('walk');
        cancelTour();
        state.keys[e.code] = true;
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', function (e) { state.keys[e.code] = false; });
    window.addEventListener('resize', resize);
  }

  function smooth(t) { return t * t * (3 - 2 * t); }

  function updateCamera(dt) {
    if (state.tween) {
      var tw = state.tween;
      tw.t += dt / tw.duration;
      var k = smooth(Math.min(1, tw.t));
      camera.position.lerpVectors(tw.fromPos, tw.toPos, k);
      state.lookTarget.lerpVectors(tw.fromTarget, tw.toTarget, k);
      camera.lookAt(state.lookTarget);
      if (tw.t >= 1) state.tween = null;
      return;
    }
    if (state.autoTour) {
      state.tourT += dt;
      var pt = TOUR_POINTS[state.tourIndex];
      var k2 = smooth(Math.max(0, Math.min(1, state.tourT / 2.8)));
      var next = TOUR_POINTS[(state.tourIndex + 1) % TOUR_POINTS.length];
      var p = new T.Vector3().lerpVectors(new T.Vector3().fromArray(pt.pos), new T.Vector3().fromArray(next.pos), k2);
      var look = new T.Vector3().lerpVectors(new T.Vector3().fromArray(pt.target), new T.Vector3().fromArray(next.target), k2);
      camera.position.copy(p); state.lookTarget.copy(look); camera.lookAt(look);
      if (state.tourT > 2.8 + (pt.hold || 1)) {
        state.tourT = 0; state.tourIndex++;
        if (state.tourIndex >= TOUR_POINTS.length - 1) state.tourIndex = 0;
        setSelected(DATA.exhibits[state.tourIndex % DATA.exhibits.length].id);
      }
      return;
    }
    if (state.mode === 'orbit') {
      var o = state.orbit;
      var sp = Math.sin(o.phi), cp = Math.cos(o.phi);
      camera.position.set(o.target.x + o.radius * sp * Math.sin(o.theta),
        o.target.y + o.radius * cp, o.target.z + o.radius * sp * Math.cos(o.theta));
      state.lookTarget.copy(o.target); camera.lookAt(state.lookTarget);
    } else {
      var w = state.walk;
      var forward = new T.Vector3(-Math.sin(w.yaw), 0, -Math.cos(w.yaw));
      var right = new T.Vector3(Math.cos(w.yaw), 0, -Math.sin(w.yaw));
      var speed = 7 * dt;
      if (state.keys.KeyW || state.keys.ArrowUp) w.pos.addScaledVector(forward, speed);
      if (state.keys.KeyS || state.keys.ArrowDown) w.pos.addScaledVector(forward, -speed);
      if (state.keys.KeyD || state.keys.ArrowRight) w.pos.addScaledVector(right, speed);
      if (state.keys.KeyA || state.keys.ArrowLeft) w.pos.addScaledVector(right, -speed);
      w.pos.x = Math.max(-27, Math.min(27, w.pos.x));
      w.pos.z = Math.max(-17, Math.min(17, w.pos.z));
      w.pos.y = 1.7;
      camera.position.copy(w.pos);
      camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ');
      var d = new T.Vector3(); camera.getWorldDirection(d);
      state.lookTarget.copy(camera.position).add(d.multiplyScalar(10));
    }
  }

  function animateCreatures(dt, t) {
    for (var i = 0; i < fishes.length; i++) {
      var f = fishes[i], u = f.userData;
      if (u.kind === 'jelly') {
        f.position.y = u.yBase + Math.sin(t * 1.3 + u.phase) * 0.4;
        f.rotation.y = t * 0.15 + u.phase;
        u.bell.scale.y = 1 + Math.sin(t * 2.2 + u.phase) * 0.13;
        u.tentacles.rotation.y = Math.sin(t * 0.9 + u.phase) * 0.18;
        continue;
      }
      if (u.kind === 'star') {
        f.rotation.y = t * 0.06 + u.phase;
        f.position.y = u.yBase + Math.sin(t * 0.8 + u.phase) * 0.04;
        continue;
      }
      if (u.kind === 'penguin') {
        f.rotation.y = t * u.speed * 0.35 + u.phase;
        f.position.y = u.yBase + Math.sin(t * 1.4 + u.phase) * 0.12;
        continue;
      }
      var a = t * u.speed + u.phase;
      f.position.x = Math.cos(a) * u.radiusX;
      f.position.z = Math.sin(a) * u.radiusZ;
      // 轻微上下起伏 + 身体侧倾，模拟真实游动
      f.position.y = u.yBase + Math.sin(t * 1.25 + u.phase) * 0.22;
      f.rotation.z = Math.sin(t * 1.1 + u.phase) * 0.06;
      var dx = -Math.sin(a) * u.radiusX * u.speed;
      var dz = Math.cos(a) * u.radiusZ * u.speed;
      f.rotation.y = Math.atan2(-dz, dx);
      // 行波式游动：6 个 morph 相位循环混合，尾部摆幅由躯干波带出
      if (u.morph && u.morph.length === 6) {
        var swim = t * u.swimRate + u.phase;
        var cycles = ((swim / (Math.PI * 2)) % 1 + 1) % 1 * 6;
        var i0 = Math.floor(cycles) % 6, frac = cycles - Math.floor(cycles);
        var i1 = (i0 + 1) % 6;
        for (var mi = 0; mi < 6; mi++) u.morph[mi] = 0;
        u.morph[i0] = 1 - frac; u.morph[i1] = frac;
        if (u.tailPivot) u.tailPivot.rotation.y = Math.sin(swim - 1.1) * 0.17;
        if (u.pectorals) {
          for (var pi = 0; pi < u.pectorals.length; pi++) {
            u.pectorals[pi].rotation.z = Math.sin(t * 2.2 + u.phase + pi * 1.4) * 0.12;
          }
        }
      }
    }
    for (var b = 0; b < bubbles.length; b++) {
      var ub = bubbles[b].userData;
      bubbles[b].position.y += ub.speed * dt;
      bubbles[b].position.x = ub.baseX + Math.sin(t * 1.8 + ub.phase) * 0.1;
      bubbles[b].position.z = ub.baseZ + Math.cos(t * 1.4 + ub.phase) * 0.08;
      if (bubbles[b].position.y > ub.top) bubbles[b].position.y = ub.bottom;
    }
    for (var s = 0; s < seaweeds.length; s++) {
      seaweeds[s].rotation.z = Math.sin(t * 1.1 + seaweeds[s].userData.phase) * 0.13;
      seaweeds[s].rotation.y = Math.sin(t * 0.6 + seaweeds[s].userData.phase) * 0.25;
    }
    for (var c = 0; c < causticTextures.length; c++) {
      causticTextures[c].offset.x = t * (0.008 + c * 0.001);
      causticTextures[c].offset.y = Math.sin(t * 0.2 + c) * 0.02;
    }
    if (plankton) plankton.rotation.y = t * 0.006;
    for (var r = 0; r < rays.length; r++) {
      rays[r].material.opacity = (state.night ? 0.08 : 0.042) * (0.8 + Math.sin(t * 0.7 + r) * 0.2);
    }
  }

  function resize() {
    if (!renderer || !camera) return;
    var w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function init(container, callbacks) {
    callbackSelect = callbacks && callbacks.onSelect ? callbacks.onSelect : function () {};
    callbackMode = callbacks && callbacks.onModeChange ? callbacks.onModeChange : function () {};

    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.38;
    renderer.shadowMap.enabled = false;   // 关闭阴影计算，首屏与帧率明显提升
    container.appendChild(renderer.domElement);

    scene = new T.Scene();
    scene.background = new T.Color(0x0a1c2b);
    scene.fog = new T.FogExp2(0x0a1c2b, 0.012);
    camera = new T.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.set(0, 3.0, 13); camera.lookAt(0, 3.0, -3);
    clock = new T.Clock();

    buildHall();
    DATA.exhibits.forEach(buildTank);
    bindEvents();
    resize();

    function loop() {
      requestAnimationFrame(loop);
      var dt = Math.min(clock.getDelta(), 0.05);
      state.elapsed += dt;
      updateCamera(dt);
      animateCreatures(dt, state.elapsed);
      renderer.render(scene, camera);
    }
    loop();
  }

  window.AquariumScene = {
    init: init, focusExhibit: focusExhibit, setSelected: setSelected,
    setNight: setNight, setCameraMode: setCameraMode, setAutoTour: setAutoTour,
    resize: resize, getMode: function () { return state.mode; },
    isNight: function () { return state.night; },
    isTouring: function () { return state.autoTour; }
  };
})();
