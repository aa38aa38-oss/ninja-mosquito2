// 遊戲設定：劇情文字、角色、部位區塊、梗與數值都在這裡改。
const CONFIG = {
  title: "幫彥棠吸出來",

  // 開場劇情：每個 scene 的 lines 會一行一行慢慢打出來
  intro: [
    {
      scene: "galaxy",
      caption: "宇宙銀河 ・ 訂單受理中心",
      lines: [
        "公元 2026 年 12 月 20 日",
        "藍星上的彥棠，此刻頭很痛、壓力很大。",
        "他向偉大的宇宙發送訂單：",
        "「阿德救救我……」"
      ],
      orderAt: 3          // 打到第幾行時（從 0 起算）跳出「宇宙訂單」
    },
    {
      scene: "ade",
      caption: "銀河彼端",
      lines: [
        "銀河彼端的大善人——阿德，收到了這張訂單。",
        "他高舉寶劍，當場做出決定：",
        "「派出吸友特戰隊！」"
      ]
    },
    {
      scene: "voyage",
      caption: "航行紀錄 ・ 目的地：藍星",
      lines: [
        "吸友特戰隊登上專屬太空船，全速前進。",
        "任務代號只有一個——拯救彥棠！"
      ]
    }
  ],

  ending: [
    {
      scene: "relief",
      caption: "藍星 ・ 任務結束",
      lines: [
        "頭痛，被吸出來了。",
        "壓力，也被吸出來了。",
        "彥棠：「呼……舒服多了，謝謝阿德！」"
      ]
    },
    {
      scene: "galaxy",
      caption: "宇宙銀河 ・ 訂單受理中心",
      lines: [
        "宇宙銀河通知：訂單已完成。",
        "吸友特戰隊，任務圓滿達成！"
      ]
    }
  ],

  // 玩家基本能力；每位隊員的 stats 會覆蓋
  // power＝吸血量、itch＝讓彥棠發癢的速度、ultGain＝大招集氣
  base: { hp: 8, speed: 1, power: 1, itch: 1, ultGain: 1 },

  // 五位隊員。若 assets/hero1.png ~ hero5.png 存在，會自動取代內建角色圖
  heroes: [
    { id: "hero1", name: "隊長・斑紋", title: "黑金王者", quote: "蚊子界的肌肉，由我領導！", shout: "隊長就位！", tag: "號召", icon: "🌟", skill: "隊長號召", perk: "開場大招先集 40%，之後集氣再快 35%", stats: { ultGain: 1.35, ultStart: 40 }, color: "#37474f", accent: "#ffd54f", skin: "#d99a6c", hair: "horns", pose: "flex" },
    { id: "hero2", name: "巨蚊・赤牛", title: "赤紅狂刃", quote: "一口下去，頭痛全消！", shout: "胸肌到！", tag: "護盾", icon: "🛡", skill: "鋼鐵胸肌", perk: "多 1 顆心，胸肌護盾每 14 秒擋掉一次攻擊", stats: { hp: 9, shield: 14 }, color: "#c62828", accent: "#ff8a80", skin: "#b9774f", hair: "mohawk", pose: "sky" },
    { id: "hero3", name: "黑蚊・藍閃", title: "金髮閃電", quote: "你還沒看清楚，我已經吸完了。", shout: "腹肌閃現！", tag: "神速", icon: "⚡", skill: "金光神速", perk: "移動快 30%，一開始就會瞬間移動，冷卻只要 1.3 秒", stats: { speed: 1.3, dash: true, dashCD: 1.3 }, color: "#1565c0", accent: "#80deea", skin: "#e8b48a", hair: "spike", pose: "side" },
    { id: "hero4", name: "家蚊・綠岩", title: "銀髮溫柔", quote: "穩穩地吸，才吸得長久。", shout: "背肌展開！", tag: "回血", icon: "💚", skill: "溫柔口器", perk: "彥棠發癢慢 45%，每吸出 15% 回復 1 顆心", stats: { itch: 0.55, regen: 15 }, color: "#2e7d32", accent: "#a5d6a7", skin: "#8d5a3b", hair: "bald", pose: "crab" },
    { id: "hero5", name: "瘧蚊・紫電", title: "紫焰針手", quote: "壓力？拿來當點心！", shout: "大腿參上！", tag: "狂吸", icon: "🔥", skill: "紫焰狂吸", perk: "吸血量 +25%，金色熱點變成 ×3", stats: { power: 1.25, hotMul: 3 }, color: "#6a1b9a", accent: "#ce93d8", skin: "#f0c29a", hair: "tail", pose: "wide" }
  ],

  ultName: "狂吸猛吸！",

  // 每種攻擊扣幾顆心
  damage: { slap: 2, swatter: 2, coil: 2, spray: 2, lamp: 3, paper: 2, flash: 2, confetti: 2, cork: 2, poison: 2 },

  // 部位等級：gain＝每秒進度(%)、itch＝每秒癢度
  grades: {
    3: { gain: 4.6, itch: 42 },
    2: { gain: 3.2, itch: 30 },
    1: { gain: 2.1, itch: 20 }
  },

  // zones 的 rect = [左, 上, 寬, 高]，數值是佔背景圖的比例 (0~1)
  // grade 1~3＝吸血區塊；poison: true＝有毒區塊；line＝開吸時彥棠的反應
  levels: [
    {
      name: "任務一：吸出頭痛",
      image: "level1",
      start: [0.10, 0.07],
      body: [0.08, 0.26, 0.78, 0.72],
      head: [0.713, 0.352],
      tag: { text: "彥棠", at: [0.713, 0.255] },
      meter: "頭痛吸出量",
      color: "#ff3d3d",
      brief: "幫彥棠把頭痛吸出來。\n\n照片很大，你只看得到一小角。\n左上角的小地圖會顯示你的位置，去找彥棠的身體部位吧。\n\n📱 手機：拖曳飛行，按住右下【吸血】\n🖱 電腦：滑鼠移動飛行，按住左鍵吸血\n☠ 薑餅車和雙腳不能吸",
      every: 3.4,
      hazards: ["swatter", "coil", "spray", "lamp", "paper"],
      zones: [
        { name: "額頭", grade: 3, rect: [0.6453, 0.3148, 0.1534, 0.0508] },
        { name: "左臉頰", grade: 3, rect: [0.6137, 0.4333, 0.0993, 0.0542] },
        { name: "右臉頰", grade: 3, rect: [0.7175, 0.4198, 0.0857, 0.0609] },
        { name: "脖子", grade: 3, rect: [0.6318, 0.4909, 0.1173, 0.0474] },
        { name: "左手", grade: 2, rect: [0.0903, 0.5687, 0.1354, 0.0812] },
        { name: "右手", grade: 2, rect: [0.5596, 0.5687, 0.1083, 0.088] },
        { name: "胸口", grade: 2, rect: [0.4332, 0.4469, 0.1534, 0.0812] },
        { name: "肚子", grade: 2, rect: [0.4242, 0.677, 0.1715, 0.0474] },
        { name: "右手臂", grade: 2, rect: [0.6949, 0.65, 0.0993, 0.1016] },
        { name: "左大腿", grade: 1, rect: [0.2708, 0.7109, 0.1805, 0.1016] },
        { name: "右膝蓋", grade: 1, rect: [0.6227, 0.7651, 0.1625, 0.088] },
        { name: "薑餅車", poison: true, rect: [0.194, 0.5213, 0.361, 0.1151] },
        { name: "右腳", poison: true, rect: [0.5776, 0.8734, 0.1354, 0.088] },
        { name: "左腳", poison: true, rect: [0.3069, 0.8802, 0.1354, 0.0812] }
      ]
    },
    {
      name: "任務二：吸出壓力",
      image: "level2",
      start: [0.10, 0.06],
      body: [0.33, 0.25, 0.32, 0.70],
      head: [0.536, 0.319],
      tag: { text: "彥棠", at: [0.536, 0.265] },
      meter: "壓力吸出量",
      color: "#e040fb",
      brief: "幫彥棠把壓力吸出來。\n\n中間穿灰西裝的是彥棠，只有他的身體有血。\n小地圖會顯示你的位置。\n\n☠ 皮鞋不能吸",
      every: 3.0,
      hazards: ["flash", "confetti", "cork", "wind", "swatter"],
      zones: [
        { name: "額頭", grade: 3, rect: [0.4848, 0.2897, 0.1017, 0.0309] },
        { name: "臉頰", grade: 3, rect: [0.4848, 0.336, 0.1017, 0.0376] },
        { name: "脖子", grade: 3, rect: [0.5015, 0.3742, 0.0684, 0.0302] },
        { name: "胸口", grade: 2, rect: [0.4233, 0.3729, 0.0929, 0.057] },
        { name: "左手臂", grade: 2, rect: [0.3695, 0.4333, 0.0978, 0.0604] },
        { name: "右手", grade: 2, rect: [0.5748, 0.4668, 0.0704, 0.0416] },
        { name: "肚子", grade: 2, rect: [0.4184, 0.5003, 0.1662, 0.0671] },
        { name: "左大腿", grade: 1, rect: [0.4135, 0.6412, 0.0978, 0.114] },
        { name: "右大腿", grade: 1, rect: [0.5142, 0.6412, 0.0929, 0.114] },
        { name: "愛心", neutral: true, rect: [0.5308, 0.3897, 0.1564, 0.0973] },
        { name: "路人甲", neutral: true, rect: [0.2033, 0.2991, 0.1955, 0.3488] },
        { name: "路人乙", neutral: true, rect: [0.6139, 0.2522, 0.2542, 0.4158] },
        { name: "皮鞋", poison: true, rect: [0.4477, 0.8659, 0.132, 0.0671] }
      ]
    }
  ],

  // 失敗時的簡短說明
  deaths: {
    slap: "被拍到了。",
    swatter: "被電蚊拍打中了。",
    coil: "被蚊香燻暈了。",
    spray: "被殺蟲劑噴到了。",
    lamp: "被捕蚊燈電到了。",
    paper: "被報紙拍到了。",
    flash: "被閃光燈閃到了。",
    confetti: "被拉炮擊中了。",
    cork: "被軟木塞打中了。",
    poison: "吸到不能吸的地方。"
  },

  credits: [["導演", "aa38"], ["編劇", "aa38"], ["美術設計", "aa38"], ["動作設計", "aa38"], ["製作", "aa38"]]
};
