const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID || 6477524671);
const DB_CHANNEL_ID = process.env.DB_CHANNEL_ID || "-1005913874566";
const BOT_USERNAME = "mysupportclonerbot";
const PAYMENT = `Bank: OPay\nAccount Number: 6495685019\nAccount Name: ANOINTED IFECHIDERE ACHILEFU`;

async function tg(method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return r.json();
}
const send = (chat_id, text, reply_markup, reply_to_message_id) =>
  tg("sendMessage", { chat_id, text, parse_mode: "HTML", reply_markup, reply_to_message_id });
const esc = s => String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const btn = rows => ({ inline_keyboard: rows });

async function loadDB() {
  const chat = await tg("getChat", { chat_id: DB_CHANNEL_ID });
  const pinned = chat.result && chat.result.pinned_message;
  if (pinned && pinned.text && pinned.text.includes("DB_START")) {
    try {
      const json = pinned.text.split("DB_START")[1].split("DB_END")[0].trim();
      return { db: JSON.parse(json), pinnedId: pinned.message_id };
    } catch(e) {}
  }
  return { db: { owners:{}, states:{}, pending:{} }, pinnedId: null };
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
async function logDB(text) { await tg("sendMessage", { chat_id: DB_CHANNEL_ID, text, parse_mode:"HTML" }); }

function mainMenu() {
  return btn([
    [{ text:"🤖 Create My Support Bot", callback_data:"create" }],
    [{ text:"🎧 My Support Bot", callback_data:"mybot" }],
    [{ text:"🚫 Remove Branding", callback_data:"remove_branding" }],
    [{ text:"📖 How It Works", callback_data:"how" }],
    [{ text:"🎧 Support", callback_data:"support" }]
  ]);
}
function branding(owner) {
  return owner.branding ? `\n\n━━━━━━━━━━━━━━\n🤖 Made with @${BOT_USERNAME}\nCreate your own support bot` : "";
}
function findOwnerById(db, id) {
  return Object.values(db.owners).find(o => o.ownerId === id);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(200).send("🤖 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥 is alive");
  const update = req.body || {};
  let { db, pinnedId } = await loadDB();
  const save = async () => { pinnedId = await saveDB(db, pinnedId); };

  try {
    // CALLBACKS
    if (update.callback_query) {
      const q = update.callback_query;
      const uid = q.from.id, chatId = q.message.chat.id;
      await tg("answerCallbackQuery", { callback_query_id: q.id });
      const data = q.data;

      if (data === "create") {
        const exist = findOwnerById(db, uid);
        if (exist) return send(chatId, `✅ You already have a support bot\n\n🎧 <b>${esc(exist.name)}</b>\n🔗 https://t.me/${BOT_USERNAME}?start=${exist.username}`, mainMenu()), res.json({ok:true});
        db.states[uid] = { step:"ask_name" }; await save();
        await send(chatId, `🤖 <b>𝗖𝗥𝗘𝗔𝗧𝗘 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧</b>\n\nPrice: <b>₦3,000</b> forever\n\nSend the <b>name</b> for your support bot.\nExample: Home Of Social V2`);
      }
      else if (data === "how") {
        await send(chatId, `📖 <b>𝗛𝗢𝗪 𝗜𝗧 𝗪𝗢𝗥𝗞𝗦</b>\n\n1️⃣ Create your support bot\n2️⃣ Put only your name + username\n3️⃣ Get your support link\n4️⃣ Put link in your bio/channel\n5️⃣ Restricted users message you through the link\n6️⃣ You reply here, bot delivers it\n\nNo token needed ✅`, mainMenu());
      }
      else if (data === "support") {
        await send(chatId, `🎧 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧</b>\n\nSend your message here and admin will reply.`);
        db.states[uid] = { step:"support_admin" }; await save();
      }
      else if (data === "mybot") {
        const o = findOwnerById(db, uid);
        if (!o) await send(chatId, `❌ You don't have a support bot yet.`, mainMenu());
        else await send(chatId, `🎧 <b>${esc(o.name)}</b>\n👤 @${esc(o.username)}\n🔗 https://t.me/${BOT_USERNAME}?start=${o.username}\n📩 Messages received: ${o.count||0}\n🚫 Banned: ${(o.banned||[]).length}\n🤖 Branding: ${o.branding ? "ON" : "REMOVED ✅"}`, btn([
          [{text:"✏️ Set Welcome Message", callback_data:"set_welcome"}],
          [{text:"🚫 Remove Branding", callback_data:"remove_branding"}],
          [{text:"🏠 Menu", callback_data:"menu"}]
        ]));
      }
      else if (data === "menu") await send(chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>`, mainMenu());
      else if (data === "set_welcome") {
        db.states[uid] = { step:"set_welcome" }; await save();
        await send(chatId, `✏️ Send your new welcome message.`);
      }
      else if (data === "remove_branding") {
        const o = findOwnerById(db, uid);
        if (!o) await send(chatId, `❌ Create your support bot first.`, mainMenu());
        else if (!o.branding) await send(chatId, `✅ Branding already removed.`);
        else await send(chatId, `🚫 <b>𝗥𝗘𝗠𝗢𝗩𝗘 𝗕𝗥𝗔𝗡𝗗𝗜𝗡𝗚</b>\n\nRemove "Made with @${BOT_USERNAME}" forever.\n\nPrice: <b>₦2,000</b>\n\n${PAYMENT}\n\nAfter payment, tap I Have Paid and send proof.`,
          btn([[{text:"✅ I Have Paid", callback_data:"paid_branding"}],[{text:"❌ Cancel", callback_data:"menu"}]]));
      }
      else if (data === "paid_create" || data === "paid_branding") {
        db.states[uid] = { ...(db.states[uid]||{}), step: data === "paid_create" ? "proof_create" : "proof_branding" };
        await save();
        await send(chatId, `📸 Send payment proof screenshot now.`);
      }
      else if (data.startsWith("approve_") || data.startsWith("reject_")) {
        if (uid !== ADMIN_ID) return res.json({ok:true});
        const [, type, targetId] = data.split("_");
        const pending = db.pending[targetId];
        if (!pending) { await send(chatId, "❌ Pending not found / already handled."); return res.json({ok:true}); }
        if (data.startsWith("reject_")) {
          delete db.pending[targetId]; await save();
          await send(targetId, `❌ Payment rejected. Contact support.`);
          await send(chatId, `❌ Rejected ${targetId}`);
        } else if (type === "create") {
          db.owners[pending.username] = {
            ownerId: Number(targetId), name: pending.name, username: pending.username,
            welcome: `🎧 Welcome to ${pending.name} Support\n\nSend your message here, we will reply soon.`,
            branding: true, banned: [], count: 0
          };
          delete db.pending[targetId]; await save();
          await logDB(`✅ <b>NEW SUPPORT BOT</b>\n${esc(pending.name)} @${esc(pending.username)}\nOwner ID: ${targetId}`);
          await send(targetId, `🎉 <b>𝗦𝗨𝗖𝗖𝗘𝗦𝗦𝗙𝗨𝗟</b>\n\n🎧 <b>${esc(pending.name)}</b>\n🔗 Your support link:\nhttps://t.me/${BOT_USERNAME}?start=${pending.username}\n\nPut it in your bio/channel. Restricted users can now contact you ✅`, mainMenu());
          await send(chatId, `✅ Approved @${pending.username}`);
        } else if (type === "branding") {
          const o = findOwnerById(db, Number(targetId));
          if (o) o.branding = false;
          delete db.pending[targetId]; await save();
          await logDB(`🚫 <b>BRANDING REMOVED</b>\nOwner ID: ${targetId}`);
          await send(targetId, `🎉 <b>𝗕𝗥𝗔𝗡𝗗𝗜𝗡𝗚 𝗥𝗘𝗠𝗢𝗩𝗘𝗗</b>\n\nYour support bot is now clean ✅`);
          await send(chatId, `✅ Branding removed for ${targetId}`);
        }
      }
      return res.json({ ok:true });
    }

    const msg = update.message;
    if (!msg) return res.json({ ok:true });
    const uid = msg.from.id, chatId = msg.chat.id, text = (msg.text || "").trim();
    const state = db.states[uid];

    // OWNER REPLY / BAN by replying to header
    if (msg.reply_to_message && msg.reply_to_message.text && msg.reply_to_message.text.includes("USER_ID:")) {
      const m = msg.reply_to_message.text.match(/USER_ID:(\d+)/);
      const targetId = m && Number(m[1]);
      const owner = findOwnerById(db, uid);
      if (targetId && (owner || uid === ADMIN_ID)) {
        if (text === "/ban" && owner) {
          owner.banned = [...new Set([...(owner.banned||[]), targetId])]; await save();
          await send(chatId, `🚫 Banned ${targetId}`);
          return res.json({ok:true});
        }
        if (text === "/unban" && owner) {
          owner.banned = (owner.banned||[]).filter(x => x !== targetId); await save();
          await send(chatId, `✅ Unbanned ${targetId}`);
          return res.json({ok:true});
        }
        const header = owner ? `🎧 <b>${esc(owner.name)}</b>\n\n` : `🎧 <b>Support</b>\n\n`;
        if (text) await send(targetId, header + esc(text) + (owner ? branding(owner) : ""));
        else await tg("copyMessage", { chat_id: targetId, from_chat_id: chatId, message_id: msg.message_id });
        await send(chatId, `✅ Reply sent`);
        return res.json({ok:true});
      }
    }

    // STATES
    if (state && state.step === "ask_name" && text) {
      db.states[uid] = { step:"ask_username", name:text }; await save();
      await send(chatId, `✅ Name: <b>${esc(text)}</b>\n\nNow send your <b>username</b> without @\nExample: homeofsocial`);
      return res.json({ok:true});
    }
    if (state && state.step === "ask_username" && text) {
      const username = text.replace("@","").toLowerCase().replace(/[^a-z0-9_]/g,"");
      if (!username) { await send(chatId, "❌ Invalid username, send again."); return res.json({ok:true}); }
      if (db.owners[username]) { await send(chatId, "❌ Username already taken, send another."); return res.json({ok:true}); }
      db.states[uid] = { step:"await_pay_create", name:state.name, username }; await save();
      await send(chatId, `🎧 <b>${esc(state.name)}</b>\n👤 @${username}\n🔗 Link will be:\nhttps://t.me/${BOT_USERNAME}?start=${username}\n\nPrice: <b>₦3,000</b>\n\n${PAYMENT}\n\nAfter payment, tap I Have Paid.`,
        btn([[{text:"✅ I Have Paid", callback_data:"paid_create"}],[{text:"❌ Cancel", callback_data:"menu"}]]));
      return res.json({ok:true});
    }
    if (state && (state.step === "proof_create" || state.step === "proof_branding")) {
      const type = state.step === "proof_create" ? "create" : "branding";
      db.pending[uid] = { type, name:state.name, username:state.username };
      delete db.states[uid]; await save();
      await send(chatId, `⏳ Proof received. Wait for admin approval.`);
      await send(ADMIN_ID, `💰 <b>𝗡𝗘𝗪 𝗣𝗔𝗬𝗠𝗘𝗡𝗧</b>\nType: ${type === "create" ? "Create ₦3,000" : "Remove Branding ₦2,000"}\nName: ${esc(state.name||"-")}\nUsername: @${esc(state.username||"-")}\nUser: ${esc(msg.from.first_name)} (@${esc(msg.from.username||"")})\nID: ${uid}\n\nReply check proof below 👇`,
        btn([[{text:"✅ Approve", callback_data:`approve_${type}_${uid}`},{text:"❌ Reject", callback_data:`reject_${type}_${uid}`}]]));
      await tg("copyMessage", { chat_id: ADMIN_ID, from_chat_id: chatId, message_id: msg.message_id });
      await logDB(`💰 Payment proof from ${uid} type ${type}`);
      return res.json({ok:true});
    }
    if (state && state.step === "set_welcome" && text) {
      const o = findOwnerById(db, uid);
      if (o) o.welcome = text;
      delete db.states[uid]; await save();
      await send(chatId, `✅ Welcome message updated.`, mainMenu());
      return res.json({ok:true});
    }
    if (state && state.step === "support_admin" && text && !text.startsWith("/")) {
      delete db.states[uid]; await save();
      await send(ADMIN_ID, `🎧 <b>SUPPORT MESSAGE</b>\nFrom: ${esc(msg.from.first_name)} (@${esc(msg.from.username||"")})\nUSER_ID:${uid}\n\n${esc(text)}\n\n↩️ Reply to this message to answer`);
      await send(chatId, `✅ Sent to support.`);
      return res.json({ok:true});
    }

    // CONTACTING AN OWNER
    if (state && state.step === "contacting" && !text.startsWith("/")) {
      const owner = db.owners[state.username];
      if (!owner) { await send(chatId, "❌ Support bot not found."); return res.json({ok:true}); }
      if ((owner.banned||[]).includes(uid)) { await send(chatId, "🚫 You are banned from this support."); return res.json({ok:true}); }
      owner.count = (owner.count||0) + 1; await save();
      await send(owner.ownerId, `📩 <b>𝗡𝗘𝗪 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗠𝗘𝗦𝗦𝗔𝗚𝗘</b>\n🎧 ${esc(owner.name)}\nFrom: ${esc(msg.from.first_name)} (@${esc(msg.from.username||"no username")})\nUSER_ID:${uid}\n\n${esc(text || "[media below]")}\n\n↩️ Reply to THIS message to answer\n🚫 Reply /ban to ban`);
      if (!text) await tg("copyMessage", { chat_id: owner.ownerId, from_chat_id: chatId, message_id: msg.message_id });
      await send(chatId, `✅ Message sent to <b>${esc(owner.name)}</b>. Wait for reply.` + branding(owner));
      return res.json({ok:true});
    }

    // COMMANDS
    if (text.startsWith("/start")) {
      const param = text.split(" ")[1];
      if (param && db.owners[param.toLowerCase()]) {
        const owner = db.owners[param.toLowerCase()];
        if (owner.ownerId === uid) {
          await send(chatId, `🎧 This is your own support link:\nhttps://t.me/${BOT_USERNAME}?start=${owner.username}`, mainMenu());
        } else {
          db.states[uid] = { step:"contacting", username: owner.username }; await save();
          await send(chatId, esc(owner.welcome) + branding(owner));
        }
        return res.json({ok:true});
      }
      delete db.states[uid]; await save();
      await send(chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n\nCreate your own support bot in 1 minute.\n\nRestricted users can't DM you? Give them your support link and receive their messages here 🎧\n\nNo token needed. Just name + username ✅`, mainMenu());
      return res.json({ok:true});
    }
    if (text === "/menu") { await send(chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>`, mainMenu()); return res.json({ok:true}); }
    if (text === "/admin" && uid === ADMIN_ID) {
      const owners = Object.values(db.owners);
      await send(chatId, `👑 <b>𝗔𝗗𝗠𝗜𝗡</b>\nTotal support bots: ${owners.length}\nPending payments: ${Object.keys(db.pending).length}\n\n` +
        owners.map(o=>`🎧 ${esc(o.name)} @${o.username} | ${o.count||0} msgs | Branding ${o.branding?"ON":"OFF"}`).join("\n"));
      return res.json({ok:true});
    }

    await send(chatId, `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n\nTap menu below 👇`, mainMenu());
  } catch(e) {
    console.error(e);
  }
  return res.json({ ok:true });
};
