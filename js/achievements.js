// ------------------------------------------------------------------
// achievements.js — data-driven list. Each entry says how to test it.
//
// The game keeps a `stats` object (see game.js) and calls checkAll().
// Hidden achievements show as "???" until they are unlocked.
// ------------------------------------------------------------------

export const ACHIEVEMENTS = [
  { id: 'first_day', coins: 100,
    name: { en: 'First day at work', ar: 'أول يوم شغل' },
    desc: { en: 'Finish level 1.', ar: 'خلّص المستوى الأول.' },
    check: (s) => s.levelsFinished >= 1 },
  { id: 'employee_month', coins: 400,
    name: { en: 'Employee of the month', ar: 'موظف الشهر' },
    desc: { en: 'Finish a full cycle.', ar: 'خلّص دورة كاملة.' },
    check: (s) => s.cyclesFinished >= 1 },
  { id: 'unseen', coins: 250,
    name: { en: 'You cannot see me', ar: 'مش شايفك' },
    desc: { en: 'Hide in a locker while a monster walks past.', ar: 'استخبى في دولاب ووحش عدّي من جنبك.' },
    check: (s) => s.hidesPassed >= 1 },
  { id: 'trashman', coins: 300,
    name: { en: 'Garbage collector', ar: 'جامع النفايات' },
    desc: { en: 'Collect 100 items in total.', ar: 'اجمع ١٠٠ حاجة في المجموع.' },
    check: (s) => s.itemsTotal >= 100 },
  { id: 'unscratched', coins: 200,
    name: { en: 'Not a scratch', ar: 'بدون خدش' },
    desc: { en: 'Finish a level without being caught or hit.', ar: 'خلّص مستوى من غير ما تتلمس.' },
    check: (s) => s.cleanLevels >= 1 },
  { id: 'shopper', coins: 150,
    name: { en: 'The flashlight is not free', ar: 'الكشاف مش ببلاش' },
    desc: { en: 'Buy 5 shop items in one lobby visit.', ar: 'اشتري ٥ حاجات من المتجر في زيارة واحدة.' },
    check: (s) => s.shopBuysBest >= 5 },
  { id: 'nightmare', coins: 800,
    name: { en: 'Nightmare', ar: 'كابوس' },
    desc: { en: 'Finish a cycle on Nightmare.', ar: 'خلّص دورة على مستوى كابوس.' },
    check: (s) => s.nightmareCycles >= 1 },
  { id: 'perfect', coins: 600,
    name: { en: 'Perfect', ar: 'مثالي' },
    desc: { en: 'Finish a cycle at 100% or more.', ar: 'خلّص دورة بـ١٠٠٪ أو أكتر.' },
    check: (s) => s.perfectRuns >= 1 },
  { id: 'idiot', coins: 120,
    name: { en: 'Idiot', ar: 'أحمق' },
    desc: { en: 'Buy the squeaky shoes and get caught wearing them.', ar: 'اشتري الجزمة اللي بتصوّت واتمسك وانت لابسها.' },
    check: (s) => s.squeakyCaught >= 1 },
  { id: 'contract', coins: 400, hidden: true,
    name: { en: 'I read the contract', ar: 'قرأت العقد' },
    desc: { en: 'Read every email on the lobby terminal.', ar: 'اقرا كل الإيميلات على ترمينال اللوبي.' },
    check: (s) => s.emailsRead >= 10 },
  { id: 'curious', coins: 500, hidden: true,
    name: { en: 'Curious', ar: 'فضولي' },
    desc: { en: 'Find every secret note.', ar: 'لاقي كل الملاحظات السرية.' },
    check: (s) => s.secretNotesFound >= 3 },
  { id: 'notes5', coins: 150,
    name: { en: 'Paper trail', ar: 'أثر الورق' },
    desc: { en: 'Find 5 notes.', ar: 'لاقي ٥ ملاحظات.' },
    check: (s) => s.notesFound >= 5 },
  { id: 'decoy', coins: 100,
    name: { en: 'Not me, that guy', ar: 'مش أنا، ده التاني' },
    desc: { en: 'Throw a sound decoy.', ar: 'ارمي طُعم صوت.' },
    check: (s) => s.decoysUsed >= 1 },
  { id: 'box', coins: 100,
    name: { en: 'Gambler', ar: 'مقامر' },
    desc: { en: 'Open a mystery box.', ar: 'افتح صندوق مفاجآت.' },
    check: (s) => s.boxesOpened >= 1 },
  { id: 'events', coins: 200,
    name: { en: 'That is normal', ar: 'ده عادي' },
    desc: { en: 'Survive 3 random events.', ar: 'اعدّي ٣ أحداث عشوائية.' },
    check: (s) => s.eventsSurvived >= 3 },
  { id: 'death1', coins: 50,
    name: { en: 'Onboarding', ar: 'تدريب مبدئي' },
    desc: { en: 'Get caught once.', ar: 'اتمسك مرة.' },
    check: (s) => s.deaths >= 1 },
  { id: 'hide_master', coins: 350,
    name: { en: 'Professional hider', ar: 'محترف اختباء' },
    desc: { en: 'Hide 10 times.', ar: 'استخبى ١٠ مرات.' },
    check: (s) => s.hidesTotal >= 10 },
  { id: 'cycle3', coins: 700,
    name: { en: 'Lifer', ar: 'موظف دايم' },
    desc: { en: 'Reach cycle 3.', ar: 'اوصل للدورة ٣.' },
    check: (s) => s.maxCycle >= 3 },
  { id: 'rich', coins: 200,
    name: { en: 'Executive', ar: 'إداري' },
    desc: { en: 'Hold 10,000 coins at once.', ar: 'خلي معاك ١٠٠٠٠ عملة مرة واحدة.' },
    check: (s) => s.money >= 10000 },
  { id: 'secret', coins: 1000, hidden: true,
    name: { en: 'You opened it', ar: 'انت فتحته' },
    desc: { en: 'Unlock the secret ending.', ar: 'افتح النهاية السرية.' },
    check: (s) => s.secretUnlocked >= 1 },
];

export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** Returns the achievements newly unlocked by this stats snapshot. */
export function checkAll(stats, unlocked) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (unlocked[a.id]) continue;
    let ok = false;
    try { ok = !!a.check(stats); } catch (e) { ok = false; }
    if (ok) fresh.push(a);
  }
  return fresh;
}
