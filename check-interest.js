/* node check-interest.js — the one check /api/interest needs.
   The page is markup; the endpoint is the only part that can be silently wrong, and the
   failure that costs something is a lost signup. Runs offline: with no TELEGRAM_BOT_TOKEN
   in the environment the send path short-circuits before any fetch, so "did it reach the
   send path" is observable as the SEND-FAILED log line. */
const assert = require('assert');

delete process.env.TELEGRAM_BOT_TOKEN; // no network, and the log line becomes the probe
const handler = require('./site/api/interest.js');
const { validEmail, parseBody, field, message } = handler;

for (const ok of ['a@b.co', 'tony.nguyen+devcon@gmail.com', 'x@sub.domain.io'])
  assert(validEmail(ok), `rejected a good address: ${ok}`);
for (const bad of ['', 'a', 'a@', '@b.co', 'a@b', 'a@@b.co', 'a@.co', 'a@b.', 'a b@c.co'])
  assert(!validEmail(bad), `accepted a bad address: ${bad}`);

// body shapes: a runtime that stopped parsing forms would otherwise drop every signup
assert.strictEqual(parseBody('email=a%40b.co&note=hi').email, 'a@b.co');
assert.strictEqual(parseBody({ email: 'a@b.co' }).email, 'a@b.co');
assert.deepStrictEqual(parseBody(undefined), {});

assert.strictEqual(field('  hi  '), 'hi');
assert.strictEqual(field(null), '');
assert.strictEqual(field('x'.repeat(500)).length, 200); // no unbounded text reaches the wire

assert(message({ email: 'a@b.co', note: '' }).includes('email: a@b.co'));
assert(!message({ email: 'a@b.co', note: '' }).includes('note:'));
assert(message({ email: 'a@b.co', note: 'boards', smoke: true }).startsWith('SMOKE'));

// --- the endpoint itself -------------------------------------------------------------
const run = async (method, body) => {
  const seen = { status: null, redirect: null, logged: [] };
  const res = {
    status(code) { seen.status = code; return { send: () => {} }; },
    redirect(code, url) { seen.status = code; seen.redirect = url; },
  };
  const log = console.log;
  console.log = (m) => seen.logged.push(String(m));
  try { await handler({ method, body }, res); } finally { console.log = log; }
  return seen;
};

(async () => {
  const good = await run('POST', { email: 'Dev@Example.com ', note: 'three agents' });
  assert(good.logged.some((l) => l.includes('email: dev@example.com')),
    'the address must be trimmed and lowercased before it is recorded');
  assert.strictEqual(good.status, 303, 'a real signup must redirect to thanks');
  assert.strictEqual(good.redirect, '/strand/thanks');
  assert(good.logged.some((l) => l.includes('dev@example.com')),
    'a signup that could not be sent must leave the address in the log');

  // honeypot: same body, one extra field. The POSITIVE CONTROL above is what makes this
  // assertion mean anything — it proves the drop is the honeypot, not a broken handler.
  const bot = await run('POST', { email: 'dev@example.com', website: 'http://spam' });
  assert.strictEqual(bot.status, 303, 'a bot must see the same thank-you as a human');
  assert.strictEqual(bot.logged.length, 0, 'a honeypot hit must not reach the send path');

  const bad = await run('POST', { email: 'nope' });
  assert.strictEqual(bad.status, 400);
  assert.strictEqual(bad.logged.length, 0);

  assert.strictEqual((await run('GET', {})).status, 405);

  console.log('check-interest: all assertions passed');
})();
