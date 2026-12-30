const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID || 6477524671);
const DB_CHANNEL_ID = process.env.DB_CHANNEL_ID || "-1005913874566";
const BOT_USERNAME = "mysupportclonerbot";
const PAYMENT = `Bank: OPay\nAccount Number: 6495685019\nAccount Name: ANOINTED IFECHIDERE ACHILEFU`;

async function tg(method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
  return r.json();
}
const send = (chat_id, text, reply_markup) => tg("sendMessage", { chat_id, text, parse_mode: "HTML", reply_markup });
const esc = s => String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const btn = rows => ({ inline_keyboard: rows });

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
    if (r.ok) return pinnedId;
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
const branding = o => o.branding ? `\n\n━━━━━━━━━━━━━━\n🤖 Made with @${BOT_USERNAME}\nCreate your own support bot` : "";

function mainMenu() {
  return btn([
    [{ text:"🤖 Create My Support Bot", callback_data:"create" }],
    [{ text:"🎧 My Bots", callback_data:"mybot" }, { text:"➕ Create Another Bot", callback_data:"create" }],
    [{ text:"🚫 Remove Branding", callback_data:"removebranding" }],
    [{ text:"📖 How It Works", callback_data:"how" }, { text:"🎧 Support", callback_data:"support" }]
  ]);
}
const botCard = o => `🎧 <b>${esc(o.name)}</b>\n🤖 @${esc(o.username)}\n🔗 https://t.me/${BOT_USERNAME}?start=${o.username}\n📩 Messages: ${o.count||0}\n🚫 Banned: ${(o.banned||[]).length}\n🤖 Branding: ${o.branding ? "ON" : "REMOVED ✅"}`;
const botButtons = o => btn([
  [{text:"✏️ Set Welcome", callback_data:`welcome_${o.username}`}],
  [{text:"🚫 Remove Branding", callback_data:`removebranding_${o.username}`}],
  [{text:"➕ Create Another Bot", callback_data:"create"}],
  [{text:"🏠 Menu", callback_data:"menu"}]
]);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(200).send("🤖 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥 is alive");
  const update = req.body || {};
  let { db, pinnedId } = await loadDB();
  db.owners=db.owners||{}; db.states=db.states||{}; db.pending=db.pending||{}; db.ui=db.ui||{};
  const save = async () => { pinnedId = await saveDB(db, pinnedId); };

  // EDIT SAME MESSAGE BOX
  async function show(uid, chatId, text, reply_markup, forceNew=false) {
    const mid = db.ui[uid];
    if (!forceNew && mid) {
      const r = await tg("editMessageText", { chat_id:chatId, message_id:mid, text, parse_mode:"HTML", reply_markup });
      if (r.ok) return mid;
    }
    const m = await send(chatId, text, reply_markup);
    if (m.ok) db.ui[uid] = m.result.message_id;
    return db.ui[uid];
  }

  async function startCreate(uid, chatId) {
    db.states[uid] = { step:"ask_brand" };
    await show(uid, chatId, `🤖 <b>𝗖𝗥𝗘𝗔𝗧𝗘 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧</b>\n\nPrice: <b>₦3,000</b> forever\n\nSend your <b>Brand Name</b>\n\nExample: 🤖 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧`, btn([[{text:"❌ Cancel", callback_data:"menu"}]]));
    await save();
  }
  async function showMyBots(uid, chatId) {
    const bots = myBots(db, uid);
    if (!bots.length) return show(uid, chatId, `❌ You have no bot yet.`, mainMenu());
    if (bots.length === 1) return show(uid, chatId, botCard(bots[0]), botButtons(bots[0]));
    return show(uid, chatId, `🎧 <b>𝗠𝗬 𝗕𝗢𝗧𝗦 (${bots.length})</b>\n\nTap one to manage it:`,
      btn([...bots.map(o=>[{text:`🤖 ${o.name} (@${o.username})`, callback_data:`bot_${o.username}`}]), [{text:"➕ Create Another Bot", callback_data:"create"}]]));
  }
  async function startRemoveBranding(uid, chatId, username) {
    const all = myBots(db, uid), bots = all.filter(o=>o.branding);
    if (!all.length) return show(uid, chatId, `❌ Create a bot first.`, mainMenu());
    if (!bots.length) return show(uid, chatId, `✅ Branding already removed from all your bots.`, mainMenu());
    const o = username ? db.owners[username] : (bots.length===1 ? bots[0] : null);
    if (!o) return show(uid, chatId, `🚫 <b>𝗥𝗘𝗠𝗢𝗩𝗘 𝗕𝗥𝗔𝗡𝗗𝗜𝗡𝗚</b>\n\nChoose which bot:`,
      btn(bots.map(x=>[{text:`🤖 ${x.name} (@${x.username})`, callback_data:`removebranding_${x.username}`} ])));
    if (o.ownerId !== uid) return show(uid, chatId, `❌ Not your bot.`, mainMenu());
    if (!o.branding) return show(uid, chatId, `✅ Branding already removed for @${o.username}`, mainMenu());
    db.states[uid] = { step:"await_pay_branding", username:o.username };
    await show(uid, chatId, `🚫 <b>𝗥𝗘𝗠𝗢𝗩𝗘 𝗕𝗥𝗔𝗡𝗗𝗜𝗡𝗚</b>\n\n🎧 ${esc(o.name)}\n🤖 @${o.username}\n\nRemove "Made with @${BOT_USERNAME}" forever.\n\nPrice: <b>₦2,000</b>\n\n${PAYMENT}\n\nAfter payment, tap I Have Paid.`,
      btn([[{text:"✅ I Have Paid", callback_data:"paid_branding"}],[{text:"❌ Cancel", callback_data:"menu"}]]));
    await save();
  }

  try {
    if (update.callback_query) {
      const q = update.callback_query, uid = q.from.id, chatId = q.message.chat.id, data = q.data;
      db.ui[uid] = q.message.message_id; // same box
      await tg("answerCallbackQuery", { callback_query_id: q.id });

      if (data === "create") await startCreate(uid, chatId);
      else if (data === "mybot") await showMyBots(uid, chatId);
      else if (data === "menu") { delete db.states[uid]; await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n\n/create /mybot /how /support`, mainMenu()); await save(); }
      else if (data === "how") await show(uid, chatId, `📖 <b>𝗛𝗢𝗪 𝗜𝗧 𝗪𝗢𝗥𝗞𝗦</b>\n\n1️⃣ /create\n2️⃣ Submit Brand Name\n3️⃣ Submit Bot Username\n4️⃣ Pay and send proof\n5️⃣ Get your bot link\n6️⃣ Restricted users message you through it\n7️⃣ Reply here, bot delivers it\n\n➕ Create another anytime`, btn([[{text:"🤖 Create Bot", callback_data:"create"}],[{text:"🏠 Menu", callback_data:"menu"}]]));
      else if (data === "support") { db.states[uid]={step:"support_admin"}; await show(uid, chatId, `🎧 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧</b>\n\nSend your message, admin will reply.\n/cancel to exit`, btn([[{text:"❌ Cancel", callback_data:"menu"}]])); await save(); }
      else if (data.startsWith("bot_")) { const o=db.owners[data.slice(4)]; if(o && o.ownerId===uid) await show(uid, chatId, botCard(o), botButtons(o)); }
      else if (data.startsWith("welcome_")) { db.states[uid]={step:"set_welcome", username:data.slice(8)}; await show(uid, chatId, `✏️ Send new welcome message for @${data.slice(8)}`, btn([[{text:"❌ Cancel", callback_data:"menu"}]])); await save(); }
      else if (data === "removebranding") await startRemoveBranding(uid, chatId);
      else if (data.startsWith("removebranding_")) await startRemoveBranding(uid, chatId, data.slice(15));
      else if (data === "paid_create" || data === "paid_branding") {
        db.states[uid] = { ...(db.states[uid]||{}), step: data==="paid_create" ? "proof_create" : "proof_branding" };
        await show(uid, chatId, `📸 Send payment proof screenshot now.`, btn([[{text:"❌ Cancel", callback_data:"menu"}]])); await save();
      }
      else if (data.startsWith("approve_") || data.startsWith("reject_")) {
        if (uid !== ADMIN_ID) return res.json({ok:true});
        const [action,type,targetId] = data.split("_");
        const pending = db.pending[targetId];
        if (!pending) { await show(uid, chatId, "❌ Pending not found / already handled."); return res.json({ok:true}); }
        delete db.pending[targetId];
        if (action === "reject") { await save(); await send(targetId, `❌ Payment rejected. /support`); await show(uid, chatId, `❌ Rejected`); }
        else if (type === "create") {
          db.owners[pending.username] = { ownerId:Number(targetId), name:pending.name, username:pending.username,
            welcome:`🎧 Welcome to ${pending.name} Support\n\nSend your message here, we will reply soon.`, branding:true, banned:[], count:0 };
          await save(); await logDB(`✅ <b>NEW BOT</b>\n${esc(pending.name)} @${esc(pending.username)}\nOwner: ${targetId}`);
          await send(targetId, `🎉 <b>𝗕𝗢𝗧 𝗖𝗥𝗘𝗔𝗧𝗘𝗗</b>\n\n🎧 <b>${esc(pending.name)}</b>\n🤖 @${pending.username}\n🔗 https://t.me/${BOT_USERNAME}?start=${pending.username}\n\n➕ /create another\n🎧 /mybot`, mainMenu());
          await show(uid, chatId, `✅ Approved @${pending.username}`);
        } else {
          const o = db.owners[pending.username]; if (o) o.branding=false;
          await save(); await logDB(`🚫 <b>BRANDING REMOVED</b> @${esc(pending.username||"")}`);
          await send(targetId, `🎉 <b>𝗕𝗥𝗔𝗡𝗗𝗜𝗡𝗚 𝗥𝗘𝗠𝗢𝗩𝗘𝗗</b>\n\n🤖 @${pending.username} is now clean ✅`);
          await show(uid, chatId, `✅ Branding removed @${pending.username}`);
        }
      }
      return res.json({ok:true});
    }

    const msg = update.message;
    if (!msg) return res.json({ok:true});
    const uid = msg.from.id, chatId = msg.chat.id, text = (msg.text||"").trim();
    const state = db.states[uid], cmd = text.split(" ")[0].toLowerCase();
    const deleteUserMsg = () => tg("deleteMessage", { chat_id:chatId, message_id:msg.message_id });

    if (msg.reply_to_message && msg.reply_to_message.text && msg.reply_to_message.text.includes("USER_ID:")) {
      const targetId = Number((msg.reply_to_message.text.match(/USER_ID:(\d+)/)||[])[1]);
      const botUsername = (msg.reply_to_message.text.match(/BOT:@([a-z0-9_]+)/i)||[])[1];
      const owner = botUsername ? db.owners[botUsername.toLowerCase()] : null;
      if (targetId && ((owner && owner.ownerId===uid) || uid===ADMIN_ID)) {
        if ((cmd==="/ban"||cmd==="/unban") && owner) {
          owner.banned = cmd==="/ban" ? [...new Set([...(owner.banned||[]),targetId])] : (owner.banned||[]).filter(x=>x!==targetId);
          await save(); await send(chatId, cmd==="/ban" ? `🚫 Banned from @${owner.username}` : `✅ Unbanned from @${owner.username}`);
          return res.json({ok:true});
        }
        if (text) await send(targetId, (owner?`🎧 <b>${esc(owner.name)}</b>\n\n`:`🎧 <b>Support</b>\n\n`)+esc(text)+(owner?branding(owner):""));
        else await tg("copyMessage", { chat_id:targetId, from_chat_id:chatId, message_id:msg.message_id });
        await send(chatId, `✅ Reply sent`);
        return res.json({ok:true});
      }
    }

    if (cmd === "/cancel") { await deleteUserMsg(); delete db.states[uid]; await show(uid, chatId, `❌ Cancelled.`, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/create") { await deleteUserMsg(); await startCreate(uid, chatId); return res.json({ok:true}); }
    if (cmd === "/mybot" || cmd === "/mybots") { await deleteUserMsg(); await showMyBots(uid, chatId); await save(); return res.json({ok:true}); }
    if (cmd === "/menu") { await deleteUserMsg(); await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>`, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/how") { await deleteUserMsg(); await show(uid, chatId, `📖 /create → Brand Name → Bot Username → Pay → Get link\n\n➕ Create another anytime: /create`, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/support") { await deleteUserMsg(); db.states[uid]={step:"support_admin"}; await show(uid, chatId, `🎧 Send your message to admin.\n/cancel to exit`); await save(); return res.json({ok:true}); }
    if (cmd === "/removebranding") { await deleteUserMsg(); await startRemoveBranding(uid, chatId); return res.json({ok:true}); }
    if (cmd === "/setwelcome") {
      await deleteUserMsg(); const bots=myBots(db,uid);
      if (!bots.length) await show(uid, chatId, `❌ Create a bot first /create`, mainMenu());
      else if (bots.length===1) { db.states[uid]={step:"set_welcome",username:bots[0].username}; await show(uid, chatId, `✏️ Send new welcome for @${bots[0].username}`); }
      else await show(uid, chatId, `✏️ Choose bot:`, btn(bots.map(o=>[{text:`🤖 ${o.name} (@${o.username})`,callback_data:`welcome_${o.username}`} ])));
      await save(); return res.json({ok:true});
    }
    if (cmd === "/stats") { await deleteUserMsg(); const bots=myBots(db,uid);
      await show(uid, chatId, bots.length?`📊 <b>𝗦𝗧𝗔𝗧𝗦</b>\n\n`+bots.map(o=>`🤖 @${o.username}: ${o.count||0} messages, ${(o.banned||[]).length} banned`).join("\n"):`❌ No bot yet /create`, mainMenu());
      await save(); return res.json({ok:true}); }
    if (cmd === "/ban" || cmd === "/unban") { await show(uid, chatId, `↩️ Reply to the user's message with ${cmd}`, mainMenu()); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/admin") { await deleteUserMsg(); await show(uid, chatId, `👑 <b>𝗔𝗗𝗠𝗜𝗡</b>\nBots: ${Object.keys(db.owners).length}\nPending: ${Object.keys(db.pending).length}\n\n/users /pending /delete botusername`); await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/users") { await deleteUserMsg(); const all=Object.values(db.owners);
      await show(uid, chatId, all.length?all.map(o=>`🎧 ${esc(o.name)} @${o.username} | Owner ${o.ownerId} | ${o.count||0} msgs`).join("\n"):"No bots yet"); await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/pending") { await deleteUserMsg(); await show(uid, chatId, `⏳ Pending: ${Object.keys(db.pending).length}`); await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/delete") { await deleteUserMsg(); const username=(text.split(" ")[1]||"").replace("@","").toLowerCase();
      if (db.owners[username]) { delete db.owners[username]; await show(uid, chatId, `🗑 Deleted @${username}`); } else await show(uid, chatId, `Usage: /delete botusername`);
      await save(); return res.json({ok:true}); }
    if (cmd === "/start") {
      await deleteUserMsg();
      const param=(text.split(" ")[1]||"").toLowerCase();
      if (param && db.owners[param]) {
        const owner=db.owners[param];
        if (owner.ownerId===uid) await show(uid, chatId, botCard(owner), botButtons(owner), true);
        else { db.states[uid]={step:"contacting",username:owner.username}; await show(uid, chatId, esc(owner.welcome)+branding(owner)+`\n\n/cancel to exit`, null, true); }
        await save(); return res.json({ok:true});
      }
      delete db.states[uid];
      await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n\nCreate your own support bot.\nSubmit Brand Name + Bot Username, we do everything ✅\n\nRestricted users can't DM you? They will contact you through your bot 🎧\n\n/create /mybot /how /support`, mainMenu(), true);
      await save(); return res.json({ok:true});
    }

    if (state && state.step==="ask_brand" && text) {
      await deleteUserMsg();
      db.states[uid]={step:"ask_bot_username",name:text};
      await show(uid, chatId, `✅ Brand Name: <b>${esc(text)}</b>\n\nNow send your <b>Bot Username</b>\n\nExample: supportbot`, btn([[{text:"❌ Cancel",callback_data:"menu"}]]));
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="ask_bot_username" && text) {
      await deleteUserMsg();
      const username=text.replace("@","").toLowerCase().replace(/[^a-z0-9_]/g,"");
      if (username.length<3) { await show(uid, chatId, "❌ Bot username too short, send another.\n\nExample: supportbot"); await save(); return res.json({ok:true}); }
      if (db.owners[username]) { await show(uid, chatId, "❌ Bot username already taken, send another."); await save(); return res.json({ok:true}); }
      db.states[uid]={step:"await_pay_create",name:state.name,username};
      await show(uid, chatId, `🎧 <b>${esc(state.name)}</b>\n🤖 @${username}\n🔗 https://t.me/${BOT_USERNAME}?start=${username}\n\nPrice: <b>₦3,000</b>\n\n${PAYMENT}\n\nAfter payment, tap I Have Paid.`,
        btn([[{text:"✅ I Have Paid",callback_data:"paid_create"}],[{text:"❌ Cancel",callback_data:"menu"}]]));
      await save(); return res.json({ok:true});
    }
    if (state && (state.step==="proof_create"||state.step==="proof_branding")) {
      const type=state.step==="proof_create"?"create":"branding";
      db.pending[uid]={type,name:state.name,username:state.username};
      delete db.states[uid];
      await show(uid, chatId, `⏳ Proof received. Wait for admin approval.`, mainMenu());
      await save();
      await send(ADMIN_ID, `💰 <b>𝗡𝗘𝗪 𝗣𝗔𝗬𝗠𝗘𝗡𝗧</b>\nType: ${type==="create"?"Create Bot ₦3,000":"Remove Branding ₦2,000"}\nBrand: ${esc(state.name||"-")}\nBot: @${esc(state.username||"-")}\nUser: ${esc(msg.from.first_name)} (@${esc(msg.from.username||"")})\nID: ${uid}`,
        btn([[{text:"✅ Approve",callback_data:`approve_${type}_${uid}`},{text:"❌ Reject",callback_data:`reject_${type}_${uid}`}]]));
      await tg("copyMessage",{chat_id:ADMIN_ID,from_chat_id:chatId,message_id:msg.message_id});
      await logDB(`💰 Payment proof ${uid} ${type} @${esc(state.username||"")}`);
      return res.json({ok:true});
    }
    if (state && state.step==="set_welcome" && text) {
      await deleteUserMsg();
      const o=db.owners[state.username]; if(o && o.ownerId===uid) o.welcome=text;
      delete db.states[uid];
      await show(uid, chatId, `✅ Welcome updated for @${state.username}`, mainMenu());
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="support_admin" && text) {
      await send(ADMIN_ID, `🎧 <b>SUPPORT</b>\nFrom: ${esc(msg.from.first_name)} (@${esc(msg.from.username||"")})\nUSER_ID:${uid}\n\n${esc(text)}\n\n↩️ Reply to answer`);
      await show(uid, chatId, `✅ Sent to support.\n\nSend another message or /cancel`, btn([[{text:"🏠 Menu",callback_data:"menu"}]]));
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="contacting") {
      const owner=db.owners[state.username];
      if (!owner) { await show(uid, chatId, "❌ Bot not found.", mainMenu()); return res.json({ok:true}); }
      if ((owner.banned||[]).includes(uid)) { await show(uid, chatId, "🚫 You are banned from this support."); return res.json({ok:true}); }
      owner.count=(owner.count||0)+1;
      await send(owner.ownerId, `📩 <b>𝗡𝗘𝗪 𝗠𝗘𝗦𝗦𝗔𝗚𝗘</b>\n🎧 ${esc(owner.name)}\nBOT:@${owner.username}\nFrom: ${esc(msg.from.first_name)} (@${esc(msg.from.username||"no username")})\nUSER_ID:${uid}\n\n${esc(text||"[media below]")}\n\n↩️ Reply to THIS message to answer\n🚫 Reply /ban to ban`);
      if (!text) await tg("copyMessage",{chat_id:owner.ownerId,from_chat_id:chatId,message_id:msg.message_id});
      await show(uid, chatId, `✅ Message sent to <b>${esc(owner.name)}</b>. Wait for reply.`+branding(owner)+`\n\nSend another or /cancel`);
      await save(); return res.json({ok:true});
    }

    await deleteUserMsg();
    await show(uid, chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n\n/create /mybot /menu`, mainMenu());
    await save();
  } catch(e) { console.error(e); }
  return res.json({ok:true});
};
