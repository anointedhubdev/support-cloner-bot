const MASTER_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = 6477524671;
const MASTER_USERNAME = "mysupportclonerbot";

const sleep = ms => new Promise(r => setTimeout(r, ms));
global._s = global._s || {};
const state = global._s;

async function tg(token, method, body = {}) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    return await r.json();
  } catch { return { ok: false }; }
}
const esc = s => String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

async function edit(token, chatId, messageId, text, kb) {
  return tg(token, "editMessageText", {
    chat_id: chatId, message_id: messageId, text,
    parse_mode: "HTML", reply_markup: kb
  });
}
async function send(token, chatId, text, kb) {
  return tg(token, "sendMessage", {
    chat_id: chatId, text, parse_mode: "HTML", reply_markup: kb
  });
}
async function sendTemp(token, chatId, text) {
  const s = await send(token, chatId, text);
  await sleep(2000);
  if (s.result) await tg(token, "deleteMessage", { chat_id: chatId, message_id: s.result.message_id });
}

// short buttons, 2 per line, not longer than message box
const mainKb = isClone => ({
  inline_keyboard: isClone
    ? [[{text:"🎧 Support",callback_data:"support"},{text:"ℹ️ How",callback_data:"how"}]]
    : [[{text:"🤖 Create Bot",callback_data:"create"},{text:"🎧 Support",callback_data:"support"}],
       [{text:"📂 My Bots",callback_data:"mybots"},{text:"ℹ️ How",callback_data:"how"}]]
});

function homeText(brand, isClone) {
  return isClone
    ? `<blockquote>🎧 <b>${esc(brand)}</b>\n\nSend your message here.\nWe will reply you here.</blockquote>`
    : `<blockquote>🤖 <b>SUPPORT BOT CLONER</b>\n\nCreate your own support bot.\nRestricted users can't DM you?\nThey will contact you through your bot 🎧</blockquote>`;
}

// generating animation in SAME message box
async function animate(token, chatId, messageId, brand) {
  const frames = [
    `⏳ <b>Generating your bot.</b>\n<blockquote>🎧 ${esc(brand)}\n▰▱▱▱▱▱▱▱▱▱ 10%</blockquote>`,
    `🔄 <b>Generating your bot..</b>\n<blockquote>🎧 ${esc(brand)}\n▰▰▰▱▱▱▱▱▱▱ 30%</blockquote>`,
    `🔐 <b>Checking token...</b>\n<blockquote>🎧 ${esc(brand)}\n▰▰▰▰▰▱▱▱▱▱ 50%</blockquote>`,
    `⚙️ <b>Setting up your bot...</b>\n<blockquote>🎧 ${esc(brand)}\n▰▰▰▰▰▰▰▱▱▱ 70%</blockquote>`,
    `✨ <b>Almost done...</b>\n<blockquote>🎧 ${esc(brand)}\n▰▰▰▰▰▰▰▰▰▱ 90%</blockquote>`,
    `🚀 <b>Finishing up...</b>\n<blockquote>🎧 ${esc(brand)}\n▰▰▰▰▰▰▰▰▰▰ 100%</blockquote>`
  ];
  for (const f of frames) {
    await edit(token, chatId, messageId, f);
    await sleep(700);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("alive");
  const u = req.body || {};
  const cloneToken = req.query.token || null;
  const isClone = !!cloneToken;
  const TOKEN = cloneToken || MASTER_TOKEN;
  const OWNER_ID = isClone ? Number(req.query.owner) : ADMIN_ID;
  const BRAND = req.query.brand ? decodeURIComponent(req.query.brand) : "SUPPORT BOT CLONER";
  const msg = u.message, cb = u.callback_query;

  try {
    if (cb) {
      const chatId = cb.message.chat.id, mid = cb.message.message_id;
      await tg(TOKEN, "answerCallbackQuery", { callback_query_id: cb.id });

      if (cb.data === "home") await edit(TOKEN, chatId, mid, homeText(BRAND, isClone), mainKb(isClone));

      if (cb.data === "create" && !isClone) {
        state[chatId] = { mode: "brand", box: mid };
        await edit(TOKEN, chatId, mid,
          `<blockquote>🤖 <b>Create My Support Bot</b>\n\nSend your <b>Brand Name</b></blockquote>`,
          { inline_keyboard: [[{text:"⬅️ Back",callback_data:"home"}]] });
      }

      if (cb.data === "how") {
        await edit(TOKEN, chatId, mid,
          `<blockquote>ℹ️ <b>How it works</b>\n\n1. Send Brand Name\n2. Get token from @BotFather\n3. Paste token here\n4. Your bot is generated automatically</blockquote>`,
          { inline_keyboard: [[{text:"⬅️ Back",callback_data:"home"}]] });
      }

      if (cb.data === "support") {
        state[chatId] = { mode: "support" };
        await edit(TOKEN, chatId, mid,
          `<blockquote>🎧 <b>Support</b>\n\nType your message and send.\nJust normal chat.</blockquote>`,
          { inline_keyboard: [[{text:"⬅️ Back",callback_data:"home"}]] });
      }

      if (cb.data === "mybots") {
        const bots = state["bots_"+chatId] || [];
        await edit(TOKEN, chatId, mid,
          bots.length
            ? `<blockquote>📂 <b>My Bots</b>\n\n${bots.map(b=>`🎧 ${esc(b.brand)}\n🤖 @${b.username}`).join("\n\n")}</blockquote>`
            : `<blockquote>📂 <b>My Bots</b>\n\nNo bot yet. Create one.</blockquote>`,
          { inline_keyboard: [[{text:"🤖 Create Bot",callback_data:"create"},{text:"⬅️ Back",callback_data:"home"}]] });
      }

      if (cb.data.startsWith("reply_")) {
        state[chatId] = { mode: "replying", target: Number(cb.data.split("_")[1]) };
        await send(TOKEN, chatId, "↩️ Type your reply:");
      }
      return res.json({ ok: true });
    }

    if (!msg) return res.json({ ok: true });
    const chatId = msg.chat.id, text = msg.text || "";
    const st = state[chatId] || {};

    if (text.startsWith("/start") || text === "/menu") {
      await send(TOKEN, chatId, homeText(BRAND, isClone), mainKb(isClone));
      return res.json({ ok: true });
    }

    // 1. BRAND NAME
    if (st.mode === "brand" && text) {
      const brand = text.trim();
      // user typed message disappears, same box changes
      await tg(TOKEN, "deleteMessage", { chat_id: chatId, message_id: msg.message_id });
      state[chatId] = { mode: "token", brand, box: st.box };
      await edit(TOKEN, chatId, st.box,
`<blockquote>✅ Brand Name: <b>${esc(brand)}</b>

Now get your token:

1. Open @BotFather
2. Send /newbot
3. Send your Brand Name as bot name
4. Send a username ending with bot
5. Copy the token BotFather gives you

Paste the token here 👇
It will disappear automatically.</blockquote>`,
        { inline_keyboard: [[{text:"⬅️ Back",callback_data:"home"}]] });
      return res.json({ ok: true });
    }

    // 2. TOKEN PASTED -> DISAPPEARS -> GENERATING ANIMATION
    if (st.mode === "token" && text) {
      const token = text.trim(), brand = st.brand, box = st.box;
      await tg(TOKEN, "deleteMessage", { chat_id: chatId, message_id: msg.message_id });

      // start animation immediately, all the way
      const animPromise = animate(TOKEN, chatId, box, brand);

      let me = { ok: false };
      if (/^\d+:[\w-]{30,}$/.test(token)) me = await tg(token, "getMe");

      if (!me.ok) {
        await animPromise;
        await edit(TOKEN, chatId, box,
          `<blockquote>❌ <b>Token not correct</b>\n\nCopy the full token from @BotFather and paste again.</blockquote>`,
          { inline_keyboard: [[{text:"⬅️ Back",callback_data:"home"}]] });
        return res.json({ ok: true });
      }

      const url = `https://${req.headers.host}/api/webhook?token=${encodeURIComponent(token)}&owner=${chatId}&brand=${encodeURIComponent(brand)}`;
      await tg(token, "setWebhook", { url });
      await tg(token, "setMyCommands", { commands: [{command:"start",description:"Start"},{command:"menu",description:"Menu"}] });
      await tg(token, "setMyDescription", { description: `${brand} Support Bot\nMade with @${MASTER_USERNAME}` });

      state["bots_"+chatId] = [...(state["bots_"+chatId]||[]), { brand, username: me.result.username }];
      delete state[chatId];

      await animPromise; // animation finishes first
      await sleep(400);

      await edit(TOKEN, chatId, box,
`<blockquote>✅ <b>Your bot is ready</b>

🎧 ${esc(brand)}
🤖 @${me.result.username}
🔗 https://t.me/${me.result.username}

━━━━━━━━━━━━━━
🤖 Made with @${MASTER_USERNAME}</blockquote>`,
        { inline_keyboard: [
          [{text:"🚀 Open Bot",url:`https://t.me/${me.result.username}`},{text:"🤖 Create Another",callback_data:"create"}],
          [{text:"🏠 Home",callback_data:"home"}]
        ]});

      await send(MASTER_TOKEN, ADMIN_ID, `🤖 New support bot\n🎧 ${esc(brand)}\n@${me.result.username}\nOwner: ${chatId}`);
      return res.json({ ok: true });
    }

    // OWNER REPLY - normal chat, just message
    if (st.mode === "replying" && text) {
      delete state[chatId];
      await send(TOKEN, st.target, esc(text));
      await sendTemp(TOKEN, chatId, "✅ Reply sent"); // this deletes, your message stays
      return res.json({ ok: true });
    }

    // USER SUPPORT MESSAGE - normal chat
    if (text && !text.startsWith("/")) {
      if (chatId === OWNER_ID && !isClone && st.mode !== "support") {
        await send(TOKEN, chatId, homeText(BRAND, isClone), mainKb(isClone));
        return res.json({ ok: true });
      }
      delete state[chatId];
      await send(TOKEN, OWNER_ID, esc(text),
        { inline_keyboard: [[{text:"↩️ Reply",callback_data:`reply_${chatId}`}]] });

      // show Message sent, delete ONLY that, user message stays
      await sendTemp(TOKEN, chatId, "✅ Message sent");
      return res.json({ ok: true });
    }

  } catch(e) { console.log(e); }
  return res.json({ ok: true });
}
