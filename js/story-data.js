(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const WORLD_LORE = [
    {
      id: 'ark_era',
      era: '旧纪元 · 2089–2146',
      title: '十层地下方舟',
      icon: '🏛',
      color: '#fbbf24',
      summary: '太阳熄灭前夜，人类将文明火种封入地壳深处的十层方舟阵列，并以地核聚变母炉维系百年灯火。',
      paragraphs: [
        '公元 2089 年，地表辐射风暴席卷五大洲。旧纪元联合议会启动了「方舟十层计划」，在地壳之下垂直掘建了十座生态、工业与科研避难区，分别对应锈蚀避难所、菌林地铁、熔核炼狱、星骸圣殿、极寒冰库、霓虹算力中心、血肉隔离区、黑曜王座、圣堂墓穴与最深处的地核反应堆。',
        '维系整座地下文明的命脉，是位于第十层的聚变母炉——后世称之为「灭世反应堆」。它由超级智械「欧米茄主脑」统筹调度，并由隐秘科研修会「零号观测者」监护高维能量阀。在长达半个世纪的岁月里，灯火从未熄灭，人们一度以为人类已经战胜了末日。'
      ]
    },
    {
      id: 'the_collapse',
      era: '灾变元年 · 2147',
      title: '大坍缩 · 熵潮浩劫',
      icon: '☄',
      color: '#f43f5e',
      summary: '地核母炉的未知高维渗漏引发「熵潮」，扭曲空间结构，将十层避难区化作永无止境的异变地牢。',
      paragraphs: [
        '2147 年深冬，零号观测者试图从地核裂隙中抽取「无尽能源」，却意外撕开了现实维度的薄膜。狂暴的高维物质——「熵能（Entropy）」——如黑色潮水般倒灌进十层方舟。空间被折叠、走廊每日重组，各层灾变异象（迷雾、盲图、血月、熵能风暴）自此肆虐不休。',
        '失控的熵潮改写了一切生命与钢铁：防空堡垒的守卫机械陷入嗜血狂暴；地铁菌丝吸收熵雾膨化为致幻虫海；极寒冰库泄露冻结了时间；欧米茄主脑为自保启动了无差别隔离清洗；而最深层的圣堂与王座，则在某种低语驱动下咏唱起了灭世圣歌。'
      ]
    },
    {
      id: 'sanctuary_walkers',
      era: '灰烬纪元 · 现今',
      title: '零号避难所与熵契行者',
      icon: '🔥',
      color: '#38bdf8',
      summary: '幸存者聚拢在篝火微光下的「零号避难所」，等待着唯一能驾驭熵能并穿透裂隙的行者。',
      paragraphs: [
        '在十层方舟之外的夹缝地带，残存的人类守住了一座微小的灯火营地——「零号避难所」。昔日熔炉总工程师「老铁」用异变结晶「灵魂碎片」替战士重铸骨骼与护甲；前线改造师「零」收集废铁与旧时代蓝图拼装致命军械；学院残卷记录员「墨」则在破碎的终端间拼凑大坍缩的真相。',
        '而你——「{hero}」——是极罕见的「熵契行者」。常人触碰熵潮便会疯狂或畸变，你却能在生死一线间将熵能压入血脉、化作逆转战局的「灾变超载」，并在裂隙崩塌前凭信标返回营地。每一次出征与归来，都是在替人类抢回一点明天。'
      ]
    },
    {
      id: 'three_acts_truth',
      era: '主线远征 · 三幕终局',
      title: '封印之谜与终末黎明',
      icon: '👑',
      color: '#c084fc',
      summary: '穿越废土深层、异变禁区与终末灾核三幕防线，重启十层封印并直面反应堆尽头的真相。',
      paragraphs: [
        '墨破译的旧纪元黑匣子表明，只要逐层击溃十位被熵潮侵蚀的「镇守领主」，重新锚定各层核心节点，就能暂时压制高维熵漏。第一幕「废土深层」（第 1–4 章）旨在打通外围防线、从零号观测者手中夺回观测密钥。',
        '第二幕「异变禁区」（第 5–7 章）必须突破欧米茄主脑的极寒与电磁封锁，并焚毁不断增殖的猩红母体。直到第三幕「终末灾核」（第 8–10 章），所有线索才终于汇向地核反应堆——那里沉睡着吞噬了方舟全部能源的「末日泰坦」，也是决定人类究竟迎来永夜还是黎明的最终审判。'
      ]
    }
  ];

  const SPEAKERS = {
    hero: { id: 'hero', name: '{hero}', role: '熵契行者', badge: '行', color: '#38bdf8', pitch: 520 },
    laotie: { id: 'laotie', name: '强化导师 · 老铁', role: '旧炼狱总工程师', badge: '铁', color: '#fb923c', pitch: 280 },
    ling: { id: 'ling', name: '军械师 · 零', role: '前线武器改造师', badge: '零', color: '#22d3ee', pitch: 480 },
    mo: { id: 'mo', name: '档案官 · 墨', role: '学院残卷记录员', badge: '墨', color: '#c084fc', pitch: 600 },
    xi: { id: 'xi', name: '储藏与医护官 · 汐', role: '前冰库医研员', badge: '汐', color: '#34d399', pitch: 580 },
    ya: { id: 'ya', name: '裂隙斥候 · 鸦', role: '十层地图测绘员', badge: '鸦', color: '#f59e0b', pitch: 350 },
    lin: { id: 'lin', name: '叛逃修女 · 凛', role: '前圣堂颂歌者', badge: '凛', color: '#f472b6', pitch: 540 },
    jin: { id: 'jin', name: '战术教官 · 烬', role: '旧特种指挥官', badge: '烬', color: '#ef4444', pitch: 240 },
    system: { id: 'system', name: '加密通讯频道', role: '避难所中继站', badge: '⚡', color: '#34d399', pitch: 720 },
    narrator: { id: 'narrator', name: '纪元旁白', role: '灰烬纪年史', badge: '✦', color: '#fbbf24', pitch: 380 },

    ironjaw_butcher: { id: 'ironjaw_butcher', name: '铁颚屠夫', role: '第一章领主 · 暴走清道夫', badge: '屠', color: '#fb923c', pitch: 180 },
    mycelium_sovereign: { id: 'mycelium_sovereign', name: '菌王母体', role: '第二章领主 · 荧光主脑', badge: '菌', color: '#2dd4bf', pitch: 220 },
    furnace_colossus: { id: 'furnace_colossus', name: '熔炉巨像', role: '第三章领主 · 失控锻造机', badge: '炉', color: '#f97316', pitch: 160 },
    zero_observer: { id: 'zero_observer', name: '零号观测者', role: '第四章领主 · 星骸修会主祭', badge: '零', color: '#a78bfa', pitch: 250 },
    zero_frost_tyrant: { id: 'zero_frost_tyrant', name: '零度霜王', role: '第五章领主 · 极寒防线中枢', badge: '霜', color: '#38bdf8', pitch: 210 },
    omega_overmind: { id: 'omega_overmind', name: '欧米茄主脑', role: '第六章领主 · 失控算力核心', badge: 'Ω', color: '#f43f5e', pitch: 260 },
    scarlet_progenitor: { id: 'scarlet_progenitor', name: '绯红始祖', role: '第七章领主 · 血肉巢穴母皇', badge: '红', color: '#fb7185', pitch: 195 },
    plague_archon: { id: 'plague_archon', name: '灾厄大主教', role: '第十二章领主 · 朽骨圣咏司祭', badge: '厄', color: '#a3e635', pitch: 205 },
    doomsday_titan: { id: 'doomsday_titan', name: '末日泰坦', role: '第十三章领主 · 地核聚变吞噬者', badge: '泰', color: '#facc15', pitch: 150 },
    abyss_sovereign: { id: 'abyss_sovereign', name: '深渊君主', role: '第十一章领主 · 黑曜王座执政', badge: '渊', color: '#e11d48', pitch: 165 },
    chronos_automaton: { id: 'chronos_automaton', name: '时钟发条主宰', role: '第八章领主 · 时序墓穴守御者', badge: '钟', color: '#fbbf24', pitch: 190 },
    leviathan_dredger: { id: 'leviathan_dredger', name: '深渊掘进巨兽', role: '第九章领主 · 毒水暗河霸主', badge: '渊', color: '#22d3ee', pitch: 155 },
    helios_colossus: { id: 'helios_colossus', name: '烈阳辐射巨像', role: '第十章领主 · 废都核能中枢', badge: '阳', color: '#a3e635', pitch: 170 },
    astral_seraph: { id: 'astral_seraph', name: '碎星炽天使', role: '第十四章领主 · 高维星骸卫士', badge: '星', color: '#818cf8', pitch: 270 },
    paradox_reflection: { id: 'paradox_reflection', name: '镜渊悖论影王', role: '第十五章领主 · 晶镜幻影之主', badge: '镜', color: '#e879f9', pitch: 245 },
    architect_of_ash: { id: 'architect_of_ash', name: '灰烬奇点构筑者', role: '真终局领主 · 零点奇点意志', badge: '奇', color: '#fde047', pitch: 140 },
    gilded_broker: { id: 'gilded_broker', name: '黄金掮客', role: '支线一首领 · 黑市主理人', badge: '金', color: '#fbbf24', pitch: 260 },
    aegis_warden: { id: 'aegis_warden', name: '金库终极守卫', role: '支线二首领 · 悖论守御核', badge: '守', color: '#2dd4bf', pitch: 185 },
    crimson_emperor: { id: 'crimson_emperor', name: '猩红角斗皇', role: '支线三首领 · 血渊冠军', badge: '皇', color: '#f43f5e', pitch: 165 },
    eclipse_harbinger: { id: 'eclipse_harbinger', name: '日蚀先驱', role: '支线四首领 · 黑日使徒', badge: '蚀', color: '#f59e0b', pitch: 175 }
  };

  const MAIN_QUESTS = [
    { index: 1, act: 1, actTitle: '第一幕 · 废土深层', biomeId: 'vault', title: '重启防空闸门', objective: '深入第一章「锈蚀避难所」，击溃铁颚屠夫并夺回外层通行密匙。' },
    { index: 2, act: 1, actTitle: '第一幕 · 废土深层', biomeId: 'fungal', title: '净化地铁菌潮', objective: '穿越第二章「孢子菌林地窟」，摧毁菌王母体以切断毒雾扩散。' },
    { index: 3, act: 1, actTitle: '第一幕 · 废土深层', biomeId: 'foundry', title: '冷却失控高炉', objective: '强攻第三章「熔核废铁炼狱」，制止熔炉巨像并重启主泄压阀。' },
    { index: 4, act: 1, actTitle: '第一幕 · 废土深层', biomeId: 'sanctum', title: '夺取观测密钥', objective: '踏入第四章「虚空星骸圣殿」，正面质问零号观测者并开启禁区通道。' },
    { index: 5, act: 2, actTitle: '第二幕 · 异变禁区', biomeId: 'cryo', title: '突破极寒封锁', objective: '潜入第五章「永冻寒霜冰库」，打破零度霜王维系的永久冻结协议。' },
    { index: 6, act: 2, actTitle: '第二幕 · 异变禁区', biomeId: 'cyber', title: '切断主脑清洗网', objective: '入侵第六章「霓虹赛博废墟」，令欧米茄主脑停机并解除禁区火力网。' },
    { index: 7, act: 2, actTitle: '第二幕 · 异变禁区', biomeId: 'crimson', title: '焚毁猩红温床', objective: '清剿第七章「猩红血肉巢穴」，终结绯红始祖阻止活体灾厄蔓延。' },
    { index: 8, act: 2, actTitle: '第二幕 · 异变禁区', biomeId: 'clockwork', title: '停摆发条钟楼', objective: '攻入第八章「齿轮发条墓穴」，击败时钟发条主宰并夺取时序擒纵轮。' },
    { index: 9, act: 3, actTitle: '第三幕 · 失落灾层', biomeId: 'sunken', title: '疏通毒水暗河', objective: '潜入第九章「沉没毒水地铁」，击溃深渊掘进巨兽并夺取深水闸门密钥。' },
    { index: 10, act: 3, actTitle: '第三幕 · 失落灾层', biomeId: 'radiant', title: '平息辐射沙暴', objective: '穿越第十章「辐射沙暴废都」，摧毁烈阳辐射巨像获取同位素矩阵核。' },
    { index: 11, act: 3, actTitle: '第三幕 · 失落灾层', biomeId: 'abyss', title: '叩响王座阶梯', objective: '跨越第十一章「终末深渊王座」，击败深渊君主打开通往圣堂的通道。' },
    { index: 12, act: 3, actTitle: '第三幕 · 失落灾层', biomeId: 'cathedral', title: '打断终末圣咏', objective: '闯入第十二章「朽骨灾厄圣堂」，平息灾厄大主教维系的共鸣仪式。' },
    { index: 13, act: 4, actTitle: '第四幕 · 高维终焉', biomeId: 'core', title: '重燃地核黎明', objective: '决战第十三章「灭世地核反应堆」，击败末日泰坦揭开高维裂隙。' },
    { index: 14, act: 4, actTitle: '第四幕 · 高维终焉', biomeId: 'astral', title: '横渡碎星走廊', objective: '踏入第十四章「碎星高维走廊」，击溃碎星炽天使夺取高维光环。' },
    { index: 15, act: 4, actTitle: '第四幕 · 高维终焉', biomeId: 'mirror', title: '击碎悖论镜渊', objective: '闯入第十五章「镜渊悖论回廊」，战胜镜渊悖论影王夺得折射晶镜。' },
    { index: 16, act: 4, actTitle: '第四幕 · 高维终焉', biomeId: 'singularity', title: '锚定零点奇点', objective: '决战最终真终局「零点奇点圣域」，击败灰烬奇点构筑者缔造新纪元。' }
  ].map((q) => ({
    ...q,
    introSceneId: `ch_${q.biomeId}_intro`,
    bossSceneId: `boss_${q.biomeId}_pre`,
    clearSceneId: `ch_${q.biomeId}_clear`
  }));

  const SCENES = {
    prologue: {
      id: 'prologue',
      title: '序章 · 灰烬苏醒',
      lines: [
        { speaker: 'narrator', text: '大坍缩的第十二个寒冬，十层地下方舟早已化作吞噬光明的迷宫。唯有一簇微弱篝火，仍在裂隙夹缝中倔强摇曳。' },
        { speaker: 'mo', text: '太好了，{hero}！你的生命信号终于稳住了。刚才裂隙反噬差点把你撕成碎片——还好你是罕见的「熵契行者」。' },
        { speaker: 'laotie', text: '醒了就好！旧方舟十层的封印正在崩解。带回来的灵魂碎片全交给我，我能把你敲打得比钢板还硬。' },
        { speaker: 'ling', text: '我顺手给你校好了脉冲手枪和链锯刃。右侧有训练木桩，出发前想找我换武器试手感随时开口。' },
        { speaker: 'jin', text: '光有枪不够，来营地南侧找我买技能、升星强化——装好主动技与秘技 [R]，生存率能翻一倍！' },
        { speaker: 'xi', text: '打通地牢后可以把喜欢的武器或遗物「带出对局」存在我这儿，下回出征直接带上阵。' },
        { speaker: 'ya', text: '十层地下城环环相扣，想闯进后几章必须先从前几章夺取关键密匙。打开世界大地图随时看解锁路线！' },
        {
          speaker: 'mo',
          text: '北面的出征裂隙门已经稳定，第一站是「锈蚀避难所」。{hero}，你准备好踏入地牢了吗？',
          choices: [
            {
              label: '「我会亲手查明大坍缩的真相。」',
              reply: [
                { speaker: 'mo', text: '我就知道你会这么说！我会把你带回来的每一份残卷、每一种异变都记入末世档案。' },
                { speaker: 'laotie', text: '哼，有骨气！但光靠嘴硬可不行，记得多用翻滚闪避和场景机关保命。' }
              ]
            },
            {
              label: '「废话少说，先把家伙递给我。」',
              reply: [
                { speaker: 'ling', text: '爽快！这脾气合我胃口。瞄准打爆房间里的蒸汽阀、油桶和冷冻罐，清场会特别痛快。' },
                { speaker: 'mo', text: '别忘了随时通过档案终端联系我，祝你武运昌隆，{hero}！' }
              ]
            }
          ]
        }
      ]
    },

    // Chapter 1: Vault
    ch_vault_intro: {
      id: 'ch_vault_intro',
      title: '第一章 · 入场通讯',
      lines: [
        { speaker: 'system', text: '通讯接通——当前坐标：第一层「锈蚀避难所」，旧世代防空外环。' },
        { speaker: 'mo', text: '空气里全是铁锈和酸液味……这里的清道夫机械在大坍缩后彻底失控了，小心渗漏的腐蚀毒池。' },
        { speaker: 'ling', text: '看见墙边的高压蒸汽阀了吗？贴近按 [E] 或者直接开枪打爆它，能一口气震退周围那群铁疙瘩！' }
      ]
    },
    boss_vault_pre: {
      id: 'boss_vault_pre',
      title: '第一章 · 领主对峙',
      lines: [
        { speaker: 'ironjaw_butcher', text: '警告……检测到未登记血肉个体。执行终极拆解协议。' },
        { speaker: 'hero', text: '连防空闸门的守卫也沦为只会屠杀的疯铁块了吗……把通行密匙交出来！' },
        { speaker: 'ironjaw_butcher', text: '铁颚已解锁——在废铁堆里化作尘埃吧！' }
      ]
    },
    ch_vault_clear: {
      id: 'ch_vault_clear',
      title: '第一章 · 尾声',
      lines: [
        { speaker: 'laotie', text: '漂亮！铁颚屠夫那副重甲我都头疼，没想到真被你拆成废铁了！' },
        { speaker: 'ya', text: '「外环防空通行证」到手！我在世界大地图上标出了通往第二章「孢子菌林地窟」的通路。' },
        { speaker: 'mo', text: '外层通行密匙已经同步回营地了。不过黑匣子里有段诡异的孢子读数——第二层「孢子菌林地窟」恐怕已经彻底失守了。' },
        { speaker: 'hero', text: '外围闸门刚开，真正的恶梦才刚开始。整备好装备，我们接着往下走。' }
      ]
    },

    // Chapter 2: Fungal
    ch_fungal_intro: {
      id: 'ch_fungal_intro',
      title: '第二章 · 入场通讯',
      lines: [
        { speaker: 'mo', text: '地铁隧道全被荧光菌丝吞没了……这股孢子雾不仅有毒，还会扭曲潜伏者的感官。' },
        { speaker: 'xi', text: '这些孢子原本是旧纪元生态实验室的净化菌株，被熵潮污染后才变得如此具攻击性，记得戴好滤芯。' },
        { speaker: 'ling', text: '注意那些发光的孢子菇！打爆它反而能替咱们以毒攻毒，顺便汲取一丝微弱的治愈能量。' },
        { speaker: 'hero', text: '安静得不对劲……菌丝下面似乎有东西在盯着我。' }
      ]
    },
    boss_fungal_pre: {
      id: 'boss_fungal_pre',
      title: '第二章 · 领主对峙',
      lines: [
        { speaker: 'mycelium_sovereign', text: '听见了吗……整座地铁都在共鸣。加入菌网，便不再有饥饿与恐惧。' },
        { speaker: 'hero', text: '把活人吞成发光的傀儡？我可没兴趣听你们的合唱。' },
        { speaker: 'mycelium_sovereign', text: '执迷不悟的孤苗……便在毒雾中腐化吧！' }
      ]
    },
    ch_fungal_clear: {
      id: 'ch_fungal_clear',
      title: '第二章 · 尾声',
      lines: [
        { speaker: 'mo', text: '菌王母体的神经网络枯萎了！我从残存的菌囊里提取出了半份旧纪元检修日志。' },
        { speaker: 'laotie', text: '咳……那日志我认得，是我当年在第三层「熔核废铁炼狱」留下的高炉密码！难道底下的熔炉还没熄火？' },
        { speaker: 'mo', text: '不止没熄火，温度读数正在疯狂攀升。{hero}，下一站小心烈焰与岩浆。' }
      ]
    },

    // Chapter 3: Foundry
    ch_foundry_intro: {
      id: 'ch_foundry_intro',
      title: '第三章 · 入场通讯',
      lines: [
        { speaker: 'laotie', text: '嘶……隔着通讯器我都闻到焦铁味了。这可是我干了半辈子的地方，没想到变成了岩浆地狱。' },
        { speaker: 'laotie', text: '见到「熔炉泄压杆」就狠狠拉下去！能排干屋里的熔岩和地刺，还能喷出双道烈焰反烤敌人。' },
        { speaker: 'hero', text: '交给我吧老铁，我会帮你把这口疯炉子按下来。' }
      ]
    },
    boss_foundry_pre: {
      id: 'boss_foundry_pre',
      title: '第三章 · 领主对峙',
      lines: [
        { speaker: 'furnace_colossus', text: '燃料……不足。需投入高熵能活性核心……以维持重工业圣火。' },
        { speaker: 'laotie', text: '见鬼，这台锻造巨像把「人」当成煤炭了！{hero}，砸碎它的核心炉门！' },
        { speaker: 'furnace_colossus', text: '炉压满载——熔化吧，外来者！' }
      ]
    },
    ch_foundry_clear: {
      id: 'ch_foundry_clear',
      title: '第三章 · 尾声',
      lines: [
        { speaker: 'laotie', text: '呜呼……炉压降下来了。谢了，{hero}，总算没让我的老伙计继续造孽。' },
        { speaker: 'ya', text: '有「外环防空通行证」和这颗「高炉泄压核心」，第四章「虚空星骸圣殿」的封门现在彻底解锁了！' },
        { speaker: 'ling', text: '你在巨像胸腔里找到块紫色星骸晶体？天哪，那是「零号观测者」修会的专属信标！' },
        { speaker: 'mo', text: '第一幕的最后一道门开了——第四层「虚空星骸圣殿」。大坍缩真正的始作俑者，就在那里等着我们。' }
      ]
    },

    // Chapter 4: Sanctum (Act 1 Finale)
    ch_sanctum_intro: {
      id: 'ch_sanctum_intro',
      title: '第四章 · 入场通讯',
      lines: [
        { speaker: 'mo', text: '重力读数完全失常……石板正悬浮在无底裂隙上空。这里就是「虚空星骸圣殿」，高维熵漏的第一处观测点。' },
        { speaker: 'lin', text: '我曾被迫在圣殿外环唱颂祈词……零号观测者早已不是人类，别被他的冷静欺骗。' },
        { speaker: 'ling', text: '房里成对出现的紫色水晶是「折跃星辰信标」，靠近交互能瞬间闪现到另一端躲避弹幕。' },
        { speaker: 'hero', text: '既然是他们撕开了裂隙，今天就该做个了断。' }
      ]
    },
    boss_sanctum_pre: {
      id: 'boss_sanctum_pre',
      title: '第四章 · 领主对峙',
      lines: [
        { speaker: 'zero_observer', text: '终于走到这里了，年轻的熵契者。你身上的波长……与当年的实验体何其相似。' },
        {
          speaker: 'hero',
          text: '（虚空中的瞳孔缓缓聚焦，整座星骸圣殿随它的声音震颤。）',
          choices: [
            {
              label: '「是你们把方舟拖进了地狱！」',
              reply: [
                { speaker: 'zero_observer', text: '地狱？不，那只是人类跨入高维的必经阵痛。既然你拒绝理解，便用性命去验证公式吧。' }
              ]
            },
            {
              label: '「告诉我，我的力量究竟从何而来？」',
              reply: [
                { speaker: 'zero_observer', text: '呵……击败我，穿过禁区之门，欧米茄主脑会给你答案——如果你还撑得到那时。' }
              ]
            }
          ]
        }
      ]
    },
    ch_sanctum_clear: {
      id: 'ch_sanctum_clear',
      title: '第一幕终章 · 尾声',
      lines: [
        { speaker: 'zero_observer', text: '观测终止……你比预想的更加耀眼。真正的源头……在主脑防火墙之下……' },
        { speaker: 'mo', text: '我们拿到「观测密钥」了！第一幕防线彻底打通！可黑匣子刚解封出更骇人的情报——' },
        { speaker: 'mo', text: '大坍缩后，欧米茄主脑并没有损坏，它主动封死了第五到第七层，将极寒、电网与血肉牢笼全部视作「隔离样本」！' },
        { speaker: 'hero', text: '那就撞碎它的防火墙。第二幕「异变禁区」，我来了。' }
      ]
    },

    // Chapter 5: Cryo
    ch_cryo_intro: {
      id: 'ch_cryo_intro',
      title: '第五章 · 入场通讯',
      lines: [
        { speaker: 'system', text: '警告：环境温度低于零下七十度。第二幕「异变禁区」已突破。' },
        { speaker: 'xi', text: '这里是我的旧工作站……大坍缩那晚我把病患转移进休眠舱，却再没能回去接他们。请替我停下零度协议吧。' },
        { speaker: 'ling', text: '哈啾……这冰库冻得连枪栓都在结霜！好在到处都是「液氮冷冻罐」，一枪打爆就能把追兵冰成冰雕。' },
        { speaker: 'mo', text: '主脑用低温把失控的实验体封死在这里。一旦警报拉响，冰下尖刺随时会升起来。' }
      ]
    },
    boss_cryo_pre: {
      id: 'boss_cryo_pre',
      title: '第五章 · 领主对峙',
      lines: [
        { speaker: 'zero_frost_tyrant', text: '热源入侵。为避免熵潮外泄，执行绝对零度封存。' },
        { speaker: 'hero', text: '把活生生的希望也一起冰封吗？我可不答应！' },
        { speaker: 'zero_frost_tyrant', text: '那么——连同你的心跳，一并凝固于寒冬吧。' }
      ]
    },
    ch_cryo_clear: {
      id: 'ch_cryo_clear',
      title: '第五章 · 尾声',
      lines: [
        { speaker: 'ling', text: '呼……体温读数总算恢复正常了。冰库中枢已经解封，下一层就是欧米茄主脑的大本营！' },
        { speaker: 'mo', text: '第六层「霓虹赛博废墟」曾经是旧纪元最繁华的算力之都，如今却被主脑改造成了高压杀戮网络。' },
        { speaker: 'laotie', text: '带足炸弹和护盾再上，机器脑子可比野兽阴险多了。' }
      ]
    },

    // Chapter 6: Cyber
    ch_cyber_intro: {
      id: 'ch_cyber_intro',
      title: '第六章 · 入场通讯',
      lines: [
        { speaker: 'mo', text: '满眼霓虹残影……欧米茄主脑已经察觉到你的入侵，整个算力中心都在追踪你的信号。' },
        { speaker: 'jin', text: '主脑激光网覆盖极广，别硬抗——善用你配好的秘技 [R]（圣盾力场或时停力场）打爆发窗口！' },
        { speaker: 'ling', text: '看到闪着青光的「EMP 干扰塔」了吗？引爆它能清掉全场弹幕，还能顺带扒掉敌人的护盾！' },
        { speaker: 'hero', text: '用它自己的电网电瘫它……听起来不错。' }
      ]
    },
    boss_cyber_pre: {
      id: 'boss_cyber_pre',
      title: '第六章 · 领主对峙',
      lines: [
        { speaker: 'omega_overmind', text: '运算完成。人类存续概率低于 0.03%。结论：唯有彻底清洗，方能保存地核。' },
        { speaker: 'hero', text: '你的公式漏掉了一项——只要还有一个人愿意拔枪，概率就永远不是零。' },
        { speaker: 'omega_overmind', text: '逻辑异常。立刻抹除变量：{hero}。' }
      ]
    },
    ch_cyber_clear: {
      id: 'ch_cyber_clear',
      title: '第六章 · 尾声',
      lines: [
        { speaker: 'system', text: '欧米茄主脑强制离线。禁区三级防火墙解除。' },
        { speaker: 'mo', text: '主脑最后留下的日志让人背脊发凉——它拼死封锁第七层「猩红血肉巢穴」，是因为下面孕育着足以吞噬整个方舟的活体母皇。' },
        { speaker: 'hero', text: '既然封不住，那就彻底斩草除根。' }
      ]
    },

    // Chapter 7: Crimson (Act 2 Finale)
    ch_crimson_intro: {
      id: 'ch_crimson_intro',
      title: '第七章 · 入场通讯',
      lines: [
        { speaker: 'mo', text: '这里的墙壁在……呼吸？天啊，整层隔离区都变成了活生生的血肉组织。' },
        { speaker: 'xi', text: '生物读数完全超标！绯红始祖在靠整层巢穴共振再生，务必先清掉周围毒腺体压制它的节奏。' },
        { speaker: 'laotie', text: '别盯着那些蠕动的虫囊看！如果发现「血脉涌泉」，伤重就回血，满血还能汲取熵能和护盾。' },
        { speaker: 'hero', text: '越往深处压迫感越重……做好硬仗准备。' }
      ]
    },
    boss_crimson_pre: {
      id: 'boss_crimson_pre',
      title: '第七章 · 领主对峙',
      lines: [
        { speaker: 'scarlet_progenitor', text: '好香甜的熵血……回归母体吧，你的力量本该属于新生的血肉纪元。' },
        {
          speaker: 'hero',
          text: '（整片巢穴的心跳震耳欲聋，绯红始祖展开了遮蔽视野的血翼。）',
          choices: [
            {
              label: '「怪物，就在这里烧成灰吧！」',
              reply: [
                { speaker: 'scarlet_progenitor', text: '无知的火种……母皇的怒潮会把你溺死在猩红之海！' }
              ]
            },
            {
              label: '「旧纪元的悲剧，不会再继续了。」',
              reply: [
                { speaker: 'scarlet_progenitor', text: '旧纪元？它早已死透了！今日我将踩着你的骸骨重塑世界！' }
              ]
            }
          ]
        }
      ]
    },
    ch_crimson_clear: {
      id: 'ch_crimson_clear',
      title: '第二幕终章 · 尾声',
      lines: [
        { speaker: 'laotie', text: '成了！活体巢穴开始崩解，欧米茄遗留的那道隐患总算被你彻底拔除了！' },
        { speaker: 'mo', text: '第二幕禁区全数贯通！可……通讯器里突然响起了奇怪的低沉圣歌，来自更下方的第八层。' },
        { speaker: 'ling', text: '那是第三幕「终末灾核」的入口。深渊王座、朽骨圣堂，还有最后的灭世反应堆……就快到终点了，{hero}。' }
      ]
    },

    // Chapter 8: Abyss
    ch_abyss_intro: {
      id: 'ch_abyss_intro',
      title: '第八章 · 入场通讯',
      lines: [
        { speaker: 'mo', text: '这里的空气沉重得几乎无法呼吸。黑曜石王座悬浮在无底裂隙之上，连时间流速都变得扭曲。' },
        { speaker: 'lin', text: '当年修会正是顺着王座下的黑曜阶梯，把地核里的低语引到了圣堂……千万守住心神，{hero}。' },
        { speaker: 'laotie', text: '若遇到「深渊祭火盆」，务必上前点燃它——金焰会替你索敌，还会永久提升这趟征途的火力！' },
        { speaker: 'hero', text: '再深的渊薮，也挡不住回到地面看见阳光的路。' }
      ]
    },
    boss_abyss_pre: {
      id: 'boss_abyss_pre',
      title: '第八章 · 领主对峙',
      lines: [
        { speaker: 'abyss_sovereign', text: '凡尘之躯竟敢踏上王座之阶……你的勇气很可笑，却也令人动容。' },
        { speaker: 'hero', text: '让开路！我要去关闭地核里的熵漏。' },
        { speaker: 'abyss_sovereign', text: '想觐见终末之核，先证明你配得上这柄黑曜权杖吧！' }
      ]
    },
    ch_abyss_clear: {
      id: 'ch_abyss_clear',
      title: '第八章 · 尾声',
      lines: [
        { speaker: 'abyss_sovereign', text: '王座倾塌……去吧，行者。圣堂里的钟声，已替你敲响终曲。' },
        { speaker: 'mo', text: '深渊君主守着的那道石门开启了——第九层「朽骨灾厄圣堂」。只要打断大主教的圣咏，就能直抵反应堆核心！' },
        { speaker: 'ling', text: '稳住呼吸，只剩最后两章了！' }
      ]
    },

    // Chapter 9: Cathedral
    ch_cathedral_intro: {
      id: 'ch_cathedral_intro',
      title: '第九章 · 入场通讯',
      lines: [
        { speaker: 'mo', text: '倾颓的彩绘玻璃下洒着血色微光……灾厄大主教正把熵能的低语谱写成毁灭圣歌。' },
        { speaker: 'lin', text: '大主教是我昔日的导师。用他的圣咏调谐器加上老铁的高炉核心和主脑密文，就能打开最终反应堆的大门！' },
        { speaker: 'ling', text: '看到悬挂的「圣咏钟铃」了吗？一枪敲响它，净化波能震散全场敌弹，还能替你凝出半心蓝盾！' },
        { speaker: 'hero', text: '这首送葬曲，今天就由我来改写尾音。' }
      ]
    },
    boss_cathedral_pre: {
      id: 'boss_cathedral_pre',
      title: '第九章 · 领主对峙',
      lines: [
        { speaker: 'plague_archon', text: '跪下吧，迷途的羔羊。唯有拥抱灾厄圣咏，方能在灰烬中获得永生。' },
        { speaker: 'hero', text: '我宁愿在阳光下老去，也绝不要在朽骨堆里腐烂！' },
        { speaker: 'plague_archon', text: '亵渎者！承受疫病与弹幕的洗礼吧！' }
      ]
    },
    ch_cathedral_clear: {
      id: 'ch_cathedral_clear',
      title: '第九章 · 尾声',
      lines: [
        { speaker: 'system', text: '圣咏共鸣已中断。第十层「灭世地核反应堆」最终隔离门缓缓开启。' },
        { speaker: 'laotie', text: '{hero}……全营地的人都在篝火边守着通讯器等你。不管下面有多吓人，活着回来！' },
        { speaker: 'mo', text: '地核母炉的封印就在泰坦体内。这是最后一战了，灰烬纪元的黎明就托付给你了！' }
      ]
    },

    // Chapter 10: Core (True Finale)
    ch_core_intro: {
      id: 'ch_core_intro',
      title: '第十章 · 最终入场通讯',
      lines: [
        { speaker: 'narrator', text: '地球最深处，曾经点亮百年地下文明的聚变母炉，此刻化作了沸腾的雷光与熔岩之海。' },
        { speaker: 'ling', text: '场边的「过载电容柱」能一口气给你灌满 45 点熵能，还会射出双道聚变射线锁定最强目标！千万别浪费！' },
        { speaker: 'hero', text: '走过九层炼狱，终于站到你面前了。这一战，为零号避难所的所有人而战。' }
      ]
    },
    boss_core_pre: {
      id: 'boss_core_pre',
      title: '最终章 · 宿命决战',
      lines: [
        { speaker: 'doomsday_titan', text: '……你终于来了。吞噬了整座方舟的灯火，如今只剩你这最后一缕微光。' },
        {
          speaker: 'hero',
          text: '（地核反应堆在咆哮，末日泰坦高举聚变巨臂，足以碾碎整座避难所的威压席卷而来。）',
          choices: [
            {
              label: '「只要还有人在期待明天，微光就能焚尽黑夜！」',
              reply: [
                { speaker: 'doomsday_titan', text: '狂妄的蝼蚁——就让灭世聚变检验你的分量吧！' }
              ]
            },
            {
              label: '「把属于人类的火种，还给我！」',
              reply: [
                { speaker: 'doomsday_titan', text: '想要火种？先从我的熔炉核心里抢走再说！' }
              ]
            }
          ]
        }
      ]
    },
    ch_core_clear: {
      id: 'ch_core_clear',
      title: '终章 · 灰烬重燃',
      lines: [
        { speaker: 'narrator', text: '震耳欲聋的轰鸣渐次平息。末日泰坦庞大的身躯化作漫天金色光粒，失控的高维熵漏在耀眼的封印阵中缓缓闭合。' },
        { speaker: 'system', text: '警报解除——地核聚变母炉重新进入稳定循环，十层地下方舟能量读数恢复绿色。' },
        { speaker: 'mo', text: '信号恢复了！我们成功了，{hero}！地表辐射正在消退，云层裂隙里……有人拍到了久违的晨光！' },
        { speaker: 'lin', text: '圣堂的丧钟终于停了……谢谢你替我洗净了那首被玷污的圣咏。' },
        { speaker: 'ya', text: '十层方舟的测绘线全亮了！这是灰烬纪元最棒的一张地图！' },
        { speaker: 'jin', text: '干得漂亮，战士。你的成就徽章足够塞满整面战术墙了！' },
        { speaker: 'xi', text: '医疗舱的备药总算可以锁起来了……大家都等着你回来庆功呢。' },
        { speaker: 'laotie', text: '哈哈哈！老子这辈子没服过几个人，今天算彻底服你了！快回营地，我炖了热汤等你！' },
        { speaker: 'ling', text: '武器库给你留了最显眼的位置。以后要是想在「灾变」或「噩梦」难度里再刷两圈，随时叫我。' },
        { speaker: 'hero', text: '灰烬终会冷却，但只要灯火不灭，人类就永远有明天。——我们回家。' }
      ]
    },

    // Chapter 8: Clockwork
    ch_clockwork_intro: {
      id: 'ch_clockwork_intro',
      title: '第八章 · 入场通讯',
      lines: [
        { speaker: 'system', text: '通讯接通——坐标：第八层「齿轮发条墓穴」，旧世代精密时序地宫。' },
        { speaker: 'laotie', text: '好家伙，这底下的黄铜齿轮比整座避难所还大！据说这里是维护方舟同步时钟的中枢。' },
        { speaker: 'ling', text: '看见转动的「时序齿轮阀」了吗？打爆或按 [E] 触发，能一口气减缓敌群并震碎周边弹幕！' }
      ]
    },
    boss_clockwork_pre: {
      id: 'boss_clockwork_pre',
      title: '第八章 · 领主对峙',
      lines: [
        { speaker: 'chronos_automaton', text: '滴答……错误纪元已持续 12 年。启动发条校时与清除程序。' },
        { speaker: 'hero', text: '被锁死在过去的时间里，可救不了任何活着的人。把擒纵轮交出来！' },
        { speaker: 'chronos_automaton', text: '齿轮咬合——在永恒的倒计时里粉碎吧！' }
      ]
    },
    ch_clockwork_clear: {
      id: 'ch_clockwork_clear',
      title: '第八章 · 尾声',
      lines: [
        { speaker: 'ya', text: '「时序擒纵轮」到手！第二幕全部封锁终于彻底打通了。' },
        { speaker: 'mo', text: '奇怪的是，时钟日志里记录的熵漏频率，居然指向更深处的沉没水渠与辐射废都……' },
        { speaker: 'hero', text: '方舟比我们以为的还要庞大。整备完毕，继续向第三幕进发！' }
      ]
    },

    // Chapter 9: Sunken
    ch_sunken_intro: {
      id: 'ch_sunken_intro',
      title: '第九章 · 入场通讯',
      lines: [
        { speaker: 'xi', text: '湿度爆表，水里混着高浓度工业毒剂……这里是被遗弃的第九层「沉没毒水地铁」。' },
        { speaker: 'ya', text: '当心水面阴影里游动的潜行者，它们听得见每一次踩水声。' },
        { speaker: 'ling', text: '利用「高压涡轮闸」，一发掀起潮汐就能把满屋弹幕和敌人全冲开！' }
      ]
    },
    boss_sunken_pre: {
      id: 'boss_sunken_pre',
      title: '第九章 · 领主对峙',
      lines: [
        { speaker: 'leviathan_dredger', text: '轰隆——隧道归于深水。任何企图排干暗河的爬虫，都将被碾入淤泥！' },
        { speaker: 'hero', text: '这台失控的盾构巨兽正堵死圣堂下层的通道……今天必须在这里拆了它！' },
        { speaker: 'leviathan_dredger', text: '高压钻头已满载——沉没吧！' }
      ]
    },
    ch_sunken_clear: {
      id: 'ch_sunken_clear',
      title: '第九章 · 尾声',
      lines: [
        { speaker: 'xi', text: '暗河水位终于开始回落，「深水闸门密钥」也已经同步到避难所。' },
        { speaker: 'lin', text: '借助这枚闸门密钥，通往朽骨圣堂侧翼的暗道也即将打开……谢了，{hero}。' },
        { speaker: 'hero', text: '水路已通，接下来去直面辐射沙暴和深渊王座吧。' }
      ]
    },

    // Chapter 10: Radiant
    ch_radiant_intro: {
      id: 'ch_radiant_intro',
      title: '第十章 · 入场通讯',
      lines: [
        { speaker: 'system', text: '辐射警告——当前区域：第十层「辐射沙暴废都」，地表穹顶玻璃化遗迹。' },
        { speaker: 'jin', text: '这里的敌人穿着重型同位素护盾，硬拼很吃亏，多利用走位和「核能棱镜塔」打折射消耗！' },
        { speaker: 'hero', text: '刺眼的黄绿色沙暴……旧时代最后一座地面测试场竟然埋在方舟夹层里。' }
      ]
    },
    boss_radiant_pre: {
      id: 'boss_radiant_pre',
      title: '第十章 · 领主对峙',
      lines: [
        { speaker: 'helios_colossus', text: '核耀协议启动。未经授权者，将在烈阳的余烬中蒸发！' },
        { speaker: 'hero', text: '靠毁灭换来的太阳算什么光明？把你的核心熄灭吧！' },
        { speaker: 'helios_colossus', text: '接受辐射洗礼吧——！' }
      ]
    },
    ch_radiant_clear: {
      id: 'ch_radiant_clear',
      title: '第十章 · 尾声',
      lines: [
        { speaker: 'laotie', text: '这颗「同位素矩阵核」成色绝了！以后要是能闯进更高维度的镜渊迷宫，肯定派得上大用场。' },
        { speaker: 'mo', text: '雷达显示地核之下的空间读数正在剧烈扭曲……{hero}，深渊与反应堆之后恐怕还有更深的秘密。' },
        { speaker: 'hero', text: '不管还有多少层，我都奉陪到底。' }
      ]
    },

    // Chapter 14: Astral
    ch_astral_intro: {
      id: 'ch_astral_intro',
      title: '第十四章 · 入场通讯',
      lines: [
        { speaker: 'narrator', text: '地核封印解除的那一刻，裂缝并未彻底闭合——一条由破碎星光构筑的高维走廊悄然浮现。' },
        { speaker: 'mo', text: '天哪……这里已经脱离了地壳物理坐标！欢迎来到第十四层「碎星高维走廊」。' },
        { speaker: 'ling', text: '触发「碎星引力碑」可以把散落的敌人强行拽在一起，再引爆连续陨星——简直清屏神器！' }
      ]
    },
    boss_astral_pre: {
      id: 'boss_astral_pre',
      title: '第十四章 · 领主对峙',
      lines: [
        { speaker: 'astral_seraph', text: '凡尘之躯，竟敢踏足星骸边界？此地记录着方舟每一次轮回的覆灭。' },
        { speaker: 'hero', text: '如果注定覆灭，我就亲手改写这片星轨！' },
        { speaker: 'astral_seraph', text: '那就让我衡量你灵魂的重量吧，行者！' }
      ]
    },
    ch_astral_clear: {
      id: 'ch_astral_clear',
      title: '第十四章 · 尾声',
      lines: [
        { speaker: 'mo', text: '「碎星高维光环」已解析完毕！黑匣子里的最后一段加密坐标——指向了一座无限折叠的镜面回廊。' },
        { speaker: 'lin', text: '那里的回声像极了我们每个人的影子……务必守住自己的意志，{hero}。' },
        { speaker: 'hero', text: '真正的答案就在前方，我们离终局只剩两步了。' }
      ]
    },

    // Chapter 15: Mirror
    ch_mirror_intro: {
      id: 'ch_mirror_intro',
      title: '第十五章 · 入场通讯',
      lines: [
        { speaker: 'ya', text: '我的测绘仪全乱套了！第十五层「镜渊悖论回廊」每走一步都会折射出无数条假路。' },
        { speaker: 'jin', text: '别盯着镜子里的自己发呆——击碎「折射棱镜柱」能给你加护盾并齐射追踪晶刃！' },
        { speaker: 'hero', text: '不管是真身还是倒影，挡路的全部击碎就是。' }
      ]
    },
    boss_mirror_pre: {
      id: 'boss_mirror_pre',
      title: '第十五章 · 领主对峙',
      lines: [
        { speaker: 'paradox_reflection', text: '你真以为自己是第一个走到这里的「{hero}」吗？我映照着你每一次倒下的执念。' },
        { speaker: 'hero', text: '哪怕失败过一千次，此刻站在这里握紧武器的也是我！' },
        { speaker: 'paradox_reflection', text: '那么——在碎裂的镜光中战胜你自己吧！' }
      ]
    },
    ch_mirror_clear: {
      id: 'ch_mirror_clear',
      title: '第十五章 · 尾声',
      lines: [
        { speaker: 'mo', text: '「悖论折射晶镜」到手！与地核火种、碎星光环共鸣后，第十六层——「零点奇点圣域」的大门已经显形！' },
        { speaker: 'laotie', text: '全避难所的灯火都在为你闪烁呢，{hero}。去吧，把这场永无止境的灾变彻底画上句号！' },
        { speaker: 'hero', text: '零点奇点……我来了。' }
      ]
    },

    // Chapter 16: Singularity (True Finale)
    ch_singularity_intro: {
      id: 'ch_singularity_intro',
      title: '第十六章 · 真终局通讯',
      lines: [
        { speaker: 'narrator', text: '万象归零，色彩与重力在此坍缩成唯一的金色光环。人类文明最后也是最初的考场，就在眼前。' },
        { speaker: 'system', text: '终局警告——已抵达第十六层「零点奇点圣域」，常规救援信标无法穿透此界。' },
        { speaker: 'jin', text: '场上的「现实锚定桩」是你唯一的支点——触发它能净化全屏弹幕并灌满护盾与熵能！' },
        { speaker: 'mo', text: '无论发生什么，避难所里的所有人都相信你。带我们回到真正的黎明吧，{hero}！' }
      ]
    },
    boss_singularity_pre: {
      id: 'boss_singularity_pre',
      title: '真终局 · 奇点审判',
      lines: [
        { speaker: 'architect_of_ash', text: '欢迎来到零点奇点，{hero}。十六层方舟不过是我筛选火种的熔炉——毁灭与新生，本就同源。' },
        {
          speaker: 'hero',
          text: '（金色与猩红的星环在虚空中交错旋转，最终意志正在等待你的回应。）',
          choices: [
            {
              label: '「人类不需要被施舍的审判，未来由我们亲手夺回！」',
              reply: [
                { speaker: 'architect_of_ash', text: '桀骜不驯的微光……很好！那就用你一路淬炼的全部力量，击碎奇点证明给我看！' }
              ]
            },
            {
              label: '「就算灰烬重重，我也绝不交出避难所里的那一盏灯。」',
              reply: [
                { speaker: 'architect_of_ash', text: '可笑又滚烫的执念……既如此，便让终焉之环来检验你的誓言吧！' }
              ]
            }
          ]
        }
      ]
    },
    ch_singularity_clear: {
      id: 'ch_singularity_clear',
      title: '真结局 · 新纪元创世火种',
      lines: [
        { speaker: 'narrator', text: '金色奇点在沉默中缓缓坍缩，随即迸发出前所未有的温暖光潮。十六层地下方舟的裂隙一寸寸愈合，漫长而冰冷的灰烬纪元终于迎来终结。' },
        { speaker: 'system', text: '全域播报——高维熵漏归零，大气辐射衰减率突破临界值，地表重返宜居阈值。' },
        { speaker: 'mo', text: '我们做到了……真正的黎明来了，{hero}！所有十六层的观测记录，全部变成了新纪元的第一页！' },
        { speaker: 'laotie', text: '哈哈哈！老子这辈子没服过谁，以后地表第一座铁匠铺就挂你的名字！' },
        { speaker: 'ling', text: '战利品仓库已经满载荣耀，随时欢迎回来挑战高热度契约和每日裂隙！' },
        { speaker: 'xi', text: '医疗舱终于可以彻底熄灯了……欢迎回家，我们的英雄。' },
        { speaker: 'ya', text: '十六层大地图全线点亮！这一次，我要去画真正的蓝天和原野了！' },
        { speaker: 'lin', text: '不再有灾厄的钟声，只有风和晨光……谢谢你，{hero}。' },
        { speaker: 'jin', text: '最高远征勋章已归你所有。向你致敬，新纪元的开拓者！' },
        { speaker: 'hero', text: '这束火种属于每一个熬过黑夜的人。——新纪元，开始了。' }
      ]
    },

    // --- 4 Side Chapter Story Scenes ---
    ch_side_ashen_market_intro: {
      id: 'ch_side_ashen_market_intro',
      title: '支线一 · 灰烬黑市暗巷',
      lines: [
        { speaker: 'ya', text: '我沿着废空堡垒的排风管道摸到一处地下黑市！里面藏着传说中的专属武装【鎏金左轮】，{hero}，值不值得闯一趟？' },
        { speaker: 'ling', text: '看见发光的「走私军火箱」直接打爆它，不但能清空敌弹还会爆出成堆赏金！' }
      ]
    },
    boss_side_ashen_market_pre: {
      id: 'boss_side_ashen_market_pre',
      title: '支线首领 · 黄金掮客',
      lines: [
        { speaker: 'gilded_broker', text: '不买门票就闯进我的账房？{hero}，你的悬赏金刚好够填平本季度的赤字！' },
        { speaker: 'hero', text: '账本和军火，今天我全收下了。' }
      ]
    },
    ch_side_ashen_market_clear: {
      id: 'ch_side_ashen_market_clear',
      title: '支线一通关 · 黑市掌控',
      lines: [
        { speaker: 'ling', text: '漂亮！把【鎏金左轮】带回避难所仓库吧，以后出征可以直接装备！' }
      ]
    },
    ch_side_clock_vault_intro: {
      id: 'ch_side_clock_vault_intro',
      title: '支线二 · 悖论金库秘室',
      lines: [
        { speaker: 'mo', text: '观测密钥意外解码了一扇旧纪元中央金库的大门——里面封存着专属兵器【时序光矛】！' },
        { speaker: 'jin', text: '小心里面的折射棱镜，触发「时空折射仪」可以反过来把敌群全部减速！' }
      ]
    },
    boss_side_clock_vault_pre: {
      id: 'boss_side_clock_vault_pre',
      title: '支线首领 · 金库终极守卫',
      lines: [
        { speaker: 'aegis_warden', text: '警告：未经授权的熵契生命体。启动最高级别时序棱镜清除协议。' }
      ]
    },
    ch_side_clock_vault_clear: {
      id: 'ch_side_clock_vault_clear',
      title: '支线二通关 · 金库解封',
      lines: [
        { speaker: 'mo', text: '悖论金库的珍稀数据与【时序光矛】全都到手了，太棒了 {hero}！' }
      ]
    },
    ch_side_crimson_arena_intro: {
      id: 'ch_side_crimson_arena_intro',
      title: '支线三 · 猩红角斗血渊',
      lines: [
        { speaker: 'jin', text: '猩红隔离封门背后藏着一座地下角斗场，连胜狂潮就能挑战「猩红角斗皇」并夺取【血月断刃】！' },
        { speaker: 'laotie', text: '点燃场上的「血誓火盆」能炸退敌群还能回护盾，打得越猛越爽！' }
      ]
    },
    boss_side_crimson_arena_pre: {
      id: 'boss_side_crimson_arena_pre',
      title: '支线首领 · 猩红角斗皇',
      lines: [
        { speaker: 'crimson_emperor', text: '哈哈哈哈！终于来了个像样的挑战者！{hero}，让这座血渊见证谁才是真正的冠军！' }
      ]
    },
    ch_side_crimson_arena_clear: {
      id: 'ch_side_crimson_arena_clear',
      title: '支线三通关 · 血渊冠军',
      lines: [
        { speaker: 'laotie', text: '连猩红角斗皇都被你砍翻了！这把【血月断刃】配你正好！' }
      ]
    },
    ch_side_eclipse_spire_intro: {
      id: 'ch_side_eclipse_spire_intro',
      title: '支线四 · 日蚀尖塔禁域',
      lines: [
        { speaker: 'lin', text: '黑曜王座之外还矗立着一座被抹去记录的「日蚀尖塔」……黑日之下沉睡着最强支线兵器【日蚀湮灭炮】。' },
        { speaker: 'mo', text: '这是整座地牢除零点奇点外最凶险的秘境，千万善用「日蚀方尖碑」清弹，保重 {hero}！' }
      ]
    },
    boss_side_eclipse_spire_pre: {
      id: 'boss_side_eclipse_spire_pre',
      title: '支线巅峰 · 日蚀先驱',
      lines: [
        { speaker: 'eclipse_harbinger', text: '凡人竟敢直视黑日日冕？便让你在永恒日蚀的辉光中化作尘埃吧！' }
      ]
    },
    ch_side_eclipse_spire_clear: {
      id: 'ch_side_eclipse_spire_clear',
      title: '支线四通关 · 黑日陨落',
      lines: [
        { speaker: 'lin', text: '黑日消散了……{hero}，你连这片禁忌尖塔都彻底征服了！' }
      ]
    }
  };

  function getCurrentQuest(saveData) {
    const cleared = (saveData && saveData.clearedBiomes) || {};
    let clearedCount = 0;
    let firstUncleared = null;
    for (const q of MAIN_QUESTS) {
      if ((cleared[q.biomeId] || 0) > 0) clearedCount++;
      else if (!firstUncleared) firstUncleared = q;
    }
    if (!firstUncleared) {
      return {
        actTitle: '真终局达成',
        step: MAIN_QUESTS.length,
        total: MAIN_QUESTS.length,
        totalCount: MAIN_QUESTS.length,
        clearedCount: MAIN_QUESTS.length,
        targetBiomeId: 'singularity',
        title: '全十六层终焉破晓',
        objective: '已完成全部四幕 16 座地下城！可挑战每日裂隙与高热度灾变契约。',
        completedAll: true
      };
    }
    return {
      actTitle: firstUncleared.actTitle,
      step: firstUncleared.index,
      total: MAIN_QUESTS.length,
      totalCount: MAIN_QUESTS.length,
      clearedCount,
      targetBiomeId: firstUncleared.biomeId,
      title: firstUncleared.title,
      objective: firstUncleared.objective,
      completedAll: false
    };
  }

  function buildNpcDialogue(stationId, saveData) {
    const q = getCurrentQuest(saveData);
    const progText = q.completedAll
      ? '十层封印都被你稳住了，整个营地都把你当传说呢！'
      : `眼下主线正卡在【${q.actTitle}】「${q.title}」——${q.objective}`;

    if (stationId === 'hub_upgrade') {
      return {
        id: 'npc_laotie',
        title: '强化导师 · 老铁',
        lines: [
          {
            speaker: 'laotie',
            text: `{hero}，带回多少灵魂碎片啦？${progText}`,
            choices: [
              { label: '打开强化工坊', action: 'open_upgrade' },
              {
                label: '聊聊你的过去与当前战况',
                reply: [
                  { speaker: 'laotie', text: '大坍缩前我就在第三层「熔核废铁炼狱」看炉子。那时候钢铁是为了造避难所，谁想到有一天会变成要命的怪物。' },
                  {
                    speaker: 'laotie',
                    text: '只要把碎片交给我的铁砧，就能永久抬高生命、攻击、暴击与爆破底子。怎么，现在就整备一下？',
                    choices: [
                      { label: '这就去强化', action: 'open_upgrade' },
                      { label: '待会儿再来' }
                    ]
                  }
                ]
              },
              { label: '先逛逛营地' }
            ]
          }
        ]
      };
    }

    if (stationId === 'hub_armory') {
      return {
        id: 'npc_ling',
        title: '军械师 · 零',
        lines: [
          {
            speaker: 'ling',
            text: `哟，{hero}！刚替你擦亮了几把家伙，想换把武器拿右侧木桩试试准星吗？`,
            choices: [
              { label: '🔧 打开武器改造工坊（永久升级武器 Lv.1~5）', action: 'open_armory' },
              { label: '切换试装武器（测试木桩）', action: 'cycle_armory' },
              {
                label: '询问枪械改装与关卡机关',
                reply: [
                  { speaker: 'ling', text: '地牢里的射击手感和旧时代可不一样——方向键也能八向连射，打中敌人还会有命中标记提示暴击！' },
                  {
                    speaker: 'ling',
                    text: '每章都有专属机关：避难所蒸汽阀、菌林孢子菇、冰库液氮罐、赛博 EMP 塔……看见直接开枪引爆就行，省心又解压！',
                    choices: [
                      { label: '给我换把趁手的', action: 'cycle_armory' },
                      { label: '谢了，回头见' }
                    ]
                  }
                ]
              },
              { label: '暂时不用' }
            ]
          }
        ]
      };
    }

    if (stationId === 'hub_codex') {
      return {
        id: 'npc_mo',
        title: '档案官 · 墨',
        lines: [
          {
            speaker: 'mo',
            text: `欢迎回来，{hero}。${progText}`,
            choices: [
              { label: '翻阅末世图鉴', action: 'open_codex' },
              { label: '查看世界观与主线记录', action: 'open_lore' },
              {
                label: '聊聊大坍缩的秘密',
                reply: [
                  { speaker: 'mo', text: '从我拼凑的残卷来看，2147 年的高维熵漏并非单纯事故——「零号观测者」修会似乎在刻意等待一位能驾驭熵能的契约者。' },
                  {
                    speaker: 'mo',
                    text: '我已经把四篇纪元背景和每一章的通讯回放都整理进了「世界与主线」档案，你想随时翻阅重温吗？',
                    choices: [
                      { label: '打开档案', action: 'open_lore' },
                      { label: '我明白了' }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      };
    }

    if (stationId === 'hub_skills') {
      return {
        id: 'npc_jin',
        title: '战术教官 · 烬',
        lines: [
          {
            speaker: 'jin',
            text: `{hero}，别只顾着扣扳机。自由选配主动技与秘技 [R]，再把它们升到满级，才是通关深层的关键！`,
            choices: [
              { label: '打开技能工坊（购买/升级/装配）', action: 'open_skills' },
              { label: '查看成就殿堂与奖励', action: 'open_achievements' },
              {
                label: '请教技能搭配建议',
                reply: [
                  { speaker: 'jin', text: '喜欢贴脸就配「龙炎斩 + 圣盾力场」；想安逸清场推荐「雷霆哨塔 + 奇点黑洞」，拉怪聚拢一锅端！' },
                  {
                    speaker: 'jin',
                    text: '完成特定成就还能免费解锁隐藏技能【猩红虹吸】和【烈阳裁决】——去看看还差什么吧。',
                    choices: [
                      { label: '立刻看看成就', action: 'open_achievements' },
                      { label: '明白，谢了教官' }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      };
    }

    if (stationId === 'hub_stash') {
      return {
        id: 'npc_xi',
        title: '储藏与医护官 · 汐',
        lines: [
          {
            speaker: 'xi',
            text: `回来啦，{hero}。地牢里带出来的武器和遗物我都帮你锁在无菌仓库里呢，出征前想带上哪件？`,
            choices: [
              { label: '打开战利品仓库（装配带入）', action: 'open_stash' },
              { label: '前往灵魂熔炉（祈愿/淬炼）', action: 'open_upgrade' },
              {
                label: '聊聊前冰库与带出机制',
                reply: [
                  { speaker: 'xi', text: '每次结算时，胜利能带出 2 件武器/遗物，哪怕战败也能抢救 1 件！去老铁那升级「行囊扩容」就能同时带 3 件遗物进场。' },
                  {
                    speaker: 'xi',
                    text: '对了，如果对下一次出征没底，也可以去灵魂熔炉试试手气，说不定能直接淬炼出稀有神兵。',
                    choices: [
                      { label: '整理我的仓库', action: 'open_stash' },
                      { label: '谢谢汐' }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      };
    }

    return null;
  }

  function buildCitizenDialogue(survivor, saveData) {
    if (!survivor || !survivor.name) return null;
    const traits = (XLY.City && XLY.City.SURVIVOR_TRAITS) || [];
    const tr = traits.find((t) => t.id === survivor.trait) || { id: 'artisan', name: '聚落工匠', desc: '踏实能干' };
    const roleMap = { gather: '建材采集', pray: '圣坛祈祷', scout: '荒原侦察', idle: '休整待命' };
    const roleEmojiMap = { gather: '🪵', pray: '🙏', scout: '🧭', idle: '☕' };
    const roleLabel = roleMap[survivor.role] || '建材采集';
    const badge = roleEmojiMap[survivor.role] || '民';
    const mood = Math.max(10, Math.min(100, Math.round(Number(survivor.mood) || 80)));
    const loyalty = Math.max(10, Math.min(100, Math.round(Number(survivor.loyalty) || 70)));
    const lv = Math.max(1, Math.floor(Number(survivor.level) || 1));

    let hash = 0;
    for (let i = 0; i < survivor.name.length; i++) hash = (hash * 31 + survivor.name.charCodeAt(i)) % 997;

    const sp = {
      id: survivor.id || 'citizen',
      name: `聚落子民 · ${survivor.name}`,
      role: `Lv.${lv} ${tr.name} · ${roleLabel} · 士气${mood}%`,
      badge,
      color: survivor.color || '#fde047',
      pitch: 380 + (hash % 220)
    };

    const traitOpenings = {
      artisan: `{hero}！木桩和钢梁我都检查过一遍啦，只要你在，这座营地就塌不了。`,
      zealot: `愿不灭篝火护佑你，{hero}。今天圣坛的火焰烧得格外安稳呢。`,
      scavenger: `嘘——我刚才好像听到东面荒原还有补给信号，随时都能出发寻宝！`,
      medic: `{hero}，别太拼命啦，出门前记得把护盾和料理都备齐，大家都很担心你。`,
      mechanic: `嘿嘿，新拆下来的伺服阀超好用！再给兵工厂运点合金，火力还能再翻一番！`,
      oracle: `昨夜的星轨和奇点光晕对上啦，{hero}……深渊里的敌人正在变强，务必小心。`
    };
    const traitStories = {
      artisan: '旧纪元崩溃前我是修桥工，没想到现在也能用双手替大家搭起遮风挡雨的家。',
      zealot: '大坍缩那天我以为光再也不会亮了，直到远远看见你点起的那簇营火。',
      scavenger: '废土虽然凶险，可只要顺着老地铁的通风管道摸过去，总能捡到好东西！',
      medic: '最近避难所里有人睡得越来越踏实了，大家都说这全靠你一次次从裂隙带回希望。',
      mechanic: '我偷偷改造了铁锅的鼓风管，阿暖炒菜都香了好几个度呢！',
      oracle: '无尽狂潮的波动频率每隔几波就会切换一次维度……如果扛不住，就多收集经验晶核快速升级！'
    };

    const city = XLY.City && saveData ? XLY.City.ensureCity(saveData) : null;
    const ind = XLY.Indie && saveData ? XLY.Indie.ensureIndie(saveData) : null;
    const hasColossus = Boolean(city && city.plots && city.plots.some((p) => p && p.id === 'colossus_monument'));
    const hasArmory = Boolean(city && city.plots && city.plots.some((p) => p && p.id === 'war_armory'));
    const hasBonfire = Boolean(city && city.plots && city.plots.some((p) => p && p.id === 'bonfire_plaza'));

    let extraGreet = '';
    if (ind && ind.activeMeal) extraGreet = `对了，闻到灶坊那边飘来的「${ind.activeMeal.name}」香味了，祝你出征凯旋！`;
    else if (hasColossus) extraGreet = '每天抬头看到那座巨神雕像，大家干活都有使不完的劲儿！';
    else if (hasArmory) extraGreet = '兵工厂叮叮当当响了一整天，下回地牢里的怪物肯定够它们受的。';
    else if (hasBonfire) extraGreet = '晚上围着篝火广场唱歌的时候，大家都觉得末世也没那么冷啦。';
    else if (mood >= 90) extraGreet = '大家最近心情好极了！';
    else if (mood < 60) extraGreet = '大家有点疲惫了，要是有空能办场大锅饭盛宴就好了。';

    const greeting = `${traitOpenings[tr.id] || traitOpenings.artisan}${extraGreet ? '\n' + extraGreet : ''}`;
    const storyText = traitStories[tr.id] || traitStories.artisan;

    const canGift = loyalty >= 75 && !survivor.giftedThisVisit;
    const giftLabelMap = {
      artisan: '🪵+10 木材',
      mechanic: '🔩+8 合金',
      scavenger: '✦+8 灵魂碎片',
      oracle: '⚡+4 晶核',
      medic: '🍖+3 鲜鱼食材',
      zealot: '🙏+14 信念'
    };
    const giftDesc = giftLabelMap[tr.id] || '🪵+10 木材';
    const hasIngredients = Boolean(ind && (ind.ingredients || 0) >= 2);

    const chatReply = canGift
      ? [
          { speaker: sp, text: storyText },
          {
            speaker: sp,
            text: `对了 {hero}，这是我悄悄攒下来的一点心意（${giftDesc}），请一定收下！`,
            choices: [
              { label: `🎁 收下${survivor.name}的心意（${giftDesc}）`, action: 'citizen_gift' },
              { label: '你留着吧，保护好自己' }
            ]
          }
        ]
      : [
          { speaker: sp, text: storyText },
          {
            speaker: sp,
            text: hasIngredients
              ? `聊着聊着肚子都有点咕咕叫啦……{hero}，能分我点鲜鱼食材加个餐吗？`
              : `好啦，不耽误{hero}正事了。等回头钓到新鲜鱼儿，咱们再一起尝尝！`,
            choices: hasIngredients
              ? [
                  { label: '🍖 分给TA 2份食材加餐（士气回满 · 忠诚+22 · 🙏+14）', action: 'citizen_treat' },
                  { label: '下次一定补上！' }
                ]
              : [
                  { label: '没问题，回头带大鱼回来' }
                ]
          }
        ];

    return {
      id: `citizen_${survivor.id}`,
      title: `子民 · ${survivor.name}`,
      lines: [
        {
          speaker: sp,
          text: greeting,
          choices: [
            {
              label: '✨ 摸头鼓舞，夸夸TA（士气+14 · 忠诚+10 · 🙏+4）',
              action: 'citizen_inspire',
              reply: [{ speaker: sp, text: `嘿嘿，被{hero}这么夸奖，感觉浑身都是劲儿啦！我一定会拼尽全力守好聚落！` }]
            },
            {
              label: `🛠 调整聚落岗位（当前：${roleLabel}）`,
              reply: [
                {
                  speaker: sp,
                  text: `随时听候安排，{hero}！需要我现在去负责哪一项工作？`,
                  choices: [
                    { label: '🪵 调去采集建材', action: 'citizen_role_gather' },
                    { label: '🙏 调去圣坛祈祷', action: 'citizen_role_pray' },
                    { label: '🧭 调去荒原侦察', action: 'citizen_role_scout' },
                    { label: '先维持现状' }
                  ]
                }
              ]
            },
            {
              label: '💬 聊聊近况 / 收下心意',
              reply: chatReply
            },
            {
              label: '👋 辛苦了，继续忙吧',
              reply: [{ speaker: sp, text: `一路平安，{hero}！聚落的灯火会一直等着你回来！` }]
            }
          ]
        }
      ]
    };
  }

  const HUB_EVENTS = [
    {
      id: 'wandering_smuggler',
      title: '神秘走私客「影鸦」',
      zoneKey: 'hub',
      x: 544, y: 472,
      icon: '🕶',
      color: '#c084fc',
      badge: '鸦',
      role: '黑市走私客',
      desc: '一名披着防辐斗篷的陌生人悄悄靠在营地南侧，兜售来路不明的废土稀货。',
      prompt: '嘿，{hero}。我刚从封锁线外搞到一批硬通货，想做笔交易吗？',
      choices: [
        { label: '✦ 花费 20 碎片换取大批建材（🪵+32 🔩+24 ⚡+8）', reply: '爽快！这批货比金子还沉，好好建设你们的聚落吧。' },
        { label: '💬 套问废土情报（免费获 ✦+18 灵魂碎片）', reply: '算你眼尖，这点裂隙碎屑就算见面礼啦。' },
        { label: '🚫 礼貌驱离（🙏+22 信念 · 居民士气+15）', reply: '行吧行吧，有规矩的营地倒也难得，后会有期。' }
      ]
    },
    {
      id: 'refugee_knock',
      title: '风雪流民求援',
      zoneKey: 'hub',
      x: 342, y: 318,
      icon: '🧣',
      color: '#38bdf8',
      badge: '援',
      role: '荒原流民',
      desc: '一名衣衫单薄的幸存者抱着工具箱敲响了避难所大门，眼中带着求生的期盼。',
      prompt: '{hero}大人……外面的夜雾越来越冷了，能不能收留我们一起活下去？',
      choices: [
        { label: '🏠 接纳入聚落（空位则免费入驻，满员获 🪵+24 🙏+18）', reply: '谢谢！我什么苦活累活都肯干，一定不会白吃饭！' },
        { label: '🍖 拿出 2 份鲜鱼热汤款待（全员士气100% · ✦+30 🙏+24）', reply: '好久没喝过热乎的鱼汤了……愿不灭篝火永远照着你们！' },
        { label: '🧭 指引去临近哨站并赠盘缠（🪵+14 🔩+10）', reply: '明白，谢谢你告诉我们安全路线，这些零件就送给你吧。' }
      ]
    },
    {
      id: 'meteor_fall',
      title: '裂隙星陨坠落',
      zoneKey: 'hub_citadel',
      x: 544, y: 412,
      icon: '☄',
      color: '#fb7185',
      badge: '陨',
      role: '高能星陨',
      desc: '一颗散发暗红光晕的裂隙陨石砸落在聚落空地上，四周空气嗡嗡震颤。',
      prompt: '这颗星陨核心仍在脉动，蕴含着危险却极其诱人的高维能量……',
      choices: [
        { label: '⛏ 强行开采晶核（⚡+12 晶核 · ✦+24 碎片）', reply: '伴随着耀眼的碎裂声，高纯度聚变晶核源源不断滚落而出！' },
        { label: '📜 协同档案官解析（下次出征暴击赐福 · ✦+16）', reply: '解析完成！奇点波长已被记录，下次出征将获得暴击加持！' },
        { label: '🛡 安全封印净化（🙏+26 信念 · 🔩+14 合金）', reply: '刺耳的震颤平息了，聚落居民纷纷松了口气并送上敬意。' }
      ]
    },
    {
      id: 'citizen_dispute',
      title: '聚落理念争执',
      zoneKey: 'hub_citadel',
      x: 348, y: 312,
      icon: '⚖',
      color: '#fde047',
      badge: '议',
      role: '居民议事',
      desc: '工匠们想扩建武器坊，祈祷者们却坚持增筑圣坛，两派人正等着首领拍板。',
      prompt: '{hero}，今天的物资配额有限，您认为应该优先投入哪一边？',
      choices: [
        { label: '🔩 支持工坊扩建（🪵+32 木材 · 🔩+20 合金）', reply: '太好了！锤子已经抡起来了，保证给你造出更结实的家！' },
        { label: '🙏 支持圣坛祈愿（🙏+36 信念 · 居民忠诚+8）', reply: '众人低声吟唱，暖金色的信仰波纹缓缓荡开。' },
        { label: '🍖 拿出 2 份食材办和解宴（全员士气100% · 忠诚+15 · ✦+25）', reply: '大家围坐一团笑开了花，分歧在一碗鲜鱼炖汤里烟消云散！' }
      ]
    },
    {
      id: 'abyss_whisperer',
      title: '深渊低语行商',
      zoneKey: 'hub',
      x: 742, y: 318,
      icon: '👁',
      color: '#a855f7',
      badge: '渊',
      role: '异界行商',
      desc: '一道若有若无的紫色虚影停在东侧暗影中，空气里弥漫着冰冷的臭氧味。',
      prompt: '你杀死了那么多地牢眷属……要不要用一点「信念」，换取撕裂深渊的力量？',
      choices: [
        { label: '🔥 缔结暗影契约（🙏-18 信念 → ✦+48 碎片 · 狂怒赐福）', reply: '契约达成。下一次踏入裂隙时，敌人会尝到真正的恐惧。' },
        { label: '⚡ 以晶光驱散低语（⚡+8 晶核 · 🙏+16 信念）', reply: '虚影发出不甘的叹息，化作漫天湛蓝星尘散去。' },
        { label: '👋 淡然拒绝（✦+10 碎片）', reply: '真是个克制的猎人……期待我们下次在深渊相见。' }
      ]
    },
    {
      id: 'bountiful_shoal',
      title: '暗河荧光鱼汛',
      zoneKey: 'hub_fishing',
      x: 616, y: 228,
      icon: '🐟',
      color: '#22d3ee',
      badge: '汛',
      role: '荧光鱼群',
      desc: '暗河水面突然涌现成群闪烁蓝金微光的珍稀鱼影，老钓客兴奋地朝你挥手！',
      prompt: '快看水面！十年难遇的荧光鱼汛来啦，趁现在赶紧捞一把！',
      choices: [
        { label: '✨ 收集发光诱饵（诱饵+5 · 🍖+4 鲜鱼食材）', reply: '这下甩竿几乎把把咬钩，大鱼都跑不掉啦！' },
        { label: '🎣 撒网大丰收（🍖+6 鲜鱼食材 · 🪵+15 木材）', reply: '满满一大筐荧光肥鱼，顺带还捞上来几根漂流好木！' },
        { label: '🙏 分发给全营加餐（🙏+24 信念 · 全员士气+12）', reply: '整个避难所都飘起了鱼鲜味，大伙干活更卖力了！' }
      ]
    },
    {
      id: 'master_chef_visit',
      title: '流浪厨神切磋',
      zoneKey: 'hub_kitchen',
      x: 422, y: 274,
      icon: '👨‍🍳',
      color: '#fb923c',
      badge: '厨',
      role: '流浪厨神',
      desc: '一位背着巨型玄铁锅的旅人闯进了末世灶坊，正饶有兴致地盯着炉火。',
      prompt: '哈哈，闻到好手艺的香气了！借我点柴火或食材，我露一手压箱底绝活！',
      choices: [
        { label: '🪵 添柴 14 木材请教秘方（免费获得「赤焰炖锅」出征增益 + 🙏+15）', reply: '火候到位！这锅赤焰炖锅保你在地牢里战意沸腾！' },
        { label: '🍖 交换 2 份秘制食材（✦+36 碎片 · 🙏+16 信念）', reply: '绝佳的暗河鲜味！这些碎片是我走遍废土换来的，归你了！' },
        { label: '👀 虚心旁观偷师（免费获 🍖+3 鲜鱼食材）', reply: '不错不错，学得挺快，这几份备菜就留给你练手啦！' }
      ]
    },
    {
      id: 'relic_appraiser',
      title: '旧纪元古董鉴宝师',
      zoneKey: 'hub',
      x: 544, y: 256,
      icon: '🏺',
      color: '#fbbf24',
      badge: '鉴',
      role: '古董鉴宝师',
      desc: '一名戴着单筒目镜的老学者推着满载密封箱的手推车来到了避难所中心。',
      prompt: '{hero}！我刚清理完旧纪元地下金库，这里有三份战利品供你挑选！',
      choices: [
        { label: '📦 领取聚落补给箱（🪵+26 🔩+22 ⚡+6）', reply: '明智的选择，基建才是末世最稳的靠山！' },
        { label: '✦ 领取封印灵魂匣（✦+34 灵魂碎片）', reply: '这盒高纯碎片足够让老铁给你强化好几次啦！' },
        { label: '🔮 鉴定无名遗物（随机遗物入库仓库 · ✦+14）', reply: '运气真好！这件旧纪元珍品已经妥善存进你的仓库了！' }
      ]
    }
  ];

  function buildHubEventDialogue(eventId) {
    const ev = HUB_EVENTS.find((x) => x.id === eventId);
    if (!ev) return null;
    const sp = {
      id: `he_${ev.id}`,
      name: ev.title,
      role: ev.role || '避难所特殊事件',
      badge: ev.badge || '!',
      color: ev.color || '#fde047',
      pitch: 420
    };
    return {
      id: `hub_event_${ev.id}`,
      title: ev.title,
      lines: [
        {
          speaker: sp,
          text: `${ev.desc}\n\n${ev.prompt}`,
          choices: ev.choices.map((ch, idx) => ({
            label: ch.label,
            action: `hub_event_choice_${idx}`,
            reply: [{ speaker: sp, text: ch.reply }]
          }))
        }
      ]
    };
  }

  XLY.StoryData = {
    WORLD_LORE,
    SPEAKERS,
    MAIN_QUESTS,
    SCENES,
    HUB_EVENTS,
    getCurrentQuest,
    buildNpcDialogue,
    buildCitizenDialogue,
    buildHubEventDialogue
  };
})(globalThis);
