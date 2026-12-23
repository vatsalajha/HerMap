/** Health answers. Every medical statement comes from the source named with it. Wording is ours, facts are theirs. */
export type Src = { name: string; url: string };
const S = {
  first: { name: "ACOG, Your First Period", url: "https://www.acog.org/womens-health/faqs/your-first-period" },
  puberty: { name: "ACOG, Your Changing Body", url: "https://www.acog.org/womens-health/faqs/your-changing-body-puberty-in-girls" },
  heavy: { name: "ACOG, Heavy and Abnormal Periods", url: "https://www.acog.org/womens-health/faqs/heavy-and-abnormal-periods" },
  abnormal: { name: "ACOG, Abnormal Uterine Bleeding", url: "https://www.acog.org/womens-health/faqs/abnormal-uterine-bleeding" },
  cdc: { name: "CDC, About Heavy Menstrual Bleeding", url: "https://www.cdc.gov/female-blood-disorders/about/heavy-menstrual-bleeding.html" },
  pain: { name: "ACOG, Dysmenorrhea: Painful Periods", url: "https://www.acog.org/womens-health/faqs/dysmenorrhea-painful-periods" },
  nhsPain: { name: "NHS, Period pain", url: "https://www.nhs.uk/symptoms/period-pain/" },
  tss: { name: "NHS, Toxic shock syndrome", url: "https://www.nhs.uk/conditions/toxic-shock-syndrome/" },
  fda: { name: "FDA, The Facts on Tampons", url: "https://www.fda.gov/consumers/consumer-updates/facts-tampons-and-how-use-them-safely" },
  endo: { name: "NHS, Endometriosis", url: "https://www.nhs.uk/conditions/endometriosis/" },
  unicef: { name: "UNICEF, How to talk to your daughter about periods", url: "https://www.unicef.org/asia-pacific/stories/how-to-talk-to-daughter-periods" },
  cycle: { name: "womenshealth.gov, Your menstrual cycle", url: "https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle" },
} satisfies Record<string, Src>;

export type Part = { h?: string; p?: string; list?: string[]; urgent?: boolean };
export type Topic = { slug: string; title: string; short: string; words: string; parts: Part[]; from: Src[] };
export const TOPICS: Topic[] = [
  { slug: "nothing-with-you", title: "You have nothing with you", short: "Ask at a front desk, a pharmacy or a health centre. A folded cloth or tissue holds for a while.", words: "emergency stuck leak no pad forgot started unexpectedly school work toilet paper",
    parts: [
      { p: "This happens to almost everyone. You need something for the next half hour, then something proper." },
      { h: "Right now", list: ["Fold clean toilet paper, tissues or a clean cloth into a thick strip and place it in your underwear. Change it as soon as it feels wet.", "Do not put paper or cloth inside your body.", "Tie a jumper or jacket around your waist if something shows."] },
      { h: "Then", list: ["Ask at a front desk, a nurse's office, a library counter or a pharmacy. Staff are asked this often, and many keep a box.", "Ask someone in the restroom. “Do you have a pad?” is enough.", "Use the finder. It shows shops as well, and which restrooms are listed as having products."] },
      { h: "Next time", p: "Keep two pads in the bag you carry most. If a school or workplace has no dispenser, you can ask for one with the letter on this site." },
    ], from: [] },
  { slug: "when-to-get-help", title: "When to get medical help", short: "A pad or tampon soaked every hour, for more than two hours, with dizziness or chest pain is an emergency.", words: "doctor emergency danger warning signs hospital urgent heavy bleeding fainting dizzy fever rash",
    parts: [
      { h: "Go to an emergency room or call an ambulance", urgent: true, list: ["You soak a pad or tampon every hour for more than two hours in a row, and you also have chest pain, are short of breath, or feel light-headed or dizzy.", "You use a tampon or cup and get a high fever, a rash that feels like sandpaper, confusion or slurred speech. Take the tampon or cup out first."] },
      { h: "See a doctor soon", list: ["You change a pad or tampon every one to two hours.", "Your period lasts longer than 7 days.", "Pain keeps you from school, work or normal days.", "Your periods come less than 21 or more than 45 days apart.", "They stop for more than three months, and you know you are not pregnant.", "You are 15 and have not had a first period."] },
      { p: "If you could be pregnant and you are bleeding or in strong pain, call a doctor the same day." },
    ], from: [S.abnormal, S.first, S.tss] },
  { slug: "how-often-to-change", title: "How often to change pads, tampons and cups", short: "Pads and tampons every 4 to 8 hours. Cups every 8 to 12.", words: "how long tampon hours pad overnight sleep cup underwear absorbency change",
    parts: [
      { list: ["Pads: at least every 4 to 8 hours, and whenever one feels full or wet.", "Tampons: every 4 to 8 hours, and never longer than 8.", "Menstrual cups: empty every 8 to 12 hours. Follow the leaflet if it says sooner.", "Period underwear: up to a full day.", "Cloth pads: every 3 to 6 hours, or sooner if needed."] },
      { h: "Tampons", p: "Use the lowest absorbency that works for your flow. If one can stay in for 8 hours without filling up, a lower absorbency may be enough. Use each tampon once, and wash your hands before and after." },
    ], from: [S.first, S.puberty, S.fda, S.unicef] },
  { slug: "toxic-shock", title: "Toxic shock syndrome", short: "Rare, sudden and serious. High fever and a rash like sandpaper need urgent care.", words: "tss tampon left too long infection fever rash",
    parts: [
      { p: "Toxic shock syndrome is a rare reaction to toxins made by bacteria. It can happen to anyone, and tampons are one of the things linked to it." },
      { h: "Signs", urgent: true, list: ["A high temperature, or feeling hot, cold or shivery", "Muscle aches and flu-like symptoms", "A raised rash that feels like sandpaper. Redness can be harder to see on brown or black skin", "Confusion, slurred speech, trouble breathing or large areas of peeling skin: call an ambulance"] },
      { h: "What to do", p: "Take the tampon out at once and get medical help. Say that you were using a tampon." },
      { h: "To lower the risk", list: ["Change tampons every 4 to 8 hours.", "Use the lowest absorbency that works.", "Wash your hands before and after.", "Switch to a pad for part of your period.", "If you have had it before, ask a doctor before using tampons, caps or diaphragms."] },
    ], from: [S.tss, S.fda] },
  { slug: "period-pain", title: "Period pain", short: "Heat, movement and ibuprofen help most people. Pain that stops your day is worth a doctor's visit.", words: "cramps ache stomach ibuprofen paracetamol hot water bottle exercise back pain",
    parts: [
      { h: "What helps", list: ["Heat on your belly: a hot water bottle wrapped in a towel, or a heat pad.", "Walking, swimming or cycling, if you can.", "Ibuprofen or a similar painkiller. It works best when started one or two days before your period, or when the pain begins, for a day or two.", "A warm bath or shower, and light rubbing around your belly."] },
      { h: "Check first", p: "Do not take ibuprofen without asking a doctor or pharmacist if you have asthma, a bleeding disorder, or stomach, liver or kidney problems, or if you could be pregnant." },
      { h: "When it is more than cramps", p: "See a doctor if pain stops you from doing what you normally do, if painkillers do not help, or if it gets worse with time." },
    ], from: [S.pain, S.nhsPain] },
  { slug: "heavy-bleeding", title: "How much is too much", short: "Soaking a pad every hour for several hours, clots as big as a coin, or more than 7 days.", words: "heavy flow clots iron anaemia tired long period soaking flooding",
    parts: [
      { p: "Heavy bleeding is common and can be treated. It can also make you short of iron, which leaves you tired." },
      { h: "It counts as heavy when", list: ["You soak one or more pads or tampons every hour for several hours in a row.", "Your period lasts longer than 7 days.", "You need two pads at a time, or have to change during the night.", "You pass blood clots the size of a quarter (about 2.5 cm) or larger."] },
      { p: "Write down how many pads or tampons you use for one period and take the note with you. It helps a doctor more than the word “heavy”." },
    ], from: [S.heavy, S.cdc] },
  { slug: "what-is-normal", title: "What a normal cycle looks like", short: "24 to 38 days for adults, 21 to 45 for teenagers. Bleeding for 2 to 7 days.", words: "cycle length irregular late early average 28 days teenager ovulation regular",
    parts: [
      { list: ["A cycle runs from the first day of one period to the first day of the next.", "For adults, 24 to 38 days is typical. For teenagers, 21 to 45 days.", "Bleeding usually lasts 2 to 7 days.", "In the first years, cycles are often irregular."] },
      { p: "Your own pattern matters more than the average. The calendar on this site works it out on your device and sends nothing anywhere." },
    ], from: [S.cycle, S.first] },
  { slug: "first-period", title: "A first period", short: "Usually between 10 and 15. A pad is the easiest thing to start with.", words: "first time teenager daughter puberty menarche age school kit",
    parts: [
      { p: "Most first periods come between the ages of 10 and 15. The blood can be bright red, light pink or brown, and it is often only a little." },
      { h: "A small kit for school", list: ["Two or three pads", "A spare pair of underwear", "A small bag for used ones", "The name of an adult at school who keeps pads"] },
      { p: "Swimming, sport and school are all fine during a period. If a first period has not come by 15, a doctor can check why." },
    ], from: [S.first, S.puberty] },
  { slug: "cloth-pads", title: "Using cloth pads safely", short: "Wash with soap, dry fully in the sun, change every 3 to 6 hours.", words: "reusable cloth washing sun dry storage south asia india bangladesh nepal kapda",
    parts: [
      { p: "Cloth is a good material when it can be washed and dried properly." },
      { list: ["Change it every 3 to 6 hours, or sooner if needed.", "Wash it well with soap and clean water.", "Dry it completely, in direct sun if you can. Hidden damp corners are the usual problem, not the cloth.", "Keep it somewhere clean and dry until next time."] },
      { p: "If there is nowhere private to wash and dry, that is a fault of the building and not yours. Schools in India now have a duty to provide this. See your rights." },
    ], from: [S.unicef] },
  { slug: "endometriosis", title: "Signs of endometriosis", short: "Severe pain that stops your normal days is not something to put up with.", words: "endometriosis pcos severe pain sex tired chronic diagnosis",
    parts: [
      { p: "Tissue like the lining of the womb grows in other places. It cannot be cured yet, but treatment can ease it. Many people wait years for an answer, so it helps to name it when you see a doctor." },
      { h: "Signs", list: ["Period pain so strong that it stops normal activities", "Pain low in the belly or back", "Pain when you pee or poo during your period", "Pain during or after sex", "Heavy periods", "Being very tired"] },
      { p: "See a doctor if these affect your daily life. Write down the days and how bad the pain was. If the first treatment does not help, go back and say so." },
    ], from: [S.endo] },
];

const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
const STOP = new Set(["the", "and", "for", "how", "can", "what", "why", "when", "does", "should", "with", "have", "has", "are", "you", "your", "from", "this", "that", "was", "get", "too", "long", "period", "periods", "much", "often", "leave", "use"]);
/** Danger words bring the help page up first, whatever else was typed. */
const ALARM = /\b(faint\w*|dizz\w*|chest|breath\w*|confus\w*|collaps\w*|emergency|fever|unconscious|pregnan\w*)\b/i;
const near = (a: string, b: string) => a === b || (a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a)));
export function lookUp(q: string): Topic[] {
  const all = q.toLowerCase(), w = words(q);
  if (!all.trim()) return TOPICS;
  const scored = TOPICS.map((t) => {
    const title = words(t.title), extra = words(`${t.words} ${t.short}`), body = words(t.parts.flatMap((p) => [p.h ?? "", p.p ?? "", ...(p.list ?? [])]).join(" "));
    let n = w.reduce((a, x) => a + (title.some((y) => near(x, y)) ? 4 : 0) + (extra.some((y) => near(x, y)) ? 3 : 0) + (body.some((y) => near(x, y)) ? 1 : 0), 0);
    if (t.slug === "when-to-get-help" && ALARM.test(all)) n += 100;
    return { t, n };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return scored.map((x) => x.t);
}
