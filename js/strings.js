// ------------------------------------------------------------------
// strings.js — every piece of user-facing text lives here.
// Two languages (EN / AR). Arabic is RTL; the UI flips automatically.
// ------------------------------------------------------------------

export const COMPANY_NAME = 'Yellow Corp';

const EN = {
  'app.title': 'THE BACKROOMS',
  'app.tagline': 'An internal safety briefing from {company}',

  'menu.play': 'Play',
  'menu.settings': 'Settings',
  'menu.credits': 'Credits & licenses',
  'menu.seed': 'Seed',
  'menu.seedPlaceholder': 'random',
  'menu.seedHint': 'Leave it empty for a new run. Type a seed to replay the exact same levels.',
  'menu.best': 'Best: cycle {cycle}, level {level}',
  'menu.cycle': 'Start at cycle {cycle}',

  'settings.title': 'Settings',
  'settings.volume': 'Volume',
  'settings.sensitivity': 'Mouse sensitivity',
  'settings.quality': 'Quality',
  'settings.language': 'Language',
  'settings.close': 'Back',
  'quality.auto': 'Auto',
  'quality.high': 'High',
  'quality.low': 'Low',

  'intro.skip': 'press any key to skip',
  'intro.1': 'Welcome to {company}. Today you walk into the Backrooms and collect a few things. It is easy. There is no danger whatsoever.',
  'intro.2': 'And take care of yourselves... just... ahh... goodbye.',

  'lobby.title': 'Waiting room',
  'lobby.cycleLevel': 'Cycle {cycle} · Level {level} / 10',
  'lobby.money': '{money} coins',
  'lobby.customize': 'Appearance',
  'lobby.shop': 'Shop',
  'lobby.ready': 'READY',
  'lobby.notReady': 'CANCEL READY',
  'lobby.waiting': 'The door opens when everyone is ready.',
  'lobby.suit': 'Suit colour',
  'lobby.hat': 'Hat',
  'lobby.flash': 'Flashlight colour',
  'lobby.tag': 'Name tag',
  'lobby.inventory': 'Your kit',

  'hat.none': 'None',
  'hat.cap': 'Cap',
  'hat.helmet': 'Helmet',
  'hat.party': 'Party hat',

  'shop.buy': 'Buy',
  'shop.owned': 'Owned',
  'shop.equip': 'Equip',
  'shop.equipped': 'Equipped',
  'shop.poor': 'Not enough coins',
  'shop.consumable': 'consumable',
  'shop.permanent': 'permanent',
  'shop.cosmetic': 'cosmetic',

  'hud.cycle': 'Cycle {cycle}',
  'hud.level': 'Level {level}/10',
  'hud.points': '{have} / {need} pts',
  'hud.key': 'KEY',
  'hud.safe': 'SAFE',
  'hud.danger': 'DANGER',
  'hud.exit': 'EXIT OPEN',
  'hud.stamina': 'Stamina',
  'hud.light': 'Light',
  'hud.exitHint': 'The exit is this way',
  'hud.items': '{n} items',
  'hud.useDecoy': 'Q — decoy',
  'hud.shield': 'shield ready',

  'level.title': 'Level {level}: {name}',
  'level.quota': 'Collect {need} points',
  'level.keyLine': 'and find the key',
  'level.go': 'The siren starts in a moment.',

  'results.title': 'Cycle {cycle} complete',
  'results.subtitle': 'The company is delighted. The company is always delighted.',
  'results.collected': 'Items collected',
  'results.value': 'Loot value',
  'results.completion': 'Completion',
  'results.multiplier': 'Multiplier',
  'results.bonus': 'Bonus coins',
  'results.total': 'New balance',
  'results.perfect': 'PERFECT RUN',
  'results.next': 'Continue to the next cycle',

  'ending.good.title': 'Congratulations, employee!',
  'ending.good.body': 'You survived a full cycle with {pct}% of the quota. Management has reviewed your performance and would like to offer you... more work.',
  'ending.bad.title': 'Your contract has been terminated.',
  'ending.bad.body': 'You collected {pct}% of the quota. Per section 14(b) of your agreement, the company has released you into the care of the residents.',
  'ending.stats': 'Cycle {cycle} · {collected} of {required} points',
  'ending.tryAgain': 'Try again (new seed)',
  'ending.menu': 'Back to menu',
  'ending.nextCycle': 'Continue to the next cycle',

  'pause.title': 'Paused',
  'pause.resume': 'Resume',
  'pause.quit': 'Quit to menu',

  'dead.title': 'You were caught',
  'dead.body': 'The company thanks you for your contribution.',
  'dead.retry': 'Restart this cycle',

  'credits.title': 'Credits & licenses',
  'credits.close': 'Close',
  'menu.difficulty': 'Difficulty',
  'diff.easy': 'Easy',
  'diff.normal': 'Normal',
  'diff.nightmare': 'Nightmare',
  'menu.journal': 'Journal',
  'menu.achievements': 'Achievements',
  'settings.effects': 'Camera effects',
  'fx.full': 'Full',
  'fx.reduced': 'Reduced',
  'fx.off': 'Off',
  'lobby.terminal': 'Terminal',
  'lobby.box': 'Mystery box',
  'journal.locked': 'Not found yet.',
  'hide.promptIn': 'E — hide',
  'hide.promptOut': 'E — come out',
  'hide.inside': 'Holding your breath.',
  'hide.opened': 'It opened the door.',
  'event.inspectionFail': 'Inspection failed. -{n} coins.',
  'event.inspectionPass': 'Inspection passed.',
  'event.fakeExit': 'That was not the exit.',
  'event.swap': '{n} items became worthless.',
  'secret.door': 'A door that is not on the plan',
  'secret.unlocked': 'You found all the secret notes.',
  'secret.title': 'You opened the door.',
  'secret.body': 'Placeholder cutscene. The room behind the waiting room is not finished yet: this is where the real ending goes.',
  'secret.stats': 'Notes collected: {notes}',
  'common.back': 'Back',
  'common.continue': 'Continue',
  'common.loading': 'Loading',
};

const AR = {
  'app.title': 'الباك رومز',
  'app.tagline': 'إحاطة سلامة داخلية من {company}',

  'menu.play': 'العب',
  'menu.settings': 'الإعدادات',
  'menu.credits': 'الحقوق والتراخيص',
  'menu.seed': 'السيد',
  'menu.seedPlaceholder': 'عشوائي',
  'menu.seedHint': 'سيبه فاضي عشان تبدأ رحلة جديدة. اكتب سيد عشان تلعب نفس المستويات بالظبط.',
  'menu.best': 'أحسن نتيجة: الدورة {cycle}، المستوى {level}',
  'menu.cycle': 'ابدأ من الدورة {cycle}',

  'settings.title': 'الإعدادات',
  'settings.volume': 'الصوت',
  'settings.sensitivity': 'حساسية الماوس',
  'settings.quality': 'الجودة',
  'settings.language': 'اللغة',
  'settings.close': 'رجوع',
  'quality.auto': 'تلقائي',
  'quality.high': 'عالي',
  'quality.low': 'منخفض',

  'intro.skip': 'اضغط أي زرار عشان تتخطى',
  'intro.1': 'أهلاً وسهلاً بيكم في شركة {company}. مهمتكم النهارده إنكم تدخلوا الباك رومز وتجمعوا شوية حاجات. الموضوع سهل ومفيش أي خطورة.',
  'intro.2': 'وخدوا بالكم من نفسكم... بس... آآآ... سلام.',

  'lobby.title': 'غرفة الانتظار',
  'lobby.cycleLevel': 'الدورة {cycle} · المستوى {level} / 10',
  'lobby.money': '{money} عملة',
  'lobby.customize': 'الشكل',
  'lobby.shop': 'المتجر',
  'lobby.ready': 'جاهز',
  'lobby.notReady': 'إلغاء الجاهزية',
  'lobby.waiting': 'الباب بيفتح لما الكل يبقى جاهز.',
  'lobby.suit': 'لون البدلة',
  'lobby.hat': 'الطاقية',
  'lobby.flash': 'لون الكشاف',
  'lobby.tag': 'الاسم على الشارة',
  'lobby.inventory': 'الشنطة بتاعتك',

  'hat.none': 'من غير',
  'hat.cap': 'كاب',
  'hat.helmet': 'خوذة',
  'hat.party': 'طاقية حفلة',

  'shop.buy': 'اشتري',
  'shop.owned': 'عندك',
  'shop.equip': 'البس',
  'shop.equipped': 'متلبس',
  'shop.poor': 'معاكش عملات كفاية',
  'shop.consumable': 'مرة واحدة',
  'shop.permanent': 'دائم',
  'shop.cosmetic': 'شكل',

  'hud.cycle': 'الدورة {cycle}',
  'hud.level': 'المستوى {level}/10',
  'hud.points': '{have} / {need} نقطة',
  'hud.key': 'المفتاح',
  'hud.safe': 'آمن',
  'hud.danger': 'خطر',
  'hud.exit': 'الباب فتح',
  'hud.stamina': 'النفس',
  'hud.light': 'الكشاف',
  'hud.exitHint': 'الباب من هنا',
  'hud.items': '{n} حاجة',
  'hud.useDecoy': 'Q — طُعم',
  'hud.shield': 'درع جاهز',

  'level.title': 'المستوى {level}: {name}',
  'level.quota': 'اجمع {need} نقطة',
  'level.keyLine': 'ولاقي المفتاح',
  'level.go': 'السارينة هتبدأ بعد شوية.',

  'results.title': 'خلصت الدورة {cycle}',
  'results.subtitle': 'الشركة مبسوطة جداً. الشركة دايماً مبسوطة.',
  'results.collected': 'الحاجات اللي جمعتها',
  'results.value': 'قيمة الغنيمة',
  'results.completion': 'نسبة الإنجاز',
  'results.multiplier': 'المضاعف',
  'results.bonus': 'مكافأة العملات',
  'results.total': 'الرصيد الجديد',
  'results.perfect': 'دورة كاملة',
  'results.next': 'كمّل للدورة اللي بعدها',

  'ending.good.title': 'مبروك يا موظف!',
  'ending.good.body': 'عدّيت دورة كاملة بنسبة {pct}% من الكوتا. الإدارة راجعت أداءك وحابة تعرض عليك... شغل أكتر.',
  'ending.bad.title': 'تم إنهاء خدمتك.',
  'ending.bad.body': 'جمعت {pct}% من الكوتا. طبقاً للمادة ١٤(ب) من العقد، الشركة سلمتك لسكان المكان.',
  'ending.stats': 'الدورة {cycle} · {collected} من {required} نقطة',
  'ending.tryAgain': 'جرّب تاني (سيد جديد)',
  'ending.menu': 'رجوع للمنيو',
  'ending.nextCycle': 'كمّل للدورة اللي جاية',

  'pause.title': 'وقفة',
  'pause.resume': 'كمّل',
  'pause.quit': 'اطلع للمنيو',

  'dead.title': 'مسكوك',
  'dead.body': 'الشركة بتشكرك على مساهمتك.',
  'dead.retry': 'ابدأ الدورة دي من الأول',

  'credits.title': 'الحقوق والتراخيص',
  'credits.close': 'اقفل',
  'menu.difficulty': 'الصعوبة',
  'diff.easy': 'سهل',
  'diff.normal': 'عادي',
  'diff.nightmare': 'كابوس',
  'menu.journal': 'الجرنال',
  'menu.achievements': 'الإنجازات',
  'settings.effects': 'تأثيرات الكاميرا',
  'fx.full': 'كاملة',
  'fx.reduced': 'مخففة',
  'fx.off': 'مقفولة',
  'lobby.terminal': 'الترمينال',
  'lobby.box': 'صندوق المفاجآت',
  'journal.locked': 'لسه ملقيتهوش.',
  'hide.promptIn': 'E — استخبى',
  'hide.promptOut': 'E — اطلع',
  'hide.inside': 'احبس نفسك.',
  'hide.opened': 'فتح الباب.',
  'event.inspectionFail': 'التفتيش فشل. -{n} عملة.',
  'event.inspectionPass': 'التفتيش عدّى.',
  'event.fakeExit': 'ده مكانش باب الخروج.',
  'event.swap': '{n} حاجة بقت ملهاش قيمة.',
  'secret.door': 'باب مش على المخطط',
  'secret.unlocked': 'لقيت كل الملاحظات السرية.',
  'secret.title': 'انت فتحت الباب.',
  'secret.body': 'مشهد مؤقت. الأوضة اللي ورا غرفة الانتظار لسه مش جاهزة: هنا هيتركب المشهد النهائي الحقيقي.',
  'secret.stats': 'الملاحظات اللي جمعتها: {notes}',
  'common.back': 'رجوع',
  'common.continue': 'كمّل',
  'common.loading': 'بيحمّل',
};

let lang = 'en';

export function setLang(l) { lang = l === 'ar' ? 'ar' : 'en'; }
export function getLang() { return lang; }
export function isRTL() { return lang === 'ar'; }

export function t(key, vars) {
  const table = lang === 'ar' ? AR : EN;
  let s = table[key];
  if (s === undefined) s = EN[key];
  if (s === undefined) return key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}

/** Every node carrying data-i18n gets refreshed here. */
export function syncLogo() {
  const rtl = isRTL();
  // each pair: [logo image id, the English wordmark it replaces]
  const pairs = [
    ['menuLogo', document.querySelector('#menu .brand')],
    ['loadLogo', document.querySelector('#loading .brand')],
    ['creditLogo', null],
  ];
  for (const [logoId, brand] of pairs) {
    const logo = document.getElementById(logoId);
    if (!logo) continue;
    logo.classList.toggle('hidden', !rtl);
    if (brand) brand.classList.toggle('hidden', rtl);
  }
}

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const vars = el.dataset.vars ? JSON.parse(el.dataset.vars) : null;
    el.textContent = t(key, vars);
  });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  });
  document.documentElement.lang = lang;
  document.documentElement.dir = isRTL() ? 'rtl' : 'ltr';
  document.body.classList.toggle('rtl', isRTL());
  syncLogo();
}
