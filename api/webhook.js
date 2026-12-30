const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID || 6477524671);
let DB_CHANNEL_ID = String(process.env.DB_CHANNEL_ID || "-1005913874566").trim();
if (!DB_CHANNEL_ID.startsWith("-")) DB_CHANNEL_ID = "-" + DB_CHANNEL_ID;
const BOT_USERNAME = "mysupportclonerbot";
const WEBHOOK_URL = "https://support-cloner-bot.vercel.app/api/webhook";
const ACCOUNT_NO = "6495685019";
const PAYMENT = `🏦 Bank: OPay\n🔢 Account Number: <code>${ACCOUNT_NO}</code>\n👤 Account Name: ANOINTED IFECHIDERE ACHILEFU\n👆 Tap account number to copy`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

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
const LINE = "━━━━━━━━━━━━━━━━━━";
const blue = (text, callback_data) => ({ text, callback_data, style: "primary" });
const green = (text, callback_data) => ({ text, callback_data, style: "success" });
const red = (text, callback_data) => ({ text, callback_data, style: "danger" });
const blueUrl = (text, url) => ({ text, url, style: "primary" });
const greenUrl = (text, url) => ({ text, url, style: "success" });
const copyBtn = (text, copy) => ({ text, copy_text: { text: copy }, style: "primary" });
const copyAccountBtn = () => copyBtn("📋 Account No", ACCOUNT_NO);
const createYoursBtn = () => btn([[greenUrl("🤖 Create Yours", `https://t.me/${BOT_USERNAME}?start=create`)]]);
const createPromoText = `🤖 <b>𝗖𝗥𝗘𝗔𝗧𝗘 𝗬𝗢𝗨𝗥 𝗢𝗪𝗡</b>\n${LINE}\n${quote(`☎️ Build your own support bot like this one\n👑 Owner panel inside your bot\n✉️ Messages + 📥 Download chats`)}\n\n👇 Tap below to build yours`;
const normalCommands = o => o.branding ? [
  { command:"start", description:"☎️ Start" },
  { command:"create", description:"🤖 Create your own support bot" },
  { command:"help", description:"❓ Help" }
] : [
  { command:"start", description:"☎️ Start" },
  { command:"help", description:"❓ Help" }
];
const ownerCommands = [
  { command:"start", description:"☎️ Start" },
  { command:"panel", description:"👑 Panel" },
  { command:"help", description:"❓ Help" }
];

async function sendDocument(token, chat_id, filename, content, mime, caption) {
  const form = new FormData();
  form.append("chat_id", String(chat_id));
  form.append("caption", caption || "");
  form.append("document", new Blob([content], { type: mime }), filename);
  const r = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method:"POST", body:form });
  return r.json();
}
function buildPdf(text) {
  const clean = String(text).replace(/[^\x20-\x7E\n]/g, "");
  let lines = [];
  clean.split("\n").forEach(l => {
    if (!l) return lines.push("");
    while (l.length > 92) { lines.push(l.slice(0,92)); l = l.slice(92); }
    lines.push(l);
  });
  const pages = [];
  for (let i=0;i<lines.length;i+=45) pages.push(lines.slice(i,i+45));
  if (!pages.length) pages.push(["No messages"]);
  let objects = [], offsets = [];
  const add = s => { objects.push(s); return objects.length; };
  add("<< /Type /Catalog /Pages 2 0 R >>");
  const pageIds = pages.map((_,i)=> 4 + i*2);
  add(`<< /Type /Pages /Kids [${pageIds.map(id=>id+" 0 R").join(" ")}] /Count ${pages.length} >>`);
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");
  pages.forEach((pageLines,i)=>{
    const contentId = 5 + i*2;
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
    const stream = "BT /F1 10 Tf 40 800 Td 14 TL " + pageLines.map(l=>`(${l.replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)")}) Tj T*`).join(" ") + " ET";
    add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let pdf = "%PDF-1.4\n";
  objects.forEach((obj,i)=>{ offsets[i]=pdf.length; pdf += `${i+1} 0 obj\n${obj}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  offsets.forEach(o=> pdf += String(o).padStart(10,"0") + " 00000 n \n");
  pdf += `trailer << /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, "binary");
}
function transcript(owner, userId) {
  const msgs = (owner.messages||[]).filter(m => !userId || m.userId === Number(userId));
  if (!msgs.length) return `${owner.name} (@${owner.username})\nNo messages yet.`;
  let out = `${owner.name} (@${owner.username})\nMessages${userId ? " with user "+userId : " - All Users"}\n${"=".repeat(40)}\n\n`;
  msgs.forEach(m=>{ out += `[${m.time}] ${m.dir==="in" ? m.name+(m.username?" (@"+m.username+")":"") : "YOU (Creator)"}:\n${m.text}\n\n`; });
  return out;
}
function logMessage(owner, entry) {
  owner.messages = owner.messages || [];
  owner.messages.push({ ...entry, time: new Date().toLocaleString("en-GB", { timeZone:"Africa/Lagos" }) });
  if (owner.messages.length > 300) owner.messages = owner.messages.slice(-300);
}
const defaultBio = o => `☎️ ${o.name}`;
const defaultDescription = o => `☎️ Welcome to ${o.name}\n\n✍️ Send your message here, we will reply soon.`;

async function setCommands() {
  await tg("setMyCommands", { commands: [
    { command:"start", description:"🏠 Open bot" },
    { command:"create", description:"🤖 Create bot" },
    { command:"mybot", description:"🗂️ My bots" },
    { command:"menu", description:"🏠 Menu" },
    { command:"how", description:"❓ How" },
    { command:"support", description:"☎️ Support" },
    { command:"cancel", description:"❌ Cancel" }
  ]});
  await tg("setChatMenuButton", { menu_button:{ type:"commands" } });
}
async function activateBot(owner) {
  const made = owner.branding ? `\n\nmade with @${BOT_USERNAME}` : "";
  await tgWith(owner.token, "setWebhook", { url: `${WEBHOOK_URL}?bot=${owner.username}` });
  await tgWith(owner.token, "setMyName", { name: owner.name.slice(0, 64) });
  // Default = normal users only. No panel, no admin.
  await tgWith(owner.token, "setMyCommands", { commands: normalCommands(owner) });
  // Owner chat only = panel shows only for owner.
  await tgWith(owner.token, "setMyCommands", {
    scope: { type:"chat", chat_id: owner.ownerId },
    commands: ownerCommands
  });
  await tgWith(owner.token, "setMyDescription", {
    description: `${owner.branding ? defaultDescription(owner) : (owner.description || defaultDescription(owner))}${made}`.slice(0, 512)
  });
  await tgWith(owner.token, "setMyShortDescription", {
    short_description: owner.branding
      ? `☎️ ${owner.name} • made with @${BOT_USERNAME}`.slice(0, 120)
      : (owner.bio || defaultBio(owner)).slice(0, 120)
  });
  await tgWith(owner.token, "setChatMenuButton", { menu_button:{ type:"commands" } });
}
async function setUserCommands(owner, uid) {
  // Lock this normal user's command list: Start / Create / Help only.
  await tgWith(owner.token, "setMyCommands", {
    scope: { type:"chat", chat_id: uid },
    commands: normalCommands(owner)
  });
}
async function loadDB() {
  const chat = await tg("getChat", { chat_id: DB_CHANNEL_ID });
  const pinned = chat.result && chat.result.pinned_message;
  if (pinned && pinned.text && pinned.text.includes("DB_START")) {
    try { return { db: JSON.parse(pinned.text.split("DB_START")[1].split("DB_END")[0].trim()), pinnedId: pinned.message_id }; } catch(e) {}
  }
  return { db: { owners:{}, states:{}, pending:{}, ui:{}, msgMap:{} }, pinnedId: null };
}
async function saveDB(db, pinnedId) {
  const keys = Object.keys(db.msgMap || {});
  if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(k => delete db.msgMap[k]);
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
const myBots = (db, uid) => Object.values(db.owners).filter(o => o.ownerId === uid && o.token);
const branding = o => o.branding ? `\n\nmade with @${BOT_USERNAME}` : "";

function mainMenu() {
  return btn([
    [green("🤖 Create", "create"), blue("🗂️ My Bots", "mybot")],
    [green("➕ Add Bot", "create"), blue("🚫 No Logo", "removebranding")],
    [blue("❓ How", "how"), blue("☎️ Support", "support")]
  ]);
}
const menuText = `🤖 <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧 𝗖𝗟𝗢𝗡𝗘𝗥</b>\n${LINE}\n${quote(`🤖 Create your own real support bot\n🏷️ Brand Name + 🔑 BotFather Token\n👑 Manage inside your bot`)}`;
const botCard = o => `☎️ <b>${esc(o.name)}</b>\n${LINE}\n${quote(`🤖 @${esc(o.username)}\n🔗 https://t.me/${o.username}\n✉️ Messages: ${o.count||0}\n⛔ Banned: ${(o.banned||[]).length}\n🏷️ Logo: ${o.branding ? "ON" : "REMOVED ✅"}\n🟢 Status: LIVE`)}\n\n👑 Manage inside your bot.`;
const botButtons = o => btn([
  [greenUrl("👑 My Bot", `https://t.me/${o.username}`), blue("🚫 No Logo", `removebranding_${o.username}`)],
  [red("🗑️ Delete", `deletebot_${o.username}`), green("➕ Add Bot", "create")],
  [blue("🗂️ My Bots", "mybot"), blue("🏠 Menu", "menu")]
]);
const cancelBtn = () => btn([[red("❌ Cancel", "menu"), blue("🏠 Menu", "menu")]]);
function ownerPanel(o) {
  return btn([
    [blue("✉️ Messages", "owner_messages"), blue("📥 Download", "owner_download")],
    [blue("👋 Welcome", "owner_welcome"), blue("👀 View", "owner_view")],
    o && o.branding
      ? [red("🔒 Bio", "owner_locked"), red("🔒 Description", "owner_locked")]
      : [blue("📝 Bio", "owner_bio"), blue("📄 Description", "owner_description")],
    [blue("🏷️ Brand", "owner_name"), blue("📊 Stats", "owner_stats")],
    [red("⛔ Banned", "owner_banned"), green("🧪 Test", "owner_test")],
    [blue("❓ Help", "owner_help"), green("👑 Panel", "owner_panel")]
  ]);
}
const ownerText = o => `👑 <b>𝗢𝗪𝗡𝗘𝗥 𝗣𝗔𝗡𝗘𝗟</b>\n${LINE}\n${quote(`☎️ ${esc(o.name)}\n🤖 @${o.username}\n✉️ Messages: ${o.count||0}\n💬 Saved: ${(o.messages||[]).length}\n⛔ Banned: ${(o.banned||[]).length}\n🏷️ Logo: ${o.branding ? "ON" : "REMOVED ✅"}`)}\n\n✉️ User messages enter HERE.\n↩️ Reply to answer, like normal chat.`;

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    await setCommands();
    const chat = await tg("getChat", { chat_id: DB_CHANNEL_ID });
    return res.status(200).send(`🤖 SUPPORT BOT CLONER alive | DB: ${chat.ok ? chat.result.title : chat.description}`);
  }
  const update = req.body || {};
  let { db, pinnedId } = await loadDB();
  db.owners=db.owners||{}; db.states=db.states||{}; db.pending=db.pending||{}; db.ui=db.ui||{}; db.msgMap=db.msgMap||{};
  const save = async () => { pinnedId = await saveDB(db, pinnedId); };

  const clonedUsername = req.query && req.query.bot;
  if (clonedUsername) {
    const owner = db.owners[String(clonedUsername).toLowerCase()];
    if (!owner || !owner.token) return res.json({ok:true});
    owner.messages = owner.messages || [];
    const sendClone = (chat_id, text, reply_markup) =>
      tgWith(owner.token, "sendMessage", { chat_id, text, parse_mode:"HTML", reply_markup });
    const editClone = (chat_id, message_id, text, reply_markup) =>
      tgWith(owner.token, "editMessageText", { chat_id, message_id, text, parse_mode:"HTML", reply_markup });
    const delClone = (chat_id, message_id) =>
      tgWith(owner.token, "deleteMessage", { chat_id, message_id });

    if (update.callback_query) {
      const q = update.callback_query, uid = q.from.id, chatId = q.message.chat.id, data = q.data, mid = q.message.message_id;
      await tgWith(owner.token, "answerCallbackQuery", { callback_query_id:q.id });
      if (uid !== owner.ownerId) return res.json({ok:true});
      if (data === "owner_panel") await editClone(chatId, mid, ownerText(owner), ownerPanel(owner));
      else if (data === "owner_locked") {
        await editClone(chatId, mid, `🔒 <b>𝗟𝗢𝗖𝗞𝗘𝗗</b>\n${LINE}\n${quote(`📝 Bio + 📄 Description editing\n💰 Pay ₦2,000 remove logo to unlock`)}`,
          btn([[greenUrl("🚫 No Logo", `https://t.me/${BOT_USERNAME}?start=removebranding`)],
               [green("👑 Panel", "owner_panel"), blue("👀 View", "owner_view")]]));
      }
      else if (data === "owner_bio") {
        if (owner.branding) return res.json({ok:true});
        owner.editing = "bio";
        await editClone(chatId, mid, `📝 <b>𝗘𝗗𝗜𝗧 𝗕𝗜𝗢</b>\n${LINE}\nCurrent:\n${quote(esc(owner.bio || defaultBio(owner)))}\n\n✍️ Send new bio now.\n⚠️ Max 120 characters`,
          btn([[red("❌ Cancel", "owner_panel"), green("👑 Panel", "owner_panel")]]));
      }
      else if (data === "owner_description") {
        if (owner.branding) return res.json({ok:true});
        owner.editing = "description";
        await editClone(chatId, mid, `📄 <b>𝗘𝗗𝗜𝗧 𝗗𝗘𝗦𝗖𝗥𝗜𝗣𝗧𝗜𝗢𝗡</b>\n${LINE}\nCurrent:\n${quote(esc(owner.description || defaultDescription(owner)))}\n\n✍️ Send new description now.\n⚠️ Max 512 characters`,
          btn([[red("❌ Cancel", "owner_panel"), green("👑 Panel", "owner_panel")]]));
      }
      else if (data === "owner_messages") {
        const users = {};
        owner.messages.forEach(m => { users[m.userId] = { name:m.name, username:m.username, count:(users[m.userId]?.count||0)+1 }; });
        const ids = Object.keys(users);
        if (!ids.length) await editClone(chatId, mid, `✉️ <b>𝗠𝗘𝗦𝗦𝗔𝗚𝗘𝗦</b>\n${LINE}\nNo messages yet.`,
          btn([[green("👑 Panel", "owner_panel"), blue("📥 Download", "owner_download")]]));
        else await editClone(chatId, mid, `✉️ <b>𝗠𝗘𝗦𝗦𝗔𝗚𝗘𝗦</b>\n${LINE}\n👆 Tap user to view full chat:`,
          btn([...ids.slice(-20).map(id=>[blue(`👤 ${users[id].name} (${users[id].count})`, `owner_chat_${id}`)]),
               [green("👑 Panel", "owner_panel"), blue("📥 Download", "owner_download")]]));
      }
      else if (data.startsWith("owner_chat_")) {
        const userId = data.slice(11);
        const msgs = owner.messages.filter(m=>m.userId===Number(userId));
        const name = msgs[0]?.name || userId;
        let body = msgs.slice(-30).map(m=>`${m.dir==="in" ? "👤 "+esc(m.name) : "👑 You"}:\n${esc(m.text)}`).join("\n\n");
        if (body.length > 3500) body = body.slice(-3500);
        await editClone(chatId, mid, `✉️ <b>${esc(name)}</b>\n${LINE}\n${body || "No messages"}`,
          btn([[green("📄 TXT", `owner_dl_txt_${userId}`), green("📕 PDF", `owner_dl_pdf_${userId}`)],
               [blue("✉️ Messages", "owner_messages"), green("👑 Panel", "owner_panel")]]));
      }
      else if (data === "owner_download") {
        await editClone(chatId, mid, `📥 <b>𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗 𝗠𝗘𝗦𝗦𝗔𝗚𝗘𝗦</b>\n${LINE}\n${quote(`✉️ Saved messages: ${owner.messages.length}\n👥 All users together`)}`,
          btn([[green("📄 TXT", "owner_dl_txt_all"), green("📕 PDF", "owner_dl_pdf_all")],
               [blue("✉️ Messages", "owner_messages"), green("👑 Panel", "owner_panel")]]));
      }
      else if (data.startsWith("owner_dl_")) {
        const parts = data.split("_");
        const type = parts[2], who = parts[3];
        const textOut = transcript(owner, who === "all" ? null : who);
        const base = `${owner.username}_messages${who==="all" ? "" : "_"+who}`;
        if (type === "txt") await sendDocument(owner.token, chatId, base + ".txt", textOut, "text/plain", "📄 Messages TXT");
        else await sendDocument(owner.token, chatId, base + ".pdf", buildPdf(textOut), "application/pdf", "📕 Messages PDF");
      }
      else if (data === "owner_welcome") {
        owner.editing = "welcome";
        await editClone(chatId, mid, `👋 <b>𝗘𝗗𝗜𝗧 𝗪𝗘𝗟𝗖𝗢𝗠𝗘</b>\n${LINE}\nCurrent:\n${quote(esc(owner.welcome))}\n\n✍️ Send new welcome now.`,
          btn([[red("❌ Cancel", "owner_panel"), green("👑 Panel", "owner_panel")]]));
      }
      else if (data === "owner_view") await editClone(chatId, mid,
        `👀 <b>𝗩𝗜𝗘𝗪</b>\n${LINE}\n👋 <b>Welcome:</b>\n${esc(owner.welcome)}${branding(owner)}\n\n📝 <b>Bio:</b>\n${esc(owner.branding ? `☎️ ${owner.name} • made with @${BOT_USERNAME}` : (owner.bio || defaultBio(owner)))}\n\n📄 <b>Description:</b>\n${esc(owner.branding ? defaultDescription(owner) : (owner.description || defaultDescription(owner)))}${branding(owner)}`,
        btn([[blue("👋 Welcome", "owner_welcome"), green("👑 Panel", "owner_panel")]]));
      else if (data === "owner_name") {
        owner.editing = "name";
        await editClone(chatId, mid, `🏷️ <b>𝗘𝗗𝗜𝗧 𝗕𝗥𝗔𝗡𝗗</b>\n${LINE}\nCurrent: ${esc(owner.name)}\n\n✍️ Send new brand name now.`,
          btn([[red("❌ Cancel", "owner_panel"), green("👑 Panel", "owner_panel")]]));
      }
      else if (data === "owner_stats") await editClone(chatId, mid, `📊 <b>𝗦𝗧𝗔𝗧𝗦</b>\n${LINE}\n${quote(`🤖 @${owner.username}\n✉️ Messages: ${owner.count||0}\n💬 Saved: ${owner.messages.length}\n⛔ Banned: ${(owner.banned||[]).length}\n🏷️ Logo: ${owner.branding ? "ON" : "REMOVED ✅"}`)}`,
        btn([[green("👑 Panel", "owner_panel"), blue("📊 Stats", "owner_stats")]]));
      else if (data === "owner_banned") {
        const list = (owner.banned||[]).length ? owner.banned.map(id=>`⛔ ${id}`).join("\n") : "✅ Nobody banned";
        await editClone(chatId, mid, `⛔ <b>𝗕𝗔𝗡𝗡𝗘𝗗</b>\n${LINE}\n${quote(list)}\n\n↩️ Reply /ban or /unban`,
          btn([[green("👑 Panel", "owner_panel"), red("⛔ Banned", "owner_banned")]]));
      }
      else if (data === "owner_test") await editClone(chatId, mid, `${esc(owner.welcome)}${branding(owner)}`,
        btn([[green("👑 Panel", "owner_panel"), green("🧪 Test", "owner_test")]]));
      else if (data === "owner_help") await editClone(chatId, mid, `❓ <b>𝗛𝗢𝗪 𝗧𝗢 𝗥𝗘𝗣𝗟𝗬</b>\n${LINE}\n${quote(`✉️ User message enters here\n↩️ Reply to it like normal chat\n✅ User receives just your message\n✉️ Messages = view full chats\n📥 Download = TXT / PDF\n📝 Bio / 📄 Description = paid only\n\n⛔ Reply /ban to ban\n✅ Reply /unban to unban`)}`,
        btn([[green("👑 Panel", "owner_panel"), blue("❓ Help", "owner_help")]]));
      await save();
      return res.json({ok:true});
    }

    const msg = update.message;
    if (!msg) return res.json({ok:true});
    const uid = msg.from.id, chatId = msg.chat.id, text = (msg.text||"").trim();
    const cloneCmd = text.split(" ")[0].toLowerCase().split("@")[0];

    if (uid === owner.ownerId) {
      if (cloneCmd === "/start" || cloneCmd === "/panel" || cloneCmd === "/help") await activateBot(owner);
      const replyId = msg.reply_to_message && msg.reply_to_message.message_id;
      const targetId = replyId ? db.msgMap[`${owner.username}:${replyId}`] : null;
      if (targetId) {
        if (text === "/ban" || text === "/unban") {
          owner.banned = text==="/ban" ? [...new Set([...(owner.banned||[]),targetId])] : (owner.banned||[]).filter(x=>x!==targetId);
          await save();
          await sendClone(chatId, text==="/ban" ? `⛔ User banned` : `✅ User unbanned`);
          return res.json({ok:true});
        }
        const targetMsg = [...owner.messages].reverse().find(m=>m.userId===targetId);
        logMessage(owner, { userId:targetId, name:targetMsg?.name||String(targetId), username:targetMsg?.username||"", dir:"out", text:text || "[media]" });
        await save();
        if (text) await tgWith(owner.token, "sendMessage", { chat_id:targetId, text });
        else await tgWith(owner.token, "copyMessage", { chat_id:targetId, from_chat_id:chatId, message_id:msg.message_id });
        return res.json({ok:true});
      }
      if (owner.editing === "bio" && text && !text.startsWith("/")) {
        if (owner.branding) { delete owner.editing; await save(); await sendClone(chatId, `🔒 Bio editing is paid only`, ownerPanel(owner)); return res.json({ok:true}); }
        if (text.length > 120) { await sendClone(chatId, `❌ Bio too long, max 120 characters\n📝 Send shorter bio now.`, ownerPanel(owner)); return res.json({ok:true}); }
        owner.bio = text; delete owner.editing;
        await save(); await activateBot(owner);
        await sendClone(chatId, `✅ <b>Bio updated</b>\n${LINE}\n📝 ${esc(text)}`, ownerPanel(owner));
        return res.json({ok:true});
      }
      if (owner.editing === "description" && text && !text.startsWith("/")) {
        if (owner.branding) { delete owner.editing; await save(); await sendClone(chatId, `🔒 Description editing is paid only`, ownerPanel(owner)); return res.json({ok:true}); }
        if (text.length > 512) { await sendClone(chatId, `❌ Description too long, max 512 characters\n📄 Send shorter description now.`, ownerPanel(owner)); return res.json({ok:true}); }
        owner.description = text; delete owner.editing;
        await save(); await activateBot(owner);
        await sendClone(chatId, `✅ <b>Description updated</b>\n${LINE}\n📄 ${esc(text)}`, ownerPanel(owner));
        return res.json({ok:true});
      }
      if (owner.editing === "welcome" && text && !text.startsWith("/")) {
        owner.welcome = text; delete owner.editing;
        await save();
        await sendClone(chatId, `✅ <b>Welcome updated</b>\n${LINE}\n${esc(text)}${branding(owner)}`, ownerPanel(owner));
        return res.json({ok:true});
      }
      if (owner.editing === "name" && text && !text.startsWith("/")) {
        owner.name = text; delete owner.editing;
        await save(); await activateBot(owner);
        await sendClone(chatId, `✅ <b>Brand updated</b>\n${LINE}\n🏷️ ${esc(text)}`, ownerPanel(owner));
        return res.json({ok:true});
      }
      delete owner.editing;
      await save();
      await sendClone(chatId, ownerText(owner), ownerPanel(owner));
      return res.json({ok:true});
    }

    // Normal user: lock their commands, never panel/admin.
    if (cloneCmd === "/start" || cloneCmd === "/help" || cloneCmd === "/create" || cloneCmd === "/panel" || cloneCmd === "/admin") {
      await setUserCommands(owner, uid);
    }
    if (cloneCmd === "/create" || cloneCmd === "/panel" || cloneCmd === "/admin") {
      if (owner.branding) await sendClone(chatId, createPromoText, createYoursBtn());
      else await sendClone(chatId, owner.welcome);
      return res.json({ok:true});
    }
    if (cloneCmd === "/start" || cloneCmd === "/help") {
      await sendClone(chatId, owner.welcome + (owner.branding ? `\n\nmade with @${BOT_USERNAME}` : ""),
        owner.branding ? createYoursBtn() : undefined);
      return res.json({ok:true});
    }
    if ((owner.banned||[]).includes(uid)) return res.json({ok:true});

    owner.count = (owner.count||0) + 1;
    logMessage(owner, { userId:uid, name:msg.from.first_name, username:msg.from.username||"", dir:"in", text:text || msg.caption || "[media]" });
    let fwd;
    if (text) {
      fwd = await tgWith(owner.token, "sendMessage", {
        chat_id: owner.ownerId,
        text: `${msg.from.first_name}${msg.from.username ? " (@"+msg.from.username+")" : ""}:\n${text}`
      });
    } else {
      fwd = await tgWith(owner.token, "copyMessage", { chat_id:owner.ownerId, from_chat_id:chatId, message_id:msg.message_id });
      if (fwd.ok) await tgWith(owner.token, "sendMessage", { chat_id:owner.ownerId, text:`👆 From ${msg.from.first_name}`, reply_to_message_id:fwd.result.message_id });
    }
    if (fwd.ok) db.msgMap[`${owner.username}:${fwd.result.message_id}`] = uid;
    else await send(owner.ownerId, `⚠️ Open @${owner.username} and tap Start so messages enter there.\n\n${esc(msg.from.first_name)}: ${esc(text)}`);
    await save();
    const sentNotice = await tgWith(owner.token, "sendMessage", { chat_id:chatId, text:"✅ Message sent" });
    await sleep(1500);
    if (sentNotice.ok) await delClone(chatId, sentNotice.result.message_id);
    return res.json({ok:true});
  }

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
  async function generating(uid, chatId, name, username) {
    const frames = [
      `⏳ <b>𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗜𝗡𝗚 𝗕𝗢𝗧...</b>\n${LINE}\n${quote(`☎️ ${esc(name)}\n🤖 @${username}`)}\n\n▓░░░░░░░░░ 10%`,
      `⏳ <b>𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗜𝗡𝗚 𝗕𝗢𝗧...</b>\n${LINE}\n${quote(`☎️ ${esc(name)}\n🤖 @${username}`)}\n\n▓▓▓░░░░░░░ 35%\n🔑 Connecting token...`,
      `⏳ <b>𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗜𝗡𝗚 𝗕𝗢𝗧...</b>\n${LINE}\n${quote(`☎️ ${esc(name)}\n🤖 @${username}`)}\n\n▓▓▓▓▓▓░░░░ 65%\n🏷️ Setting brand name...`,
      `⏳ <b>𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗜𝗡𝗚 𝗕𝗢𝗧...</b>\n${LINE}\n${quote(`☎️ ${esc(name)}\n🤖 @${username}`)}\n\n▓▓▓▓▓▓▓▓░░ 90%\n👑 Setting owner panel...`,
      `✅ <b>𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗜𝗡𝗚 𝗖𝗢𝗠𝗣𝗟𝗘𝗧𝗘</b>\n${LINE}\n${quote(`☎️ ${esc(name)}\n🤖 @${username}`)}\n\n▓▓▓▓▓▓▓▓▓▓ 100%`
    ];
    for (const frame of frames) { await show(uid, chatId, frame); await sleep(800); }
  }
  async function startCreate(uid, chatId) {
    db.states[uid] = { step:"ask_brand" };
    const price = uid === ADMIN_ID ? `👑 Admin: FREE\n🚫🏷️ No logo` : `💰 Price: ₦3,000 forever`;
    await show(uid, chatId, `🤖 <b>𝗖𝗥𝗘𝗔𝗧𝗘 𝗕𝗢𝗧</b>\n${LINE}\n${quote(price)}\n\nSend your <b>🏷️ Brand Name</b>\nThis will be your bot name.\n\nExample: ☎️ 𝗦𝗨𝗣𝗣𝗢𝗥𝗧 𝗕𝗢𝗧`, cancelBtn());
    await save();
  }
  async function showMyBots(uid, chatId) {
    if (uid === ADMIN_ID) {
      let changed=false;
      Object.values(db.owners).forEach(o => { if (o.ownerId === uid && o.branding) { o.branding=false; changed=true; } });
      if (changed) for (const o of myBots(db, uid)) await activateBot(o);
    }
    const bots = myBots(db, uid);
    if (!bots.length) return show(uid, chatId, `🗂️ <b>𝗠𝗬 𝗕𝗢𝗧𝗦</b>\n${LINE}\nYou have no real bot yet.`, mainMenu());
    if (bots.length === 1) return show(uid, chatId, botCard(bots[0]), botButtons(bots[0]));
    return show(uid, chatId, `🗂️ <b>𝗠𝗬 𝗕𝗢𝗧𝗦 (${bots.length})</b>\n${LINE}\n👆 Tap one:`,
      btn([...bots.map(o=>[blue(`🤖 @${o.username}`, `bot_${o.username}`)]), [green("➕ Add Bot", "create"), blue("🏠 Menu", "menu")]]));
  }
  async function startRemoveBranding(uid, chatId, username) {
    if (uid === ADMIN_ID) Object.values(db.owners).forEach(o => { if (o.ownerId === uid) o.branding = false; });
    const all = myBots(db, uid), bots = all.filter(o=>o.branding);
    if (!all.length) return show(uid, chatId, `🚫🏷️ <b>𝗡𝗢 𝗟𝗢𝗚𝗢</b>\n${LINE}\n🤖 Create a bot first.`, mainMenu());
    if (!bots.length) return show(uid, chatId, `🚫🏷️ <b>𝗡𝗢 𝗟𝗢𝗚𝗢</b>\n${LINE}\n✅ Logo already removed.`, mainMenu());
    const o = username ? db.owners[username] : (bots.length===1 ? bots[0] : null);
    if (!o) return show(uid, chatId, `🚫🏷️ <b>𝗡𝗢 𝗟𝗢𝗚𝗢</b>\n${LINE}\n👆 Choose bot:`,
      btn(bots.map(x=>[blue(`🤖 @${x.username}`, `removebranding_${x.username}`)])));
    if (o.ownerId !== uid) return show(uid, chatId, `❌ Not your bot.`, mainMenu());
    if (!o.branding) return show(uid, chatId, `🚫 Already removed @${o.username}`, mainMenu());
    db.states[uid] = { step:"await_pay_branding", username:o.username, name:o.name };
    await show(uid, chatId, `🚫🏷️ <b>𝗡𝗢 𝗟𝗢𝗚𝗢</b>\n${LINE}\n${quote(`☎️ ${esc(o.name)}\n🤖 @${o.username}\n💰 Price: ₦2,000`)}\n\n${quote(PAYMENT)}\n\n💸💳 After payment, tap Paid.`,
      btn([[copyAccountBtn(), green("💸💳 Paid", "paid_branding")], [red("❌ Cancel", "menu"), blue("🏠 Menu", "menu")]]));
    await save();
  }
  const liveButtons = username => btn([
    [greenUrl("👑 My Bot", `https://t.me/${username}`), blue("🗂️ My Bots", "mybot")],
    [red("🗑️ Delete", `deletebot_${username}`), blue("🏠 Menu", "menu")]
  ]);
  const liveText = (name, username, admin) => `🎉 <b>𝗕𝗢𝗧 𝗥𝗘𝗔𝗗𝗬</b>\n${LINE}\n${quote(`☎️ ${esc(name)}\n🤖 @${username}\n🔗 https://t.me/${username}${admin ? "\n👑 Admin: FREE\n🏷️ Logo: REMOVED 🚫" : "\n\nmade with @"+BOT_USERNAME}`)}\n\n✅ Setup done automatically.\n👑 Tap My Bot and tap Start.`;

  try {
    if (update.callback_query) {
      const q = update.callback_query, uid = q.from.id, chatId = q.message.chat.id, data = q.data;
      db.ui[uid] = q.message.message_id;
      await tg("answerCallbackQuery", { callback_query_id: q.id });
      if (data === "create") await startCreate(uid, chatId);
      else if (data === "mybot") { await showMyBots(uid, chatId); await save(); }
      else if (data === "menu") { delete db.states[uid]; await show(uid, chatId, menuText, mainMenu()); await save(); }
      else if (data === "how") { await show(uid, chatId, `❓ <b>𝗛𝗢𝗪 𝗜𝗧 𝗪𝗢𝗥𝗞𝗦</b>\n${LINE}\n${quote(`🏷️ 1. Brand Name\n🔑 2. Get token from BotFather\n📋 3. Paste token\n⏳ 4. Generating...\n🎉 5. Bot ready\n👑 6. Manage inside your bot`)}`,
        btn([[green("🤖 Create", "create"), blue("🏠 Menu", "menu")]])); await save(); }
      else if (data === "support") { db.states[uid]={step:"support_admin"}; await show(uid, chatId, `☎️ <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧</b>\n${LINE}\n${quote(`✍️ Send your message\n☎️ Admin will reply`)}`, cancelBtn()); await save(); }
      else if (data.startsWith("bot_")) { const o=db.owners[data.slice(4)]; if(o && o.ownerId===uid) { if(uid===ADMIN_ID && o.branding){o.branding=false; await activateBot(o);} await show(uid, chatId, botCard(o), botButtons(o)); } await save(); }
      else if (data.startsWith("deletebot_")) {
        const username = data.slice(10), o = db.owners[username];
        if (!o || o.ownerId !== uid) { await show(uid, chatId, `❌ Not your bot.`, mainMenu()); await save(); return res.json({ok:true}); }
        await show(uid, chatId, `🗑️ <b>𝗗𝗘𝗟𝗘𝗧𝗘 𝗕𝗢𝗧?</b>\n${LINE}\n${quote(`☎️ ${esc(o.name)}\n🤖 @${o.username}`)}\n\n⚠️ Bot will stop working.\n⚠️ This cannot be undone.`,
          btn([[red("🗑️ Yes Delete", `confirmdelete_${username}`), blue("❌ Cancel", `bot_${username}`)]]));
        await save();
      }
      else if (data.startsWith("confirmdelete_")) {
        const username = data.slice(14), o = db.owners[username];
        if (!o || o.ownerId !== uid) { await show(uid, chatId, `❌ Not your bot.`, mainMenu()); await save(); return res.json({ok:true}); }
        if (o.token) await tgWith(o.token, "deleteWebhook", { drop_pending_updates:true });
        delete db.owners[username];
        Object.keys(db.msgMap).forEach(k => { if (k.startsWith(username + ":")) delete db.msgMap[k]; });
        await save();
        await logDB(`🗑️ <b>BOT DELETED</b>\n🤖 @${esc(username)}\n👤 ${uid}`);
        await show(uid, chatId, `🗑️ <b>𝗕𝗢𝗧 𝗗𝗘𝗟𝗘𝗧𝗘𝗗</b>\n${LINE}\n${quote(`🤖 @${username}\n✅ Removed successfully`)}`, mainMenu());
        await save();
      }
      else if (data === "removebranding") await startRemoveBranding(uid, chatId);
      else if (data.startsWith("removebranding_")) await startRemoveBranding(uid, chatId, data.slice(15));
      else if (data === "paid_create" || data === "paid_branding") {
        db.states[uid] = { ...(db.states[uid]||{}), step: data==="paid_create" ? "proof_create" : "proof_branding" };
        await show(uid, chatId, `🧾 <b>𝗣𝗔𝗬𝗠𝗘𝗡𝗧 𝗣𝗥𝗢𝗢𝗙</b>\n${LINE}\n${quote(`📸 Send screenshot of transfer`)}`, cancelBtn()); await save();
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
            welcome:`☎️ Welcome to ${pending.name}\n\n✍️ Send your message here, we will reply soon.`, branding:true, banned:[], count:0, messages:[] };
          db.owners[pending.username] = owner;
          await save(); await activateBot(owner);
          await logDB(`🎉 <b>NEW REAL BOT LIVE</b>\n${esc(pending.name)} @${esc(pending.username)}`);
          const m = await send(targetId, `⏳ <b>𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗜𝗡𝗚 𝗕𝗢𝗧...</b>`);
          if (m.ok) db.ui[targetId] = m.result.message_id;
          await generating(Number(targetId), Number(targetId), pending.name, pending.username);
          await show(Number(targetId), Number(targetId), liveText(pending.name, pending.username, false), liveButtons(pending.username));
          await show(uid, chatId, `✅ Approved @${pending.username} LIVE 🟢`);
        } else {
          const o = db.owners[pending.username];
          if (o) { o.branding=false; await activateBot(o); }
          await save();
          await send(targetId, `🎉 <b>𝗟𝗢𝗚𝗢 𝗥𝗘𝗠𝗢𝗩𝗘𝗗</b>\n${LINE}\n🤖 @${pending.username} is clean 🚫🏷️\n📝 Bio + 📄 Description unlocked`, liveButtons(pending.username));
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
      await send(chatId, `🔐 <b>DB TEST</b>\n${LINE}\n${quote(`🆔 ${DB_CHANNEL_ID}\n📢 ${chat.ok ? chat.result.title : chat.description}`)}`);
      return res.json({ok:true});
    }
    if (uid===ADMIN_ID && cmd==="/refreshbots") {
      await deleteUserMsg();
      const all = Object.values(db.owners).filter(o=>o.token);
      for (const o of all) await activateBot(o);
      await send(chatId, `🔄 <b>REFRESHED</b>\n${LINE}\n${quote(`🤖 Bots updated: ${all.length}\n👤 Normal users: /start /create /help\n👑 Owners only: /panel`)}`);
      return res.json({ok:true});
    }
    if (msg.reply_to_message && msg.reply_to_message.text && msg.reply_to_message.text.includes("USER_ID:")) {
      const targetId = Number((msg.reply_to_message.text.match(/USER_ID:(\d+)/)||[])[1]);
      if (targetId && uid === ADMIN_ID && text) {
        await tg("sendMessage", { chat_id:targetId, text });
        return res.json({ok:true});
      }
    }
    if (cmd === "/cancel") { await deleteUserMsg(); delete db.states[uid]; await show(uid, chatId, menuText, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/create") { await deleteUserMsg(); await startCreate(uid, chatId); return res.json({ok:true}); }
    if (cmd === "/mybot" || cmd === "/mybots") { await deleteUserMsg(); await showMyBots(uid, chatId); await save(); return res.json({ok:true}); }
    if (cmd === "/menu") { await deleteUserMsg(); await show(uid, chatId, menuText, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/how") { await deleteUserMsg(); await show(uid, chatId, `❓ <b>𝗛𝗢𝗪 𝗜𝗧 𝗪𝗢𝗥𝗞𝗦</b>\n${LINE}\n${quote(`🏷️ Brand Name\n🔑 Get token from BotFather\n📋 Paste token\n⏳ Generating...\n🎉 Bot ready\n👑 Manage inside your bot`)}`, mainMenu()); await save(); return res.json({ok:true}); }
    if (cmd === "/support") { await deleteUserMsg(); db.states[uid]={step:"support_admin"}; await show(uid, chatId, `☎️ <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧</b>\n${LINE}\n✍️ Send message to admin`, cancelBtn()); await save(); return res.json({ok:true}); }
    if (cmd === "/removebranding") { await deleteUserMsg(); await startRemoveBranding(uid, chatId); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/admin") { await deleteUserMsg(); await show(uid, chatId, `👑 <b>𝗔𝗗𝗠𝗜𝗡</b>\n${LINE}\n${quote(`🤖 Bots: ${Object.values(db.owners).filter(o=>o.token).length}\n⏳ Pending: ${Object.keys(db.pending).length}\n🔄 /refreshbots = update all bot commands`)}`); await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/users") { await deleteUserMsg(); const all=Object.values(db.owners).filter(o=>o.token);
      await show(uid, chatId, all.length?quote(all.map(o=>`🤖 @${o.username} | 👤 ${o.ownerId}`).join("\n")):"🗂️ No bots yet"); await save(); return res.json({ok:true}); }
    if (uid===ADMIN_ID && cmd==="/delete") { await deleteUserMsg(); const username=(text.split(" ")[1]||"").replace("@","").toLowerCase();
      const o=db.owners[username];
      if (o) { if(o.token) await tgWith(o.token,"deleteWebhook",{}); delete db.owners[username]; await show(uid, chatId, `🗑️ Deleted @${username}`); }
      else await show(uid, chatId, `❌ Bot not found`);
      await save(); return res.json({ok:true}); }
    if (cmd === "/start") {
      await deleteUserMsg(); await setCommands();
      const payload = (text.split(" ")[1] || "").toLowerCase();
      if (payload === "create") { await startCreate(uid, chatId); return res.json({ok:true}); }
      if (payload === "removebranding") { await startRemoveBranding(uid, chatId); return res.json({ok:true}); }
      delete db.states[uid];
      await show(uid, chatId, menuText, mainMenu(), true);
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="ask_brand" && text) {
      await deleteUserMsg();
      db.states[uid]={step:"await_token",name:text};
      await show(uid, chatId,
        `🔑 <b>𝗚𝗘𝗧 𝗧𝗢𝗞𝗘𝗡 𝗙𝗥𝗢𝗠 𝗕𝗢𝗧𝗙𝗔𝗧𝗛𝗘𝗥</b>\n${LINE}\n${quote(`🏷️ Brand Name: ${esc(text)}`)}\n\n<b>How to create your bot:</b>\n1️⃣ Tap 🤖 BotFather below\n2️⃣ Send <b>/newbot</b>\n3️⃣ Send your Brand Name as bot name\n4️⃣ Send username ending with <b>bot</b>\nExample: mysupportbot\nIf username is taken, BotFather will tell you, try another one.\n5️⃣ BotFather will give you 🔑 <b>TOKEN</b>\n6️⃣ Copy token, come back here, paste it\n\n⚠️ Token is secret, paste only here.`,
        btn([
          [copyBtn("📋 /newbot","/newbot"), copyBtn("📋 Brand Name", text)],
          [blueUrl("🤖 BotFather", "https://t.me/BotFather"), red("❌ Cancel", "menu")]
        ]));
      await save(); return res.json({ok:true});
    }
    if (state && state.step==="await_token" && text) {
      await deleteUserMsg();
      const token=text.trim();
      if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(token)) { await show(uid, chatId, `❌ <b>𝗡𝗢𝗧 𝗔 𝗧𝗢𝗞𝗘𝗡</b>\n${LINE}\n🔑 Get token from BotFather and paste it here.`, cancelBtn()); await save(); return res.json({ok:true}); }
      const me = await tgWith(token, "getMe", {});
      if (!me.ok) { await show(uid, chatId, `❌ <b>𝗧𝗢𝗞𝗘𝗡 𝗜𝗡𝗩𝗔𝗟𝗜𝗗</b>\n${LINE}\n🔑 Paste correct token from BotFather.`, cancelBtn()); await save(); return res.json({ok:true}); }
      const realUsername = me.result.username.toLowerCase();
      if (db.owners[realUsername] && db.owners[realUsername].token) { await show(uid, chatId, `❌ @${realUsername} already connected`, mainMenu()); await save(); return res.json({ok:true}); }
      await generating(uid, chatId, state.name, realUsername);
      if (uid === ADMIN_ID) {
        const owner = { ownerId:uid, name:state.name, username:realUsername, token,
          welcome:`☎️ Welcome to ${state.name}\n\n✍️ Send your message here, we will reply soon.`,
          branding:false, banned:[], count:0, messages:[] };
        db.owners[realUsername] = owner;
        delete db.states[uid];
        await save(); await activateBot(owner);
        await show(uid, chatId, liveText(state.name, realUsername, true), liveButtons(realUsername));
        await save();
        await logDB(`🎉 <b>ADMIN REAL BOT LIVE</b> @${realUsername}`);
        return res.json({ok:true});
      }
      db.states[uid]={step:"await_pay_create",name:state.name,username:realUsername,token};
      await show(uid, chatId, `✅ <b>𝗧𝗢𝗞𝗘𝗡 𝗩𝗘𝗥𝗜𝗙𝗜𝗘𝗗</b>\n${LINE}\n${quote(`☎️ ${esc(state.name)}\n🤖 @${realUsername}\n💰 Price: ₦3,000`)}\n\n${quote(PAYMENT)}\n\n💸💳 Pay, then tap Paid.\n🎉 After approval: Generating → Bot Ready`,
        btn([[copyAccountBtn(), green("💸💳 Paid", "paid_create")], [red("❌ Cancel", "menu"), blue("🏠 Menu", "menu")]]));
      await save(); return res.json({ok:true});
    }
    if (state && (state.step==="proof_create"||state.step==="proof_branding")) {
      const type=state.step==="proof_create"?"create":"branding";
      db.pending[uid]={type,name:state.name,username:state.username,token:state.token};
      delete db.states[uid];
      await show(uid, chatId, `⏳ <b>𝗣𝗥𝗢𝗢𝗙 𝗥𝗘𝗖𝗘𝗜𝗩𝗘𝗗</b>\n${LINE}\n${quote(`👑 Wait for admin approval\n⏳ Generating → 🎉 Bot Ready`)}`, mainMenu(), true);
      await save();
      await send(ADMIN_ID, `💸💳 <b>𝗡𝗘𝗪 𝗣𝗔𝗬𝗠𝗘𝗡𝗧</b>\n${LINE}\n${quote(`🧾 ${type==="create"?"🤖 Create ₦3,000":"🚫🏷️ No Logo ₦2,000"}\n🏷️ ${esc(state.name||"-")}\n🤖 @${esc(state.username||"-")}\n👤 ${uid}`)}`,
        btn([[green("✅ Approve", `approve_${type}_${uid}`), red("❌ Reject", `reject_${type}_${uid}`)]]));
      await tg("copyMessage",{chat_id:ADMIN_ID,from_chat_id:chatId,message_id:msg.message_id});
      return res.json({ok:true});
    }
    if (state && state.step==="support_admin" && text) {
      await deleteUserMsg();
      await send(ADMIN_ID, `☎️ <b>SUPPORT</b>\nUSER_ID:${uid}\n\n${esc(text)}`);
      await show(uid, chatId, `☎️ <b>𝗦𝗨𝗣𝗣𝗢𝗥𝗧</b>\n${LINE}\n✅ Sent. Send another message.`,
        btn([[blue("🏠 Menu", "menu"), blue("☎️ Support", "support")]]));
      await save(); return res.json({ok:true});
    }
    await deleteUserMsg();
    await show(uid, chatId, menuText, mainMenu());
    await save();
  } catch(e) { console.error(e); }
  return res.json({ok:true});
};
