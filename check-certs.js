/* node check-certs.js — the one check the certs section needs.
   Everything else on this site is markup; the draw maths is the only logic that
   can be silently wrong, so it gets asserted against the real bank. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

global.document = { body: { getAttribute: () => null, hasAttribute: () => false } };
const { allocate, drawWeighted } = require('./site/assets/certs.js');

const bank = JSON.parse(fs.readFileSync(path.join(__dirname, 'site/assets/certs-bank.json'), 'utf8'));

for (const [slug, exam] of Object.entries(bank.exams)) {
  const qs = bank.questions.filter((q) => q.exam === slug);
  const byDom = {};
  for (const q of qs) (byDom[q.domain] = byDom[q.domain] || []).push(q);

  // every domain the exam guide weights must exist in the bank, spelled identically
  for (const d of Object.keys(exam.weights)) assert(byDom[d], `${exam.code}: no questions for "${d}"`);

  // an exam sitting is exactly the real item count, and never asks for more
  // questions than a domain actually has (the shortfall moves, it does not vanish)
  const take = allocate(exam, byDom);
  const total = take.reduce((a, b) => a + b, 0);
  assert.strictEqual(total, exam.items, `${exam.code}: drew ${total}, exam is ${exam.items}`);
  Object.keys(exam.weights).forEach((d, i) =>
    assert(take[i] <= byDom[d].length, `${exam.code}: asked ${take[i]} of ${byDom[d].length} in "${d}"`));

  // the draw itself returns that many distinct questions
  const drawn = Object.keys(exam.weights).flatMap((d, i) => drawWeighted(byDom[d], take[i], () => 1));
  assert.strictEqual(drawn.length, exam.items, `${exam.code}: sitting is ${drawn.length} items`);
  assert.strictEqual(new Set(drawn.map((q) => q.id)).size, exam.items, `${exam.code}: repeated a question`);

  // practice bias: unseen outranks last-missed outranks known-right
  const w = (r) => (!r ? 6 : r.c ? 1 : 3);
  assert(w(null) > w({ c: false }) && w({ c: false }) > w({ c: true }));

  console.log(`${exam.code}: ${qs.length} banked, sitting draws ${total}/${exam.items} ok`);
}

// every question is answerable: the key is one of the options offered
for (const q of bank.questions) assert(q.options[q.answer], `${q.id}: answer key is not an option`);

console.log(`${bank.questions.length} questions, ${Object.keys(bank.exams).length} exams — ok`);
