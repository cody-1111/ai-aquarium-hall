/* AI 导览员：基于本地知识库的问答与路线规划（可在后续接入大模型 API） */
(function () {
  'use strict';

  var DATA = window.AQUARIUM_DATA;

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function findExhibit(text) {
    for (var i = 0; i < DATA.exhibits.length; i++) {
      var ex = DATA.exhibits[i];
      if (text.indexOf(ex.name) >= 0 || ex.name.indexOf(text) >= 0) return ex;
      var alias = {
        reef: ['珊瑚', '小丑鱼', '礁'], jelly: ['水母', '发光', '光影'],
        polar: ['企鹅', '极地', '冰海'], shark: ['鲨鱼', '鳐', '魔鬼鱼'],
        rainforest: ['雨林', '淡水', '灯鱼'], lab: ['实验', '触摸', '海星', '海胆']
      }[ex.id] || [];
      for (var j = 0; j < alias.length; j++) if (text.indexOf(alias[j]) >= 0) return ex;
    }
    return null;
  }

  function listExhibits() {
    var lines = ['我这里有 6 个主题展区：'];
    DATA.exhibits.forEach(function (ex, i) {
      lines.push((i + 1) + '. ' + ex.name + '（' + ex.zone + '）—— ' + ex.desc.slice(0, 34) + '…');
    });
    lines.push('点击左侧列表或展厅里的鱼缸，我还能为你单独讲解。');
    return lines.join('\n');
  }

  function routeAnswer(interest) {
    var routes = DATA.routes;
    if (!routes[interest]) {
      if (/亲子|小孩|儿童|家庭|孩子/.test(interest)) interest = '亲子科普';
      else if (/拍照|摄影|打卡|好看/.test(interest)) interest = '摄影打卡';
      else if (/深海|鲨鱼|神秘/.test(interest)) interest = '深海探险';
      else if (/科研|学习|作业|专业/.test(interest)) interest = '科研学习';
      else interest = '亲子科普';
    }
    var ids = routes[interest];
    var lines = ['已为你生成「' + interest + '」专属路线，建议参观约 ' + (ids.length * 12) + ' 分钟：'];
    var reasonMap = {
      '亲子科普': '互动性强、知识点直观', '摄影打卡': '光线与色彩最出片',
      '深海探险': '沉浸感与神秘感最强', '科研学习': '物种与生态信息最丰富'
    };
    ids.forEach(function (id, i) {
      var ex = DATA.exhibits.filter(function (e) { return e.id === id; })[0];
      lines.push((i + 1) + '️⃣ ' + ex.name + ' — ' + reasonMap[interest]);
    });
    lines.push('你可以按左侧展区列表依次跳转，或直接说“自动漫游”让我带你看。');
    return lines.join('\n');
  }

  var KNOWLEDGE = [
    { re: /你好|嗨|hi|hello|在吗/, answer: '你好呀！我是小深，这座 AI 水族馆的导览员 🌊\n想先听展区介绍，还是让我帮你规划路线？' },
    { re: /有哪些展区|什么展区|展项|几个展区|参观什么|介绍展厅/, answer: listExhibits() },
    { re: /路线|推荐|规划|怎么逛|先看哪个|游览顺序/, answer: function (q) { return routeAnswer(q); } },
    { re: /亲子|小孩|儿童|孩子|家庭/, answer: function () { return routeAnswer('亲子科普') + '\n\n其中「互动实验池」和「雨林水族箱」最推荐停留久一点。'; } },
    { re: /摄影|拍照|打卡|出片|好看/, answer: function () { return routeAnswer('摄影打卡') + '\n\n小提示：按 N 切到夜间模式，水母馆的光影更适合拍照。'; } },
    { re: /水母.*(发光|光)|生物发光|发光.*水母/, answer: '许多水母能发出淡蓝色的光，这是“生物发光”：体内的荧光素与荧光素酶发生反应，把化学能直接变成光。\n在深海里，这种光可以用来迷惑天敌、吸引猎物，也可能是同类之间的信号。慢一点看，你会发现它们的光有节奏地脉冲。' },
    { re: /珊瑚.*白化|白化|珊瑚死亡/, answer: '珊瑚白化是指海水温度持续偏高时，珊瑚把共生的藻类排出，失去颜色，只剩下白色的碳酸钙骨骼。\n白化不等于立即死亡，但若高温持续，珊瑚会因缺少藻类提供的能量而衰弱。减少碳排放、控制污染，是保护珊瑚礁的关键。' },
    { re: /鲨鱼|鲨/, answer: '鲨鱼不是为了“吓人”而存在的。作为顶级掠食者，它们帮助淘汰病弱个体，维持鱼群健康与海洋生态平衡。\n展厅里的「鲨鱼湾」采用宽幅全景缸，你可以观察它们与魔鬼鱼不同的游动方式：鲨鱼靠尾鳍摆动前进，鳐鱼则像翅膀一样扇动胸鳍。' },
    { re: /企鹅|极地|南极|北极/, answer: '极地是地球气候的“放大器”。帝企鹅能在极寒中繁殖，靠群体抱团取暖；而磷虾则是整个极地食物网的基础。\n海冰减少会让磷虾的栖息地缩小，进而影响企鹅、海豹和鲸。这也是「极地冰海」展区想传递的信息。' },
    { re: /开放|时间|多久|几点|闭馆/, answer: '这是一个虚拟展厅，7×24 小时在线，随时可以参观。完整逛完六大展区大约需要 15–25 分钟，按“自动漫游”则是约 25 秒一圈的精华导览。' },
    { re: /怎么做的|技术|用了什么|three|代码|部署/, answer: '这个展厅用 Three.js 实时渲染，鱼群、水母、珊瑚和气泡都是程序化生成并逐帧驱动的；界面与小深问答由原生 JavaScript 实现。\nAI 参与了文案撰写、代码生成与多轮迭代优化。作品是纯静态网页，可以直接部署到 GitHub Pages。' },
    { re: /你是谁|你叫什么|AI.*导览|小深/, answer: '我是小深，AI 水族馆展厅的智能导览员，由 AI 辅助生成，负责讲解展项、规划路线和回答海洋知识问题。\n不过我也有局限：我的知识来自预先整理的展陈知识库，不是联网搜索，遇到复杂问题我会诚实说不知道。' },
    { re: /谢谢|感谢|好的|明白了/, answer: '不客气！希望你在深蓝之境玩得开心 🐠\n如果想换个角度看展区，试试按 N 切换夜间模式。' }
  ];

  function answer(question) {
    var q = String(question || '').trim();
    if (!q) return Promise.resolve('请说点什么吧，我可以讲展区、规划路线，或者聊聊海洋。');
    return delay(480 + Math.random() * 420).then(function () {
      var ex = findExhibit(q);
      var explicitAsk = /介绍|讲讲|是什么|详情|关于|厉害|特点/.test(q);
      if (ex && (explicitAsk || q.length <= 8)) {
        return '【' + ex.name + '】' + ex.desc + '\n\n小知识：' + ex.facts[0] + '\n\n想听更多？点开右侧展项卡片，按「AI 讲解此展项」。';
      }
      if (/自动漫游|带我逛|导览一下/.test(q)) return '好的，正在开启自动漫游。镜头会依次经过六大展区；你随时拖拽或按 W A S D 就能接管镜头。';
      for (var i = 0; i < KNOWLEDGE.length; i++) {
        if (KNOWLEDGE[i].re.test(q)) {
          var a = KNOWLEDGE[i].answer;
          return typeof a === 'function' ? a(q) : a;
        }
      }
      return '这个问题我暂时没有把握，不想给你不准确的答案 🙁\n我可以帮你：\n· 介绍六大展区\n· 规划参观路线\n· 讲讲水母发光、珊瑚白化、鲨鱼与极地生态\n\n换个问法试试？';
    });
  }

  function getExhibitScript(id) {
    var ex = DATA.exhibits.filter(function (e) { return e.id === id; })[0];
    if (!ex) return Promise.resolve('没有找到这个展项。');
    return delay(420).then(function () {
      return '【AI 讲解 · ' + ex.name + '】\n' + ex.desc +
        '\n\n你可能感兴趣：\n· ' + ex.facts.join('\n· ') +
        '\n\n这处展区 Tags：' + ex.tags.join(' / ') + '。';
    });
  }

  window.AIGuide = {
    ask: answer,
    getRoute: function (interest) { return Promise.resolve(routeAnswer(interest)); },
    getExhibitScript: getExhibitScript
  };
})();
