/* POST /api/interest — the Strand interest list.
 *
 * ponytail: the Telegram chat IS the store. No database, no new account and no new
 * credential — the bot and chat id already exist for Eitri's phone pushes — and a signup
 * lands on the owner's phone in about a second, which is what a conference QR code
 * actually needs. Ceiling: good for tens of signups with a manual export (Telegram
 * Desktop exports a chat to JSON). Past a few hundred, or the moment anything other than
 * a human needs to read the list, move the sink to a sheet and keep this shape.
 *
 * Env (Vercel project `slightlydistracted`):
 *   TELEGRAM_BOT_TOKEN   bot that sends the alert. DELETE IT to kill the list: signups
 *                        then only hit the function log, and the visitor still sees thanks.
 *   TELEGRAM_CHAT_ID     where the alert goes.
 *   INTEREST_SMOKE_TOKEN optional; a hidden `smoke` field matching it tags the row SMOKE
 *                        so a live round-trip test is never mistaken for a real signup.
 */
const THANKS = "/strand/thanks";
const TIMEOUT_MS = 4000;

const field = (v, max = 200) => String(v == null ? "" : v).trim().slice(0, max);

// One @, a non-empty local part, a dotted domain. Deliberately not a spec-complete regex:
// the only failure that costs anything here is rejecting an address a human typed correctly.
const validEmail = (email) => {
  const at = email.indexOf("@");
  if (at < 1 || at !== email.lastIndexOf("@")) return false;
  const domain = email.slice(at + 1);
  if (!domain.includes(".") || domain.startsWith(".") || domain.endsWith(".")) return false;
  return domain.length > 2 && !/\s/.test(email);
};

// Vercel parses urlencoded bodies for us, but a runtime change that handed back a raw
// string would silently drop every signup — so accept both shapes.
const parseBody = (body) => {
  if (!body) return {};
  if (typeof body === "string") return Object.fromEntries(new URLSearchParams(body));
  return body;
};

const message = ({ email, note, smoke }) =>
  [
    smoke ? "SMOKE strand-interest" : "STRAND INTEREST — new signup",
    `email: ${email}`,
    note ? `note: ${note}` : null,
    `at: ${new Date().toISOString()}`,
  ]
    .filter(Boolean)
    .join("\n");

async function notify(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // no parse_mode: a note containing markdown must never be able to fail the send
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: controller.signal,
    });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
  const b = parseBody(req.body);
  if (field(b.website)) return res.redirect(303, THANKS); // honeypot filled: bot, drop silently

  const email = field(b.email).toLowerCase();
  const note = field(b.note);
  if (!validEmail(email)) return res.status(400).send("That email does not look right.");

  const smokeToken = process.env.INTEREST_SMOKE_TOKEN;
  const smoke = Boolean(smokeToken && b.smoke === smokeToken);
  const text = message({ email, note, smoke });

  // The alert IS the record, so a failed send is logged in full — the function log is the
  // only second chance at the address, and the visitor is never shown backend state.
  if (!(await notify(text))) console.log(`INTEREST SEND-FAILED :: ${text.replace(/\n/g, " | ")}`);
  return res.redirect(303, THANKS);
}

module.exports = handler;
module.exports.validEmail = validEmail;
module.exports.parseBody = parseBody;
module.exports.field = field;
module.exports.message = message;
