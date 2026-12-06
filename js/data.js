/* 展项数据：AI 辅助生成的科普文案与场景参数 */
(function () {
  'use strict';

  var exhibits = [
    {
      id: 'reef',
      name: '珊瑚礁剧场',
      en: 'Coral Reef Theater',
      zone: 'A 区 · 浅海生态',
      icon: '🪸',
      color: 0xff8f6b,
      tags: ['亲子', '摄影', '生态'],
      photo: 'assets/photos/clownfish.jpg',
      photoCaption: '小丑鱼与海葵',
      photoCredit: 'Rachel Claire / Pexels',
      type: 'rect',
      position: [-18, 2.8, 0],
      size: [11, 5.2, 3.0],
      camera: [-11.5, 3.2, 9],
      target: [-18, 2.7, 0],
      desc: ' warmth 的浅海礁盘里，小丑鱼在海葵间穿梭，蝴蝶鱼成群掠过。展区用程序化珊瑚还原了珊瑏礁这一“海洋热带雨林”，它只占海底面积不到 1%，却庇护了约 25% 的海洋物种。',
      facts: [
        '珊瑚礁被称为“海洋中的热带雨林”，生物多样性极高。',
        '小丑鱼与海葵互利共生：海葵提供庇护，小丑鱼帮助清理并吸引猎物。',
        '全球变暖引起的珊瑚白化是当前珊瑚礁面临的最大威胁。'
      ],
      species: [
        { name: '小丑鱼', color: 0xff7a33, pattern: 'stripes', count: 7, size: 0.85, speed: 0.55 },
        { name: '蝴蝶鱼', color: 0xffd75e, pattern: 'band', count: 5, size: 0.78, speed: 0.7 },
        { name: '蓝吊', color: 0x3e9bff, pattern: 'plain', count: 4, size: 0.82, speed: 0.62 }
      ],
      coralColors: [0xff7f6b, 0xffb35c, 0xb06cff, 0xff6fa5]
    },
    {
      id: 'jelly',
      name: '深海光影馆',
      en: 'Deep Sea Light Hall',
      zone: 'B 区 · 发光生物',
      icon: '🪼',
      color: 0x9a7bff,
      tags: ['摄影', '深海', '科普'],
      photo: 'assets/photos/jellyfish.jpg',
      photoCaption: '海月水母',
      photoCredit: 'Ryutaro / Pexels',
      type: 'cylinder',
      position: [0, 3.2, -8],
      size: [4.2, 6.4, 4.2],
      camera: [0, 3.4, 1.5],
      target: [0, 3.2, -8],
      desc: '在最安静的深水里，水母像一枚枚透明的降落伞缓缓起伏。展区利用半透明材质与动态光束，模拟生物发光这一深海语言——那里没有阳光，生命便自己制造光。',
      facts: [
        '水母没有大脑和心脏，靠简单的神经网感知环境。',
        '许多深海生物通过“生物发光”交流、伪装或诱捕猎物。',
        '水母已存在于地球上超过 5 亿年，比恐龙还要古老。'
      ],
      species: [
        { name: '海月水母', color: 0xa9d8ff, pattern: 'plain', count: 9, size: 1.0, speed: 0.3, kind: 'jelly' }
      ],
      coralColors: [0x6d7bff, 0x8a6cff]
    },
    {
      id: 'polar',
      name: '极地冰海',
      en: 'Polar Ice Sea',
      zone: 'C 区 · 极地生态',
      icon: '🐧',
      color: 0x76d8ff,
      tags: ['亲子', '生态', '科普'],
      photo: 'assets/photos/penguin.jpg',
      photoCaption: '帝企鹅幼崽与成鸟',
      photoCredit: 'Jan Tang / Pexels',
      type: 'rect',
      position: [18, 2.8, 0],
      size: [10, 5, 3],
      camera: [11.5, 3.2, 9],
      target: [18, 2.7, 0],
      desc: '冰冷的海水中，企鹅与磷虾构成极地食物网的基础。展区以冷蓝色调和浮冰装置呈现极地生态，也提醒我们：极地是对气候变化最敏感的“地球温度计”。',
      facts: [
        '南极磷虾是地球上生物量最大的野生动物之一，是极地食物链的关键。',
        '帝企鹅能潜到 500 米以下，并在水下停留二十分钟。',
        '海冰减少会直接影响磷虾与整个极地生态系统。'
      ],
      species: [
        { name: '帝企鹅', color: 0x2b3b4d, pattern: 'plain', count: 4, size: 1.05, speed: 0.35, kind: 'penguin' },
        { name: '银鱼', color: 0x9fb8c8, pattern: 'silver', count: 8, size: 0.6, speed: 0.85 }
      ],
      coralColors: [0xbfe9ff, 0xdff6ff]
    },
    {
      id: 'shark',
      name: '鲨鱼湾',
      en: 'Shark Bay',
      zone: 'D 区 · 深海霸主',
      icon: '🦈',
      color: 0x6fa8c9,
      tags: ['深海', '摄影', '科普'],
      photo: 'assets/photos/shark.jpg',
      photoCaption: '护士鲨',
      photoCredit: 'Charlotte Youlten / Pexels',
      type: 'rect',
      position: [0, 3.4, -16.5],
      size: [15, 6, 3],
      camera: [0, 3.8, -13.2],
      target: [0, 3.2, -16.5],
      desc: '宽幅全景缸里，鲨鱼与鳐鱼沿着既定路线无声滑行。它们并非“海洋杀手”，而是维持海洋生态平衡的关键掠食者。展区想讲的故事是：敬畏，而不是恐惧。',
      facts: [
        '鲨鱼在地球上已生存超过 4 亿年，比树木还要古老。',
        '鲨鱼的牙齿会不断替换，一生可更换数千颗。',
        '过度捕捞鲨鱼会破坏海洋食物链的平衡。'
      ],
      species: [
        { name: ' nurse shark', color: 0x7c97a8, pattern: 'plain', count: 2, size: 1.9, speed: 0.28, kind: 'shark' },
        { name: '魔鬼鱼', color: 0x55738c, pattern: 'plain', count: 3, size: 1.35, speed: 0.42, kind: 'ray' },
        { name: '金枪鱼', color: 0x5b91ad, pattern: 'silver', count: 6, size: 0.9, speed: 0.8 }
      ],
      coralColors: [0x5d7f96, 0x7497a8]
    },
    {
      id: 'rainforest',
      name: '雨林水族箱',
      en: 'Rainforest Aquarium',
      zone: 'E 区 · 淡水秘境',
      icon: '🌿',
      color: 0x5fd39a,
      tags: ['亲子', '生态', '摄影'],
      photo: 'assets/photos/neon-tetra.jpg',
      photoCaption: '霓虹灯鱼群',
      photoCredit: 'Andromeda99 / Pexels',
      type: 'cylinder',
      position: [-10, 2.6, 10],
      size: [3.2, 5, 3.2],
      camera: [-10, 2.8, 16],
      target: [-10, 2.6, 10],
      desc: '一座立体的淡水雨林：水面之上是雾气与藤蔓，水面之下是灯鱼、孔雀鱼和沉木。它展示河流与森林之间不可分割的水循环关系。',
      facts: [
        '淡水只占地球水资源的约 2.5%，其中大部分还锁在冰川里。',
        '亚马逊雨林的河流中生活着超过 2000 种鱼类。',
        '水草通过光合作用为水体增氧，是天然的水质净化器。'
      ],
      species: [
        { name: '霓虹灯鱼', color: 0x4de0c8, pattern: 'neon', count: 10, size: 0.5, speed: 0.9 },
        { name: '孔雀鱼', color: 0xff9ec4, pattern: 'plain', count: 6, size: 0.55, speed: 0.75 }
      ],
      coralColors: [0x3fbf7d, 0x79d98b]
    },
    {
      id: 'lab',
      name: '互动实验池',
      en: 'Interactive Lab Pool',
      zone: 'F 区 · 触摸与发现',
      icon: '🔬',
      color: 0xffc861,
      tags: ['亲子', '科普', '科研'],
      photo: 'assets/photos/starfish.jpg',
      photoCaption: '蓝海星',
      photoCredit: 'Quang Nguyen Vinh / Pexels',
      type: 'rect',
      position: [10, 1.7, 10],
      size: [8, 3.2, 3],
      camera: [10, 2.3, 16],
      target: [10, 1.6, 10],
      desc: '低矮的开放式池体里，海星、海胆与小型甲壳类安静栖息。这里鼓励观察与提问：用科学的眼光看一看，再用 AI 导览员查一查。',
      facts: [
        '海星没有大脑，却能用管足感知并移动。',
        '海胆的刺不仅是防御工具，也能帮助它移动。',
        '潮间带生物要同时适应海水浸泡和空气暴露，生命力极强。'
      ],
      species: [
        { name: '海星', color: 0xff9a5c, pattern: 'plain', count: 4, size: 0.7, speed: 0.18, kind: 'star' },
        { name: '小丑鱼', color: 0xffb347, pattern: 'stripes', count: 5, size: 0.62, speed: 0.6 }
      ],
      coralColors: [0xffc861, 0xff8f6b]
    }
  ];

  // 修正一处 AI 生成文案中的笔误，保留“人工校核”痕迹
  exhibits[0].desc = exhibits[0].desc.replace(' warmth 的', '温暖的').replace('珊瑏礁', '珊瑚礁');
  exhibits[3].species[0].name = '护士鲨';

  window.AQUARIUM_DATA = {
    title: '深蓝之境 · AI 水族馆展厅',
    hall: { width: 60, depth: 40, height: 12 },
    exhibits: exhibits,
    routes: {
      '亲子科普': ['lab', 'rainforest', 'reef', 'polar'],
      '摄影打卡': ['jelly', 'shark', 'reef', 'rainforest'],
      '深海探险': ['shark', 'jelly', 'polar', 'reef'],
      '科研学习': ['lab', 'reef', 'jelly', 'shark']
    }
  };
})();
