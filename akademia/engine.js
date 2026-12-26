export const empty = () => ({ version: 2, lessons: {} });
export const entry = (s, id) => s.lessons[id] ?? { tasks: [], level: 0, passed: false };
export const knowledgePassed = (s, l) => { const e = entry(s, l.id); return e.passed && (!l.quiz || (e.theoryRead === true && grade(l, e.answers || []) === l.quiz.length)); };
export const practiceDeclared = (s, l) => { const e = entry(s, l.id); return e.level >= 2 && l.tasks.every((_, i) => e.tasks.includes(i)); };
export const complete = (s, l) => knowledgePassed(s, l) && practiceDeclared(s, l);
export const grade = (l, a) => (l.quiz || []).filter((q, i) => a[i] === q.answer).length;
export function validate(c) { if (c.version !== 1 || !c.title || !Array.isArray(c.lessons) || !c.lessons.length)
    throw Error('Katalog'); const ids = new Set(); for (const l of c.lessons) {
    if (!/^[a-z0-9-]+$/.test(l.id) || ids.has(l.id) || ![l.title, l.description, l.author, l.question].every(x => typeof x === 'string' && x.length) || !Array.isArray(l.tasks) || !l.tasks.length || !l.tasks.every(x => typeof x === 'string') || !Array.isArray(l.options) || !l.options.every(x => typeof x === 'string') || !Number.isInteger(l.answer) || l.answer < 0 || l.answer >= l.options.length || (l.video !== null && !/^[\w-]{11}$/.test(l.video)))
        throw Error('Lekcja');
    if (l.quiz && (!l.quiz.length || !l.quiz.every(q => typeof q.question === 'string' && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)))
        throw Error('Quiz');
    ids.add(l.id);
} return c; }
export function clean(raw, c) { if (!raw || ![1, 2].includes(raw.version) || !raw.lessons || typeof raw.lessons !== 'object' || Array.isArray(raw.lessons))
    throw Error('Kopia'); const s = empty(); const score = raw.version === 1 ? raw.score : raw.legacyScore; if (score !== undefined) {
    if (score !== null && (!Number.isInteger(score) || score < 0 || score > 3))
        throw Error("Wynik");
    s.legacyScore = score;
} for (const l of c.lessons) {
    const e = raw.lessons[l.id];
    if (!e)
        continue;
    if (!Array.isArray(e.tasks) || !e.tasks.every((i) => Number.isInteger(i) && i >= 0 && i < l.tasks.length))
        throw Error('Zadania');
    if (raw.version === 2 && (!Number.isInteger(e.level) || e.level < 0 || e.level > 4 || typeof e.passed !== 'boolean'))
        throw Error('Kompetencje');
    s.lessons[l.id] = { tasks: [...new Set(e.tasks)], level: raw.version === 1 ? 0 : e.level, passed: raw.version === 2 && e.passed, note: typeof e.note === "string" ? e.note.slice(0, 20000) : "", watched: e.watched === true, videoSkipped: e.watched !== true && e.videoSkipped === true, theoryRead: e.theoryRead === true, answers: Array.isArray(e.answers) ? e.answers.map((x, i) => Number.isInteger(x) && x >= 0 && x < (l.quiz?.[i]?.options.length || 0) ? x : -1).slice(0, l.quiz?.length || 0) : [] };
} return s; }
export function db() { return new Promise((ok, no) => { const r = indexedDB.open('chez-maciej', 1); r.onupgradeneeded = () => r.result.createObjectStore('state'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
export async function read() { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('state'); const r = t.objectStore('state').get('progress'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); t.oncomplete = () => d.close(); }); }
export async function save(s) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('state', 'readwrite'); t.objectStore('state').put(s, 'progress'); t.oncomplete = () => { d.close(); ok(); }; t.onabort = () => { d.close(); no(t.error); }; }); }
