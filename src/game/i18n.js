const chinese = {
  'Sunset Circuit':'落日赛道', 'Sunset Circuit home':'落日赛道首页',
  'Race three laps through the canyon at sunset.':'在落日下的赛道上竞速三圈。',
  'THE GOLDEN HOUR COLLECTION':'落日系列', 'CHASE':'追逐', 'THE':'', 'SUN.':'落日',
  'Night':'夜景', 'Day':'白昼', 'Switch to daylight':'切换至白昼', 'Switch to night':'切换至夜景',
  'Race the illuminated banks of the Seine.':'沿塞纳河夜赛，驶过金色灯光下的埃菲尔铁塔。',
  'Suzuka':'铃鹿赛道', 'Thread the Esses and cross the figure-eight bridge.':'穿过连续 S 弯，飞驰在八字形立交上。',
  'Nordschleife':'纽北赛道', 'Race the full northern loop through the Eifel forest.':'穿越艾费尔森林，挑战完整的纽博格林北环。',
  'Paris Riverside':'巴黎河岸', 'Cross the Seine beneath the Eiffel Tower.':'在埃菲尔铁塔旁飞驰，跨过塞纳河。',
  'Coral Coast':'珊瑚海岸', 'Follow the shoreline past the lighthouse.':'沿着海岸线，驶过灯塔。',
  'Canyon Run':'峡谷飞驰', 'Grand Prix':'大奖赛', 'Alpine Pass':'高山隘口',
  'Race the canyon at sunset.':'迎着落日，驰骋峡谷。', 'Race past the grandstands and pit lane.':'掠过看台，冲过维修区直道。',
  'Climb the switchbacks and race down the valley.':'攀上回头弯，沿山谷疾驰而下。',
  'Select circuit':'选择赛道', 'Start race':'开始比赛', 'Driving guide':'驾驶指南',
  '1 lap':'1 圈', '3 laps':'3 圈', '6 drivers':'6 位车手', 'THE TRACK':'赛道信息',
  'DISTANCE':'单圈距离', 'BEST LAP':'最快圈速', 'CONDITIONS':'天气', 'Clear':'晴',
  'KM':'公里', 'SEC':'秒', 'POSITION':'排名', 'LAP':'圈数', 'RACE TIME':'比赛用时',
  'Drive':'驾驶', 'Drift':'漂移', 'Nitro':'氮气', 'Switch camera':'切换视角',
  'BUILT FOR THE OPEN ROAD':'为驰骋而生', 'FINISH':'冲线', 'DRIFT':'漂移',
  'Steer left':'左转', 'Steer right':'右转', 'Nitro boost':'氮气加速', 'Brake':'刹车', 'Accelerate':'加速', 'Gas':'油门',
  'GET BEHIND THE WHEEL':'准备驾驶', 'Beat five rivals over one lap.':'在一圈比赛中超越五名对手。', 'Beat five rivals over three laps.':'在三圈比赛中超越五名对手。',
  'Steer left or right':'左右转向', 'Hold while steering to drift':'转向时按住即可漂移', 'Boost while accelerating':'加速时按住以使用氮气',
  'Switch camera / pause':'切换视角 / 暂停', 'Toggle fullscreen':'切换全屏',
  'Start with a full nitro tank. Drift to refill it. On mobile, use the on-screen controls.':'起步时氮气已满，漂移可补充氮气。手机上可用屏幕按键驾驶。',
  'Got it':'知道了', 'TAKE A BREATHER':'稍作休整', 'Race paused':'比赛已暂停', 'Resume race':'继续比赛',
  'Restart race':'重新开始', 'FINISH LINE':'终点线', 'Race complete':'比赛结束', 'You won!':'你赢了！',
  'Race again':'再赛一场', 'Main menu':'主菜单', 'Race time':'比赛用时', 'Best lap':'最快圈速',
  'The circuit could not load. Open the game in a browser with WebGL support and reload.':'赛道加载失败。请使用支持 WebGL 的浏览器重新打开游戏。',
  'Mute sound':'关闭音效', 'Unmute sound':'开启音效', 'Pause race':'暂停比赛',
  'Enter fullscreen':'进入全屏', 'Exit fullscreen':'退出全屏',
  'Circuit map with driver positions':'显示车手位置的赛道地图', '{course} race circuit':'{course}赛道',
  'GO!':'出发！', 'Get ready for one lap':'准备发车，全程一圈', 'Get ready for three laps':'准备发车，全程三圈', 'Cockpit view':'座舱视角', 'Chase view':'追尾视角',
  'This browser does not support fullscreen.':'当前浏览器不支持全屏。', 'Open the game in a separate browser window for fullscreen.':'请在独立浏览器窗口中打开游戏以使用全屏。',
  'Return to the track to regain speed':'返回赛道以恢复车速', 'Contact! Watch for traffic.':'发生碰撞！注意周围车辆。',
  'Lap {lap} of {total} · Last lap {time}':'第 {lap} 圈，共 {total} 圈 · 上圈用时 {time}',
  'W / ↑ Accelerate · Shift to drift · Space to boost':'W / ↑ 加速 · Shift 漂移 · 空格使用氮气',
  'PIT LANE':'维修区'
};

const storageKey='sunset-circuit-language';
let locale='en';
const listeners=new Set();

export function preferredLocale(languages) {
  for(const tag of languages) {
    if(/^zh(?:-|$)/i.test(tag)) return 'zh-CN';
    if(/^en(?:-|$)/i.test(tag)) return 'en';
  }
  return 'en';
}
export function t(key,values={}) {
  const message=locale==='zh-CN' ? chinese[key] ?? key : key;
  return message.replace(/\{(\w+)\}/g,(match,name)=>values[name] ?? match);
}
export function onLanguageChange(render) {
  listeners.add(render);
  render();
  return ()=>listeners.delete(render);
}
export function initLanguage() {
  locale=preferredLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
  try {
    const saved=localStorage.getItem(storageKey);
    if(saved==='en'||saved==='zh-CN') locale=saved;
  } catch {}
  const labels=Array.from(document.querySelectorAll('[data-i18n]'),el=>[el,el.textContent.trim()]);
  const accessible=Array.from(document.querySelectorAll('[data-i18n-aria]'),el=>[el,el.getAttribute('aria-label')]);
  const languageButton=document.getElementById('language');
  const description=document.querySelector('meta[name=description]');
  const originalDescription=description.content;
  onLanguageChange(()=>{
    document.documentElement.lang=locale;
    document.title=t('Sunset Circuit');
    description.content=t(originalDescription);
    for(const [el,key] of labels) el.textContent=t(key);
    for(const [el,key] of accessible) el.setAttribute('aria-label',t(key));
    const english=locale==='en';
    languageButton.textContent=english?'中文':'EN';
    languageButton.lang=english?'zh-CN':'en';
    languageButton.title=english?'切换到简体中文':'Switch to English';
    languageButton.setAttribute('aria-label',languageButton.title);
  });
  languageButton.addEventListener('click',event=>{
    locale=locale==='en'?'zh-CN':'en';
    try { localStorage.setItem(storageKey,locale); } catch {}
    for(const render of listeners) render();
    if(event.detail>0) languageButton.blur();
  });
}
