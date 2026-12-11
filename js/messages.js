// ------------------------------------------------------------------
// messages.js — what the company says to you.
//
// Two channels:
//   PA        the lobby intercom before every level (cycle/level ranged)
//   EMAILS    the lobby terminal, one thread unlocked per level
// Add an entry to add a message; the picker filters by cycle and level.
// ------------------------------------------------------------------

export const PA_MESSAGES = [
  { id: 'pa_welcome', minCycle: 1, maxCycle: 1, minLevel: 1, maxLevel: 3,
    text: { en: 'Welcome to {company}! Remember: a safe worker is a productive worker.',
            ar: 'أهلاً بيك في {company}! افتكر: الموظف اللي في أمان هو الموظف المنتج.' } },
  { id: 'pa_water', minCycle: 1, maxCycle: 2, minLevel: 1, maxLevel: 5,
    text: { en: 'Friendly reminder: the company is not responsible for the loss of any limbs.',
            ar: 'تذكير ودي: الشركة غير مسؤولة عن أي فقدان لأطراف.' } },
  { id: 'pa_look', minCycle: 1, maxCycle: 3, minLevel: 2, maxLevel: 10,
    text: { en: 'We advise against looking at the entities. They are sensitive.',
            ar: 'ننصح بعدم النظر للكائنات. هي حساسة.' } },
  { id: 'pa_torch', minCycle: 1, maxCycle: 9, minLevel: 3, maxLevel: 10,
    text: { en: 'The price of your flashlight has been deducted from your salary.',
            ar: 'تم خصم ثمن الكشاف من راتبكم.' } },
  { id: 'pa_quota', minCycle: 1, maxCycle: 2, minLevel: 4, maxLevel: 10,
    text: { en: 'Quota is not a target. Quota is a floor. Please do not embarrass the floor.',
            ar: 'الكوتا مش هدف، الكوتا أرضية. من فضلك متحرجش الأرضية.' } },
  { id: 'pa_break', minCycle: 1, maxCycle: 3, minLevel: 5, maxLevel: 10,
    text: { en: 'Your 15 minute break has been moved to after the shift. The shift is 400 years.',
            ar: 'استراحة الـ١٥ دقيقة اتأجلت لبعد الوردية. الوردية ٤٠٠ سنة.' } },
  { id: 'pa_hide', minCycle: 1, maxCycle: 99, minLevel: 3, maxLevel: 10,
    text: { en: 'If something is chasing you, use a locker. If it saw you enter, use your imagination.',
            ar: 'لو حاجة بتجري وراك، ادخل دولاب. لو شافك وانت داخل، استخدم خيالك.' } },
  { id: 'pa_noise', minCycle: 2, maxCycle: 99, minLevel: 1, maxLevel: 10,
    text: { en: 'Some residents are attracted to noise. So is management. Both are avoidable.',
            ar: 'بعض السكان بيتجذبوا للصوت. والإدارة كمان. الاتنين ممكن تتجنبهم.' } },
  { id: 'pa_maps', minCycle: 2, maxCycle: 99, minLevel: 2, maxLevel: 10,
    text: { en: 'Your map device knows where you have been. It does not know where you are going.',
            ar: 'جهاز الخرايط بتاعك عارف انت كنت فين. مش عارف انت رايح فين.' } },
  { id: 'pa_exit', minCycle: 1, maxCycle: 99, minLevel: 6, maxLevel: 10,
    text: { en: 'The exit door is real. Some exit doors are not. Good luck telling them apart.',
            ar: 'باب الخروج حقيقي. بعض أبواب الخروج مش حقيقية. حظ سعيد في التمييز.' } },
  { id: 'pa_inspection', minCycle: 2, maxCycle: 99, minLevel: 4, maxLevel: 10,
    text: { en: 'An inspection may occur. Stand still, look employed, think of the shareholders.',
            ar: 'ممكن يحصل تفتيش. قف مكانك، ابقى شكلك شغال، وفكر في المساهمين.' } },
  { id: 'pa_cycle2', minCycle: 2, maxCycle: 2, minLevel: 1, maxLevel: 2,
    text: { en: 'Congratulations on your promotion! The water level is part of the promotion.',
            ar: 'مبروك الترقية! منسوب المياه جزء من الترقية.' } },
  { id: 'pa_cycle3', minCycle: 3, maxCycle: 3, minLevel: 1, maxLevel: 2,
    text: { en: 'Welcome to the plant. The lights are out to help you focus.',
            ar: 'أهلاً بيك في المصنع. النور مقطوع عشان يساعدك تركّز.' } },
  { id: 'pa_cycle4', minCycle: 4, maxCycle: 99, minLevel: 1, maxLevel: 3,
    text: { en: 'There is no word for what comes next. HR has been notified.',
            ar: 'مفيش كلمة توصف اللي جاي. الموارد البشرية اتاخدت في الموضوع.' } },
  { id: 'pa_notes', minCycle: 1, maxCycle: 99, minLevel: 2, maxLevel: 10,
    text: { en: 'You may find notes from previous employees. They resigned. Voluntarily.',
            ar: 'ممكن تلاقي ملاحظات من موظفين سابقين. هم استقالوا. بإرادتهم.' } },
  { id: 'pa_secret', minCycle: 2, maxCycle: 99, minLevel: 7, maxLevel: 10, secret: true,
    text: { en: 'Some doors were built before the company. Please do not open them.',
            ar: 'بعض الأبواب اتبنت قبل الشركة. من فضلك متفتحهاش.' } },
  { id: 'pa_final', minCycle: 3, maxCycle: 99, minLevel: 8, maxLevel: 10,
    text: { en: 'Thank you for your service. Your service has been noted in a very small file.',
            ar: 'شكراً لخدمتك. خدمتك مسجلة في ملف صغير جداً.' } },
  { id: 'pa_loop', minCycle: 4, maxCycle: 99, minLevel: 4, maxLevel: 10,
    text: { en: 'You have been here before. We have decided not to remind you.',
            ar: 'انت كنت هنا قبل كده. قررنا منفكركش.' } },
  { id: 'pa_goodbye', minCycle: 2, maxCycle: 99, minLevel: 9, maxLevel: 10,
    text: { en: 'One more level. Then one more. Then one more. The company thanks you in advance.',
            ar: 'مستوى كمان. وبعده كمان. وبعده كمان. الشركة بتشكرك مقدماً.' } },
  { id: 'pa_whisper', minCycle: 3, maxCycle: 99, minLevel: 10, maxLevel: 10,
    text: { en: 'The intercom is not the intercom. Have a productive day.',
            ar: 'الإنتركم مش الإنتركم. نهارك منتج.' } },
];

export const EMAILS = [
  { id: 'mail_welcome', level: 1,
    subject: { en: 'Welcome aboard', ar: 'أهلاً بيك معانا' },
    body: { en: 'Dear employee, your contract begins today and ends when it ends. Do not ask when.',
            ar: 'عزيزي الموظف، عقدك يبدأ النهارده وينتهي لما ينتهي. متسألش امتى.' } },
  { id: 'mail_locker', level: 2,
    subject: { en: 'Locker etiquette', ar: 'آداب الدولاب' },
    body: { en: 'Lockers are for storage. If a colleague is inside, close the door gently.',
            ar: 'الدواليب للتخزين. لو زميلك جواها، اقفل الباب بهدوء.' } },
  { id: 'mail_quota', level: 3,
    subject: { en: 'Quota clarification', ar: 'توضيح بخصوص الكوتا' },
    body: { en: 'Points are collected, not counted. This distinction matters to payroll, not to you.',
            ar: 'النقط بتتجمع مش بتتعد. الفرق ده مهم للحسابات، مش ليك.' } },
  { id: 'mail_entity', level: 4,
    subject: { en: 'About the residents', ar: 'بخصوص السكان' },
    body: { en: 'They are not employees. Do not offer them a badge. They already have one.',
            ar: 'هم مش موظفين. متقدمش لهم شارة. هم أصلاً عندهم شارة.' } },
  { id: 'mail_flash', level: 5,
    subject: { en: 'Flashlight policy', ar: 'سياسة الكشاف' },
    body: { en: 'Light attracts attention. Darkness attracts more. Choose your attention.',
            ar: 'النور بيجذب الانتباه. الضلمة بتجذب أكتر. اختار انتباهك.' } },
  { id: 'mail_water', level: 6,
    subject: { en: 'Flooded floors notice', ar: 'تنبيه الأدوار المغمورة' },
    body: { en: 'If the water is above your knees, it is above the policy. Keep walking.',
            ar: 'لو الماية فوق ركبك، يبقى فوق اللائحة. كمّل مشي.' } },
  { id: 'mail_notes', level: 7,
    subject: { en: 'Lost property', ar: 'أغراض مفقودة' },
    body: { en: 'Notes found in the levels belong to the company. Reading them is fine. Believing them is not.',
            ar: 'الملاحظات اللي بتتلاقى في المستويات ملك الشركة. تقراها عادي. تصدقها لأ.' } },
  { id: 'mail_secret', level: 8, secret: true,
    subject: { en: 'Re: the door that is not on the plan', ar: 'رد: الباب اللي مش على المخطط' },
    body: { en: 'Please stop asking about it. Please stop finding it. Please stop reading this.',
            ar: 'بلاش تسأل عنه. بلاش تلاقيه. بلاش تقرا ده.' } },
  { id: 'mail_hr', level: 9,
    subject: { en: 'HR is on leave', ar: 'الموارد البشرية في أجازة' },
    body: { en: 'HR is on leave. HR has been on leave since the building opened.',
            ar: 'الموارد البشرية في أجازة. من يوم ما المبنى فتح.' } },
  { id: 'mail_final', level: 10,
    subject: { en: 'Your feedback matters', ar: 'رأيك يهمنا' },
    body: { en: 'Please rate your experience from 1 to 5. There is no 5. There is no exit from the form.',
            ar: 'قيّم تجربتك من ١ لـ٥. مفيش ٥. ومفيش خروج من الاستمارة.' } },
];

/** Pick a PA line that fits this cycle/level (no immediate repeats). */
export function pickPA(cycle, level, rng, lastId) {
  const pool = PA_MESSAGES.filter((m) =>
    cycle >= m.minCycle && cycle <= m.maxCycle && level >= m.minLevel && level <= m.maxLevel && m.id !== lastId);
  if (!pool.length) return PA_MESSAGES[0];
  return pool[Math.floor(rng() * pool.length)];
}

export function emailsUpTo(level) {
  return EMAILS.filter((e) => e.level <= level);
}
