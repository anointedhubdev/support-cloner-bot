const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID || 6477524671);
let DB_CHANNEL_ID = String(process.env.DB_CHANNEL_ID || "-1005913874566").trim();
if (!DB_CHANNEL_ID.startsWith("-")) DB_CHANNEL_ID = "-" + DB_CHANNEL_ID;
const BOT_USERNAME = "mysupportclonerbot";
const WEBHOOK_URL = "https://support-cloner-bot.vercel.app/api/webhook";
const PAYMENT = `🏦 Bank: OPay\n🔢 Account Number: 6495685019\n👤 Account Name: ANOINTED IFECHIDERE ACHILEFU`;

async function tgWith(token, method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
  return r.json();
}
const tg = (method, body) => tgWith(BOT_TOKEN, method, body);
const send = (chat_id, text, reply_markup) => tg("sendMessage", { chat_id, text, parse_mode: "HTML", reply_markup });
const esc = s => String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const btn = rows => ({ inline_keyboard: rows });
const quote = t => `<blockquote>${t}</blockquote>`;
const copyBtn = (text, copy) => ({ text, copy_text: { text: copy } });

async function setCommands() {
  await tg("setMyCommands", { commands: [
    { command:"start", description:"🏠 Open bot" },
    { command:"create", description:"🛠️ Create support bot" },
    { command:"mybot", description:"🗂️ My bots" },
    { command:"menu", description:"🏠 Main menu" },
    { command:"how", description:"❓ How it works" },
    { command:"support", description:"💬 Contact support" },
    { command:"removebranding", description:"✨ Remove logo" },
    { command:"setwelcome", description:"👋 Set welcome message" },
    { command:"stats", description:"📊 Bot stats" },
    { command:"cancel", description:"❌ Cancel" }
  ]});
  await tg("setChatMenuButton", { menu_button:{ type:"commands" } });
}
async function activateBot(owner) {
  await tgWith(owner.token, "setWebhook", { url: `${WEBHOOK_URL}?bot=${owner.username}` });
  await tgWith(owner.token, "setMyCommands", { commands: [
    { command:"start", description:"🎧 Start support" },
    { command:"help", description:"❓ Help" }
  ]});
  await tgWith(owner.token, "setMyDescription", { description: `🎧 Welcome to ${owner.name} Support\n\n✍️ Send your message here, we will reply soon.` });
  await tgWith(owner.token, "setMyShortDescription", { short_description: `🎧 ${owner.name} Support` });
}

async function loadDB() {
  const chat = await tg("getChat", { chat_id: DB_CHANNEL_ID });
  const pinned = chat.result && chat.result.pinned_message;
  if (pinned && pinned.text && pinned.text.includes("DB_START")) {
    try { return { db: JSON.parse(pinned.text.split("DB_START")[1].split("DB_END")[0].trim()), pinnedId: pinned.message_id }; } catch(e) {}
  }
  return { db: { owners:{}, states:{}, pending:{}, ui:{} }, pinnedId: null };
}
async function saveDB(db, pinnedId) {
  const text = `🔐 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗖𝗟𝗢𝗡𝗘𝗥 𝗗𝗔𝗧𝗔𝗕𝗔𝗦𝗘\nDB_START\n${JSON.stringify(db)}\nDB_END`;
  if (pinnedId) {
    const r = await tg("editMessageText", { chat_id: DB_CHANNEL_ID, message_id: pinnedId, text });
    if (r.ok || (r.description && r.description.includes("not modified"))) return pinnedId;
  }
  const m = await tg("sendMessage", { chat_id: DB_CHANNEL_ID, text });
  if (m.ok) {
    await tg("pinChatMessage", { chat_id: DB_CHANNEL_ID, message_id: m.result.message_id, disable_notification: true });
    return m.result.message_id;
  }
  return pinnedId;
}
const logDB = text => tg("sendMessage", { chat_id: DB_CHANNEL_ID, text, parse_mode:"HTML" });
const myBots = (db, uid) => Object.values(db.owners).filter(o => o.ownerId === uid);
const branding = o => o.branding ? `\n\n━━━━━━━━━━━━━━\n🤖 Made with @${BOT_USERNAME}\n🛠️ Create your own support bot` : "";

function mainMenu() {
  return btn([
    [{ text:"🛠️ Create Bot", callback_data:"create" }, { text:"🗂️ My Bots", callback_data:"mybot" }],
    [{ text:"➕ Add Bot", callback_data:"create" }, { text:"✨ Remove Logo", callback_data:"removebranding" }],
    [{ text:"❓ How It Works", callback_data:"how" }, { text:"💬 Support", callback_data:"support" }]
  ]);
}
const botCard = o => `🎧 <b>${esc(o.name)}</b>\n\n${quote(`🤖 @${esc(o.username)}\n🔗 https://t.me/${o.username}\n📩 Messages: ${o.count||0}\n⛔ Banned: ${(o.banned||[]).length}\n🏷️ Logo: ${o.branding ? "ON" : "REMOVED ✅"}\n🟢 Status: LIVE`)}`;
const botButtons = o => btn([
  [{text:"👋 Welcome", callback_data:`welcome_${o.username}`}, {text:"✨ Remove Logo", callback_data:`removebranding_${o.username}`}],
  [{text:"➕ Add Bot", callback_data:"create"}, {text:"🏠 Menu", callback_data:"menu"}]
]);
const cancelBtn = () => btn([[{text:"❌ Cancel", callback_data:"menu"}]]);

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    await setCommands();
    const chat = await tg("getChat", { chat_id: DB_CHANNEL_ID });
    return res.status(200).send(`🤖 SUPPORT BOT CLONER alive | DB: ${chat.ok ? chat.result.title : chat.description}`);
  }
  const update = req.body || {};
  let { db, pinnedId } = await loadDB();
  db.owners=db.owners||{}; db.states=db.states||{}; db.pending=db.pending||{}; db.ui=db.ui||{};
  const save = async () => { pinnedId = await saveDB(db, pinnedId); };

  // ===== CLONED BOT WEBHOOK =====
  const clonedUsername = req.query && req.query.bot;
  if (clonedUsername) {
    const owner = db.owners[String(clonedUsername).toLowerCase()];
    if (!owner || !owner.token) return res.json({ok:true});
    const msg = update.message;
    if (!msg) return res.json({ok:true});
    const uid = msg.from.id, chatId = msg.chat.id, text = (msg.text||"").trim();
    const sendClone = (t, markup) => tgWith(owner.token, "sendMessage", { chat_id:chatId, text:t, parse_mode:"HTML", reply_markup:markup });

    if (uid === owner.ownerId) {
      await sendClone(`👑 <b>Owner Mode</b>\n\n${quote(`🎧 ${esc(owner.name)}\n🤖 @${owner.username}\n📩 Messages: ${owner.count||0}`)}\n\nUsers DM here, you reply from @${BOT_USERNAME}`);
      return res.json({ok:true});
    }
    if (text.startsWith("/start") || text.startsWith("/help")) {
      await sendClone(`${quote(esc(owner.welcome))}${branding(owner)}`);
      return res.json({ok:true});
    }
    if ((owner.banned||[]).includes(uid)) { await sendClone(`⛔ Banned from this support.`); return res.json({ok:true}); }
    owner.count = (owner.count||0) + 1;
    await send(owner.ownerId, `📩 <b>𝗡𝗘𝗪 𝗠𝗘𝗦𝗦𝗔𝗚𝗘</b>\n🎧 ${esc(owner.name)}\nBOT:@${owner.username}\n👤 From: ${esc(msg.from.first_name)} (@${esc(msg.from.username||"no username")})\nUSER_ID:${uid}\n\n${quote(esc(text||"[media below]"))}\n\n↩️ Reply to answer`);
    if (!text) await tg("copyMessage", { chat_id:owner.ownerId, from_chat_id:chatId, message_id:msg.message_id }).catch(()=>{});
    // media copy across bots may fail, text is main
    await sendClone(`✅ Sent to <b>${esc(owner.name)}</b>\n\n${quote(`⏳ Wait for reply`)}${branding(owner)}`);
    await save();
    return res.json({ok:true});
  }

  // ===== MASTER BOT =====
  async function show(uid, chatId, text, reply_markup, forceNew=false) {
    const mid = db.ui[uid];
    if (!forceNew && mid) {
      const r = await tg("editMessageText", { chat_id:chatId, message_id:mid, text, parse_mode:"HTML", reply_markup });
      if (r.ok || (r.description && r.description.includes("not modified"))) return mid;
    }
    const m = await send(chatId, text, reply_markup);
    if (m.ok) db.ui[uid] = m.result.message_id;
    return db.ui[uid];
  }
  async function startCreate(uid, chatId) {
    db.states[uid] = { step:"ask_brand" };
    const price = uid === ADMIN_ID ? `👑 Admin: FREE\n✨ No logo` : `💰 Price: ₦3,000 forever`;
    await show(uid, chatId, `🛠️ <b>𝗖𝗥𝗘𝗔𝗧𝗘 𝗕𝗢𝗧</b>\n\n${quote(price)}\n\nSend your <b>🏷️ Brand Name</b>\n\nExample: 🎧 𝗛𝗲𝗮𝗿𝘁 𝗧𝗮𝗹𝗸𝘀 𝗦𝘂𝗽𝗽𝗼𝗿𝘁`, cancelBtn());
    await save();
  }
  async function showMyBots(uid, chatId) {
    if (uid === ADMIN_ID) Object.values(db.owners).forEach(o => { if (o.ownerId === uid) o.branding = false; });
    const bots = myBots(db, uid).filter(o => o.token);
    if (!bots.length) return show(uid, chatId, `🗂️ You have no real bot yet.`, mainMenu());
    if (bots.length === 1) return show(uid, chatId, botCard(bots[0]), botButtons(bots[0]));
    return show(uid, chatId, `🗂️ <b>𝗠𝗬 𝗕𝗢𝗧𝗦 (${bots.length})</b>\n\n👆 Tap one:`,
      btn([...bots.map(o=>[{text:`🤖 @${o.username}`, callback_data:`bot_${o.username}`}]), [{text:"➕ Add Bot", callback_data:"create"}, {text:"🏠 Menu", callback_data:"menu"}]]));
  }
  async function startRemoveBranding(uid, chatId, username) {
    if (uid === ADMIN_ID) Object.values(db.owners).forEach(o => { if (o.ownerId === uid) o.branding = false; });
    const all = myBots(db, uid).filter(o=>o.token), bots = all.filter(o=>o.branding);
    if (!all.length) return show(uid, chatId, `🛠️ Create a bot first.`, mainMenu());
    if (!bots.length) return show(uid, chatId, `✨ Logo already removed.`, mainMenu());
    const o = username ? db.owners[username] : (bots.length===1 ? bots[0] : null);
    if (!o) return show(uid, chatId, `✨ <b>𝗥𝗘𝗠𝗢𝗩𝗘 𝗟𝗢𝗚𝗢</b>\n\n👆 Choose bot:`,
      btn(bots.map(x=>[{text:`🤖 @${x.username}`, callback_data:`removebranding_${x.username}`} ])));
    if (o.ownerId !== uid) return show(uid, chatId, `❌ Not your bot.`, mainMenu());
    if (!o.branding) return show(uid, chatId, `✨ Already removed @${o.username}`, mainMenu());
    db.states[uid] = { step:"await_pay_branding", username:o.username, name:o.name };
    await show(uid, chatId, `✨ <b>𝗥𝗘𝗠𝗢𝗩𝗘 𝗟𝗢𝗚𝗢</b>\n\n${quote(`🎧 ${esc(o.name)}\n🤖 @${o.username}\n💰 Price: ₦2,000`)}\n\n${quote(PAYMENT)}\n\n💳 After payment, tap I Have Paid.`,
      btn([[{text:"💳 I Have Paid", callback_data:"paid_branding"}, {text:"❌ Cancel", callback_data:"menu"}]]));
    await save();
  }

  try {
    if (update.callback_query) {
      const q = update.callback_query, uid = q.from.id, chatId = q.message.chat.id, data = q.data;
      db.ui[uid] = q.message.message_id;
      await tg("answerCallbackQuery", { callback_query_id: q.id });

      if (data === "create") await startCreate(uid, chatId);
      else if (data === "mybot") { await showMyBots(uid, chatId); await save(); }
      else if (data === "menu") { delete db.states[uid]; await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n\n${quote(`🛠️ Create your own real support bot\n🏷️ Brand Name + 🤖 Username + 🔑 Token`)}`, mainMenu()); await save(); }
      else if (data === "how") { await show(uid, chatId, `❓ <b>𝗛𝗢𝗪 𝗜𝗧 𝗪𝗢𝗥𝗞𝗦</b>\n\n${quote(`🛠️ 1. Create Bot\n🏷️ 2. Brand Name\n🤖 3. Username, we check availability\n📋 4. Copy-paste in BotFather\n🔑 5. Paste token here\n💳 6. Pay + proof\n🎉 7. Real bot goes LIVE`)}`, btn([[{text:"🛠️ Create Bot",callback_data:"create"},{text:"🏠 Menu",callback_data:"menu"}]])); await save(); }
      else if (data === "support") { db.states[uid]={step:"support_admin"}; await show(uid, chatId, `💬 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧</b>\n\n${quote(`✍️ Send your message\n💬 Admin will reply`)}`, cancelBtn()); await save(); }
      else if (data.startsWith("bot_")) { const o=db.owners[data.slice(4)]; if(o && o.ownerId===uid) { if(uid===ADMIN_ID) o.branding=false; await show(uid, chatId, botCard(o), botButtons(o)); } await save(); }
      else if (data.startsWith("welcome_")) { db.states[uid]={step:"set_welcome",username:data.slice(8)}; await show(uid, chatId, `👋 Send new welcome for @${data.slice(8)}`, cancelBtn()); await save(); }
      else if (data === "removebranding") await startRemoveBranding(uid, chatId);
      else if (data.startsWith("removebranding_")) await startRemoveBranding(uid, chatId, data.slice(15));
      else if (data === "paid_create" || data === "paid_branding") {
        db.states[uid] = { ...(db.states[uid]||{}), step: data==="paid_create" ? "proof_create" : "proof_branding" };
        await show(uid, chatId, `🧾 <b>Send payment proof</b>\n\n${quote(`📸 Screenshot of transfer`)}`, cancelBtn()); await save();
      }
      else if (data.startsWith("approve_") || data.startsWith("reject_")) {
        if (uid !== ADMIN_ID) return res.json({ok:true});
        const [action,type,targetId] = data.split("_");
        const pending = db.pending[targetId];
        if (!pending) { await show(uid, chatId, "❌ Pending not found."); await save(); return res.json({ok:true}); }
        delete db.pending[targetId];
        if (action === "reject") { await save(); await send(targetId, `❌ Payment rejected.`, mainMenu()); await show(uid, chatId, `❌ Rejected`); }
        else if (type === "create") {
          const owner = { ownerId:Number(targetId), name:pending.name, username:pending.username, token:pending.token,
            welcome:`🎧 Welcome to ${pending.name} Support\n\n✍️ Send your message here, we will reply soon.`, branding:true, banned:[], count:0 };
          db.owners[pending.username] = owner;
          await save(); await activateBot(owner);
          await logDB(`🎉 <b>NEW REAL BOT LIVE</b>\n${esc(pending.name)} @${esc(pending.username)}\n👤 Owner: ${targetId}`);
          await send(targetId, `🎉 <b>𝗕𝗢𝗧 𝗜𝗦 𝗟𝗜𝗩𝗘</b>\n\n${quote(`🎧 ${esc(pending.name)}\n🤖 @${pending.username}\n🔗 https://t.me/${pending.username}`)}\n\n📌 Put link in bio/channel ✅`, mainMenu());
          await show(uid, chatId, `✅ Approved @${pending.username} LIVE 🟢`);
        } else {
          const o = db.owners[pending.username]; if (o) o.branding=false;
          await save(); await logDB(`✨ <b>LOGO REMOVED</b> @${esc(pending.username||"")}`);
          await send(targetId, `🎉 <b>𝗟𝗢𝗚𝗢 𝗥𝗘𝗠𝗢𝗩𝗘𝗗</b>\n\n${quote(`🤖 @${pending.username} is now clean ✨`)}`, mainMenu());
          await show(uid, chatId, `✅ Removed @${pending.username}`);
        }
        await save();
      }
      return res.json({ok:true});
    }

    const msg = update.message;
    if (!msg) return res.json({ok:true});
    const uid = msg.from.id, chatId = msg.chat.id, text = (msg.text||"").trim();
    const state = db.states[uid], cmd = text.split(" ")[0].toLowerCase();
    const deleteUserMsg = () => tg("deleteMessage", { chat_id:chatId, message_id:msg.message_id });

    if (cmd === "/dbtest") {
      await deleteUserMsg();
      const chat = await tg("getChat", { chat_id: DB_CHANNEL_ID });
      const test = await tg("sendMessage", { chat_id: DB_CHANNEL_ID, text: "🔐 DB TEST from bot" });
      await send(chatId, `🔐 <b>DB TEST</b>\n\n${quote(`🆔 ${DB_CHANNEL_ID}\n📢 ${chat.ok ? chat.result.title : chat.description}\n📩 Send: ${test.ok ? "OK ✅" : test.description}`)}`);
      return res.json({ok:true});
    }

    if (msg.reply_to_message && msg.reply_to_message.text && msg.reply_to_message.text.includes("USER_ID:")) {
      const targetId = Number((msg.reply_to_message.text.match(/USER_ID:(\d+)/)||[])[1]);
      const botUsername = (msg.reply_to_message.text.match(/BOT:@([a-z0-9_]+)/i)||[])[1];
      const owner = botUsername ? db.owners[botUsername.toLowerCase()] : null;
      if (targetId && ((owner && owner.ownerId===uid) || uid===ADMIN_ID)) {
        if ((cmd==="/ban"||cmd==="/unban") && owner) {
          owner.banned = cmd==="/ban" ? [...new Set([...(owner.banned||[]),targetId])] : (owner.banned||[]).filter(x=>x!==targetId);
          await save(); await send(chatId, cmd==="/ban" ? `⛔ Banned @${owner.username}` : `✅ Unbanned @${owner.username}`);
          return res.json({ok:true});
        }
        if (owner && owner.token) {
          if (text) await tgWith(owner.token, "sendMessage", { chat_id:targetId, text:`🎧 <b>${esc(owner.name)}</b>\n\n${quote(esc(text))}${branding(owner)}`, parse_mode:"HTML" });
          else await send(chatId, `⚠️ Send text reply for now`);
        } else if (text) {
          await send(targetId, `💬 <b>Support</b>\n\n${quote(esc(text))}`);
        }
        await send(chatId, `✅ Reply sent`);
        return res.json({ok:true});
      }
    }

    if (cmd === "/cancel") { await deleteUserMsg(); delete db.states[uid]; await show(uid, chatId, `❌ Cancelled.`, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/create") { await deleteUserMsg(); await startCreate(uid, chatId); return res.json({ok:true}); }
    if (cmd === "/mybot" || cmd === "/mybots") { await deleteUserMsg(); await showMyBots(uid, chatId); await save(); return res.json({ok:true}); }
    if (cmd === "/menu") { await deleteUserMsg(); await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>`, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/how") { await deleteUserMsg(); await show(uid, chatId, `❓ <b>𝗛𝗢𝗪 𝗜𝗧 𝗪𝗢𝗥𝗞𝗦</b>\n\n${quote(`🛠️ Create Bot\n🏷️ Brand Name\n🤖 Username check\n📋 BotFather copy-paste\n🔑 Paste token\n🎉 Bot LIVE`)}`, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/support") { await deleteUserMsg(); db.states[uid]={step:"support_admin"}; await show(uid, chatId, `💬 Send message to admin`, cancelBtn()); await save(); return res.json({ok:true}); }
    if (cmd === "/removebranding") { await deleteUserMsg(); await startRemoveBranding(uid, chatId); return res.json({ok:true}); }
    if (cmd === "/setwelcome") {
      await deleteUserMsg(); const bots=myBots(db,uid).filter(o=>o.token);
      if (!bots.length) await show(uid, chatId, `🛠️ Create bot first`, mainMenu());
      else if (bots.length===1) { db.states[uid]={step:"set_welcome",username:bots[0].username}; await show(uid, chatId, `👋 Send welcome @${bots[0].username}`, cancelBtn()); }
      else await show(uid, chatId, `👋 Choose bot:`, btn(bots.map(o=>[{text:`🤖 @${o.username}`,callback_data:`welcome_${o.username}`} ])));
      await save(); return res.json({ok:true});
    }
    if (cmd === "/stats") { await deleteUserMsg(); const bots=myBots(db,uid).filter(o=>o.token);
      await show(uid, chatId, bots.length?`📊 <b>𝗦𝗧𝗔𝗧𝗦</b>\n\n${quote(bots.map(o=>`🤖 @${o.username}: 📩 ${o.count||0}`).join("\n"))}`:`🗂️ No bot yet`, mainMenu());
      await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/admin") { await deleteUserMsg(); await show(uid, chatId, `👑 <b>𝗔𝗗𝗠𝗜𝗡</b>\n\n${quote(`🤖 Bots: ${Object.values(db.owners).filter(o=>o.token).length}\n⏳ Pending: ${Object.keys(db.pending).length}`)}`); await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/users") { await deleteUserMsg(); const all=Object.values(db.owners).filter(o=>o.token);
      await show(uid, chatId, all.length?quote(all.map(o=>`🤖 @${o.username} | 👤 ${o.ownerId}`).join("\n")):"🗂️ No bots yet"); await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/delete") { await deleteUserMsg(); const username=(text.split(" ")[1]||"").replace("@","").toLowerCase();
      const o=db.owners[username];
      if (o) { if(o.token) await tgWith(o.token,"deleteWebhook",{}); delete db.owners[username]; await show(uid, chatId, `🗑️ Deleted @${username}`); }
      else await show(uid, chatId, `❌ Bot not found`);
      await save(); return res.json({ok:true}); }

    if (cmd === "/start") {
      await deleteUserMsg(); await setCommands();
      delete db.states[uid];
      await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n\n${quote(`🛠️ Create your own real support bot\n🏷️ Brand Name + 🤖 Username\n📋 We guide you, bot goes LIVE 🎉`)}\n\n🚫 Restricted users can't DM you?\n🎧 They will DM your support bot`, mainMenu(), true);
      await save(); return res.json({ok:true});
    }

    if (state && state.step==="ask_brand" && text) {
      await deleteUserMsg();
      db.states[uid]={step:"ask_username",name:text};
      await show(uid, chatId, `✅ Brand Name saved\n\n${quote(`🏷️ ${esc(text)}`)}\n\nNow send <b>🤖 Desired Bot Username</b>\nMust end with <b>bot</b>\n\nExample: hearttalkssupportbot`, cancelBtn());
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="ask_username" && text) {
      await deleteUserMsg();
      let username=text.replace("@","").toLowerCase().replace(/[^a-z0-9_]/g,"");
      if (!username.endsWith("bot")) username += "bot";
      if (username.length<5) { await show(uid, chatId, `❌ Too short\n\nExample: hearttalkssupportbot`, cancelBtn()); await save(); return res.json({ok:true}); }
      if (db.owners[username] && db.owners[username].token) { await show(uid, chatId, `❌ @${username} already in this system\n\n✍️ Send another`, cancelBtn()); await save(); return res.json({ok:true}); }
      const check = await tg("getChat", { chat_id:"@"+username });
      if (check.ok) { await show(uid, chatId, `❌ @${username} is TAKEN\n\n✍️ Send another username`, cancelBtn()); await save(); return res.json({ok:true}); }
      db.states[uid]={step:"await_token",name:state.name,username};
      await show(uid, chatId,
        `✅ <b>@${username} looks available</b>\n\n${quote(`🏷️ ${esc(state.name)}\n🤖 @${username}`)}\n\n📋 <b>Do this in BotFather:</b>\n1️⃣ Tap Copy /newbot, paste in BotFather\n2️⃣ Tap Copy Brand Name, paste\n3️⃣ Tap Copy Username, paste\n4️⃣ BotFather will give you 🔑 TOKEN\n5️⃣ Come back and paste token here\n\n⚠️ Do not share token with anybody else`,
        btn([
          [copyBtn("📋 Copy /newbot","/newbot")],
          [copyBtn("📋 Copy Brand Name", state.name)],
          [copyBtn("📋 Copy Username", username)],
          [{text:"🤖 Open BotFather", url:"https://t.me/BotFather"}],
          [{text:"❌ Cancel", callback_data:"menu"}]
        ]));
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="await_token" && text) {
      await deleteUserMsg();
      const token=text.trim();
      if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(token)) { await show(uid, chatId, `❌ That is not a token\n\n🔑 Paste token from BotFather\nExample: 123456789:AAE...`, cancelBtn()); await save(); return res.json({ok:true}); }
      const me = await tgWith(token, "getMe", {});
      if (!me.ok) { await show(uid, chatId, `❌ Token invalid\n\n🔑 Check and paste again`, cancelBtn()); await save(); return res.json({ok:true}); }
      const realUsername = me.result.username.toLowerCase();
      if (db.owners[realUsername] && db.owners[realUsername].token) { await show(uid, chatId, `❌ @${realUsername} already connected`, mainMenu()); await save(); return res.json({ok:true}); }

      if (uid === ADMIN_ID) {
        const owner = { ownerId:uid, name:state.name, username:realUsername, token,
          welcome:`🎧 Welcome to ${state.name} Support\n\n✍️ Send your message here, we will reply soon.`,
          branding:false, banned:[], count:0 };
        db.owners[realUsername] = owner;
        delete db.states[uid];
        await save(); await activateBot(owner);
        await show(uid, chatId, `🎉 <b>𝗕𝗢𝗧 𝗜𝗦 𝗟𝗜𝗩𝗘</b>\n\n${quote(`🎧 ${esc(state.name)}\n🤖 @${realUsername}\n🔗 https://t.me/${realUsername}\n👑 Admin: FREE\n🏷️ Logo: REMOVED ✨`)}\n\n📌 Put link in bio/channel ✅`, mainMenu());
        await save();
        await logDB(`🎉 <b>ADMIN REAL BOT LIVE</b> @${realUsername}`);
        return res.json({ok:true});
      }

      db.states[uid]={step:"await_pay_create",name:state.name,username:realUsername,token};
      await show(uid, chatId, `✅ <b>Token verified</b>\n\n${quote(`🎧 ${esc(state.name)}\n🤖 @${realUsername}\n💰 Price: ₦3,000`)}\n\n${quote(PAYMENT)}\n\n💳 Pay, then tap I Have Paid. Bot goes LIVE after admin approval 🟢`,
        btn([[{text:"💳 I Have Paid",callback_data:"paid_create"},{text:"❌ Cancel",callback_data:"menu"}]]));
      await save(); return res.json({ok:true});
    }
    if (state && (state.step==="proof_create"||state.step==="proof_branding")) {
      const type=state.step==="proof_create"?"create":"branding";
      db.pending[uid]={type,name:state.name,username:state.username,token:state.token};
      delete db.states[uid];
      await show(uid, chatId, `⏳ <b>Proof received</b>\n\n${quote(`👑 Wait for admin approval\n🎉 Bot will go LIVE after approval 🟢`)}`, mainMenu());
      await save();
      await send(ADMIN_ID, `💰 <b>𝗡𝗘𝗪 𝗣𝗔𝗬𝗠𝗘𝗡𝗧</b>\n\n${quote(`🧾 Type: ${type==="create"?"🛠️ Create ₦3,000":"✨ Remove Logo ₦2,000"}\n🏷️ Brand: ${esc(state.name||"-")}\n🤖 Bot: @${esc(state.username||"-")}\n👤 User ID: ${uid}`)}`,
        btn([[{text:"✅ Approve",callback_data:`approve_${type}_${uid}`},{text:"❌ Reject",callback_data:`reject_${type}_${uid}`}]]));
      await tg("copyMessage",{chat_id:ADMIN_ID,from_chat_id:chatId,message_id:msg.message_id});
      return res.json({ok:true});
    }
    if (state && state.step==="set_welcome" && text) {
      await deleteUserMsg();
      const o=db.owners[state.username]; if(o && o.ownerId===uid) o.welcome=text;
      delete db.states[uid];
      await show(uid, chatId, `✅ Welcome updated\n\n${quote(esc(text))}`, mainMenu());
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="support_admin" && text) {
      await send(ADMIN_ID, `💬 <b>SUPPORT</b>\nUSER_ID:${uid}\n\n${quote(esc(text))}\n\n↩️ Reply to answer`);
      await show(uid, chatId, `✅ Sent to support\n\n✍️ Send another message`, btn([[{text:"🏠 Menu",callback_data:"menu"}]]));
      await save(); return res.json({ok:true});
    }

    await deleteUserMsg();
    await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>`, mainMenu());
    await save();
  } catch(e) { console.error(e); }
  return res.json({ok:true});
};
