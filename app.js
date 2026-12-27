/* ── CONFIG ── (localStorage дан ўқилади) */
function getTG() {
  return {
    token:  localStorage.getItem("bz_tg_token")  || "",
    chatId: localStorage.getItem("bz_tg_chat")   || ""
  };
}

/* ── GOOGLE SHEETS CONFIG ── */









window.addEventListener("load", () => {
  const splash = document.getElementById("splash");
  if (!splash) return;
  setTimeout(() => {
    splash.style.opacity = "0";
    setTimeout(() => splash.remove(), 600);
  }, 1500);
});


/* ── KASSA BALANS ── */
function getCashBalance() {
  return +localStorage.getItem("bz_cash_balance") || 0;
}

function setCashBalance(amount) {
  localStorage.setItem("bz_cash_balance", amount);
  return amount;
}

function addToCashBalance() {
  const inp = document.getElementById("addCashBalance");
  const fromInp = document.getElementById("addCashFrom");
  const val = +inp.value;
  if (!val || val <= 0) { 
    showToast("⚠️ Миқдорни киритинг"); 
    return; 
  }
  const from = fromInp ? fromInp.value.trim() : "";
  const newBalance = getCashBalance() + val;
  setCashBalance(newBalance);
  addCashInRecord(val, from, "", getPurchaseDate(), newBalance);
  inp.value = "";
  if (fromInp) fromInp.value = "";
  updateStats();
  showToast("✅ Кассага " + fmt(val) + " сўм қўшилди" + (from ? " (" + from + ")" : ""));
}

/* ── KARTA BALANS ── */
function getCardBalance() {
  return +localStorage.getItem("bz_card_balance") || 0;
}

function setCardBalance(amount) {
  localStorage.setItem("bz_card_balance", amount);
  return amount;
}

function addToCardBalance() {
  const inp = document.getElementById("addCardBalance");
  if (!inp) return;
  const val = +inp.value;
  if (!val || val <= 0) { 
    showToast("⚠️ Миқдорни киритинг"); 
    return; 
  }
  const newBalance = getCardBalance() + val;
  setCardBalance(newBalance);
  inp.value = "";
  updateStats();
  showToast("✅ Картага " + fmt(val) + " сўм қўшилди");
}

/* ── STATE ── */
let cashItems = [];
let cardItems = [];
let extraExpenses = [];
let _activeOrderId = null;
let _payingDebtIdx = null;
let _debtWhoManual = false;
let _debtWhoAutoFilled = false;
let _bzLastId = 0;
function bzNextId() {
  const n = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  _bzLastId = Math.max(_bzLastId + 1, n);
  return _bzLastId;
}
window.bzNextId = bzNextId;

let itemSeq = 0;
let period    = "week";
let barInst   = null;
let pieInst   = null;
let selectedMarket = "";

/* ── Yangi: Izoh maydoni uchun ── */
function getNote() {
  const noteField = document.getElementById("noteField");
  return noteField ? noteField.value.trim() : "";
}

function clearNote() {
  const noteField = document.getElementById("noteField");
  if (noteField) noteField.value = "";
}

/* ── SAFE JSON HELPER ── */
function safeGetJSON(key, defaultVal) {
  try {
    const v = localStorage.getItem(key);
    return v !== null ? JSON.parse(v) : defaultVal;
  } catch(e) {
    console.warn("safeGetJSON parse error for " + key, e);
    return defaultVal;
  }
}

/* ── FORMAT ── */
const fmt    = n => Math.round(n || 0).toLocaleString("ru-RU");
function toLocalDateStr(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function today() {
  return toLocalDateStr();
}
function isValidDateStr(s) {
  if (!s || typeof s !== "string") return false;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}
function sortHistoryDesc(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.sort((a, b) => {
    const ka = (a?.date || "") + (a?.time || "");
    const kb = (b?.date || "") + (b?.time || "");
    return kb.localeCompare(ka);
  });
}
function getPurchaseDate() {
  const el = document.getElementById("purchaseDate");
  const val = el ? el.value.trim() : "";
  return isValidDateStr(val) ? val : today();
}
function updatePurchaseDateUI() {
  const d = getPurchaseDate();
  const isToday = d === today();
  const todayBtn = document.getElementById("purchaseDateTodayBtn");
  if (todayBtn) todayBtn.style.display = isToday ? "none" : "";
  const notice = document.getElementById("purchaseDateNotice");
  if (notice) {
    if (!isToday) {
      notice.textContent = "📅 Нақд товарлар фақат " + fmtD(d) + " санасига ёзилади";
      notice.style.display = "block";
    } else {
      notice.style.display = "none";
    }
  }
  const chip = document.getElementById("cashDateChip");
  if (chip) {
    chip.textContent = "📅 " + fmtD(d);
    chip.classList.toggle("custom-date", !isToday);
  }
  const finishBtn = document.getElementById("finishBtn");
  if (finishBtn) {
    finishBtn.textContent = isToday
      ? "✅ Тугатиш ва TG юбориш"
      : "✅ Тугатиш (" + fmtD(d) + ") ва TG юбориш";
  }
}
function onPurchaseDateChange() {
  const el = document.getElementById("purchaseDate");
  if (el) {
    const val = el.value.trim();
    if (!val) {
      el.value = today();
    } else if (!isValidDateStr(val)) {
      showToast("⚠️ Сана формати нотўғри");
      el.value = today();
    }
  }
  updatePurchaseDateUI();
  updateDashboard();
}
function resetPurchaseDateToToday() {
  const el = document.getElementById("purchaseDate");
  if (el) el.value = today();
  updatePurchaseDateUI();
  updateDashboard();
}
window.today = today;
window.toLocalDateStr = toLocalDateStr;
window.getPurchaseDate = getPurchaseDate;
const fmtD   = s => {
  if (!s) return "—";
  const parts = String(s).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : String(s);
};
const esc    = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
window.fmt = fmt;
window.fmtD = fmtD;
window.esc = esc;

/* ── UNITS & ENTRY TOTAL HELPERS ── */
const UNIT_MAP = {
  "кг": "кг", "kg": "кг", "килограмм": "кг", "кило": "кг", "kilo": "кг", "kilogramm": "кг",
  "гр": "гр", "gr": "гр", "г": "гр", "грамм": "гр", "gramm": "гр", "gram": "гр",
  "л": "л", "l": "л", "литр": "л", "litr": "л",
  "дона": "дона", "dona": "дона", "шт": "дона", "sht": "дона",
  "қоп": "қоп", "qop": "қоп", "коп": "қоп", "kop": "қоп",
  "ящик": "ящик", "yashik": "ящик", "яш": "ящик", "yash": "ящик",
  "пачка": "пачка", "pachka": "пачка", "пач": "пачка", "pach": "пачка",
  "блок": "блок", "blok": "блок",
  "банка": "банка", "banka": "банка",
  "боғ": "боғ", "бог": "боғ", "bog'": "боғ", "bogʻ": "боғ", "bog": "боғ"
};
const UNIT_PATTERN = "килограмм|kilogramm|пачка|pachka|ящик|yashik|банка|banka|грамм|gramm|gram|кило|kilo|литр|litr|дона|dona|блок|blok|bog'|bogʻ|қоп|qop|коп|kop|пач|pach|яш|yash|боғ|бог|bog|шт|sht|кг|kg|гр|gr|г|л|l";
const UNIT_CHOICES = ["кг", "гр", "л", "дона", "қоп", "ящик", "пачка", "блок", "банка", "боғ"];

function normalizeUnit(raw) {
  if (!raw) return "кг";
  const key = String(raw).toLowerCase().trim();
  return UNIT_MAP[key] || key || "кг";
}
function itemUnit(it) {
  return (it && it.unit) ? normalizeUnit(it.unit) : "кг";
}
function formatQty(it) {
  if (!it || !it.kg) return "";
  return `${it.kg}${itemUnit(it)}`;
}
function entryTotalSpent(e) {
  return (e?.cashTotal ?? e?.spent ?? 0) + (e?.cardTotal || 0) + (e?.extraTotal || 0);
}
window.normalizeUnit = normalizeUnit;
window.itemUnit = itemUnit;
window.formatQty = formatQty;
window.entryTotalSpent = entryTotalSpent;

/* ── MARKET SELECT ── */
function selectMarket(btn, name) {
  document.querySelectorAll(".market-btn").forEach(b => b.classList.remove("selected"));
  btn.classList.add("selected");
  selectedMarket = name;
  localStorage.setItem("bz_active_market", name); // TG Bot uchun
  const customInput = document.getElementById("customMarket");
  if (name === "Бошқа") {
    customInput.style.display = "block";
    customInput.focus();
  } else {
    customInput.style.display = "none";
  }
}
function getMarket() {
  if (selectedMarket === "Бошқа") {
    const custom = document.getElementById("customMarket").value.trim();
    return custom || "Бошқа";
  }
  return selectedMarket || "Куйлик";
}

/* ── DARK MODE ── */



/* ══════════════════════════════════════════
   🤖 TELEGRAM BOT — botga yozsa ilova kiritadi
   Bot: @BotFather da yaratilgan bot
   Webhook o'rniga polling ishlatamiz
══════════════════════════════════════════ */
let _bzTgPollTimer = null;
let _bzTgLastUpdate = +localStorage.getItem("bz_tg_last_update") || 0;

function bzStartTgBot() {
  const token = localStorage.getItem("bz_tg_token");
  if (!token || token.length < 10) return;

  // Avval eski timerni tozalaymiz
  if (_bzTgPollTimer) clearInterval(_bzTgPollTimer);

  // Har 5 soniyada yangi xabarlarni tekshiramiz
  _bzTgPollTimer = setInterval(bzTgPoll, 5000);
  console.log("🤖 Telegram bot polling boshlandi");
}

function bzStopTgBot() {
  if (_bzTgPollTimer) {
    clearInterval(_bzTgPollTimer);
    _bzTgPollTimer = null;
    console.log("🤖 Telegram bot polling to'xtatildi");
  }
}

async function bzTgPoll() {
  const token = localStorage.getItem("bz_tg_token");
  if (!token) return;

  try {
    const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${_bzTgLastUpdate + 1}&limit=5&timeout=1`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.ok || !data.result.length) return;

    for (const update of data.result) {
      _bzTgLastUpdate = update.update_id;
      localStorage.setItem("bz_tg_last_update", String(_bzTgLastUpdate));
      const msg = update.message;
      if (!msg || !msg.text) continue;

      const chatId = String(localStorage.getItem("bz_tg_chat") || "");
      if (chatId && String(msg.chat.id) !== chatId) continue; // Faqat o'z chatidan

      bzTgHandleMessage(msg, token);
    }
  } catch(e) {
    // Tarmoq xatosi — jimgina o'tkazib yuboramiz
  }
}

async function bzTgHandleMessage(msg, token) {
  const text = (msg.text || "").trim();
  const chatId = msg.chat.id;

  // Buyruqlar
  if (text === "/start" || text === "/help") {
    await bzTgReply(token, chatId,
      "👋 *Bozorlik Bot*\n\n" +
      "Xarajat kiritish uchun yozing:\n" +
      "`Tovar nomi narx`\n\n" +
      "Masalan:\n" +
      "`Go'sht 50000`\n" +
      "`Un 5kg 45000`\n\n" +
      "Boshqa buyruqlar:\n" +
      "/balans — hozirgi balans\n" +
      "/oxirgi — oxirgi xarajat"
    );
    return;
  }

  if (text === "/balans") {
    const cash = getCashBalance();
    const card = getCardBalance();
    await bzTgReply(token, chatId,
      `💵 Нақд: *${fmt(cash)} сўм*\n💳 Карта: *${fmt(card)} сўм*`
    );
    return;
  }

  if (text === "/oxirgi") {
    const h = safeGetJSON("bz_history", []);
    const last = h.length ? h.reduce((a,b) => {
      return ((b.date||"")+(b.time||"")) > ((a.date||"")+(a.time||"")) ? b : a;
    }) : null;
    if (last) {
      await bzTgReply(token, chatId,
        `🕐 Oxirgi: *${last.market}* — ${last.date}\n💰 ${fmt((last.cashTotal||0)+(last.cardTotal||0))} сўм`
      );
    } else {
      await bzTgReply(token, chatId, "Tarix bo'sh");
    }
    return;
  }

  // Tovar kiritish: "Go'sht 50000", "Un 5qop 900000", "Yog' 10l * 18000"
  const parsedTg = parse(text);
  if (parsedTg) {
    const name = parsedTg.name;
    const kg = parsedTg.kg || "";
    const unit = parsedTg.kg ? (parsedTg.unit || "кг") : "";
    const unitPrice = parsedTg.unitPrice;
    const price = parsedTg.totalPrice;

    // Deduct from cash balance
    const curCash = getCashBalance();
    const newCash = curCash - price;
    setCashBalance(newCash);

    // localStorage ga qo'shamiz (aktiv bozor bo'lsa)
    const market = localStorage.getItem("bz_active_market") || "Telegram";

    // Quick add sifatida saqlaymiz
    const h = safeGetJSON("bz_history", []);
    const today2 = today();
    const newItem = { name, kg, unit: unit || null, unitPrice, totalPrice: price };

    // Bugungi bozor bor bo'lsa unga qo'shamiz
    const todayEntry = h.find(e => e.date === today2 && e.market === market);
    if (todayEntry) {
      if (!todayEntry.cashItems) todayEntry.cashItems = [];
      todayEntry.cashItems.push(newItem);
      todayEntry.cashTotal = (todayEntry.cashItems||[]).reduce((s,i)=>s+(i.totalPrice||0),0);
      todayEntry.spent = todayEntry.cashTotal;
      todayEntry.balance = (todayEntry.cashBalance ?? curCash) - todayEntry.cashTotal - (todayEntry.extraTotal || 0);
      if (typeof bzSaveHistoryEntry === "function") bzSaveHistoryEntry(todayEntry);
      sortHistoryDesc(h);
      localStorage.setItem("bz_history", JSON.stringify(h));
    } else {
      // Yangi entry
      const newEntry = {
        date: today2,
        time: new Date().toTimeString().slice(0,5),
        market,
        cashItems: [newItem],
        cashTotal: price,
        spent: price,
        cardItems: [],
        cardTotal: 0,
        extraExpenses: [],
        extraTotal: 0,
        cashBalance: curCash,
        cardBalance: getCardBalance(),
        balance: newCash,
        fbKey: null
      };
      if (typeof bzSaveHistoryEntry === "function") bzSaveHistoryEntry(newEntry);
      h.push(newEntry);
      sortHistoryDesc(h);
      localStorage.setItem("bz_history", JSON.stringify(h));
    }

    if (typeof renderHistory === "function") renderHistory();
    if (typeof updateDashboard === "function") updateDashboard();
    if (typeof updateStats === "function") updateStats();

    const qtyText = formatQty(parsedTg);
    await bzTgReply(token, chatId,
      `✅ Kiritildi: *${name}*${qtyText ? ` ${qtyText}` : ""} — *${fmt(price)} сўм*`
    );
    return;
  }

  // Tushunmadim
  await bzTgReply(token, chatId,
    "❓ Tushunmadim. /help ni bosing"
  );
}

async function bzTgReply(token, chatId, text) {
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" })
    });
  } catch(e) {}
}



/* ══════════════════════════════════════════
   📍 GPS BOZOR REJIMI
   Bozorga yaqinlashganda avtomatik tanlaydi
══════════════════════════════════════════ */

// Bozor koordinatalari — o'zingizning bozorlaringizni qo'shing
const BZ_MARKETS_GEO = [
  { name: "Куйлик",   lat: 41.3285, lng: 69.3575, radius: 500 },
  { name: "Фут Сити", lat: 41.2995, lng: 69.2401, radius: 400 },
  { name: "Эко",      lat: 41.3123, lng: 69.2789, radius: 300 },
];

let _bzGpsWatcher = null;
let _bzLastGpsMarket = null;

function bzStartGps() {
  if (!navigator.geolocation) return;

  _bzGpsWatcher = navigator.geolocation.watchPosition(
    bzOnGpsUpdate,
    () => {}, // xatoni jimgina o'tkazib yuboramiz
    { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 }
  );
}

function bzStopGps() {
  if (_bzGpsWatcher !== null) {
    navigator.geolocation.clearWatch(_bzGpsWatcher);
    _bzGpsWatcher = null;
  }
}

function bzOnGpsUpdate(pos) {
  const { latitude: lat, longitude: lng } = pos.coords;

  let closestMarket = null;
  let closestDist = Infinity;

  BZ_MARKETS_GEO.forEach(m => {
    const dist = bzCalcDistance(lat, lng, m.lat, m.lng);
    if (dist < m.radius && dist < closestDist) {
      closestDist = dist;
      closestMarket = m;
    }
  });

  if (closestMarket && closestMarket.name !== _bzLastGpsMarket) {
    _bzLastGpsMarket = closestMarket.name;
    bzAutoSelectMarket(closestMarket.name);
    bzHaptic("success");
    showToast("📍 " + closestMarket.name + " — avtomatik tanlandi!");
  } else if (!closestMarket && _bzLastGpsMarket) {
    _bzLastGpsMarket = null;
  }
}

function bzCalcDistance(lat1, lng1, lat2, lng2) {
  // Haversine formula — metrda
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function bzAutoSelectMarket(name) {
  const btn = Array.from(document.querySelectorAll(".market-btn"))
    .find(b => b.querySelector(".mb-name")?.textContent.trim() === name);
  if (btn) {
    selectMarket(btn, name);
    // Zakupka tabiga o'tamiz
    // GPS: zakupka tabiga o'tish
  }
}

// GPS sozlamasi — koordinatlarni saqlash
window.bzSaveMarketGeo = function(marketName) {
  if (!navigator.geolocation) { showToast("GPS yo'q"); return; }
  navigator.geolocation.getCurrentPosition(pos => {
    const saved = safeGetJSON("bz_market_geo", {});
    saved[marketName] = { lat: pos.coords.latitude, lng: pos.coords.longitude, radius: 300 };
    localStorage.setItem("bz_market_geo", JSON.stringify(saved));
    showToast("📍 " + marketName + " joylashuvi saqlandi!");
    // BZ_MARKETS_GEO ni yangilash
    const idx = BZ_MARKETS_GEO.findIndex(m => m.name === marketName);
    if (idx >= 0) {
      BZ_MARKETS_GEO[idx].lat = pos.coords.latitude;
      BZ_MARKETS_GEO[idx].lng = pos.coords.longitude;
    } else {
      BZ_MARKETS_GEO.push({ name: marketName, lat: pos.coords.latitude, lng: pos.coords.longitude, radius: 300 });
    }
  }, () => showToast("GPS xato"));
};

// Saqlangan koordinatlarni yuklash
function bzLoadMarketGeo() {
  const saved = safeGetJSON("bz_market_geo", {});
  Object.entries(saved).forEach(([name, geo]) => {
    const idx = BZ_MARKETS_GEO.findIndex(m => m.name === name);
    if (idx >= 0) {
      BZ_MARKETS_GEO[idx].lat = geo.lat;
      BZ_MARKETS_GEO[idx].lng = geo.lng;
      BZ_MARKETS_GEO[idx].radius = geo.radius || 300;
    } else {
      BZ_MARKETS_GEO.push({ name, ...geo, radius: geo.radius || 300 });
    }
  });
}

function bzInitMarketLongPress() {
  document.querySelectorAll(".market-btn").forEach(btn => {
    let timer = null;
    const nameEl = btn.querySelector(".mb-name");
    const name = nameEl ? nameEl.textContent.trim() : "";
    if (!name || name === "Бошқа") return;

    const start = () => {
      timer = setTimeout(() => {
        if (confirm(`📍 ${name} joylashuvini GPS orqali saqlaysizmi?`)) {
          bzSaveMarketGeo(name);
        }
      }, 900);
    };
    const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };

    btn.addEventListener("touchstart", start, { passive: true });
    btn.addEventListener("touchend", cancel, { passive: true });
    btn.addEventListener("touchcancel", cancel, { passive: true });
    btn.addEventListener("mousedown", start);
    btn.addEventListener("mouseup", cancel);
    btn.addEventListener("mouseleave", cancel);
  });
}

/* ══════════════════════════════════════════
   📸 KAMERA + AI — TOVAR NARXINI TAXMIN QILISH
   Tovarni ko'rsating — AI narxni aniqlaydi
══════════════════════════════════════════ */

function bzOpenCameraAI() {
  let existing = document.getElementById("bzCameraModal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "bzCameraModal";
  modal.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9990;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px";
  modal.innerHTML = `
    <div style="background:var(--card);border-radius:20px;padding:18px;width:100%;max-width:420px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <p style="font-weight:700;font-size:1rem;margin:0">📸 Tovarni surating</p>
        <button onclick="bzStopCamera(); document.getElementById('bzCameraModal')?.remove()" 
          style="border:none;background:var(--bg);border-radius:50%;width:32px;height:32px;cursor:pointer;font-size:1rem">✕</button>
      </div>
      
      <video id="bzCamVideo" autoplay playsinline muted
        style="width:100%;border-radius:12px;background:#000;max-height:280px;object-fit:cover"></video>
      
      <canvas id="bzCamCanvas" style="display:none"></canvas>
      
      <div id="bzCamResult" style="margin-top:12px;min-height:60px;display:none;background:var(--bg);border-radius:12px;padding:12px">
        <div id="bzCamResultText" style="font-size:.85rem;color:var(--text)"></div>
        <div id="bzCamResultBtns" style="margin-top:10px;display:flex;gap:8px"></div>
      </div>
      
      <div style="display:flex;gap:10px;margin-top:14px">
        <button onclick="bzCamCapture()" id="bzCamBtn"
          style="flex:1;padding:13px;border-radius:12px;border:none;background:var(--blue);color:#fff;font-weight:700;cursor:pointer;font-size:.95rem;font-family:inherit">
          📸 Suratga ol
        </button>
        <label style="flex:1;padding:13px;border-radius:12px;border:none;background:var(--bg);color:var(--text);font-weight:700;cursor:pointer;font-size:.95rem;text-align:center;display:flex;align-items:center;justify-content:center">
          🖼️ Galereya
          <input type="file" accept="image/*" onchange="bzCamFromFile(this)" style="display:none"/>
        </label>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener("click", e => { if (e.target === modal) { bzStopCamera(); modal.remove(); } });

  bzStartCamera();
}

let _bzStream = null;

async function bzStartCamera() {
  try {
    _bzStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    const video = document.getElementById("bzCamVideo");
    if (video) video.srcObject = _bzStream;
  } catch(e) {
    showToast("📷 Kameraga ruxsat bering");
  }
}

function bzStopCamera() {
  if (_bzStream) {
    _bzStream.getTracks().forEach(t => t.stop());
    _bzStream = null;
  }
}

function bzCamCapture() {
  const video = document.getElementById("bzCamVideo");
  const canvas = document.getElementById("bzCamCanvas");
  if (!video || !canvas) return;

  canvas.width  = video.videoWidth  || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext("2d").drawImage(video, 0, 0);

  const base64 = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
  bzStopCamera();
  bzAnalyzeImage(base64);
}

function bzCamFromFile(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const base64 = e.target.result.split(",")[1];
    bzStopCamera();
    bzAnalyzeImage(base64);
  };
  reader.readAsDataURL(file);
}

async function bzAnalyzeImage(base64) {
  const resultDiv  = document.getElementById("bzCamResult");
  const resultText = document.getElementById("bzCamResultText");
  const resultBtns = document.getElementById("bzCamResultBtns");

  if (!resultDiv || !resultText) return;

  resultDiv.style.display = "block";
  resultText.innerHTML = "<span style='color:var(--blue)'>🤖 AI tahlil qilyapti...</span>";
  resultBtns.innerHTML = "";

  const apiKey = localStorage.getItem("bz_ai_key");
  if (!apiKey) {
    resultText.innerHTML = `
      <div style="font-size:.85rem;color:var(--text2);margin-bottom:8px">AI bilan aniqlash uchun API kalitini kiriting:</div>
      <input id="bzAiKeyInp" class="field" type="password" placeholder="sk-ant-..." style="margin-bottom:8px"/>
      <button onclick="localStorage.setItem('bz_ai_key', document.getElementById('bzAiKeyInp').value.trim()); showToast('API kalit saqlandi');"
        style="padding:8px 14px;border-radius:8px;border:none;background:var(--blue);color:#fff;cursor:pointer;font-weight:600;font-family:inherit">Saqlash</button>
    `;
    return;
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 300,
        messages: [{
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: "image/jpeg", data: base64 }
            },
            {
              type: "text",
              text: "Bu rasmda nima ko'rinyapti? Agar bu oziq-ovqat yoki bozor mahsuloti bo'lsa, O'zbekistondagi taxminiy narxini so'mda ayt. JSON formatida javob ber: {tovar: nom, narx: 50000, izoh: izoh}. Agar mahsulot ko'rinmasa: {tovar: null, narx: null, izoh: izoh}."
            }
          ]
        }]
      })
    });

    const data = await res.json();
    const text = data.content?.[0]?.text || "";

    let parsed = null;
    try {
      const jsonMatch = text.match(/\{[^}]+\}/);
      if (jsonMatch) parsed = JSON.parse(jsonMatch[0]);
    } catch(e) {}

    if (parsed && parsed.tovar) {
      const safeName = esc(parsed.tovar);
      const safeAttrName = safeName.replace(/"/g, "&quot;");
      const safePrice = parseInt(String(parsed.narx || "").replace(/\D/g, ""), 10) || 0;
      const safeIzoh = esc(parsed.izoh || "");
      resultText.innerHTML = 
        "<b>" + safeName + "</b><br>" +
        (safePrice ? "💰 Taxminiy narx: <b>" + fmt(safePrice) + " сўм</b><br>" : "") +
        "<span style='font-size:.75rem;color:var(--text2)'>" + safeIzoh + "</span>";

      // Tovar qo'shish tugmasi
      if (safePrice > 0) {
        resultBtns.innerHTML = `
          <button data-name="${safeAttrName}" data-price="${safePrice}" onclick="bzCamAddItem(this.dataset.name, +this.dataset.price, 'cash')"
            style="width:100%;padding:10px;border-radius:10px;border:none;background:var(--blue);color:#fff;font-weight:600;cursor:pointer;font-family:inherit;font-size:.85rem">
            💰 Саватга қўшиш (${fmt(safePrice)} сўм)
          </button>
        `;
      }
    } else {
      resultText.innerHTML = "<span style='color:var(--text2)'>" + esc(parsed?.izoh || "Mahsulot aniqlanmadi") + "</span>";
    }
  } catch(e) {
    resultText.innerHTML = "<span style='color:var(--red)'>❌ AI xato: " + e.message + "</span>";
  }
}

function bzCamAddItem(name, price, type) {
  const inp = document.getElementById(type === "cash" ? "cashInp" : "cardInp");
  if (inp) {
    inp.value = name + " " + price;
    if (type === "cash") {
      if (typeof addCash === "function") addCash();
      else if (typeof addCashItem === "function") addCashItem();
    } else {
      if (typeof addCard === "function") addCard();
      else if (typeof addCardItem === "function") addCardItem();
    }
  }
  bzStopCamera();
  document.getElementById("bzCameraModal")?.remove();
  showToast("✅ " + name + " qo'shildi!");
  bzHaptic("success");
}

/* ══════════════════════════════════════════
   📈 TOVAR NARX TARIXI BILAN TEZKOR SOLISHTIRISH
══════════════════════════════════════════ */
function bzFindLastItemPrice(queryName) {
  if (!queryName || queryName.trim().length < 2) return null;
  const cQ = bzCanonicalName(queryName.trim());
  if (!cQ) return null;
  const h = sortHistoryDesc([...safeGetJSON("bz_history", [])]);
  let partialMatch = null;
  for (const entry of h) {
    const items = [...(entry.cashItems || []), ...(entry.cardItems || [])];
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (!it || !it.name) continue;
      const cName = bzCanonicalName(it.name);
      if (cName === cQ) {
        return {
          name: it.name,
          unitPrice: it.unitPrice || null,
          totalPrice: it.totalPrice || 0,
          kg: it.kg || null,
          unit: it.unit ? normalizeUnit(it.unit) : "кг",
          date: entry.date || "",
          market: entry.market || "—"
        };
      }
      if (!partialMatch && cQ.length >= 3 && (cName.startsWith(cQ) || cName.includes(cQ))) {
        partialMatch = {
          name: it.name,
          unitPrice: it.unitPrice || null,
          totalPrice: it.totalPrice || 0,
          kg: it.kg || null,
          unit: it.unit ? normalizeUnit(it.unit) : "кг",
          date: entry.date || "",
          market: entry.market || "—"
        };
      }
    }
  }
  return partialMatch;
}
function bzGetLastPrice(name) {
  return bzFindLastItemPrice(name);
}
function bzUpdatePriceCompare() {
  const inp = document.getElementById("cashInp");
  const bar = document.getElementById("priceCompareBar");
  const val = inp ? inp.value.trim() : "";
  if (!val) {
    _activeOrderId = null;
    if (bar) { bar.style.display = "none"; bar.innerHTML = ""; }
    return;
  }
  if (!bar) return;

  const parsed = parse(val);
  const namePart = parsed ? parsed.name : val.replace(/\s+[\d.,*()].*$/, "").trim();
  if (!namePart || namePart.length < 2) {
    bar.style.display = "none";
    bar.innerHTML = "";
    return;
  }

  const last = bzFindLastItemPrice(namePart);
  if (!last) {
    bar.style.display = "none";
    bar.innerHTML = "";
    return;
  }

  const hasBothUnit = Boolean(parsed && parsed.unitPrice && last.unitPrice);
  const refPrice = hasBothUnit ? last.unitPrice : (last.unitPrice || last.totalPrice);
  const refSuffix = last.unitPrice ? " / " + (last.unit || "кг") : "";

  let html = `📊 Охирги: <b>${esc(last.name)}</b> — <b>${fmt(refPrice)} сўм${esc(refSuffix)}</b> (${fmtD(last.date)} · ${esc(last.market)})`;
  let cls = "neutral";

  if (parsed) {
    const curPrice = hasBothUnit
      ? parsed.unitPrice
      : (last.unitPrice && parsed.unitPrice ? parsed.unitPrice : parsed.totalPrice);
    const compareBase = last.unitPrice && parsed.unitPrice ? last.unitPrice : last.totalPrice;
    if (curPrice > 0 && compareBase > 0) {
      const diff = curPrice - compareBase;
      const pct = Math.round((Math.abs(diff) / compareBase) * 100);
      if (diff > 0) {
        cls = "up";
        html += `<br>📈 <b>+${fmt(diff)} сўм (+${pct}%)</b> қимматроқ`;
      } else if (diff < 0) {
        cls = "down";
        html += `<br>📉 <b>${fmt(diff)} сўм (-${pct}%)</b> арзонроқ`;
      } else {
        cls = "same";
        html += `<br>✅ <b>Ўша нарх</b>`;
      }
    }
  }

  bar.className = "price-compare-bar " + cls;
  bar.innerHTML = html;
  bar.style.display = "block";
}
function bzShowPriceHint() { bzUpdatePriceCompare(); }
function bzRemovePriceHint(inputEl) {
  if (!inputEl) return;
  const bar = document.getElementById("priceCompareBar");
  if (bar) bar.style.display = "none";
}
function bzAttachPriceHints() {
  const inp = document.getElementById("cashInp");
  if (inp && !inp.dataset.priceCompareBound) {
    inp.dataset.priceCompareBound = "1";
    inp.addEventListener("input", bzUpdatePriceCompare);
  }
}

/* ══════════════════════════════════════════
   📊 HAFTALIK/OYLIK HISOBOT — TG ga avtomatik
══════════════════════════════════════════ */
let _bzReportTimer = null;

function bzStartReportScheduler() {
  // Har 1 soatda tekshiramiz
  if (_bzReportTimer) clearInterval(_bzReportTimer);
  _bzReportTimer = setInterval(bzCheckReportSchedule, 60 * 60 * 1000);
  // Sahifa ochilganda ham tekshiramiz
  bzCheckReportSchedule();
}

function bzCheckReportSchedule() {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Yakshanba, 1=Dushanba
  const hour = now.getHours();
  const dateStr = today();

  const lastWeekly  = localStorage.getItem("bz_last_weekly_report");
  const lastMonthly = localStorage.getItem("bz_last_monthly_report");

  // Haftalik: Dushanba kuni soat 9:00 da
  if (dayOfWeek === 1 && hour >= 9 && lastWeekly !== dateStr) {
    localStorage.setItem("bz_last_weekly_report", dateStr);
    bzSendWeeklyReport();
  }

  // Oylik: Har oyning 1-kuni soat 10:00 da
  const monthStr = today().slice(0, 7);
  if (now.getDate() === 1 && hour >= 10 && lastMonthly !== monthStr) {
    localStorage.setItem("bz_last_monthly_report", monthStr);
    bzSendMonthlyReport();
  }
}

async function bzSendWeeklyReport() {
  const tg = getTG();
  if (!tg.token || !tg.chatId) return;

  const h = safeGetJSON("bz_history", []);
  const now = new Date();
  // O'tgan hafta
  const dAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
  const weekAgo = toLocalDateStr(dAgo);
  const thisWeek = h.filter(e => (e.date || "") >= weekAgo);

  if (!thisWeek.length) return;

  const total = thisWeek.reduce((s, e) => s + entryTotalSpent(e), 0);
  const count = thisWeek.length;

  // Bozorlar bo'yicha
  const mkts = {};
  thisWeek.forEach(e => {
    const m = e.market || "Boshqa";
    mkts[m] = (mkts[m] || 0) + entryTotalSpent(e);
  });
  const mktLines = Object.entries(mkts)
    .sort((a,b) => b[1]-a[1])
    .map(([m,s]) => '  ' + m + ': ' + fmt(s) + ' сўм').join('\n');

  // TOP tovarlar
  const items = {};
  thisWeek.forEach(e => {
    [...(e.cashItems||[]), ...(e.cardItems||[])].forEach(i => {
      if (!i.name) return;
      items[i.name] = (items[i.name] || 0) + (i.totalPrice || 0);
    });
  });
  const topItems = Object.entries(items)
    .sort((a,b) => b[1]-a[1]).slice(0, 5)
    .map(([n,s]) => '  ' + n + ': ' + fmt(s) + ' сўм').join('\n');

  const text = `📊 *HAFTALIK HISOBOT*\n\n` +
    `📅 ${weekAgo} — ${today()}\n\n` +
    `💰 Jami xarajat: *${fmt(total)} сўм*\n` +
    `🛒 Bozor soni: *${count} ta*\n\n` +
    `📍 Bozorlar:\n${mktLines}\n\n` +
    `🏆 TOP tovarlar:\n${topItems}`;

  await bzTgReply(tg.token, tg.chatId, text);
  showToast("📊 Haftalik hisobot yuborildi!");
}

async function bzSendMonthlyReport() {
  const tg = getTG();
  if (!tg.token || !tg.chatId) return;

  const h = safeGetJSON("bz_history", []);
  const now = new Date();
  // O'tgan oy
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthStr = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth()+1).padStart(2,"0")}`;
  const thisMonth = h.filter(e => (e.date || "").startsWith(lastMonthStr));

  if (!thisMonth.length) return;

  const total = thisMonth.reduce((s,e) => s + entryTotalSpent(e), 0);
  const cash  = thisMonth.reduce((s,e) => s + (e.cashTotal||0), 0);
  const card  = thisMonth.reduce((s,e) => s + (e.cardTotal||0), 0);
  const extra = thisMonth.reduce((s,e) => s + (e.extraTotal||0), 0);
  const count = thisMonth.length;
  const avg   = Math.round(total / count);

  const items = {};
  thisMonth.forEach(e => {
    [...(e.cashItems||[]), ...(e.cardItems||[])].forEach(i => {
      if (!i.name) return;
      items[i.name] = (items[i.name] || 0) + (i.totalPrice || 0);
    });
  });
  const topItems = Object.entries(items)
    .sort((a,b) => b[1]-a[1]).slice(0, 5)
    .map(([n,s]) => '  ' + n + ': ' + fmt(s) + ' сўм').join('\n');

  const monthNames = ["Yanvar","Fevral","Mart","Aprel","May","Iyun",
                      "Iyul","Avgust","Sentabr","Oktabr","Noyabr","Dekabr"];
  const mName = monthNames[lastMonth.getMonth()];

  const text = `📅 *${mName.toUpperCase()} OY HISOBOTI*

` +
    `💰 Jami: *${fmt(total)} сўм*
` +
    `💵 Нақд: ${fmt(cash)} сўм
` +
    `💳 Карта: ${fmt(card)} сўм
` +
    (extra > 0 ? `🚚 Қўшимча: ${fmt(extra)} сўм
` : ``) +
    `🛒 Bozor: ${count} ta
` +
    `📊 O'rtacha: ${fmt(avg)} сўм

` +
    `🏆 TOP 5 tovar:
${topItems}`;

  await bzTgReply(tg.token, tg.chatId, text);
  showToast("📅 Oylik hisobot yuborildi!");
}

// Qo'lda hisobot yuborish
window.bzSendManualWeeklyReport  = bzSendWeeklyReport;
window.bzSendManualMonthlyReport = bzSendMonthlyReport;

/* ══════════════════════════════════════════
   👆 SWIPE GESTURE — tarix kartasi
   Chapga: o'chirish | O'ngga: tahrirlash
══════════════════════════════════════════ */
function bzAddSwipe(el, onLeft, onRight) {
  let startX = 0, startY = 0, moved = false;
  const THRESHOLD = 60;

  el.addEventListener("touchstart", e => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    moved = false;
    el.style.transition = "none";
  }, { passive: true });

  el.addEventListener("touchmove", e => {
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    if (Math.abs(dy) > Math.abs(dx)) return; // Vertikal scroll
    moved = true;
    const clamped = Math.max(-120, Math.min(120, dx));
    el.style.transform = `translateX(${clamped}px)`;
    // Rang ko'rsatish
    if (dx < -20) el.style.background = "var(--red-bg, #fff0f0)";
    else if (dx > 20) el.style.background = "var(--green-bg, #f0fff4)";
    else el.style.background = "";
  }, { passive: true });

  el.addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - startX;
    el.style.transition = "transform .25s ease, background .25s";
    el.style.transform = "translateX(0)";
    el.style.background = "";
    if (!moved) return;
    if (dx < -THRESHOLD) { bzHaptic("medium"); onLeft && onLeft(); }
    else if (dx > THRESHOLD) { bzHaptic("light"); onRight && onRight(); }
  }, { passive: true });
}

/* ══════════════════════════════════════════
   📳 HAPTIC FEEDBACK
══════════════════════════════════════════ */

function bzAttachSwipes() {
  document.querySelectorAll(".hist-entry[data-idx]").forEach(el => {
    if (el.dataset.swipeBound === "1") return;
    el.dataset.swipeBound = "1";
    const idx = +el.getAttribute("data-idx");
    bzAddSwipe(
      el,
      // Chapga — o'chirish
      () => {
        if (!confirm("Bu yozuvni o'chirasizmi?")) return;
        const h = safeGetJSON("bz_history", []);
        const entry = h[idx]; // Firebase uchun oldin olamiz
        h.splice(idx, 1);
        localStorage.setItem("bz_history", JSON.stringify(h));
        // Firebase dan ham o'chirish
        if (entry && entry.fbKey && typeof bzRef === "function") {
          const ref = bzRef("history/" + entry.fbKey);
          if (ref) ref.remove();
        }
        renderHistory();
        updateStats();
        if (typeof updateDashboard === "function") updateDashboard();
        showToast("🗑️ O'chirildi");
      },
      // O'ngga — tahrirlash
      () => {
        if (typeof editHistEntry === "function") editHistEntry(idx);
      }
    );
  });
}

function bzHaptic(type) {
  if (!navigator.vibrate) return;
  const patterns = {
    light:   [10],
    medium:  [20],
    heavy:   [30],
    success: [10, 50, 10],
    error:   [50, 30, 50],
    warning: [20, 30, 20]
  };
  navigator.vibrate(patterns[type] || patterns.light);
}

function toggleDark() {
  const d = document.body.classList.toggle("dark");
  localStorage.setItem("bz_dark", d ? "1" : "0");
  document.getElementById("dark-btn").textContent = d ? "☀️" : "🌙";
  document.getElementById("tc").content = d ? "#0f1117" : "#007aff";
  if (barInst || pieInst) updateCharts();
  // Haptic feedback
  bzHaptic("light");
}
function initDark() {
  // Foydalanuvchi qo'lda o'zgartirganmi?
  const manual = localStorage.getItem("bz_dark");
  if (manual !== null) {
    // Qo'lda o'rnatilgan
    if (manual === "1") {
      document.body.classList.add("dark");
      document.getElementById("dark-btn").textContent = "☀️";
      document.getElementById("tc").content = "#0f1117";
    }
  } else {
    // Vaqtga qarab avtomatik: 20:00 - 07:00 dark
    const hour = new Date().getHours();
    const autoDark = hour >= 20 || hour < 7;
    if (autoDark) {
      document.body.classList.add("dark");
      document.getElementById("dark-btn").textContent = "☀️";
      document.getElementById("tc").content = "#0f1117";
    }
  }
  // Har 1 daqiqada tekshirish (qo'lda o'rnatilmagan bo'lsa)
  setInterval(() => {
    if (localStorage.getItem("bz_dark") !== null) return;
    const hour = new Date().getHours();
    const autoDark = hour >= 20 || hour < 7;
    const isDark = document.body.classList.contains("dark");
    if (autoDark && !isDark) {
      document.body.classList.add("dark");
      document.getElementById("dark-btn").textContent = "☀️";
      document.getElementById("tc").content = "#0f1117";
      if (barInst || pieInst) updateCharts();
    } else if (!autoDark && isDark) {
      document.body.classList.remove("dark");
      document.getElementById("dark-btn").textContent = "🌙";
      document.getElementById("tc").content = "#007aff";
      if (barInst || pieInst) updateCharts();
    }
  }, 60000);
}

/* ── TABS ── */
const TABS = ["main", "debt", "history", "chart"];

function goTab(name) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
  document.getElementById("tab-" + name).classList.add("active");
  document.getElementById("ni-" + name).classList.add("active");
  if (name === "main")    { updateStats(); updateDashboard(); renderOrders(); renderExtraExpenses(); }
  if (name === "debt")    { renderAllDebts(); renderSupplierQuickChips(); }
  if (name === "history") renderHistory();
  if (name === "chart")   { updateCharts(); renderMonthCompare(); renderPriceHistory(); renderTopExpenses(); }
}

function currentTabIndex() {
  const active = document.querySelector(".tab.active");
  if (!active) return 0;
  const name = active.id.replace("tab-", "");
  return TABS.indexOf(name);
}

function initSwipe() {
  const el = document.querySelector(".main-scroll");
  if (!el) return;
  let startX = 0, startY = 0, moved = false, ignore = false;

  el.addEventListener("touchstart", e => {
    ignore = Boolean(
      document.querySelector(".modal-bg.open") ||
      (e.target && e.target.closest && e.target.closest(".hist-entry, .quick-chips-scroll, .ai-chips-scroll, .extra-chips, .debt-date-chips, input, textarea, select"))
    );
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    moved  = false;
  }, { passive: true });

  el.addEventListener("touchmove", e => {
    if (ignore) return;
    moved = true;
  }, { passive: true });

  el.addEventListener("touchend", e => {
    if (ignore || !moved) return;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;

    // Горизонтал свайп бўлиши учун: dx кўпроқ, минимум 60px
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.7) return;

    const idx = currentTabIndex();
    if (dx < 0 && idx < TABS.length - 1) goTab(TABS[idx + 1]); // чапга → кейинги
    if (dx > 0 && idx > 0)               goTab(TABS[idx - 1]); // ўнгга → олдинги
  }, { passive: true });
}

/* ── PARSE ── */
function parse(input) {
  if (!input || typeof input !== "string") return null;
  const s = input.trim();
  const uRgx = new RegExp(`^(.+?)\\s+([\\d.,]+)\\s*(${UNIT_PATTERN})\\s+\\((\\d[\\d ]*)\\)\\s+(\\d[\\d ]*)$`, "i");
  // 1. Format: Nomi 10кг (15000) 150000 yoki Un 5қоп (180000) 900000
  const m1 = s.match(uRgx);
  if (m1) {
    const kg = m1[2].replace(',', '.');
    const unit = normalizeUnit(m1[3]);
    const unitPrice = +m1[4].replace(/\s/g, '');
    const totalPrice = +m1[5].replace(/\s/g, '');
    if (totalPrice <= 0 || isNaN(totalPrice)) return null;
    return { name: m1[1].trim(), kg, unit, unitPrice, totalPrice };
  }

  // 2. Format: Nomi 5қоп * 180000 yoki 1.5*15000 yoki 10л * 18 000
  const mulRgx = new RegExp(`^(.+?)\\s+([\\d.,]+)\\s*(${UNIT_PATTERN})?\\s*\\*\\s*(\\d[\\d ]*)$`, "i");
  const mMul = s.match(mulRgx);
  if (mMul) {
    const kg = mMul[2].replace(',', '.');
    const unit = mMul[3] ? normalizeUnit(mMul[3]) : "кг";
    const unitPrice = +mMul[4].replace(/\s/g, '');
    const totalPrice = Math.round(+kg * unitPrice);
    if (totalPrice <= 0 || isNaN(totalPrice)) return null;
    return { name: mMul[1].trim(), kg, unit, unitPrice, totalPrice };
  }

  // 3. Format: Nomi 5кг 200000, Un 5қоп 900000, Yog' 10л 180000
  const qtyRgx = new RegExp(`^(.+?)\\s+([\\d.,]+)\\s*(${UNIT_PATTERN})\\s+(\\d[\\d ]*)$`, "i");
  const mKgOnly = s.match(qtyRgx);
  if (mKgOnly) {
    const kg = mKgOnly[2].replace(',', '.');
    const unit = normalizeUnit(mKgOnly[3]);
    const totalPrice = +mKgOnly[4].replace(/\s/g, '');
    if (totalPrice <= 0 || isNaN(totalPrice)) return null;
    const numKg = +kg;
    const unitPrice = numKg > 0 ? Math.round(totalPrice / numKg) : null;
    return { name: mKgOnly[1].trim(), kg, unit, unitPrice, totalPrice };
  }

  // 4. Format: Nomi 150000 yoki Nomi 150 000
  const m2 = s.match(/^(.+?)\s+(\d[\d ]*)$/);
  if (m2) {
    const totalPrice = +m2[2].replace(/\s/g, '');
    if (totalPrice <= 0 || isNaN(totalPrice)) return null;
    return { name: m2[1].trim(), kg: null, unit: null, unitPrice: null, totalPrice };
  }

  return null;
}

function formatItemForInput(it) {
  if (!it) return "";
  const qty = formatQty(it);
  if (qty && it.unitPrice) {
    return `${it.name} ${qty} (${it.unitPrice}) ${it.totalPrice}`;
  } else if (qty) {
    return `${it.name} ${qty} ${it.totalPrice}`;
  } else {
    return `${it.name} ${it.totalPrice}`;
  }
}

/* ── QUICK CHIPS ── */
function quickFillChip(productName) {
  if (!productName) return;
  bzHaptic("light");
  const activeTab = document.querySelector(".tab.active");
  const isDebt = activeTab && activeTab.id === "tab-debt";
  const targetId = isDebt ? "debtInp" : "cashInp";
  const inp = document.getElementById(targetId) || document.getElementById("cashInp");
  if (!inp) return;
  const cur = inp.value.trim();
  if (!cur) {
    inp.value = productName + " ";
  } else if (/^[\d.,\s*+\-/()kgкг]+$/i.test(cur)) {
    inp.value = productName + " " + cur;
  } else {
    const matchNum = cur.match(/^.+?\s+([\d.,\s*()kgкг+\-/]+)$/i);
    if (matchNum && matchNum[1]) {
      inp.value = productName + " " + matchNum[1].trim();
    } else {
      inp.value = productName + " ";
    }
  }
  inp.focus();
  const len = inp.value.length;
  try { inp.setSelectionRange(len, len); } catch (e) {}
  try { inp.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
  showToast("✏️ " + productName + " учун нарх ёки миқдорни киритинг");
}

/* ── CASH (НАҚД ТОВАР) ── */
function addCash() {
  const inp = document.getElementById("cashInp");
  const t = inp.value.trim(); if (!t) return;
  const p = parse(t);
  if (!p) { showToast("⚠️ Формат: Мош 10кг (15000) 150000 ёки Кийим 80000"); return; }
  
  p.seq = itemSeq++;
  p.market = getMarket();
  p.date = getPurchaseDate();
  cashItems.push(p);

  // Агар Заказ рўйхатидан олинган бўлса, автоматик бажарилди деб белгилаймиз
  if (_activeOrderId !== null) {
    const orders = getOrders();
    const ord = orders.find(o => String(o.id) === String(_activeOrderId));
    if (ord) {
      ord.done = true;
      ord.boughtPrice = p.totalPrice;
      saveOrders(orders);
      renderOrders();
    }
    _activeOrderId = null;
  }

  inp.value = "";
  const cmpBar = document.getElementById("priceCompareBar");
  if (cmpBar) { cmpBar.style.display = "none"; cmpBar.innerHTML = ""; }
  inp.focus();
  renderCash();
  updateStats();
}
function delCash(i) {
  cashItems.splice(i, 1);
  renderCash();
  updateStats();
}
function editCash(i) {
  const it = cashItems[i];
  if (!it) return;
  document.getElementById("cashInp").value = formatItemForInput(it);
  delCash(i);
  document.getElementById("cashInp").focus();
}
function renderCash() {
  const list = document.getElementById("cashList");
  const cnt  = cashItems.length;
  document.getElementById("cash-count").textContent = cnt;
  if (!cnt) { list.innerHTML = `<div class="empty-state"><span class="empty-icon">📦</span>Ҳали нақд товар йўқ</div>`; document.getElementById("cashSub").style.display="none"; return; }
  list.innerHTML = cashItems.map((it,i) => `
    <div class="item-row" id="item-row-${i}">
      <div class="item-body">
        <div class="item-name">${esc(it.name)}${it.kg?` <span style="font-weight:400;color:var(--text2);font-size:.78rem">${esc(formatQty(it))}</span>`:""}</div>
        ${it.unitPrice?`<div class="item-sub">1${esc(itemUnit(it))} = ${fmt(it.unitPrice)} сўм</div>`:""}
      </div>
      <span class="item-price">${fmt(it.totalPrice)}</span>
      <div class="row-btns">
        <button class="row-btn edit" onclick="editCash(${i})">✏️</button>
        <button class="row-btn" onclick="delCash(${i})">✕</button>
      </div>
    </div>`).join("");
  // Охирги қўшилган элементга анимация
  const lastEl = document.getElementById(`item-row-${cnt - 1}`);
  animateItemAdd(lastEl);
  const total = cashItems.reduce((s,it)=>s+it.totalPrice,0);
  document.getElementById("cashSub").style.display = "block";
  document.getElementById("cashSubVal").textContent = fmt(total);
}

/* ── CARD ITEMS (КАРТА ТОВАР) ── */
function addCard() {
  const inp = document.getElementById("cardInp");
  if (!inp) return;
  const t = inp.value.trim(); if (!t) return;
  const p = parse(t);
  if (!p) { showToast("⚠️ Формат: Гўшт 200000 ёки Гўшт 5кг (40000) 200000"); return; }
  
  p.seq = itemSeq++;
  p.market = getMarket();
  cardItems.push(p);
  inp.value = "";
  inp.focus();
  renderCard();
  updateStats();
}
function delCard(i) {
  cardItems.splice(i, 1);
  renderCard();
  updateStats();
}
function editCard(i) {
  const it = cardItems[i];
  if (!it) return;
  const inp = document.getElementById("cardInp");
  if (inp) {
    inp.value = formatItemForInput(it);
    delCard(i);
    inp.focus();
  }
}
function renderCard() {
  const list = document.getElementById("cardList");
  if (!list) return;
  const cnt  = cardItems.length;
  const countEl = document.getElementById("card-count");
  if (countEl) countEl.textContent = cnt;
  if (!cnt) {
    list.innerHTML = `<div class="empty-state"><span class="empty-icon">💳</span>Ҳали карта товар йўқ</div>`;
    const sub = document.getElementById("cardSub");
    if (sub) sub.style.display="none";
    return;
  }
  list.innerHTML = cardItems.map((it,i) => `
    <div class="item-row" id="card-row-${i}" style="border-left:3px solid var(--purple);padding-left:10px">
      <div class="item-body">
        <div class="item-name">${esc(it.name)}${it.kg?` <span style="font-weight:400;color:var(--text2);font-size:.78rem">${esc(formatQty(it))}</span>`:""}</div>
        ${it.unitPrice?`<div class="item-sub">1${esc(itemUnit(it))} = ${fmt(it.unitPrice)} сўм</div>`:""}
      </div>
      <span class="item-price" style="color:var(--purple)">${fmt(it.totalPrice)}</span>
      <div class="row-btns">
        <button class="row-btn edit" onclick="editCard(${i})">✏️</button>
        <button class="row-btn" onclick="delCard(${i})">✕</button>
      </div>
    </div>`).join("");
  const lastEl = document.getElementById(`card-row-${cnt - 1}`);
  animateItemAdd(lastEl);
  const total = cardItems.reduce((s,it)=>s+it.totalPrice,0);
  const sub = document.getElementById("cardSub");
  const subVal = document.getElementById("cardSubVal");
  if (sub) sub.style.display = "block";
  if (subVal) subVal.textContent = fmt(total);
}
function addDebt() {
  bzHaptic("medium");
  const inp  = document.getElementById("debtInp");
  const t    = inp.value.trim(); 
  if (!t) { 
    showToast("⚠️ Товар номини киритинг"); 
    return; 
  }
  const extracted = bzExtractDebtWhoFromText(t, true);
  const parseTarget = extracted ? extracted.cleanText : t;
  const p    = parse(parseTarget);
  if (!p) { 
    showToast("⚠️ Формат: Гўшт 150000 ёки Алидан мош 10кг 150000"); 
    return; 
  }
  const rawDebtDate = document.getElementById("debtDate")?.value || "";
  const date = isValidDateStr(rawDebtDate) ? rawDebtDate : today();
  const whoEl = document.getElementById("debtWho");
  const whoInput = whoEl ? whoEl.value.trim() : "";
  const market = getMarket();

  let who = "";
  if (_debtWhoManual && whoInput) {
    who = whoInput;
  } else if (extracted && extracted.who) {
    who = extracted.who;
  } else if (whoInput) {
    who = whoInput;
  } else {
    const pred = bzPredictDebtWhoByItem(p.name, market);
    who = pred ? pred.who : "";
  }
  
  const newDebt = {
    ...p, 
    date, 
    who, 
    market: market,
    savedAt: today(),
    id: bzNextId()
  };
  
  loadAllDebts();
  allDebtsArray.push(newDebt);
  saveAllDebtsToStorage();
  if (who) bzLearnDebtWho(p.name, who, market);
  
  inp.value = "";
  if (whoEl) {
    whoEl.value = "";
    whoEl.classList.remove("auto-filled");
  }
  _debtWhoManual = false;
  _debtWhoAutoFilled = false;
  bzHideDebtWhoHint();
  document.getElementById("debtDate").value = today();
  inp.focus();
  
  renderAllDebts();
  renderSupplierQuickChips();
  updateStats();
  
  const activeFilterDate = getDebtFilterDate();
  const dateSuffix = (activeFilterDate && activeFilterDate !== date) ? " · " + fmtD(date) : "";
  showToast("✅ Қарз сақланди: " + p.name + (who ? " (" + who + ")" : "") + " - " + fmt(p.totalPrice) + " сўм" + dateSuffix);
}

/* ── ALL DEBTS (БАРЧА ҚАРЗЛАР) ── */
var allDebtsArray = [];
window.allDebtsArray = allDebtsArray;
let _debtReportMode = "summary";

function getDebtFilterDate() {
  const el = document.getElementById("debtFilterDate");
  const val = el ? el.value.trim() : "";
  return isValidDateStr(val) ? val : "";
}

function setDebtFilterDate(dateStr) {
  const el = document.getElementById("debtFilterDate");
  if (el) el.value = isValidDateStr(dateStr) ? dateStr : "";
  renderAllDebts();
}

function onDebtFilterDateChange() {
  const el = document.getElementById("debtFilterDate");
  if (el) {
    const val = el.value.trim();
    if (val && !isValidDateStr(val)) {
      showToast("⚠️ Сана формати нотўғри");
      el.value = "";
    }
  }
  renderAllDebts();
}

function setDebtFilterToday() {
  setDebtFilterDate(today());
}

function clearDebtFilterDate() {
  setDebtFilterDate("");
}

function renderDebtDateChips(selectedDate) {
  const chipsEl = document.getElementById("debtDateChips");
  if (!chipsEl) return;
  if (!allDebtsArray.length && !selectedDate) {
    chipsEl.innerHTML = "";
    return;
  }
  const counts = {};
  allDebtsArray.forEach(d => {
    if (d && isValidDateStr(d.date)) {
      counts[d.date] = (counts[d.date] || 0) + 1;
    }
  });
  let dates = Object.keys(counts).sort((a, b) => b.localeCompare(a)).slice(0, 10);
  if (selectedDate && !dates.includes(selectedDate)) {
    dates.push(selectedDate);
  }
  const allBtn = `<button type="button" class="debt-date-chip${!selectedDate ? " active" : ""}" onclick="clearDebtFilterDate()">Барчаси (${allDebtsArray.length})</button>`;
  const dateBtns = dates.map(dt => {
    const safeDt = esc(dt).replace(/"/g, "&quot;");
    const active = selectedDate === dt ? " active" : "";
    return `<button type="button" class="debt-date-chip${active}" data-date="${safeDt}" onclick="setDebtFilterDate(this.dataset.date)">📅 ${fmtD(dt)} (${counts[dt] || 0})</button>`;
  }).join("");
  chipsEl.innerHTML = allBtn + dateBtns;
}

function updateDebtFilterUI(selectedDate, filteredCount, allTotal) {
  const titleEl = document.getElementById("debtListTitle");
  if (titleEl) {
    titleEl.textContent = selectedDate
      ? "📋 Қарзлар · " + fmtD(selectedDate)
      : "📋 Барча қарзлар";
  }
  const allBtn = document.getElementById("debtFilterAllBtn");
  if (allBtn) allBtn.style.display = selectedDate ? "" : "none";
  const todayBtn = document.getElementById("debtFilterTodayBtn");
  if (todayBtn) todayBtn.style.display = (selectedDate === today()) ? "none" : "";
  const prefixEl = document.getElementById("debtSummaryPrefix");
  if (prefixEl) {
    prefixEl.textContent = selectedDate ? "📅 " + fmtD(selectedDate) + ":" : "Жами:";
  }
  const noteEl = document.getElementById("debtFilterTotalNote");
  if (noteEl) {
    if (selectedDate) {
      noteEl.textContent = "Умумий фаол қарз: " + fmt(allTotal) + " сўм (" + allDebtsArray.length + " та)";
      noteEl.style.display = "block";
    } else {
      noteEl.style.display = "none";
    }
  }
  const sendBtn = document.getElementById("sendDebtTgBtn");
  if (sendBtn) {
    sendBtn.textContent = selectedDate
      ? "✈️ " + fmtD(selectedDate) + " қарзларини TG га юбориш"
      : "✈️ Қарзларни Телеграмга юбориш";
  }
}

function loadAllDebts() {
  allDebtsArray = safeGetJSON("bz_debts", []);
  window.allDebtsArray = allDebtsArray;
}

function saveAllDebtsToStorage() {
  localStorage.setItem("bz_debts", JSON.stringify(allDebtsArray));
  window.allDebtsArray = allDebtsArray;
}

function renderAllDebts() {
  loadAllDebts();
  const list = document.getElementById("allDebtList");
  const selectedDate = getDebtFilterDate();
  const allTotal = allDebtsArray.reduce((s, d) => s + (d.totalPrice || 0), 0);
  const indexed = allDebtsArray.map((d, originalIdx) => ({ d, originalIdx }));
  const filtered = selectedDate
    ? indexed.filter(x => x.d && x.d.date === selectedDate)
    : indexed;
  const shownTotal = filtered.reduce((s, x) => s + (x.d.totalPrice || 0), 0);

  document.getElementById("allDebtTotal").textContent = fmt(shownTotal);
  document.getElementById("allDebtCnt").textContent   = filtered.length;
  updateDebtFilterUI(selectedDate, filtered.length, allTotal);
  renderDebtDateChips(selectedDate);

  const selAct = document.getElementById("allDebtSelectActions");
  if (!filtered.length) {
    const emptyMsg = selectedDate
      ? fmtD(selectedDate) + " санасида қарз топилмади"
      : "Ҳали қарз йўқ";
    list.innerHTML = `<div class="empty-state"><span class="empty-icon">📋</span>${esc(emptyMsg)}</div>`;
    if (selAct) selAct.style.display = "none";
    updateAllDebtSelectAll();
    return;
  }

  list.innerHTML = [...filtered].reverse().map(({ d, originalIdx }) => {
    const origAmt = d.originalAmount || (d.totalPrice + (d.paidAmount || 0));
    const paidBadge = d.paidAmount > 0
      ? `<div class="debt-progress">Тўланди: ${fmt(d.paidAmount)} / ${fmt(origAmt)} сўм</div>`
      : "";
    return `
    <div class="debt-hist-item">
      <input type="checkbox" class="all-debt-checkbox" data-idx="${originalIdx}" onchange="updateAllDebtSelectAll()">
      <div style="flex:1">
        <div class="dhi-top">
          <span class="dhi-name">${esc(d.name)}${d.kg?` ${esc(formatQty(d))}`:""}</span>
          <span class="dhi-amt">${fmt(d.totalPrice)} сўм</span>
        </div>
        <div class="dhi-meta">📅 ${fmtD(d.date)}${d.who?" · 👤 "+esc(d.who):""} · 📍 ${esc(d.market||"—")}</div>
        ${paidBadge}
      </div>
      <div class="row-btns">
        <button class="row-btn debt-pay-btn" onclick="openDebtPayModal(${originalIdx})" title="Тўлаш">💵 Тўлаш</button>
        <button class="row-btn edit" onclick="editAllDebt(${originalIdx})">✏️</button>
        <button class="row-btn" onclick="deleteAllDebt(${originalIdx})">✕</button>
      </div>
    </div>`;
  }).join("");

  if (selAct) selAct.style.display = "flex";
  updateAllDebtSelectAll();
}

function deleteAllDebt(idx) {
  if (!confirm("Қарзни ўчиришни хохлайсизми?")) return false;
  loadAllDebts();
  const debt = allDebtsArray[idx];
  allDebtsArray.splice(idx, 1);
  saveAllDebtsToStorage();
  renderAllDebts();
  renderSupplierQuickChips();
  updateStats();
  showToast("✅ Қарз ўчирилди");
  return debt || true;
}

function editAllDebt(idx) {
  loadAllDebts();
  const it = allDebtsArray[idx];
  if (!it) return;
  document.getElementById("debtInp").value = formatItemForInput(it);
  document.getElementById("debtDate").value = it.date || today();
  const whoEl = document.getElementById("debtWho");
  if (whoEl) {
    whoEl.value = it.who || "";
    whoEl.classList.remove("auto-filled");
  }
  _debtWhoManual = Boolean(it.who);
  _debtWhoAutoFilled = false;
  bzHideDebtWhoHint();
  // Silently remove from list and Firebase for editing without confusing delete prompt
  allDebtsArray.splice(idx, 1);
  saveAllDebtsToStorage();
  if (it && it.fbKey && typeof bzDeleteDebt === "function") {
    bzDeleteDebt(it);
  }
  renderAllDebts();
  updateStats();
  document.getElementById("debtInp").focus();
  showToast("✏️ Қарзни таҳрирлаб, 'Қўшиш' тугмасини босинг");
}

function getAllSelectedDebtIndexes() {
  const checkboxes = document.querySelectorAll("#allDebtList .all-debt-checkbox");
  const selected = [];
  checkboxes.forEach(cb => {
    if (cb.checked) {
      selected.push(parseInt(cb.dataset.idx));
    }
  });
  return selected;
}

function deleteSelectedAllDebts() {
  const selected = getAllSelectedDebtIndexes();
  if (selected.length === 0) {
    showToast("⚠️ Ҳеч қандай қарз танланмаган");
    return false;
  }
  if (!confirm(`${selected.length} та қарзни ўчиришни хохлайсизми?`)) return false;
  
  loadAllDebts();
  selected.sort((a,b) => b - a);
  const deletedDebts = selected.map(idx => allDebtsArray[idx]);
  selected.forEach(idx => {
    allDebtsArray.splice(idx, 1);
  });
  saveAllDebtsToStorage();
  renderAllDebts();
  renderSupplierQuickChips();
  updateStats();
  showToast(`✅ ${selected.length} та қарз ўчирилди`);
  return deletedDebts;
}

function selectAllAllDebts() {
  const checkboxes = document.querySelectorAll("#allDebtList .all-debt-checkbox");
  const allChecked = checkboxes.length > 0 && Array.from(checkboxes).every(cb => cb.checked);
  checkboxes.forEach(cb => {
    cb.checked = !allChecked;
  });
  updateAllDebtSelectAll();
}

function updateAllDebtSelectAll() {
  const checkboxes = document.querySelectorAll("#allDebtList .all-debt-checkbox");
  const selectAllBtn = document.getElementById("allDebtSelectAllBtn");
  const deleteBtn = document.querySelector(".delete-selected-btn");
  const bar = document.getElementById("selectedDebtBar");
  const countEl = document.getElementById("selDebtCount");
  const sumEl = document.getElementById("selDebtSum");

  const selectedIdxs = getAllSelectedDebtIndexes();
  let selTotal = 0;
  selectedIdxs.forEach(idx => {
    const d = allDebtsArray[idx];
    if (d && d.totalPrice) selTotal += d.totalPrice;
  });

  if (bar && countEl && sumEl) {
    if (selectedIdxs.length > 0) {
      bar.style.display = "flex";
      countEl.textContent = selectedIdxs.length;
      sumEl.textContent = fmt(selTotal) + " сўм";
    } else {
      bar.style.display = "none";
    }
  }

  if (deleteBtn) {
    if (selectedIdxs.length > 0) {
      deleteBtn.textContent = `🗑 Танланганларни ўчириш (${selectedIdxs.length} та · ${fmt(selTotal)} сўм)`;
    } else {
      deleteBtn.textContent = "🗑 Танланганларни ўчириш";
    }
  }

  if (!selectAllBtn) return;
  const allChecked = checkboxes.length > 0 && Array.from(checkboxes).every(cb => cb.checked);
  const someChecked = Array.from(checkboxes).some(cb => cb.checked);
  if (checkboxes.length === 0) {
    selectAllBtn.textContent = "☐ Ҳаммасини танлаш";
  } else if (allChecked) {
    selectAllBtn.textContent = "✓ Ҳаммасини бекор қилиш";
  } else if (someChecked) {
    selectAllBtn.textContent = `☑ Танланди (${selectedIdxs.length})`;
  } else {
    selectAllBtn.textContent = "☐ Ҳаммасини танлаш";
  }
}

function buildDebtSummaryReport(targetDate) {
  const t = isValidDateStr(targetDate) ? targetDate : today();
  const hist = safeGetJSON("bz_history", []);
  const spendToday = hist.filter(e => e.date === t)
    .reduce((s,e) => s + entryTotalSpent(e), 0);

  const remain = getCashBalance();

  const debts = safeGetJSON("bz_debts", []);
  const debtToday = debts.filter(d => d.date === t).reduce((s,d) => s + (d.totalPrice||0), 0);
  const debtOld   = debts.filter(d => d.date !== t).reduce((s,d) => s + (d.totalPrice||0), 0);

  const dateStr = fmtD(t);

  let r = `${dateStr}.\n`;
  r += ` Расход - ${fmt(spendToday)}\n`;
  r += ` Колди - ${fmt(remain)} \n\n`;
  r += ` Карз - ${fmt(debtToday)} \n`;
  r += `Эски карз - ${fmt(debtOld)} \n\n`;
  r += `Общий карз - ${fmt(debtToday + debtOld)}`;
  return r;
}

function buildDateDebtsReport(targetDate, allowEmpty = false) {
  const d = isValidDateStr(targetDate) ? targetDate : today();
  const allDebts = safeGetJSON("bz_debts", []);
  const dayDebts = allDebts.filter(x => x && x.date === d);
  const allTotal = allDebts.reduce((s, x) => s + (x.totalPrice || 0), 0);

  if (!dayDebts.length) {
    if (!allowEmpty) return null;
    let emptyTxt = `📋 ҚАРЗЛАР ҲИСОБОТИ · ${fmtD(d)}\n`;
    emptyTxt += `${"─".repeat(26)}\n`;
    emptyTxt += `Бу санада фаол қарз топилмади.\n`;
    emptyTxt += `${"─".repeat(26)}\n`;
    emptyTxt += `💰 Умумий фаол қарз: ${fmt(allTotal)} сўм`;
    return emptyTxt;
  }

  const groupOrder = [];
  const groups = {};
  dayDebts.forEach(it => {
    const rawWho = (it.who || "").trim();
    const key = rawWho ? bzCanonicalName(rawWho) : "__unknown__";
    if (!groups[key]) {
      groups[key] = { name: rawWho || "Номаълум", items: [] };
      groupOrder.push(key);
    }
    groups[key].items.push(it);
  });

  let r = `📋 ҚАРЗЛАР ҲИСОБОТИ · ${fmtD(d)}\n`;
  r += `${"─".repeat(26)}\n`;
  groupOrder.forEach(key => {
    const g = groups[key];
    r += `👤 ${g.name}:\n`;
    let groupSum = 0;
    g.items.forEach(it => {
      const amt = it.totalPrice || 0;
      groupSum += amt;
      r += `• ${it.name}`;
      if (it.kg) r += ` ${formatQty(it)}`;
      if (it.unitPrice) r += ` (${fmt(it.unitPrice)})`;
      r += ` — ${fmt(amt)} сўм`;
      if (it.market) r += ` · ${it.market}`;
      if (it.paidAmount > 0) r += ` (тўланди: ${fmt(it.paidAmount)})`;
      r += `\n`;
    });
    if (g.items.length > 1) {
      r += `  └ Жами: ${fmt(groupSum)} сўм\n`;
    }
    r += `\n`;
  });

  const dayTotal = dayDebts.reduce((s, x) => s + (x.totalPrice || 0), 0);
  const otherTotal = allTotal - dayTotal;
  r += `${"─".repeat(26)}\n`;
  r += `📌 ${fmtD(d)} жами қарз: ${fmt(dayTotal)} сўм (${dayDebts.length} та)`;
  if (otherTotal > 0) {
    r += `\n📋 Бошқа саналардаги қарз: ${fmt(otherTotal)} сўм`;
    r += `\n💰 Умумий фаол қарз: ${fmt(allTotal)} сўм`;
  }
  return r;
}

async function sendDateDebtsToTG(targetDate) {
  const d = isValidDateStr(targetDate) ? targetDate : today();
  const cfg = getTG();
  if (!cfg.token || !cfg.chatId) { showToast("⚠️ TG уланмаган"); return false; }
  const r = buildDateDebtsReport(d, false);
  if (!r) { showToast("⚠️ " + fmtD(d) + " санасида қарз топилмади"); return false; }
  return await sendTGText(r, "✈️ " + fmtD(d) + " қарзлари Телеграмга юборилди!");
}

async function sendDebtSummary() {
  const cfg = getTG();
  if (!cfg.token || !cfg.chatId) { showToast("⚠️ TG уланмаган"); return false; }
  const selectedDate = getDebtFilterDate();
  const targetDate = selectedDate || today();
  const r = buildDebtSummaryReport(targetDate);
  const toastMsg = selectedDate
    ? "✈️ " + fmtD(selectedDate) + " қарз ҳисоботи Телеграмга юборилди!"
    : "✈️ Қарзлар ҳисоботи Телеграмга юборилди!";
  return await sendTGText(r, toastMsg);
}

function openDebtReportModal(dateStr) {
  const dateEl = document.getElementById("debtReportDate");
  if (dateEl) dateEl.value = isValidDateStr(dateStr) ? dateStr : (getDebtFilterDate() || today());
  _debtReportMode = "summary";
  setDebtReportMode("summary");
  const m = document.getElementById("debtReportModal");
  if (m) m.classList.add("open");
}

function closeDebtReportModal(e) {
  if (!e || e.target === document.getElementById("debtReportModal")) {
    const m = document.getElementById("debtReportModal");
    if (m) m.classList.remove("open");
  }
}

function onDebtReportDateChange() {
  const dateEl = document.getElementById("debtReportDate");
  if (dateEl && !isValidDateStr(dateEl.value)) {
    dateEl.value = today();
  }
  renderDebtReportModal();
}

function setDebtReportDateToday() {
  const dateEl = document.getElementById("debtReportDate");
  if (dateEl) dateEl.value = today();
  renderDebtReportModal();
}

function setDebtReportMode(mode) {
  _debtReportMode = mode === "summary" ? "summary" : "date";
  const bDate = document.getElementById("drModeDate");
  const bSum = document.getElementById("drModeSummary");
  if (bDate) bDate.classList.toggle("active", _debtReportMode === "date");
  if (bSum) bSum.classList.toggle("active", _debtReportMode === "summary");
  renderDebtReportModal();
}

function renderDebtReportModal() {
  const dateEl = document.getElementById("debtReportDate");
  const d = dateEl && isValidDateStr(dateEl.value) ? dateEl.value : today();
  const contentEl = document.getElementById("debtReportContent");
  if (contentEl) {
    contentEl.textContent = _debtReportMode === "summary"
      ? buildDebtSummaryReport(d)
      : buildDateDebtsReport(d, true);
  }
}

function copyDebtReport() {
  const el = document.getElementById("debtReportContent");
  const txt = el ? el.textContent : "";
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("📋 Қарз ҳисоботи нусха олинди")).catch(() => bzCopyFallback(txt));
  } else {
    bzCopyFallback(txt);
  }
}

async function sendDebtReportFromModal() {
  const dateEl = document.getElementById("debtReportDate");
  const d = dateEl && isValidDateStr(dateEl.value) ? dateEl.value : today();
  if (_debtReportMode === "summary") {
    const cfg = getTG();
    if (!cfg.token || !cfg.chatId) { showToast("⚠️ TG уланмаган"); return false; }
    return await sendTGText(buildDebtSummaryReport(d), "✈️ " + fmtD(d) + " сводкаси Телеграмга юборилди!");
  }
  return await sendDateDebtsToTG(d);
}

function clearAllDebts() {
  if(!confirm("БАРЧА қарзлар ўчирилсинми? Бу амални қайтариб бўлмайди!")) return false;
  allDebtsArray = [];
  saveAllDebtsToStorage();
  renderAllDebts();
  renderSupplierQuickChips();
  updateStats();
  showToast("✅ Барча қарзлар тозаланди");
  return true;
}

/* ── STATS ── */
function updateStats() {
  const cashBalance = getCashBalance();
  const cashTotal   = cashItems.reduce((s,it) => s + it.totalPrice, 0);
  const extraTotal  = extraExpenses.reduce((s,x) => s + (x.amount || 0), 0);
  const cartTotal   = cashTotal + extraTotal;
  const totalRemain = cashBalance - cartTotal;

  const incEl = document.getElementById("income");
  if (incEl) incEl.value = fmt(cashBalance) + " сўм";
  
  const scKassa = document.getElementById("sc-kassa");
  if (scKassa) scKassa.textContent = fmt(cashBalance) + " сўм";

  const scCash = document.getElementById("sc-cash");
  if (scCash) scCash.textContent = fmt(cartTotal) + " сўм";

  const debtsTotal = safeGetJSON("bz_debts", []).reduce((s,d) => s + (d.totalPrice||0), 0);
  const scDebt = document.getElementById("sc-debt");
  if (scDebt) scDebt.textContent = fmt(debtsTotal) + " сўм";

  const scRemain = document.getElementById("sc-remain");
  if (scRemain) scRemain.textContent = fmt(totalRemain) + " сўм";
  
  const chip = document.getElementById("sc-remain-chip");
  if (chip) {
    chip.className = "stat-chip " + (totalRemain < 0 ? "red" : totalRemain < cashBalance * 0.2 ? "orange" : "green");
  }
  
  // Progress bar: naqd + qo'shimcha xarajatni kassa balansiga nisbatan
  const pct = cashBalance > 0 ? Math.min(cartTotal / cashBalance * 100, 100) : 0;
  const progFill = document.getElementById("progFill");
  if (progFill) {
    progFill.style.width = pct + "%";
    progFill.style.background = pct > 80 ? "var(--red)" : pct > 50 ? "var(--orange)" : "var(--blue)";
  }
  
  const statsRow = document.getElementById("statsRow");
  const progTrack = document.getElementById("progTrack");
  if (statsRow) statsRow.style.display = "grid";
  if (progTrack) progTrack.style.display = "block";

  updateDashboard();
}

/* ── FINISH ── */
function buildDebtSectionText(market, date) {
  const debts = safeGetJSON("bz_debts", [])
    .filter(d => d.date === date && d.market === market)
    .sort((a,b) => (a.id||0) - (b.id||0));

  if (!debts.length) {
    return `\n\nКарзга товар олинмади`;
  }

  let s = `\n\nКарзга товар:\n`;
  debts.forEach(d => {
    s += `• ${d.name}`;
    if (d.kg) s += ` ${formatQty(d)}`;
    if (d.unitPrice) s += ` (${fmt(d.unitPrice)})`;
    s += ` — ${fmt(d.totalPrice)} сўм\n`;
  });
  const debtTotal = debts.reduce((sum,d) => sum + (d.totalPrice||0), 0);
  s += `Жами қарз: ${fmt(debtTotal)} сўм`;
  return s;
}

function finish() {
  bzHaptic("success");
  if (!cashItems.length && !cardItems.length && !extraExpenses.length) { 
    showToast("⚠️ Товарлар ёки харажат йўқ!"); 
    return; 
  }
  if (!selectedMarket) { 
    showToast("⚠️ Точкани танланг!"); 
    return; 
  }
  
  const dateInputEl = document.getElementById("purchaseDate");
  const rawDateVal = dateInputEl ? dateInputEl.value.trim() : "";
  if (rawDateVal && !isValidDateStr(rawDateVal)) {
    showToast("⚠️ Санани тўғри танланг!");
    return;
  }

  const currentMarket = getMarket();
  const cashBalanceStart = getCashBalance();
  const cardBalanceStart = getCardBalance();
  const now = new Date();
  const selectedDate = getPurchaseDate();
  const dateStr = fmtD(selectedDate);
  const timeStr = now.toLocaleTimeString("ru-RU", {hour: "2-digit", minute: "2-digit"});
  const note = getNote();

  // Eski (market belgisi yo'q) tovarlarni joriy bozorga va tanlangan sanaga bog'laymiz
  cashItems.forEach(it => { if (!it.market) it.market = currentMarket; it.date = selectedDate; });
  cardItems.forEach(it => { if (!it.market) it.market = currentMarket; it.date = selectedDate; });

  // Tovarlarni bozorlar bo'yicha guruhlaymiz (birinchi qo'shilgan tartibda)
  const marketOrder = [];
  const groups = {};
  [...cashItems, ...cardItems].forEach(it => {
    if (!groups[it.market]) { groups[it.market] = { cash: [], card: [] }; marketOrder.push(it.market); }
  });
  cashItems.forEach(it => groups[it.market].cash.push(it));
  cardItems.forEach(it => groups[it.market].card.push(it));
  if (marketOrder.length === 0) {
    groups[currentMarket] = { cash: [], card: [] };
    marketOrder.push(currentMarket);
  }

  const cashTotal   = cashItems.reduce((s,it) => s + it.totalPrice, 0);
  const cardTotal   = cardItems.reduce((s,it) => s + it.totalPrice, 0);
  const extraTotal  = extraExpenses.reduce((s,x) => s + (x.amount || 0), 0);
  const totalBalance = cashBalanceStart + cardBalanceStart;
  const totalSpent    = cashTotal + cardTotal + extraTotal;
  const totalRemain   = totalBalance - totalSpent;

  let r = `Расход · ${dateStr}\n`;
  r += `💰 Касса: ${fmt(totalBalance)} сўм\n`;
  r += `\n`;

  marketOrder.forEach(m => {
    const g = groups[m];
    const items = [...g.cash, ...g.card].sort((a,b) => (a.seq||0) - (b.seq||0));
    if (!items.length) return;
    const mTotal = g.cash.reduce((s,it)=>s+it.totalPrice,0) + g.card.reduce((s,it)=>s+it.totalPrice,0);
    r += `📍 ${m}\n`;
    items.forEach(it => {
      r += `• ${it.name}`;
      if (it.kg) r += ` ${formatQty(it)}`;
      if (it.unitPrice) r += ` (${fmt(it.unitPrice)})`;
      r += ` — ${fmt(it.totalPrice)} сўм\n`;
    });
    r += `Расход: ${fmt(mTotal)} сўм\n`;
    r += `\n`;
  });

  if (extraExpenses.length) {
    r += `🚚 Қўшимча харажатлар:\n`;
    extraExpenses.forEach(x => {
      r += `• ${x.label} — ${fmt(x.amount)} сўм\n`;
    });
    r += `Қўшимча жами: ${fmt(extraTotal)} сўм\n\n`;
  }

  if (note) {
    r += `📝 Изоҳ: ${note}\n`;
    r += `\n`;
  }
  r += `💰 Обший: ${fmt(totalSpent)} сўм\n`;
  r += `✅ Қолди: ${fmt(totalRemain)} сўм`;
  if (marketOrder.length === 1) {
    r += buildDebtSectionText(marketOrder[0], selectedDate);
  } else {
    marketOrder.forEach(m => {
      const debtText = buildDebtSectionText(m, selectedDate)
        .replace("Карзга товар олинмади", `${m}: карзга товар олинмади`)
        .replace("Карзга товар:", `${m} — карзга товар:`);
      r += debtText;
    });
  }

  // Har bir bozor uchun alohida tarix yozuvi (qo'shimcha xarajatlar oxirgi yozuvga biriktiriladi)
  let runningCash = cashBalanceStart;
  let runningCard = cardBalanceStart;
  const savedExtras = extraExpenses.map(x => ({ ...x, date: selectedDate }));
  marketOrder.forEach((m, mIdx) => {
    const g = groups[m];
    const mCashTotal = g.cash.reduce((s,it)=>s+it.totalPrice,0);
    const mCardTotal = g.card.reduce((s,it)=>s+it.totalPrice,0);
    const isLast = mIdx === marketOrder.length - 1;
    const mExtras = isLast ? savedExtras : [];
    const mExtraTotal = isLast ? extraTotal : 0;
    const entryCashBalance = runningCash;
    const entryCardBalance = runningCard;
    runningCash -= (mCashTotal + mExtraTotal);
    runningCard -= mCardTotal;

    saveHistory({
      market: m, cashBalance: entryCashBalance, cardBalance: entryCardBalance,
      cashTotal: mCashTotal, cardTotal: mCardTotal,
      extraExpenses: mExtras, extraTotal: mExtraTotal,
      spent: mCashTotal, balance: runningCash,
      cashItems: [...g.cash], cardItems: [...g.card],
      date: selectedDate, time: timeStr, note
    });
  });

  lastReceiptData = {
    market: marketOrder.join(", "),
    cashBalance: cashBalanceStart,
    cardBalance: cardBalanceStart,
    cashTotal,
    cardTotal,
    extraExpenses: savedExtras,
    extraTotal,
    balance: runningCash,
    cashItems: [...cashItems],
    cardItems: [...cardItems],
    date: selectedDate,
    time: timeStr,
    note
  };

  const receiptBtn = document.getElementById("receiptBtn");
  if (receiptBtn) receiptBtn.style.display = "";

  setCashBalance(runningCash);
  setCardBalance(runningCard);

  const pre = document.getElementById("report");
  if (pre) {
    pre.textContent = r;
    pre.style.display = "block";
    pre.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  
  sendTG(r);

  const histMonthEl = document.getElementById("histMonth");
  if (histMonthEl) histMonthEl.value = selectedDate.slice(0, 7);

  cashItems = [];
  cardItems = [];
  extraExpenses = [];
  _activeOrderId = null;
  renderCash();
  renderCard();
  renderExtraExpenses();
  if (dateInputEl) dateInputEl.value = today();
  updatePurchaseDateUI();
  updateStats();
  clearNote();
  
  showToast(selectedDate === today() ? "✅ Тугатилди!" : "✅ " + dateStr + " санасига сақланди!");
  launchConfetti();
  updateDashboard();
}

/* ── TELEGRAM ── */
function sendTG(text) {
  const cfg = getTG();
  if (!cfg.token || !cfg.chatId) return;
  fetch(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
    method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ chat_id: cfg.chatId, text })
  }).then(r=>r.json()).then(d=>{ if(d.ok) showToast("✈️ Телеграмга юборилди!"); else showToast("⚠️ TG: "+d.description); })
    .catch(()=>showToast("⚠️ Телеграм хатолик"));
}
function openTgModal() {
  const c = getTG();
  document.getElementById("tgToken").value  = c.token;
  document.getElementById("tgChatId").value = c.chatId;
  document.getElementById("tgModal").classList.add("open");
}
function closeTgModal(e) {
  if (!e || e.target === document.getElementById("tgModal"))
    document.getElementById("tgModal").classList.remove("open");
}
function saveTg() {
  const t = document.getElementById("tgToken").value.trim();
  const c = document.getElementById("tgChatId").value.trim();
  if (!t || !c) { showToast("⚠️ Токен ва Chat ID киритинг"); return; }
  localStorage.setItem("bz_tg_token", t);
  localStorage.setItem("bz_tg_chat",  c);
  updateTgPill(); closeTgModal();
  showToast("✅ Созламалар сақланди");
}
function updateTgPill() {
  const c = getTG();
  const pill = document.getElementById("tg-pill");
  if (c.token && c.chatId) { pill.textContent = "✈️ TG ✓"; pill.classList.add("connected"); }
  else { pill.textContent = "✈️ TG"; pill.classList.remove("connected"); }
}

/* ── HISTORY ── */
function saveHistory(entry) {
  const h = safeGetJSON("bz_history", []);
  h.unshift(entry);
  sortHistoryDesc(h);
  if (h.length > 300) h.splice(300);
  localStorage.setItem("bz_history", JSON.stringify(h));
}

function resendEntryTGByIndex(idx) {
  const h = safeGetJSON("bz_history", []);
  const e = h[idx];
  if (!e) { showToast("⚠️ Топилмади"); return; }
  const report = buildEntryReport(e);
  resendEntryTG(report);
}

function bzCanonicalName(str) {
  if (!str) return "";
  let s = str.toLowerCase();
  const c2l = {
    "а":"a", "б":"b", "в":"v", "г":"g", "д":"d", "е":"e", "ё":"yo", "ж":"j",
    "з":"z", "и":"i", "й":"y", "к":"k", "л":"l", "м":"m", "н":"n", "о":"o",
    "п":"p", "р":"r", "с":"s", "т":"t", "у":"o", "ф":"f", "х":"h", "ҳ":"h",
    "ц":"s", "ч":"ch", "ш":"sh", "щ":"sh", "ъ":"", "ь":"", "э":"e", "ю":"yu",
    "я":"ya", "ў":"o", "ғ":"g", "қ":"k"
  };
  s = s.split("").map(ch => c2l[ch] !== undefined ? c2l[ch] : ch).join("");
  return s
    .replace(/['\`ʻʼ]/g, "")
    .replace(/q/g, "k")
    .replace(/x/g, "h")
    .replace(/u/g, "o");
}

function bzMatchesQuery(targetStr, queryStr) {
  if (!targetStr || !queryStr) return false;
  const t = targetStr.toLowerCase();
  const q = queryStr.toLowerCase().trim();
  if (t.includes(q)) return true;
  const cT = bzCanonicalName(t);
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return words.every(w => {
      const cW = bzCanonicalName(w);
      return cT.includes(cW) || t.includes(w);
    });
  }
  const cQ = bzCanonicalName(q);
  return cT.includes(cQ);
}

function highlightMatch(text, query) {
  if (!query) return text;
  const safeQ = esc(query.trim()).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!safeQ) return text;
  const regex = new RegExp(`(${safeQ})`, "gi");
  if (regex.test(text)) {
    return text.replace(regex, '<mark style="background:rgba(255,204,0,0.35);color:inherit;padding:0 3px;border-radius:4px;font-weight:700">$1</mark>');
  }
  return text;
}

function openHistoryReceipt(idx) {
  const h = safeGetJSON("bz_history", []);
  const entry = h[idx];
  if (!entry) {
    showToast("⚠️ Чек маълумоти топилмади");
    return;
  }
  lastReceiptData = entry;
  showReceipt();
}

function showReceiptForEntry(entry) {
  if (!entry) return;
  lastReceiptData = entry;
  showReceipt();
}

function onHistSearchChange() {
  renderHistory();
}

function clearHistSearch() {
  const inp = document.getElementById("histSearchInp");
  if (inp) {
    inp.value = "";
    inp.focus();
  }
  renderHistory();
}

function toggleHistMarketFilter(m) {
  window._histMktFilter = (m === window._histMktFilter ? "" : m);
  renderHistory();
}

function renderHistory() {
  const h   = safeGetJSON("bz_history", []);
  const monEl = document.getElementById("histMonth");
  const mon = monEl ? monEl.value : "";
  const selMkt = window._histMktFilter || "";
  const searchInp = document.getElementById("histSearchInp");
  const searchQ = (searchInp?.value || "").trim();

  // Clear button toggle
  const clearBtn = document.getElementById("histSearchClear");
  if (clearBtn) clearBtn.style.display = searchQ ? "block" : "none";

  // Точка фильтр тугмалари
  const allMkts = [...new Set(h.map(e=>e.market).filter(Boolean))];
  const mf = document.getElementById("histMarketFilter");
  if (mf) {
    mf.innerHTML = allMkts.map(m => {
      const safeM = esc(m);
      const attrM = safeM.replace(/"/g, "&quot;");
      return `<button data-market="${attrM}" onclick="toggleHistMarketFilter(this.dataset.market)" style="padding:5px 12px;border-radius:99px;border:none;font-size:.75rem;font-weight:600;cursor:pointer;font-family:inherit;background:${selMkt===m?'var(--blue)':'var(--bg)'};color:${selMkt===m?'#fff':'var(--text2)'}">${safeM}</button>`;
    }).join("");
  }

  const cont = document.getElementById("histList");
  const statsCard = document.getElementById("histStatsCard");
  const statsRow  = document.getElementById("histStatsRow");

  // ТОВАР ҚИДИРИШ НАТИЖАСИ
  if (searchQ) {
    if (statsCard) statsCard.style.display = "none";
    const matches = [];
    h.forEach((entry, eIdx) => {
      if (selMkt && entry.market !== selMkt) return;
      const checkItem = (it, type) => {
        if (!it || !it.name) return;
        if (bzMatchesQuery(it.name, searchQ)) {
          matches.push({
            entry,
            eIdx,
            date: entry.date,
            time: entry.time,
            market: it.market || entry.market || "—",
            name: it.name,
            kg: it.kg,
            unit: it.unit || null,
            unitPrice: it.unitPrice,
            totalPrice: it.totalPrice,
            type: type
          });
        }
      };
      (entry.cashItems || []).forEach(it => checkItem(it, "cash"));
      (entry.cardItems || []).forEach(it => checkItem(it, "card"));
    });

    if (!matches.length) {
      cont.innerHTML = `<div class="empty-state"><span class="empty-icon">🔍</span>«${esc(searchQ)}» бўйича тарихда харид топилмади</div>`;
      return;
    }

    // Энг янги харидларни юқорида кўрсатиш учун саралаймиз
    matches.sort((a, b) => {
      const dtA = (a.date || "") + " " + (a.time || "");
      const dtB = (b.date || "") + " " + (b.time || "");
      return dtB.localeCompare(dtA);
    });

    const totalSpent = matches.reduce((s, m) => s + (m.totalPrice || 0), 0);
    const unitPrices = matches.map(m => m.unitPrice).filter(p => p > 0);
    const totalPrices = matches.map(m => m.totalPrice).filter(p => p > 0);

    const priceList = unitPrices.length ? unitPrices : totalPrices;
    const minPrice = priceList.length ? Math.min(...priceList) : null;
    const maxPrice = priceList.length ? Math.max(...priceList) : null;
    const latestPrice = matches[0].unitPrice || matches[0].totalPrice;

    let priceRangeHtml = "";
    if (minPrice && maxPrice) {
      if (minPrice !== maxPrice) {
        priceRangeHtml = `<span>📊 Нарх оралиғи: <b style="color:var(--green)">${fmt(minPrice)}</b> - <b style="color:var(--red)">${fmt(maxPrice)} сўм</b></span>`;
      } else {
        priceRangeHtml = `<span>📊 Нархи: <b style="color:var(--blue)">${fmt(minPrice)} сўм</b></span>`;
      }
    }

    let statsBanner = `
      <div style="background:var(--card);border:1.5px solid var(--blue);border-radius:14px;padding:12px 14px;margin-bottom:12px;box-shadow:0 2px 6px rgba(0,122,255,0.08)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <span style="font-weight:700;color:var(--blue);font-size:.92rem">🔍 «${esc(searchQ)}» бўйича харидлар</span>
          <span style="font-size:.78rem;background:var(--blue-bg);color:var(--blue);padding:3px 9px;border-radius:99px;font-weight:700">${matches.length} та топилди</span>
        </div>
        <div style="font-size:.8rem;color:var(--text2);display:flex;flex-wrap:wrap;gap:12px;margin-top:6px">
          <span>💰 Жами сумма: <b style="color:var(--text)">${fmt(totalSpent)} сўм</b></span>
          ${latestPrice ? `<span>🕐 Охирги нарх: <b style="color:var(--orange)">${fmt(latestPrice)} сўм</b></span>` : ""}
          ${priceRangeHtml}
        </div>
      </div>`;

    const itemsHtml = matches.map((m) => {
      const isCard = m.type === "card";
      return `
        <div class="hist-entry" style="padding:12px 14px;margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
            <div>
              <div style="font-weight:700;font-size:.95rem;color:var(--text)">
                ${isCard ? '💳' : '💰'} ${highlightMatch(esc(m.name), searchQ)}${m.kg ? ` <span style="font-weight:500;color:var(--text2);font-size:.82rem">${esc(formatQty(m))}</span>` : ''}
              </div>
              ${m.unitPrice ? `<div style="font-size:.78rem;color:var(--text2);margin-top:2px">1${esc(itemUnit(m))} = <b style="color:var(--blue)">${fmt(m.unitPrice)} сўм</b></div>` : ''}
            </div>
            <div style="text-align:right;flex-shrink:0">
              <div style="font-weight:700;font-size:1.02rem;color:${isCard ? 'var(--purple)' : 'var(--orange)'}">
                ${fmt(m.totalPrice)} сўм
              </div>
              <span style="font-size:.68rem;padding:2px 7px;border-radius:6px;background:${isCard ? 'var(--purple-bg)' : 'var(--orange-bg)'};color:${isCard ? 'var(--purple)' : 'var(--orange)'};font-weight:700">
                ${isCard ? 'Карта' : 'Нақд'}
              </span>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding-top:8px;border-top:0.5px solid var(--border);font-size:.76rem;color:var(--text2)">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span>📍 <b>${esc(m.market)}</b></span>
              <span>📅 ${fmtD(m.date)}${m.time ? ' ' + m.time : ''}</span>
            </div>
            <button onclick="openHistoryReceipt(${m.eIdx})" style="padding:4px 10px;border-radius:8px;border:none;background:var(--blue-bg);color:var(--blue);font-weight:600;font-size:.75rem;cursor:pointer;font-family:inherit">
              🧾 Чек
            </button>
          </div>
        </div>`;
    }).join("");

    cont.innerHTML = statsBanner + itemsHtml;
    return;
  }

  let filt = mon ? h.filter(e=>e.date&&e.date.startsWith(mon)) : h;
  if (selMkt) filt = filt.filter(e=>e.market===selMkt);
  if (filt.length && mon && statsCard && statsRow) {
    const total   = filt.reduce((s,e)=>s+entryTotalSpent(e),0);
    const avg     = Math.round(total / filt.length);
    const mktMap  = {};
    filt.forEach(e=>{ mktMap[e.market]=(mktMap[e.market]||0)+entryTotalSpent(e); });
    const topMkt  = Object.entries(mktMap).sort((a,b)=>b[1]-a[1])[0];
    statsCard.style.display = "";
    statsRow.innerHTML = `
      <div class="stat-chip blue"><span class="sc-label">Жами харажат</span><span class="sc-val">${fmt(total)} сўм</span></div>
      <div class="stat-chip orange"><span class="sc-label">Ўртача закупка</span><span class="sc-val">${fmt(avg)} сўм</span></div>
      <div class="stat-chip green"><span class="sc-label">Закупка сони</span><span class="sc-val">${filt.length} та</span></div>
      <div class="stat-chip purple"><span class="sc-label">Энг кўп бозор</span><span class="sc-val">${topMkt?esc(topMkt[0]):"—"}</span></div>
    `;
  } else if (statsCard) {
    statsCard.style.display = "none";
  }

  if (!filt.length) { cont.innerHTML=`<div class="empty-state"><span class="empty-icon">📅</span>Тарих йўқ</div>`; return; }

  const grps = {};
  filt.forEach(e=>{ const d=e.date||"?"; if(!grps[d]) grps[d]=[]; grps[d].push(e); });

  cont.innerHTML = Object.keys(grps).sort((a,b)=>b.localeCompare(a)).map(day=>{
    const es = grps[day];
    const dt = es.reduce((s,e)=>s+entryTotalSpent(e),0);
    return `<div class="hist-day">
      <div class="hist-day-hdr"><span>📅 ${fmtD(day)}</span><span>${fmt(dt)} сўм</span></div>
      ${es.map((e,ei)=>{
        const entryId = `hentry-${day}-${ei}`;
        const realIdx = h.indexOf(e);
        if (realIdx < 0) return "";
        const cashItemsArr = e.cashItems||[];
        const cardItemsArr = e.cardItems||[];
        const extraArr = e.extraExpenses||[];
        const totalItems = cashItemsArr.length + cardItemsArr.length;
        const cashHtml = cashItemsArr.map(i=>`
          <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--border);font-size:.78rem;">
            <span style="color:var(--text)">💰 ${esc(i.name)}${i.kg?` ${esc(formatQty(i))}`:""}${i.unitPrice?` (${fmt(i.unitPrice)})`:""}</span>
            <span style="color:var(--orange);font-weight:600">${fmt(i.totalPrice)} сўм</span>
          </div>`).join("");
        const cardHtml = cardItemsArr.map(i=>`
          <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--border);font-size:.78rem;">
            <span style="color:var(--text)">💳 ${esc(i.name)}${i.kg?` ${esc(formatQty(i))}`:""}${i.unitPrice?` (${fmt(i.unitPrice)})`:""}</span>
            <span style="color:var(--purple);font-weight:600">${fmt(i.totalPrice)} сўм</span>
          </div>`).join("");
        const extraHtml = extraArr.map(x=>`
          <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--border);font-size:.78rem;">
            <span style="color:var(--text)">🚚 ${esc(x.label)}</span>
            <span style="color:var(--orange);font-weight:600">${fmt(x.amount)} сўм</span>
          </div>`).join("");
        const cashBal  = e.cashBalance ?? e.kassa ?? 0;
        const cardBal  = e.cardBalance ?? 0;
        const cashSpent = e.spent ?? e.cashTotal ?? 0;
        const cardSpent = e.cardTotal ?? 0;
        const extraSpent = e.extraTotal ?? 0;
        const cashLeft  = e.balance ?? e.remain ?? 0;
        const cardLeft  = cardBal - cardSpent;
        const totalBal  = cashBal + cardBal;
        const totalSpent = cashSpent + cardSpent + extraSpent;
        const totalLeft = totalBal - totalSpent;
        return `<div class="hist-entry" data-idx="${realIdx}">
          <div class="hist-top">
            <span class="hist-mkt">📍 ${esc(e.market)}</span>
            <span class="hist-rem ${cashLeft<0?'neg':''}" style="font-size:.7rem">🕐 ${e.time||""}</span>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:6px 0;font-size:.75rem;">
            <div style="background:var(--blue-bg);border-radius:8px;padding:6px 8px">
              <div style="color:var(--text2);font-size:.68rem">💵 Нақд касса</div>
              <div style="font-weight:700;color:var(--blue)">${fmt(cashBal)} сўм</div>
            </div>
            ${cardBal>0?`<div style="background:var(--purple-bg);border-radius:8px;padding:6px 8px">
              <div style="color:var(--text2);font-size:.68rem">💳 Карта</div>
              <div style="font-weight:700;color:var(--purple)">${fmt(cardBal)} сўм</div>
            </div>`:`<div></div>`}
            <div style="background:var(--orange-bg);border-radius:8px;padding:6px 8px">
              <div style="color:var(--text2);font-size:.68rem">💰 Нақд харажат</div>
              <div style="font-weight:700;color:var(--orange)">${fmt(cashSpent)} сўм</div>
            </div>
            ${cardSpent>0?`<div style="background:var(--purple-bg);border-radius:8px;padding:6px 8px">
              <div style="color:var(--text2);font-size:.68rem">💳 Карта харажат</div>
              <div style="font-weight:700;color:var(--purple)">${fmt(cardSpent)} сўм</div>
            </div>`:`<div></div>`}
            <div style="background:var(--green-bg);border-radius:8px;padding:6px 8px">
              <div style="color:var(--text2);font-size:.68rem">✅ Нақд қолди</div>
              <div style="font-weight:700;color:var(--green)">${fmt(cashLeft)} сўм</div>
            </div>
            ${cardBal>0?`<div style="background:var(--purple-bg);border-radius:8px;padding:6px 8px">
              <div style="color:var(--text2);font-size:.68rem">💳 Карта қолди</div>
              <div style="font-weight:700;color:var(--purple)">${fmt(cardLeft)} сўм</div>
            </div>`:`<div></div>`}
          </div>

          ${extraSpent>0?`<div style="background:var(--orange-bg);border-radius:8px;padding:5px 10px;font-size:.74rem;display:flex;justify-content:space-between;margin-bottom:4px">
            <span style="color:var(--orange);font-weight:600">🚚 Қўшимча харажат</span>
            <b style="color:var(--orange)">${fmt(extraSpent)} сўм</b>
          </div>`:""}
          ${(cardBal>0 || cardSpent>0)?`<div style="background:var(--bg);border-radius:8px;padding:6px 10px;font-size:.76rem;display:flex;justify-content:space-between;margin-bottom:4px">
            <span style="color:var(--text2)">📊 Умумий касса: <b style="color:var(--text)">${fmt(totalBal)} сўм</b></span>
            <span style="color:var(--text2)">Жами қолди: <b style="color:var(--green)">${fmt(totalLeft)} сўм</b></span>
          </div>`:""}

          ${e.note?`<div class="hist-note">📝 ${esc(e.note)}</div>`:""}
          <div style="display:flex;gap:6px;margin-top:6px;align-items:center;flex-wrap:wrap">
            ${(totalItems || extraArr.length)?`<button onclick="toggleHistItems('${entryId}')" style="padding:4px 11px;border-radius:99px;border:none;font-size:.72rem;font-weight:600;cursor:pointer;background:var(--blue-bg);color:var(--blue);font-family:inherit" id="btn-${entryId}">📋 ${totalItems} та товар${extraArr.length?' + '+extraArr.length+' хараж.':''}</button>`:""}
            <button onclick="repeatHistEntry(${realIdx})" style="padding:4px 11px;border-radius:99px;border:none;font-size:.72rem;font-weight:600;cursor:pointer;background:var(--purple-bg);color:var(--purple);font-family:inherit">🔁 Такрорлаш</button>
            <button onclick="resendEntryTGByIndex(${realIdx})" style="padding:4px 11px;border-radius:99px;border:none;font-size:.72rem;font-weight:600;cursor:pointer;background:var(--bg);color:var(--text2);font-family:inherit">✈️ TG</button>
            <button onclick="editHistMarketByIndex(${realIdx})" style="padding:4px 11px;border-radius:99px;border:none;font-size:.72rem;font-weight:600;cursor:pointer;background:var(--orange-bg);color:var(--orange);font-family:inherit">✏️ Точка</button>
            <button onclick="editHistEntry(${realIdx})" style="padding:4px 11px;border-radius:99px;border:none;font-size:.72rem;font-weight:600;cursor:pointer;background:var(--green-bg);color:var(--green);font-family:inherit">✏️ Таҳрир</button>
          </div>
          ${(totalItems || extraArr.length)?`<div id="${entryId}" style="display:none;margin-top:6px;border-radius:var(--radius-xs);background:var(--bg);padding:6px 10px">${cashHtml}${cardHtml}${extraHtml}</div>`:""}
        </div>`;
      }).join("")}
    </div>`;
  }).join("");
  setTimeout(bzAttachSwipes, 100);
}

function toggleHistItems(id) {
  const el = document.getElementById(id);
  const btn = document.getElementById("btn-"+id);
  if (!el) return;
  const open = el.style.display !== "none";
  el.style.display = open ? "none" : "block";
  if (btn) btn.style.background = open ? "var(--blue-bg)" : "var(--green-bg)";
  if (btn) btn.style.color = open ? "var(--blue)" : "var(--green)";
}

function editHistMarketByIndex(realIdx) {
  const h = safeGetJSON("bz_history", []);
  const e = h[realIdx];
  if (!e) return;
  const markets = safeGetJSON("bz_markets", ["Куйлик","Фут Сити","Эко","Бошқа"]);
  
  // Modal яратамиз
  let existing = document.getElementById("editMarketModal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "editMarketModal";
  modal.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9999;display:flex;align-items:flex-end;justify-content:center";
  modal.innerHTML = `
    <div style="background:var(--card);border-radius:20px 20px 0 0;padding:20px;width:100%;max-width:480px;max-height:70vh;overflow-y:auto">
      <p style="font-weight:700;font-size:1rem;margin:0 0 4px">✏️ Точкани ўзгартириш</p>
      <p style="color:var(--text2);font-size:.8rem;margin:0 0 14px">Ҳозирги: <b style="color:var(--orange)">${esc(e.market)}</b> · ${fmtD(e.date)}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
        ${markets.map(m => {
          const safeM = esc(m);
          const attrM = safeM.replace(/"/g, "&quot;");
          return `
          <button data-market="${attrM}" onclick="confirmEditMarket(${realIdx},this.dataset.market,this)"
            style="padding:12px;border-radius:12px;border:2px solid ${m===e.market?'var(--orange)':'var(--border)'};background:${m===e.market?'var(--orange-bg)':'var(--card)'};font-size:.85rem;font-weight:600;cursor:pointer;color:var(--text);font-family:inherit">
            ${safeM}
          </button>`;
        }).join("")}
      </div>
      <div style="display:flex;gap:8px">
        <input id="editMarketInp" class="field" placeholder="Бошқа бозор номи..." style="flex:1" value=""/>
        <button onclick="confirmEditMarket(${realIdx},document.getElementById('editMarketInp').value,null)"
          style="padding:10px 16px;border-radius:12px;border:none;background:var(--orange);color:#fff;font-weight:700;cursor:pointer;font-family:inherit">✓</button>
      </div>
      <button onclick="document.getElementById('editMarketModal')?.remove()"
        style="width:100%;margin-top:10px;padding:12px;border-radius:12px;border:none;background:var(--bg);color:var(--text2);font-weight:600;cursor:pointer;font-family:inherit">Бекор қилиш</button>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener("click", ev => { if (ev.target === modal) modal.remove(); });
}

function editHistMarket(day, idx) {
  const h = safeGetJSON("bz_history", []);
  const grps = {};
  h.forEach((e, i) => {
    const d = e.date || "";
    if (!grps[d]) grps[d] = [];
    grps[d].push({ e, i });
  });
  if (!grps[day] || !grps[day][idx]) return;
  editHistMarketByIndex(grps[day][idx].i);
}

function confirmEditMarket(idx, newMarket, btn) {
  newMarket = (newMarket || "").trim();
  if (!newMarket) { showToast("⚠️ Точка номини киритинг"); return; }
  const h = safeGetJSON("bz_history", []);
  if (!h[idx]) return;
  const old = h[idx].market;
  h[idx].market = newMarket;
  localStorage.setItem("bz_history", JSON.stringify(h));
  document.getElementById("editMarketModal")?.remove();
  renderHistory();
  showToast(`✅ ${old} → ${newMarket}`);
}

/* ══════════════════════════════════════════
   ✏️ ТАРИХ ЁЗУВИНИ ТО'ЛИҚ ТАҲРИРЛАШ
══════════════════════════════════════════ */
function editHistEntry(idx) {
  const h = safeGetJSON("bz_history", []);
  if (!h[idx]) return;
  const e = h[idx];

  let existing = document.getElementById("editHistModal");
  if (existing) existing.remove();

  const unitOpts = (cur) => UNIT_CHOICES.map(u => `<option value="${u}" ${u===cur?"selected":""}>${u}</option>`).join("");
  const cashRows = (e.cashItems || []).map((item, i) => `
    <div style="background:var(--bg);border-radius:10px;padding:8px 10px;margin-bottom:6px" id="cash-item-${i}">
      <div style="font-size:.72rem;color:var(--text2);margin-bottom:4px">💰 Нақд товар ${i+1}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <input class="field" style="flex:2;min-width:100px" placeholder="Товар номи" id="c-name-${i}" value="${esc(item.name||'')}"/>
        <input class="field" style="flex:1;min-width:65px" type="number" step="any" placeholder="Миқдор" id="c-kg-${i}" value="${item.kg||''}"/>
        <select class="field" style="flex:0.9;min-width:68px" id="c-unit-${i}">${unitOpts(itemUnit(item))}</select>
        <input class="field" style="flex:1;min-width:80px" type="number" placeholder="Нарх" id="c-price-${i}" value="${item.unitPrice||''}"/>
        <input class="field" style="flex:1;min-width:80px" type="number" placeholder="Жами" id="c-total-${i}" value="${item.totalPrice||''}"/>
      </div>
    </div>`).join("");

  const cardRows = (e.cardItems || []).map((item, i) => `
    <div style="background:var(--bg);border-radius:10px;padding:8px 10px;margin-bottom:6px" id="card-item-${i}">
      <div style="font-size:.72rem;color:var(--text2);margin-bottom:4px">💳 Карта товар ${i+1}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <input class="field" style="flex:2;min-width:100px" placeholder="Товар номи" id="d-name-${i}" value="${esc(item.name||'')}"/>
        <input class="field" style="flex:1;min-width:65px" type="number" step="any" placeholder="Миқдор" id="d-kg-${i}" value="${item.kg||''}"/>
        <select class="field" style="flex:0.9;min-width:68px" id="d-unit-${i}">${unitOpts(itemUnit(item))}</select>
        <input class="field" style="flex:1;min-width:80px" type="number" placeholder="Нарх" id="d-price-${i}" value="${item.unitPrice||''}"/>
        <input class="field" style="flex:1;min-width:80px" type="number" placeholder="Жами" id="d-total-${i}" value="${item.totalPrice||''}"/>
      </div>
    </div>`).join("");

  const modal = document.createElement("div");
  modal.id = "editHistModal";
  modal.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:flex-end;justify-content:center;overflow-y:auto";
  modal.innerHTML = `
    <div style="background:var(--card);border-radius:20px 20px 0 0;padding:18px 16px 30px;width:100%;max-width:480px;max-height:90vh;overflow-y:auto">
      <p style="font-weight:700;font-size:1rem;margin:0 0 2px">✏️ Ёзувни таҳрирлаш</p>
      <p style="color:var(--text2);font-size:.78rem;margin:0 0 14px">${fmtD(e.date)} · ${esc(e.market||'')}</p>

      <label style="font-size:.75rem;color:var(--text2);font-weight:600">📅 Сана</label>
      <input type="date" class="field" id="eh-date" style="margin-bottom:10px" value="${esc(e.date||today())}"/>

      <label style="font-size:.75rem;color:var(--text2);font-weight:600">📝 Изоҳ</label>
      <input class="field" id="eh-note" style="margin-bottom:12px" placeholder="Изоҳ..." value="${esc(e.note||'')}"/>

      ${cashRows ? `<div style="font-weight:600;font-size:.8rem;margin-bottom:8px;color:var(--text)">💰 Нақд товарлар</div>${cashRows}` : ""}
      ${cardRows ? `<div style="font-weight:600;font-size:.8rem;margin-bottom:8px;color:var(--text)">💳 Карта товарлар</div>${cardRows}` : ""}
      ${(e.extraExpenses || []).length ? `<div style="font-weight:600;font-size:.8rem;margin:8px 0;color:var(--orange)">🚚 Қўшимча харажатлар</div>${(e.extraExpenses || []).map((x, i) => `
        <div style="background:var(--bg);border-radius:10px;padding:8px 10px;margin-bottom:6px;display:flex;gap:6px">
          <input class="field" style="flex:1.4;margin-bottom:0" placeholder="Номи" id="x-label-${i}" value="${esc(x.label||'')}"/>
          <input class="field" style="flex:1;margin-bottom:0" type="number" placeholder="Сумма" id="x-amt-${i}" value="${x.amount||''}"/>
        </div>`).join("")}` : ""}

      <div style="display:flex;gap:8px;margin-top:14px">
        <button onclick="document.getElementById('editHistModal')?.remove()"
          style="flex:1;padding:12px;border-radius:12px;border:none;background:var(--bg);color:var(--text2);font-weight:600;cursor:pointer;font-family:inherit">Бекор</button>
        <button onclick="saveHistEntry(${idx})"
          style="flex:2;padding:12px;border-radius:12px;border:none;background:var(--blue);color:#fff;font-weight:700;cursor:pointer;font-family:inherit">✅ Сақлаш</button>
      </div>
    </div>`;

  document.body.appendChild(modal);
  modal.addEventListener("click", ev => { if (ev.target === modal) modal.remove(); });
}

function saveHistEntry(idx) {
  const h = safeGetJSON("bz_history", []);
  if (!h[idx]) return;
  const e = h[idx];

  // Sana
  const dateEl = document.getElementById("eh-date");
  if (dateEl) {
    const newDate = dateEl.value.trim();
    if (!isValidDateStr(newDate)) {
      showToast("⚠️ Санани тўғри танланг!");
      return;
    }
    e.date = newDate;
  }

  // Izoh
  const noteEl = document.getElementById("eh-note");
  if (noteEl) e.note = noteEl.value.trim();

  // Naqd tovarlar
  (e.cashItems || []).forEach((item, i) => {
    const nameEl  = document.getElementById(`c-name-${i}`);
    const kgEl    = document.getElementById(`c-kg-${i}`);
    const unitEl  = document.getElementById(`c-unit-${i}`);
    const priceEl = document.getElementById(`c-price-${i}`);
    const totalEl = document.getElementById(`c-total-${i}`);
    if (nameEl && nameEl.value.trim()) item.name = nameEl.value.trim();
    if (kgEl)    item.kg         = kgEl.value ? +kgEl.value : "";
    if (unitEl && item.kg) item.unit = normalizeUnit(unitEl.value);
    if (priceEl) item.unitPrice  = +priceEl.value || 0;
    if (totalEl && +totalEl.value > 0) item.totalPrice = +totalEl.value;
  });

  // Karta tovarlar
  (e.cardItems || []).forEach((item, i) => {
    const nameEl  = document.getElementById(`d-name-${i}`);
    const kgEl    = document.getElementById(`d-kg-${i}`);
    const unitEl  = document.getElementById(`d-unit-${i}`);
    const priceEl = document.getElementById(`d-price-${i}`);
    const totalEl = document.getElementById(`d-total-${i}`);
    if (nameEl && nameEl.value.trim()) item.name = nameEl.value.trim();
    if (kgEl)    item.kg         = kgEl.value ? +kgEl.value : "";
    if (unitEl && item.kg) item.unit = normalizeUnit(unitEl.value);
    if (priceEl) item.unitPrice  = +priceEl.value || 0;
    if (totalEl && +totalEl.value > 0) item.totalPrice = +totalEl.value;
  });

  // Қўшимча харажатлар
  (e.extraExpenses || []).forEach((x, i) => {
    const lblEl = document.getElementById(`x-label-${i}`);
    const amtEl = document.getElementById(`x-amt-${i}`);
    if (lblEl && lblEl.value.trim()) x.label = lblEl.value.trim();
    if (amtEl && +amtEl.value > 0) x.amount = Math.round(+amtEl.value);
  });

  // Yangilangan jami
  e.cashTotal  = (e.cashItems||[]).reduce((s,i)=>s+(i.totalPrice||0),0);
  e.cardTotal  = (e.cardItems||[]).reduce((s,i)=>s+(i.totalPrice||0),0);
  e.extraTotal = (e.extraExpenses||[]).reduce((s,x)=>s+(+x.amount||0),0);
  e.spent      = e.cashTotal;
  e.balance    = (e.cashBalance ?? e.kassa ?? 0) - e.cashTotal - e.extraTotal;

  h[idx] = e;
  // Firebase ga yuborish (fbKey localStorage ga saqlanishi uchun oldin)
  if (typeof bzSaveHistoryEntry === "function") bzSaveHistoryEntry(e);
  sortHistoryDesc(h);
  localStorage.setItem("bz_history", JSON.stringify(h));

  document.getElementById("editHistModal")?.remove();
  renderHistory();
  if (typeof updateDashboard === "function") updateDashboard();
  showToast("✅ Ёзув янгиланди!");
}


function buildEntryReport(e) {
  const cashBalance = e.cashBalance??e.kassa??0;
  const cardBalance = e.cardBalance||0;
  const cashTotal    = e.cashTotal||e.spent||0;
  const cardTotal    = e.cardTotal||0;
  const extraTotal   = e.extraTotal||0;
  const totalBalance = cashBalance + cardBalance;
  const totalSpent   = cashTotal + cardTotal + extraTotal;
  const totalRemain  = e.balance!=null ? (e.balance + (cardBalance - cardTotal)) : (totalBalance - totalSpent);

  let r = `Расход · ${fmtD(e.date)}\n`;
  r += `📍 Точка: ${e.market||""}\n`;
  r += `💰 Касса: ${fmt(totalBalance)} сўм\n`;
  r += `\n`;

  const allItems = [...(e.cashItems||[]), ...(e.cardItems||[])].sort((a,b) => (a.seq||0) - (b.seq||0));
  allItems.forEach(i=>{ r+=`• ${i.name}`; if(i.kg) r+=` ${formatQty(i)}`; if(i.unitPrice) r+=` (${fmt(i.unitPrice)})`; r+=` — ${fmt(i.totalPrice)} сўм\n`; });
  r += `\n`;

  if ((e.extraExpenses||[]).length) {
    r += `🚚 Қўшимча харажатлар:\n`;
    e.extraExpenses.forEach(x => { r += `• ${x.label} — ${fmt(x.amount)} сўм\n`; });
    r += `\n`;
  }

  if (e.note) r += `📝 Изоҳ: ${e.note}\n\n`;
  r += `💰 Умумий: ${fmt(totalSpent)} сўм\n`;
  r += `✅ Қолди: ${fmt(totalRemain)} сўм`;
  r += buildDebtSectionText(e.market||"", e.date||"");
  return r;
}

function resendEntryTG(text) {
  const cfg = getTG();
  if (!cfg.token || !cfg.chatId) { showToast("⚠️ TG уланмаган"); return; }
  fetch(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
    method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ chat_id: cfg.chatId, text })
  }).then(r=>r.json()).then(d=>{ if(d.ok) showToast("✈️ TG га юборилди!"); else showToast("⚠️ "+d.description); })
    .catch(()=>showToast("⚠️ Телеграм хатолик"));
}
function clearHistory() {
  if(!confirm("Барча тарих ўчирилсинми?")) return false;
  localStorage.removeItem("bz_history");
  renderHistory();
  updateDashboard();
  updateStats();
  showToast("🗑️ Тарих тозаланди");
  return true;
}

/* ── CHARTS ── */
function setPeriod(p) {
  period = p;
  document.querySelectorAll(".period-btn").forEach(b=>b.classList.remove("active"));
  document.getElementById("pb-"+p).classList.add("active");
  updateCharts();
}
function filteredHist() {
  const h = safeGetJSON("bz_history", []);
  const now = new Date();
  if (period==="week") {
    const wa = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    const waStr = `${wa.getFullYear()}-${String(wa.getMonth()+1).padStart(2,"0")}-${String(wa.getDate()).padStart(2,"0")}`;
    return h.filter(e => e.date && e.date >= waStr);
  }
  if (period==="month"){
    const m = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
    return h.filter(e=>e.date&&e.date.startsWith(m));
  }
  return h;
}
function updateCharts() {
  if (typeof Chart === "undefined") return;
  const barCanvas = document.getElementById("barChart");
  const pieCanvas = document.getElementById("pieChart");
  if (!barCanvas || !pieCanvas) return;

  const hist = filteredHist();
  const isDark = document.body.classList.contains("dark");
  const tc = isDark ? "#94a3b8" : "#6b7280";
  const gc = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
  const cb = isDark ? "#1c1f26" : "#ffffff";

  const byDay = {};
  hist.forEach(e=>{ byDay[e.date]=(byDay[e.date]||0)+entryTotalSpent(e); });
  const days = Object.keys(byDay).sort();

  if (barInst) barInst.destroy();
  barInst = new Chart(barCanvas.getContext("2d"), {
    type:"bar",
    data:{
      labels: days.map(d=>fmtD(d)),
      datasets:[{ label:"Жами харажат", data:days.map(d=>byDay[d]),
        backgroundColor:"rgba(37,99,235,0.75)", borderRadius:6, borderSkipped:false }]
    },
    options:{ responsive:true, plugins:{ legend:{labels:{color:tc,font:{size:12}}}, tooltip:{callbacks:{label:c=>fmt(c.raw)+" сўм"}} },
      scales:{ x:{ticks:{color:tc},grid:{color:gc}}, y:{ticks:{color:tc,callback:v=>fmt(v)},grid:{color:gc}} } }
  });

  const byMkt = {};
  hist.forEach(e=>{
    const m = e.market || "Бошқа";
    byMkt[m]=(byMkt[m]||0)+entryTotalSpent(e);
  });
  const mkts = Object.keys(byMkt);
  if (pieInst) { pieInst.destroy(); pieInst = null; }
  if (!mkts.length) return;
  const palette = ["#2563eb","#16a34a","#ea580c","#7c3aed","#dc2626","#0891b2","#f59e0b","#10b981","#6366f1","#ec4899"];
  const mktColors = mkts.map((_, i) => palette[i % palette.length]);

  pieInst = new Chart(pieCanvas.getContext("2d"), {
    type:"doughnut",
    data:{
      labels:mkts,
      datasets:[{ data:mkts.map(m=>byMkt[m]),
        backgroundColor: mktColors,
        borderWidth:3, borderColor:cb }]
    },
    options:{ responsive:true, plugins:{
      legend:{labels:{color:tc,font:{size:12}}},
      tooltip:{callbacks:{label:c=>c.label+": "+fmt(c.raw)+" сўм"}}
    }}
  });
}

/* ── TOAST ── */
let _toastTimer = null;
function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  clearTimeout(_toastTimer);
  t.textContent = msg; t.classList.add("show");
  _toastTimer = setTimeout(()=>t.classList.remove("show"), 2500);
}

/* ══════════════════════════════════════════
   📌 ШАБЛОНЛАР — тез-тез харид товарлар
══════════════════════════════════════════ */
function getTemplates() {
  return safeGetJSON("bz_templates", []);
}
function saveTemplates(arr) {
  localStorage.setItem("bz_templates", JSON.stringify(arr));
}
function addTemplate() {
  const val = document.getElementById("cashInp").value.trim();
  if (!val) { showToast("⚠️ Аввал товар номини киритинг"); return; }
  const p = parse(val);
  if (!p) { showToast("⚠️ Формат тўғри эмас"); return; }
  const templates = getTemplates();
  if (templates.find(t => t.name.toLowerCase() === p.name.toLowerCase())) { showToast("⚠️ Бу шаблон аллақачон бор"); return; }
  templates.push({ name: p.name, kg: p.kg, unitPrice: p.unitPrice, totalPrice: p.totalPrice, raw: val });
  saveTemplates(templates);
  renderTemplates();
  showToast("📌 Шаблон сақланди: " + p.name);
}
function useTemplate(raw) {
  document.getElementById("cashInp").value = raw;
  document.getElementById("cashInp").focus();
  showToast("✏️ Нархни янгилаб + босинг");
}
function useTemplateByIndex(i) {
  const templates = getTemplates();
  const t = templates[i];
  if (!t) return;
  document.getElementById("cashInp").value = t.raw || (t.kg && t.unitPrice ? `${t.name} ${t.kg}кг (${t.unitPrice}) ${t.totalPrice}` : `${t.name} ${t.totalPrice}`);
  document.getElementById("cashInp").focus();
  showToast("✏️ Нархни янгилаб + босинг");
}
function deleteTemplate(i) {
  const templates = getTemplates();
  templates.splice(i, 1);
  saveTemplates(templates);
  renderTemplates();
}
function renderTemplates() {
  const templates = getTemplates();
  const cont = document.getElementById("templateList");
  if (!cont) return;
  if (!templates.length) {
    cont.innerHTML = `<div style="color:var(--text2);font-size:.8rem;padding:8px 0">Ҳали шаблон йўқ. Товар киритиб 📌 босинг</div>`;
    return;
  }
  cont.innerHTML = templates.map((t, i) => `
    <div class="template-item" onclick="useTemplateByIndex(${i})">
      <span class="tmpl-name">${esc(t.name)}${t.kg ? ` ${esc(formatQty(t))}` : ""}</span>
      <span class="tmpl-price">${fmt(t.totalPrice)} сўм</span>
      <button class="row-btn" onclick="event.stopPropagation();deleteTemplate(${i})" style="margin-left:6px">✕</button>
    </div>`).join("");
}

/* ══════════════════════════════════════════
   📈 ТОВАР НАРХ ТАРИХИ
══════════════════════════════════════════ */
let priceChartInst = null;

function buildPriceHistory() {
  const h = safeGetJSON("bz_history", []);
  const map = {};
  h.forEach(entry => {
    const allItems = [...(entry.cashItems||[]), ...(entry.cardItems||[])];
    allItems.forEach(it => {
      if (!it || !it.name) return;
      const key = it.name.trim();
      if (!map[key]) map[key] = [];
      const itPrice = it.unitPrice || it.totalPrice;
      if (itPrice) {
        map[key].push({ date: entry.date, price: itPrice });
      }
    });
  });
  return map;
}

function renderPriceHistory() {
  const sel = document.getElementById("priceItemSel");
  const map = buildPriceHistory();
  const keys = Object.keys(map).sort();
  if (!keys.length) { 
    if (priceChartInst) { priceChartInst.destroy(); priceChartInst = null; }
    const infoEl = document.getElementById("priceChangeInfo");
    if (infoEl) infoEl.innerHTML = `<span style="color:var(--text2)">Тарих йўқ</span>`;
    sel.innerHTML = `<option>Тарих йўқ</option>`; 
    return; 
  }
  sel.innerHTML = keys.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join("");
  drawPriceChart(keys[0], map);
}

function onPriceItemChange() {
  const sel = document.getElementById("priceItemSel");
  const map = buildPriceHistory();
  drawPriceChart(sel.value, map);
}

function drawPriceChart(name, map) {
  const data = (map[name] || []).sort((a, b) => (a.date||"").localeCompare(b.date||""));
  const isDark = document.body.classList.contains("dark");
  const tc = isDark ? "#94a3b8" : "#6b7280";
  const gc = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";

  const infoEl = document.getElementById("priceChangeInfo");
  if (data.length >= 2) {
    const first = data[0].price, last = data[data.length-1].price;
    const diff = last - first;
    const pct = first > 0 ? ((diff / first) * 100).toFixed(1) : 0;
    const arrow = diff > 0 ? "📈" : diff < 0 ? "📉" : "➡️";
    const color = diff > 0 ? "var(--red)" : diff < 0 ? "var(--green)" : "var(--text2)";
    infoEl.innerHTML = `<span style="color:${color}">${arrow} ${diff > 0 ? "+" : ""}${fmt(diff)} сўм (${pct}%)</span> — ${fmtD(data[0].date)} дан ${fmtD(data[data.length-1].date)} гача`;
  } else {
    infoEl.innerHTML = data.length === 1 ? `Фақат 1 та маълумот` : `Маълумот йўқ`;
  }

  if (priceChartInst) priceChartInst.destroy();
  if (typeof Chart === "undefined") return;
  const canvas = document.getElementById("priceLineChart");
  if (!canvas) return;
  priceChartInst = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels: data.map(d => fmtD(d.date)),
      datasets: [{ label: name, data: data.map(d => d.price),
        borderColor: "#2563eb", backgroundColor: "rgba(37,99,235,0.1)",
        tension: 0.3, pointRadius: 5, fill: true }]
    },
    options: { responsive: true,
      plugins: { legend: { labels: { color: tc } }, tooltip: { callbacks: { label: c => fmt(c.raw) + " сўм" } } },
      scales: { x: { ticks: { color: tc }, grid: { color: gc } }, y: { ticks: { color: tc, callback: v => fmt(v) }, grid: { color: gc } } }
    }
  });
}

/* ══════════════════════════════════════════
   🏆 ЭНГ КЎП ХАРАЖАТ (товар + бозор)
══════════════════════════════════════════ */
function renderTopExpenses() {
  const h = safeGetJSON("bz_history", []);
  const itemMap = {}, mktMap = {};
  h.forEach(entry => {
    const m = entry.market || "Бошқа";
    mktMap[m] = (mktMap[m] || 0) + entryTotalSpent(entry);
    const allItems = [...(entry.cashItems||[]), ...(entry.cardItems||[])];
    allItems.forEach(it => {
      if (!it || !it.name) return;
      const p = +it.totalPrice || 0;
      itemMap[it.name] = (itemMap[it.name] || 0) + p;
    });
  });

  const topItems = Object.entries(itemMap).sort((a,b) => b[1]-a[1]).slice(0, 8);
  const topMkts  = Object.entries(mktMap).sort((a,b) => b[1]-a[1]);
  const maxItem  = topItems[0]?.[1] || 1;
  const maxMkt   = topMkts[0]?.[1] || 1;

  const itemEl = document.getElementById("topItemsList");
  const mktEl  = document.getElementById("topMktsList");

  if (!topItems.length) {
    itemEl.innerHTML = `<div style="color:var(--text2);font-size:.85rem;padding:12px 0">Тарих йўқ</div>`;
  } else {
    itemEl.innerHTML = topItems.map(([name, sum], i) => `
      <div class="top-row">
        <span class="top-rank">${["🥇","🥈","🥉","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣"][i]||"·"}</span>
        <div style="flex:1">
          <div class="top-name">${esc(name)}</div>
          <div class="top-bar-wrap"><div class="top-bar" style="width:${(sum/maxItem*100).toFixed(1)}%"></div></div>
        </div>
        <span class="top-sum">${fmt(sum)} сўм</span>
      </div>`).join("");
  }

  if (!topMkts.length) {
    mktEl.innerHTML = `<div style="color:var(--text2);font-size:.85rem;padding:12px 0">Тарих йўқ</div>`;
  } else {
    mktEl.innerHTML = topMkts.map(([name, sum], i) => `
      <div class="top-row">
        <span class="top-rank">${["🥇","🥈","🥉","4️⃣","5️⃣"][i]||"·"}</span>
        <div style="flex:1">
          <div class="top-name">${esc(name)}</div>
          <div class="top-bar-wrap"><div class="top-bar mkt-bar" style="width:${(sum/maxMkt*100).toFixed(1)}%"></div></div>
        </div>
        <span class="top-sum">${fmt(sum)} сўм</span>
      </div>`).join("");
  }
}

/* ══════════════════════════════════════════
   📑 ҲИСОБОТ ЭКСПОРТ (PDF & EXCEL)
══════════════════════════════════════════ */
let currentReportScope = "month";

function openReportModal(scope = "month") {
  switchReportScope(scope);
  const modal = document.getElementById("reportModal");
  if (modal) modal.classList.add("open");
}

function closeReportModal(e) {
  if (!e || e.target === document.getElementById("reportModal") || e.currentTarget === e.target) {
    const modal = document.getElementById("reportModal");
    if (modal) modal.classList.remove("open");
  }
}

function switchReportScope(scope) {
  currentReportScope = scope;
  const btnMonth = document.getElementById("repBtnMonth");
  const btnAll = document.getElementById("repBtnAll");
  if (btnMonth) btnMonth.classList.toggle("active", scope === "month");
  if (btnAll) btnAll.classList.toggle("active", scope === "all");
  renderReportContent(scope);
}

function renderReportContent(scope) {
  const h = safeGetJSON("bz_history", []);
  const debts = safeGetJSON("bz_debts", []);
  const monthInput = document.getElementById("histMonth");
  const targetMonth = monthInput?.value || today().slice(0, 7);

  const filtered = scope === "month" 
    ? h.filter(e => (e.date || "").startsWith(targetMonth))
    : h;

  const totalSpent = filtered.reduce((s, e) => s + entryTotalSpent(e), 0);
  const totalDebts = debts.reduce((s, d) => s + (d.totalPrice || 0), 0);
  const count = filtered.length;
  const periodLabel = scope === "month" ? targetMonth + " ойи" : "Барча давр";

  let html = `
    <div style="border-bottom:1px dashed var(--border);padding-bottom:10px;margin-bottom:12px;text-align:center">
      <div style="font-weight:800;font-size:1.1rem;letter-spacing:-.3px">🛒 BOZORLIK ҲИСОБОТИ</div>
      <div style="color:var(--text2);font-size:.76rem;margin-top:2px">Давр: <b>${periodLabel}</b> · Шахсий харажатлар</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px">
      <div style="background:var(--surface);padding:10px;border-radius:10px;text-align:center;border:1px solid var(--border)">
        <div style="font-size:.7rem;color:var(--text2)">Жами харажат</div>
        <div style="font-size:1rem;font-weight:700;color:var(--orange)">${fmt(totalSpent)} сўм</div>
      </div>
      <div style="background:var(--surface);padding:10px;border-radius:10px;text-align:center;border:1px solid var(--border)">
        <div style="font-size:.7rem;color:var(--text2)">Бозор сафарлари</div>
        <div style="font-size:1rem;font-weight:700;color:var(--blue)">${count} та</div>
      </div>
      <div style="background:var(--surface);padding:10px;border-radius:10px;text-align:center;border:1px solid var(--border)">
        <div style="font-size:.7rem;color:var(--text2)">Фаол қарзлар</div>
        <div style="font-size:1rem;font-weight:700;color:var(--red)">${fmt(totalDebts)} сўм</div>
      </div>
      <div style="background:var(--surface);padding:10px;border-radius:10px;text-align:center;border:1px solid var(--border)">
        <div style="font-size:.7rem;color:var(--text2)">Қарзлар сони</div>
        <div style="font-size:1rem;font-weight:700;color:var(--text)">${debts.length} та</div>
      </div>
    </div>
  `;

  if (filtered.length) {
    html += `<div style="font-weight:700;margin-bottom:6px;font-size:.82rem">📅 Харидлар рўйхати (${filtered.length} та):</div>`;
    html += `<div style="max-height:190px;overflow-y:auto;margin-bottom:10px;border:1px solid var(--border);border-radius:8px;background:var(--surface)">`;
    html += `<table style="width:100%;border-collapse:collapse;font-size:.74rem">
      <thead>
        <tr style="background:var(--bg);text-align:left;border-bottom:1px solid var(--border)">
          <th style="padding:6px">Сана</th>
          <th style="padding:6px">Бозор</th>
          <th style="padding:6px;text-align:right">Харажат</th>
        </tr>
      </thead>
      <tbody>`;
    filtered.forEach(e => {
      const sp = entryTotalSpent(e);
      html += `
        <tr style="border-bottom:1px solid var(--border)">
          <td style="padding:6px;white-space:nowrap">${e.date}</td>
          <td style="padding:6px">${esc(e.market || "—")}</td>
          <td style="padding:6px;text-align:right;font-weight:600;color:var(--text)">${fmt(sp)} сўм</td>
        </tr>`;
    });
    html += `</tbody></table></div>`;
  } else {
    html += `<div style="color:var(--text2);text-align:center;padding:14px;background:var(--surface);border-radius:8px">Бу даврда харидлар топилмади</div>`;
  }

  const el = document.getElementById("reportContent");
  if (el) el.innerHTML = html;
}

function triggerPrintReport() {
  const h = safeGetJSON("bz_history", []);
  const debts = safeGetJSON("bz_debts", []);
  const monthInput = document.getElementById("histMonth");
  const targetMonth = monthInput?.value || today().slice(0, 7);

  const filtered = currentReportScope === "month" 
    ? h.filter(e => (e.date || "").startsWith(targetMonth))
    : h;

  const totalSpent = filtered.reduce((s, e) => s + entryTotalSpent(e), 0);
  const totalDebts = debts.reduce((s, d) => s + (d.totalPrice || 0), 0);
  const periodLabel = currentReportScope === "month" ? targetMonth + " ойи" : "Барча давр";

  const rowsHtml = filtered.map((e, idx) => {
    const sp = entryTotalSpent(e);
    const items = [...(e.cashItems||[]), ...(e.cardItems||[])]
      .map(i => `${esc(i.name)}${i.kg ? " ("+esc(formatQty(i))+")" : ""} - ${fmt(i.totalPrice)} сўм`)
      .concat((e.extraExpenses||[]).map(x => `🚚 ${esc(x.label)} - ${fmt(x.amount)} сўм`))
      .join(", ");
    return `
      <tr>
        <td style="border:1px solid #ddd;padding:6px;text-align:center">${idx+1}</td>
        <td style="border:1px solid #ddd;padding:6px;white-space:nowrap">${esc(e.date)} ${esc(e.time||"")}</td>
        <td style="border:1px solid #ddd;padding:6px">${esc(e.market||"—")}</td>
        <td style="border:1px solid #ddd;padding:6px;text-align:right;font-weight:bold">${fmt(sp)} сўм</td>
        <td style="border:1px solid #ddd;padding:6px;font-size:9pt">${items || "—"}</td>
      </tr>
    `;
  }).join("");

  const debtsHtml = debts.map((d, idx) => `
    <tr>
      <td style="border:1px solid #ddd;padding:6px;text-align:center">${idx+1}</td>
      <td style="border:1px solid #ddd;padding:6px">${esc(d.date)}</td>
      <td style="border:1px solid #ddd;padding:6px;font-weight:bold">${esc(d.who||"—")}</td>
      <td style="border:1px solid #ddd;padding:6px">${esc(d.name)} ${d.kg ? "("+esc(formatQty(d))+")" : ""}</td>
      <td style="border:1px solid #ddd;padding:6px;text-align:right;font-weight:bold;color:#c00">${fmt(d.totalPrice)} сўм</td>
    </tr>
  `).join("");

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    window.print();
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8"/>
      <title>Bozorlik Hisoboti - ${periodLabel}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 24px; color: #111; line-height: 1.4; }
        h1 { margin: 0 0 4px; font-size: 18pt; }
        h2 { margin: 20px 0 8px; font-size: 13pt; border-bottom: 1px solid #eee; padding-bottom: 4px; }
        .summary-box { display: flex; gap: 12px; margin: 16px 0; }
        .summary-card { flex: 1; border: 1px solid #ddd; border-radius: 8px; padding: 10px; text-align: center; background: #fafafa; }
        .summary-num { font-size: 15pt; font-weight: bold; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9.5pt; }
        th { background: #f2f2f2; border: 1px solid #ddd; padding: 7px; text-align: left; }
        @media print {
          body { margin: 8mm; }
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom:16px;display:flex;gap:10px">
        <button onclick="window.print()" style="padding:10px 18px;background:#007aff;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;font-size:10pt">🖨️ PDF сифатида сақлаш / Чоп этиш</button>
        <button onclick="window.close()" style="padding:10px 18px;background:#eee;border:1px solid #ccc;border-radius:6px;cursor:pointer;font-size:10pt">Ёпиш</button>
      </div>

      <div style="border-bottom:2px solid #333;padding-bottom:10px;margin-bottom:12px">
        <h1>🛒 BOZORLIK МОЛИЯВИЙ ҲИСОБОТИ</h1>
        <div style="color:#555;font-size:10pt">Ҳисобот даври: <b>${periodLabel}</b> | Ҳисобот тузилган вақт: <b>${today()}</b></div>
      </div>

      <div class="summary-box">
        <div class="summary-card">
          <div style="font-size:9pt;color:#666">Жами харажат</div>
          <div class="summary-num" style="color:#d9534f">${fmt(totalSpent)} сўм</div>
        </div>
        <div class="summary-card">
          <div style="font-size:9pt;color:#666">Бозор сафарлари</div>
          <div class="summary-num" style="color:#0275d8">${filtered.length} та</div>
        </div>
        <div class="summary-card">
          <div style="font-size:9pt;color:#666">Фаол қарзлар</div>
          <div class="summary-num" style="color:#f0ad4e">${fmt(totalDebts)} сўм</div>
        </div>
      </div>

      <h2>📅 Харидлар ва сафарлар тарихи</h2>
      <table>
        <thead>
          <tr>
            <th style="width:25px">#</th>
            <th style="width:110px">Сана ва вақт</th>
            <th style="width:110px">Бозор / Точка</th>
            <th style="width:105px;text-align:right">Харажат</th>
            <th>Харид қилинган товарлар</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || "<tr><td colspan='5' style='text-align:center;padding:12px'>Харидлар йўқ</td></tr>"}
        </tbody>
      </table>

      ${debts.length ? `
        <h2>📋 Фаол қарздорликлар рўйхати</h2>
        <table>
          <thead>
            <tr>
              <th style="width:25px">#</th>
              <th style="width:90px">Сана</th>
              <th style="width:130px">Кимга / Кимдан</th>
              <th>Товар</th>
              <th style="width:105px;text-align:right">Сумма</th>
            </tr>
          </thead>
          <tbody>
            ${debtsHtml}
          </tbody>
        </table>
      ` : ""}

      <div style="margin-top:24px;font-size:8.5pt;color:#888;text-align:right">
        Bozorlik тизими орқали шакллантирилди.
      </div>
    </body>
    </html>
  `);
  printWindow.document.close();
}

function exportCSV(scope = "month") {
  const h = safeGetJSON("bz_history", []);
  const debts = safeGetJSON("bz_debts", []);
  const monthInput = document.getElementById("histMonth");
  const targetMonth = monthInput?.value || today().slice(0, 7);

  const filtered = scope === "month" 
    ? h.filter(e => (e.date || "").startsWith(targetMonth))
    : h;

  const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;

  let csv = "\uFEFF";
  csv += `ХАРАЖАТ ТАРИХИ (${scope === 'month' ? targetMonth : 'Барча давр'})\n`;
  csv += "Сана,Вақт,Точка,Касса,Харажат,Қолдиқ,Товарлар,Изоҳ\n";
  filtered.forEach(e => {
    const cashItemsStr = (e.cashItems || []).map(i => i.name + (i.kg ? " " + formatQty(i) : "") + " - " + i.totalPrice + " сўм").join(" | ");
    const cardItemsStr = (e.cardItems || []).map(i => i.name + (i.kg ? " " + formatQty(i) : "") + " - " + i.totalPrice + " сўм").join(" | ");
    const extraStr = (e.extraExpenses || []).map(x => x.label + " - " + x.amount + " сўм").join(" | ");
    const allItems = [cashItemsStr, cardItemsStr, extraStr].filter(Boolean).join(" | ");
    const spent = entryTotalSpent(e);
    csv += [cell(e.date), cell(e.time), cell(e.market), e.cashBalance || 0, spent, e.balance || 0, cell(allItems), cell(e.note)].join(",") + "\n";
  });

  csv += "\nҚАРЗЛАР\n";
  csv += "Сана,Ким,Точка,Товар,Миқдор,Нарх,Жами (сўм)\n";
  debts.forEach(d => {
    csv += [cell(d.date), cell(d.who), cell(d.market), cell(d.name), d.kg ? formatQty(d) : "", d.unitPrice || "", d.totalPrice || 0].join(",") + "\n";
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  const date = today();
  const filename = scope === "month" ? `bozorlik_${targetMonth}.csv` : `bozorlik_all_${date}.csv`;
  a.href = url; 
  a.download = filename;
  a.click(); 
  URL.revokeObjectURL(url);
  showToast("📥 Excel (CSV) юклаб олинди!");
}

/* ══════════════════════════════════════════
   💾 JSON EXPORT / IMPORT — Backup & Restore
══════════════════════════════════════════ */

/* Барча маълумотларни JSON га экспорт */
function exportJSON() {
  const data = {
    version: 3,
    exportedAt: new Date().toISOString(),
    history:      safeGetJSON("bz_history",       []),
    debts:        safeGetJSON("bz_debts",         []),
    templates:    safeGetJSON("bz_templates",     []),
    orders:       safeGetJSON("bz_orders",        []),
    cashIn:       safeGetJSON("bz_cash_in",       []),
    suppliers:    safeGetJSON("bz_suppliers",     []),
    debtPayments: safeGetJSON("bz_debt_payments", []),
    debtWhoMap:   getDebtWhoMap(),
    cashBalance:  getCashBalance(),
    cardBalance:  getCardBalance(),
    tgToken:      localStorage.getItem("bz_tg_token") || "",
    tgChat:       localStorage.getItem("bz_tg_chat")  || "",
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  const date = today();
  a.href = url; a.download = `bozorlik_backup_${date}.json`;
  a.click(); URL.revokeObjectURL(url);
  showToast("💾 Backup юклаб олинди!");
}

/* JSON файлдан маълумотларни тиклаш */
function importJSON() {
  const input = document.createElement("input");
  input.type = "file"; input.accept = ".json";
  input.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data.version) throw new Error("Нотўғри файл формати");

        const existing = {
          history:      safeGetJSON("bz_history",       []),
          debts:        safeGetJSON("bz_debts",         []),
          templates:    safeGetJSON("bz_templates",     []),
          orders:       safeGetJSON("bz_orders",        []),
          cashIn:       safeGetJSON("bz_cash_in",       []),
          suppliers:    safeGetJSON("bz_suppliers",     []),
          debtPayments: safeGetJSON("bz_debt_payments", []),
        };

        // Тарихни бирлаштириш (дубликатсиз)
        const mergedHistory = [...existing.history];
        const addedHistory = [];
        (Array.isArray(data.history) ? data.history : []).forEach(newEntry => {
          if (!newEntry || typeof newEntry !== "object") return;
          const dup = mergedHistory.find(e => e.date === newEntry.date && e.time === newEntry.time && e.market === newEntry.market);
          if (!dup) {
            mergedHistory.push(newEntry);
            addedHistory.push(newEntry);
          }
        });
        sortHistoryDesc(mergedHistory);

        // Қарзларни бирлаштириш (id бўйича)
        const mergedDebts = [...existing.debts];
        const addedDebts = [];
        (Array.isArray(data.debts) ? data.debts : []).forEach(newDebt => {
          if (!newDebt || typeof newDebt !== "object") return;
          if (!mergedDebts.find(d => String(d.id) === String(newDebt.id))) {
            mergedDebts.push(newDebt);
            addedDebts.push(newDebt);
          }
        });

        // Шаблонларни бирлаштириш
        const mergedTmpl = [...existing.templates];
        (Array.isArray(data.templates) ? data.templates : []).forEach(t => {
          if (t && !mergedTmpl.find(x => x.name === t.name)) mergedTmpl.push(t);
        });

        // Заказлар, киримлар, сотувчилар, тўловларни бирлаштириш
        const mergedOrders = [...existing.orders];
        (Array.isArray(data.orders) ? data.orders : []).forEach(o => {
          if (o && !mergedOrders.find(x => String(x.id) === String(o.id))) mergedOrders.push(o);
        });
        const mergedCashIn = [...existing.cashIn];
        const addedCashIn = [];
        (Array.isArray(data.cashIn) ? data.cashIn : []).forEach(c => {
          if (c && !mergedCashIn.find(x => String(x.id) === String(c.id))) { mergedCashIn.push(c); addedCashIn.push(c); }
        });
        sortHistoryDesc(mergedCashIn);
        const mergedSups = [...existing.suppliers];
        const addedSups = [];
        (Array.isArray(data.suppliers) ? data.suppliers : []).forEach(s => {
          if (s && !mergedSups.find(x => String(x.id) === String(s.id))) { mergedSups.push(s); addedSups.push(s); }
        });
        const mergedPays = [...existing.debtPayments];
        const addedPays = [];
        (Array.isArray(data.debtPayments) ? data.debtPayments : []).forEach(p => {
          if (p && !mergedPays.find(x => String(x.id) === String(p.id))) { mergedPays.push(p); addedPays.push(p); }
        });
        sortHistoryDesc(mergedPays);
        const mergedWhoMap = { ...getDebtWhoMap() };
        if (data.debtWhoMap && typeof data.debtWhoMap === "object") {
          Object.entries(data.debtWhoMap).forEach(([k, v]) => {
            if (!v || typeof v !== "object") return;
            const loc = mergedWhoMap[k];
            if (!loc || (v.count || 0) >= (loc.count || 0) || (v.lastDate || "") > (loc.lastDate || "")) {
              mergedWhoMap[k] = v;
            }
          });
        }

        // Firebase га янги ёзувларни сақлаш (fbKey localStorage га тушиши учун олдин)
        if (typeof bzSaveHistoryEntry === "function") addedHistory.forEach(entry => bzSaveHistoryEntry(entry));
        if (typeof bzSaveDebt === "function") addedDebts.forEach(debt => bzSaveDebt(debt));
        if (mergedTmpl.length > existing.templates.length && typeof bzSaveTemplates === "function") bzSaveTemplates(mergedTmpl);
        if (mergedOrders.length > existing.orders.length && typeof bzSaveOrders === "function") bzSaveOrders(mergedOrders);
        if (typeof bzSaveCashInEntry === "function") addedCashIn.forEach(c => bzSaveCashInEntry(c));
        if (typeof bzSaveSupplier === "function") addedSups.forEach(s => bzSaveSupplier(s));
        if (typeof bzSaveDebtPayment === "function") addedPays.forEach(p => bzSaveDebtPayment(p));
        if (data.debtWhoMap && typeof bzSaveDebtWhoMap === "function") bzSaveDebtWhoMap(mergedWhoMap);

        localStorage.setItem("bz_history",       JSON.stringify(mergedHistory));
        localStorage.setItem("bz_debts",         JSON.stringify(mergedDebts));
        localStorage.setItem("bz_templates",     JSON.stringify(mergedTmpl));
        localStorage.setItem("bz_orders",        JSON.stringify(mergedOrders));
        localStorage.setItem("bz_cash_in",       JSON.stringify(mergedCashIn));
        localStorage.setItem("bz_suppliers",     JSON.stringify(mergedSups));
        localStorage.setItem("bz_debt_payments", JSON.stringify(mergedPays));
        localStorage.setItem("bz_debt_who_map",  JSON.stringify(mergedWhoMap));
        if (data.cashBalance != null) setCashBalance(data.cashBalance);
        if (data.cardBalance != null) setCardBalance(data.cardBalance);
        if (data.tgToken) localStorage.setItem("bz_tg_token", data.tgToken);
        if (data.tgChat)  localStorage.setItem("bz_tg_chat",  data.tgChat);

        const incEl = document.getElementById("income");
        if (incEl) incEl.value = fmt(getCashBalance()) + " сўм";
        const cardIncEl = document.getElementById("cardIncome");
        if (cardIncEl) cardIncEl.value = fmt(getCardBalance()) + " сўм";

        renderTemplates(); renderOrders(); renderSupplierQuickChips(); loadAllDebts(); renderAllDebts(); updateStats();
        updateTgPill(); renderHistory(); updateDashboard();
        showToast(`✅ Тикланди! Тарих: +${mergedHistory.length - existing.history.length} та, Қарз: +${mergedDebts.length - existing.debts.length} та`);
      } catch(err) {
        showToast("❌ Хатолик: " + err.message);
      }
    };
    reader.readAsText(file);
  };
  input.click();
}





/* ══════════════════════════════════════════
   🔔 ПУШ НОТИФИКАЦИЯ
══════════════════════════════════════════ */
function updateNotifUI() {
  const enabled = localStorage.getItem("bz_notif_enabled") === "1";
  const time    = localStorage.getItem("bz_notif_time") || "08:00";
  const badge   = document.getElementById("notif-badge");
  const enBtn   = document.getElementById("notifEnableBtn");
  const disBtn  = document.getElementById("notifDisableBtn");
  const status  = document.getElementById("notifStatus");
  const timeEl  = document.getElementById("notifTime");
  if (timeEl) timeEl.value = time;
  if (badge)  { badge.textContent = enabled ? "ON" : "OFF"; badge.style.background = enabled ? "var(--green)" : "var(--text2)"; }
  if (enBtn)  enBtn.style.display  = enabled ? "none" : "";
  if (disBtn) disBtn.style.display = enabled ? "" : "none";
  if (status) status.textContent   = enabled ? `✅ Ҳар куни соат ${time} да эслатма келади` : "Эслатма ўчирилган";
}

async function enableNotifications() {
  if (!("Notification" in window)) { showToast("⚠️ Браузер нотификацияни қўллаб-қувватламайди"); return; }
  if (!("serviceWorker" in navigator)) { showToast("⚠️ Service Worker керак"); return; }

  const perm = await Notification.requestPermission();
  if (perm !== "granted") { showToast("⚠️ Рухсат берилмади. Браузер созламаларини текширинг"); return; }

  const time = document.getElementById("notifTime").value || "08:00";
  localStorage.setItem("bz_notif_enabled", "1");
  localStorage.setItem("bz_notif_time", time);
  updateNotifUI();
  scheduleNotification(time);
  showToast("🔔 Эслатма ёқилди! Ҳар куни " + time + " да");
}

let _notifTimer = null;

function disableNotifications() {
  localStorage.setItem("bz_notif_enabled", "0");
  clearTimeout(_notifTimer);
  _notifTimer = null;
  updateNotifUI();
  showToast("🔕 Эслатма ўчирилди");
}

function scheduleNotification(timeStr) {
  clearTimeout(_notifTimer);
  _notifTimer = null;
  // Бугун учун вақт ҳисоблаш
  const [h, m] = timeStr.split(":").map(Number);
  const now    = new Date();
  const target = new Date();
  target.setHours(h, m, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1); // Эртага

  const msUntil = target - now;
  const templates = getTemplates();
  const msg = templates.length
    ? `🛒 Бозорга бориш вақти! Шаблонда ${templates.length} та товар бор.`
    : "🛒 Бугун бозорга боришни унутманг!";

  _notifTimer = setTimeout(() => {
    if (Notification.permission === "granted" && localStorage.getItem("bz_notif_enabled") === "1") {
      new Notification("BOZORLIK 🛒", { body: msg, icon: "icon-192.png" });
      // Кейинги кун учун қайта режалаштириш
      scheduleNotification(localStorage.getItem("bz_notif_time") || "08:00");
    }
  }, msUntil);
}

function initNotifications() {
  updateNotifUI();
  if (localStorage.getItem("bz_notif_enabled") === "1" && Notification.permission === "granted") {
    scheduleNotification(localStorage.getItem("bz_notif_time") || "08:00");
  }
}

/* ══════════════════════════════════════════
   📊 ОЙМА-ОЙ СОЛИШТИРИШ
══════════════════════════════════════════ */
let monthCompareChartInst = null;

function renderMonthCompare() {
  const h = safeGetJSON("bz_history", []);
  const monthMap = {};

  h.forEach(entry => {
    const ym = (entry.date || "").slice(0, 7); // "2025-05"
    if (!ym) return;
    monthMap[ym] = (monthMap[ym] || 0) + entryTotalSpent(entry);
  });

  const months = Object.keys(monthMap).sort();
  const infoEl = document.getElementById("monthCompareInfo");

  if (months.length < 2) {
    if (monthCompareChartInst) { monthCompareChartInst.destroy(); monthCompareChartInst = null; }
    if (infoEl) infoEl.innerHTML = `<span style="color:var(--text2)">Солиштириш учун камида 2 ой тарих керак</span>`;
    return;
  }

  // Охирги 2 ой солиштириш
  const lastM  = months[months.length - 1];
  const prevM  = months[months.length - 2];
  const lastV  = monthMap[lastM];
  const prevV  = monthMap[prevM];
  const diff   = lastV - prevV;
  const pct    = prevV > 0 ? ((diff / prevV) * 100).toFixed(1) : 0;
  const arrow  = diff > 0 ? "📈" : diff < 0 ? "📉" : "➡️";
  const color  = diff > 0 ? "var(--red)" : diff < 0 ? "var(--green)" : "var(--text2)";

  if (infoEl) infoEl.innerHTML = `
    <span style="color:${color};font-size:1rem;font-weight:700">${arrow} ${diff > 0 ? "+" : ""}${fmt(diff)} сўм (${pct}%)</span><br/>
    <span style="color:var(--text2);font-size:.8rem">${fmtMonth(prevM)}: ${fmt(prevV)} сўм → ${fmtMonth(lastM)}: ${fmt(lastV)} сўм</span>`;

  const isDark = document.body.classList.contains("dark");
  const tc = isDark ? "#94a3b8" : "#6b7280";
  const gc = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";

  if (monthCompareChartInst) monthCompareChartInst.destroy();
  if (typeof Chart === "undefined") return;
  const ctx = document.getElementById("monthCompareChart");
  if (!ctx) return;

  monthCompareChartInst = new Chart(ctx.getContext("2d"), {
    type: "bar",
    data: {
      labels: months.map(fmtMonth),
      datasets: [{
        label: "Жами харажат",
        data: months.map(m => monthMap[m]),
        backgroundColor: months.map((m, i) => i === months.length - 1 ? "rgba(37,99,235,0.8)" : "rgba(37,99,235,0.35)"),
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => fmt(c.raw) + " сўм" } } },
      scales: {
        x: { ticks: { color: tc }, grid: { color: gc } },
        y: { ticks: { color: tc, callback: v => fmt(v) }, grid: { color: gc } }
      }
    }
  });
}

function fmtMonth(ym) {
  const months = ["Янв","Фев","Мар","Апр","Май","Июн","Июл","Авг","Сен","Окт","Ноя","Дек"];
  const [y, m] = ym.split("-");
  return (months[parseInt(m) - 1] || m) + " " + y;
}

/* ══════════════════════════════════════════
   🧾 ЧЕК / КВИТАНЦИЯ
══════════════════════════════════════════ */
let lastReceiptData = null;

function showReceipt() {
  if (!lastReceiptData) { showToast("⚠️ Аввал тугатиш керак"); return; }
  const d = lastReceiptData;
  const cashLines = (d.cashItems || []).map((it, i) =>
    `<tr>
      <td>${i+1}. ${esc(it.name)}${it.kg ? " " + esc(formatQty(it)) : ""}</td>
      <td style="text-align:right;white-space:nowrap">${(it.unitPrice && it.kg) ? fmt(it.unitPrice) + " × " + esc(formatQty(it)) + " = " : ""}${fmt(it.totalPrice)} сўм</td>
    </tr>`).join("");

  const cardLines = (d.cardItems || []).map((it, i) =>
    `<tr style="color:var(--purple)">
      <td>💳 ${i+1}. ${esc(it.name)}${it.kg ? " " + esc(formatQty(it)) : ""}</td>
      <td style="text-align:right;white-space:nowrap">${(it.unitPrice && it.kg) ? fmt(it.unitPrice) + " × " + esc(formatQty(it)) + " = " : ""}${fmt(it.totalPrice)} сўм</td>
    </tr>`).join("");

  const extraLines = (d.extraExpenses || []).map((x, i) =>
    `<tr>
      <td>🚚 ${i+1}. ${esc(x.label)}</td>
      <td style="text-align:right;white-space:nowrap">${fmt(x.amount)} сўм</td>
    </tr>`).join("");

  const extraTot = d.extraTotal || (d.extraExpenses || []).reduce((s,x)=>s+(x.amount||0),0);

  document.getElementById("receiptContent").innerHTML = `
    <div class="receipt-header">
      <div class="receipt-logo">🛒</div>
      <div class="receipt-title">BOZORLIK</div>
      <div class="receipt-sub">${esc(d.market)} · ${fmtD(d.date)} ${d.time || ""}</div>
    </div>
    <div class="receipt-divider">────────────────────</div>
    ${cashLines ? `<div style="font-size:.7rem;color:var(--text2);margin-bottom:3px;font-weight:600">💰 НАҚД</div><table class="receipt-table">${cashLines}</table>` : ""}
    ${cardLines ? `<div style="font-size:.7rem;color:var(--purple);margin:5px 0 3px;font-weight:600">💳 КАРТА</div><table class="receipt-table">${cardLines}</table>` : ""}
    ${extraLines ? `<div style="font-size:.7rem;color:var(--orange);margin:5px 0 3px;font-weight:600">🚚 ҚЎШИМЧА ХАРАЖАТЛАР</div><table class="receipt-table">${extraLines}</table>` : ""}
    <div class="receipt-divider">────────────────────</div>
    <div class="receipt-row"><span>Нақд касса:</span><span>${fmt(d.cashBalance)} сўм</span></div>
    ${d.cardBalance ? `<div class="receipt-row" style="color:var(--purple)"><span>Карта:</span><span>${fmt(d.cardBalance)} сўм</span></div>` : ""}
    ${d.cashTotal ? `<div class="receipt-row"><span>Нақд харажат:</span><span>${fmt(d.cashTotal)} сўм</span></div>` : ""}
    ${d.cardTotal ? `<div class="receipt-row" style="color:var(--purple)"><span>Карта харажат:</span><span>${fmt(d.cardTotal)} сўм</span></div>` : ""}
    ${extraTot ? `<div class="receipt-row" style="color:var(--orange)"><span>Қўшимча харажат:</span><span>${fmt(extraTot)} сўм</span></div>` : ""}
    <div class="receipt-row total-row"><span>Жами харажат:</span><span>${fmt((d.cashTotal||0)+(d.cardTotal||0)+extraTot)} сўм</span></div>
    <div class="receipt-row remain-row"><span>Нақд қолдиқ:</span><span>${fmt(d.balance)} сўм</span></div>
    ${d.note ? `<div class="receipt-note">📝 ${esc(d.note)}</div>` : ""}
    <div class="receipt-footer">Rahmat! 🙏</div>`;

  document.getElementById("receiptModal").classList.add("open");
}

function closeReceiptModal(e) {
  if (!e || e.target === document.getElementById("receiptModal"))
    document.getElementById("receiptModal").classList.remove("open");
}

async function shareReceipt() {
  if (!lastReceiptData) return;
  const d = lastReceiptData;
  const cashLines = (d.cashItems || []).map((it, i) =>
    `${i+1}. ${it.name}${it.kg ? " " + formatQty(it) : ""}${it.unitPrice ? " (" + fmt(it.unitPrice) + ")" : ""} — ${fmt(it.totalPrice)} сўм`).join("\n");
  const cardLines = (d.cardItems || []).map((it, i) =>
    `💳${i+1}. ${it.name}${it.kg ? " " + formatQty(it) : ""}${it.unitPrice ? " (" + fmt(it.unitPrice) + ")" : ""} — ${fmt(it.totalPrice)} сўм`).join("\n");
  const extraLines = (d.extraExpenses || []).map((x, i) =>
    `🚚${i+1}. ${x.label} — ${fmt(x.amount)} сўм`).join("\n");
  const extraTot = d.extraTotal || (d.extraExpenses || []).reduce((s,x)=>s+(x.amount||0),0);

  let text = `🧾 ЧЕК — BOZORLIK\n📍 ${d.market} · ${fmtD(d.date)} ${d.time||""}\n${"─".repeat(24)}\n`;
  if (cashLines) text += `💰 НАҚД:\n${cashLines}\n`;
  if (cardLines) text += `\n💳 КАРТА:\n${cardLines}\n`;
  if (extraLines) text += `\n🚚 ҚЎШИМЧА ХАРАЖАТЛАР:\n${extraLines}\n`;
  text += `${"─".repeat(24)}\n`;
  text += `💵 Нақд касса: ${fmt(d.cashBalance)} сўм\n`;
  if (d.cardBalance) text += `💳 Карта: ${fmt(d.cardBalance)} сўм\n`;
  if (d.cashTotal) text += `💰 Нақд харажат: ${fmt(d.cashTotal)} сўм\n`;
  if (d.cardTotal) text += `💳 Карта харажат: ${fmt(d.cardTotal)} сўм\n`;
  if (extraTot) text += `🚚 Қўшимча харажат: ${fmt(extraTot)} сўм\n`;
  text += `🛒 Жами: ${fmt((d.cashTotal||0)+(d.cardTotal||0)+extraTot)} сўм\n`;
  text += `✅ Нақд қолдиқ: ${fmt(d.balance)} сўм`;
  if (d.note) text += `\n📝 ${d.note}`;

  const tgToken = localStorage.getItem("bz_tg_token");
  const tgChat  = localStorage.getItem("bz_tg_chat");
  if (!tgToken || !tgChat) { showToast("⚠️ Телеграм улаш керак"); return; }

  try {
    const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: tgChat, text })
    });
    const data = await res.json();
    if (data && data.ok) {
      showToast("✈️ Чек Телеграмга юборилди!");
      closeReceiptModal();
    } else {
      showToast("⚠️ TG: " + (data?.description || "Хатолик"));
    }
  } catch(e) {
    showToast("❌ Хатолик: " + e.message);
  }
}


/* ══════════════════════════════════════════
   🏠 БОШ САҲИФА ВИДЖЕТИ (DASHBOARD)
══════════════════════════════════════════ */
function updateDashboard() {
  const kassa = getCashBalance();
  const card  = getCardBalance();
  const h     = safeGetJSON("bz_history", []);

  // Танланган сана бўйича умумий расход (нақд + карта)
  const targetDate = getPurchaseDate();
  const isToday    = targetDate === today();
  const daySpent   = h.filter(e => e.date === targetDate)
                      .reduce((s, e) => s + entryTotalSpent(e), 0);

  // Охирги бозор
  // Eng so'nggi yozuvni date+time bo'yicha topamiz
  const last = h.length ? h.reduce((a, b) => {
    const ka = (a.date || "") + (a.time || "");
    const kb = (b.date || "") + (b.time || "");
    return kb > ka ? b : a;
  }) : null;
  const lastMkt = last ? (last.market || "—") + " " + fmtD(last.date) : "—";

  const kwEl    = document.getElementById("dw-kassa");
  const cardEl  = document.getElementById("dw-card");
  const twLblEl = document.getElementById("dw-today-label");
  const twEl    = document.getElementById("dw-today");
  const lwEl    = document.getElementById("dw-last");

  if (kwEl)    kwEl.textContent    = fmt(kassa) + " сўм";
  if (cardEl)  cardEl.textContent  = fmt(card)  + " сўм";
  if (twLblEl) twLblEl.textContent = isToday ? "📅 Расход" : "📅 " + fmtD(targetDate).slice(0, 5) + " расход";
  if (twEl)    twEl.textContent    = fmt(daySpent) + " сўм";
  if (lwEl)    lwEl.textContent    = lastMkt;
}

/* ══════════════════════════════════════════
   🎤 ОВОЗЛИ КИРИТИШ
══════════════════════════════════════════ */
let recognition = null;
let voiceActive = false;

function toggleVoice() {
  if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
    showToast("⚠️ Браузер овозни қўллаб-қувватламайди. Chrome ишлатинг.");
    return;
  }
  if (voiceActive) {
    stopVoice();
  } else {
    startVoice();
  }
}

function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SR();
  recognition.lang = "uz-UZ";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    voiceActive = true;
    document.getElementById("micBtn").textContent = "⏹";
    document.getElementById("micBtn").style.background = "var(--red)";
    const vs = document.getElementById("voiceStatus");
    if (vs) vs.style.display = "block";
  };

  recognition.onresult = e => {
    let transcript = e.results[0][0].transcript;
    const norm = bzNormalizeSpokenText(transcript);
    const inp = document.getElementById("cashInp");
    if (inp) { inp.value = norm; inp.focus(); }
    showToast("🎤 " + norm);
    stopVoice();
  };

  recognition.onerror = () => { stopVoice(); showToast("⚠️ Овоз танилмади, яна уриниб кўринг"); };
  recognition.onend   = () => stopVoice();
  recognition.start();
}

function stopVoice() {
  voiceActive = false;
  if (recognition) { try { recognition.stop(); } catch(e) {} recognition = null; }
  const btn = document.getElementById("micBtn");
  if (btn) { btn.textContent = "🎤"; btn.style.background = ""; }
  const vs = document.getElementById("voiceStatus");
  if (vs) vs.style.display = "none";
}

/* ── ОВОЗ МАТНИНИ ТОЗАЛАШ ВА НОРМАЛЛАШТИРИШ ── */
function bzNormalizeSpokenText(t) {
  if (!t) return "";
  let s = t.toLowerCase();
  const pairs = [
    [/ўн беш минг|o'?n besh ming/gi, "15000"],
    [/ўн минг|o'?n ming/gi, "10000"],
    [/йигирма беш минг|yigirma besh ming/gi, "25000"],
    [/йигирма минг|yigirma ming/gi, "20000"],
    [/ўттиз беш минг|o'?ttiz besh ming/gi, "35000"],
    [/ўттиз минг|o'?ttiz ming/gi, "30000"],
    [/қирқ беш минг|qirq besh ming/gi, "45000"],
    [/қирқ минг|qirq ming/gi, "40000"],
    [/эллик минг|ellik ming/gi, "50000"],
    [/олтмиш минг|oltmysh ming|oltmish ming/gi, "60000"],
    [/етмиш минг|yetmish ming/gi, "70000"],
    [/саксон минг|sakson ming/gi, "80000"],
    [/тўқсон минг|to'?qson ming/gi, "90000"],
    [/юз минг|yuz ming/gi, "100000"],
    [/икки юз минг|ikki yuz ming/gi, "200000"],
    [/уч юз минг|uch yuz ming/gi, "300000"],
    [/тўрт юз минг|to'?rt yuz ming/gi, "400000"],
    [/беш юз минг|besh yuz ming/gi, "500000"],
    [/бир миллион|bir million/gi, "1000000"],
    [/минг|ming/gi, "000"],
    [/ўн килограмм|ўн кило|o'?n kg|o'?n kilo/gi, "10кг"],
    [/беш килограмм|беш кило|besh kg|besh kilo/gi, "5кг"],
    [/йигирма килограмм|yigirma kg/gi, "20кг"],
    [/бир килограмм|бир кило|bir kg|bir kilo/gi, "1кг"],
    [/ярим килограмм|ярим кило|yarim kilo/gi, "0.5кг"],
    [/килограмм|кило|kilogramm|kilo/gi, "кг"],
    [/литр|litr/gi, "л"],
    [/қоп|коп|qop|kop/gi, "қоп"],
    [/ящик|yashik/gi, "ящик"],
    [/дона|dona/gi, "дона"],
    [/пачка|pachka/gi, "пачка"],
    [/блок|blok/gi, "блок"],
    [/банка|banka/gi, "банка"],
    [/боғ|bog'|bogʻ|bog/gi, "боғ"]
  ];
  pairs.forEach(([rgx, repl]) => { s = s.replace(rgx, repl); });
  s = s.replace(/(\d)\s+(\d{3})(?!\d)/g, "$1$2");
  return s.trim();
}

/* ── ҚАРЗЛАР УЧУН ОВОЗЛИ КИРИТИШ ── */
let debtVoiceActive = false;
let debtRecognition = null;

function toggleDebtVoice() {
  if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
    showToast("⚠️ Браузер овозни қўллаб-қувватламайди. Chrome ишлатинг.");
    return;
  }
  if (debtVoiceActive) {
    stopDebtVoice();
  } else {
    startDebtVoice();
  }
}

function startDebtVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  debtRecognition = new SR();
  debtRecognition.lang = "uz-UZ";
  debtRecognition.interimResults = false;
  debtRecognition.continuous = false;

  debtRecognition.onstart = () => {
    debtVoiceActive = true;
    const btn = document.getElementById("debtMicBtn");
    if (btn) { btn.textContent = "⏹"; btn.style.background = "var(--red)"; btn.style.color = "#fff"; }
    const vs = document.getElementById("debtVoiceStatus");
    if (vs) vs.style.display = "block";
  };

  debtRecognition.onresult = e => {
    let transcript = e.results[0][0].transcript;
    const norm = bzNormalizeSpokenText(transcript);
    const inp = document.getElementById("debtInp");
    if (inp) {
      inp.value = norm;
      onDebtInputChange();
      inp.focus();
    }
    showToast("🎤 " + norm);
    stopDebtVoice();
  };

  debtRecognition.onerror = () => {
    stopDebtVoice();
    showToast("⚠️ Овоз танилмади, қайта уриниб кўринг");
  };
  debtRecognition.onend = () => stopDebtVoice();
  debtRecognition.start();
}

function stopDebtVoice() {
  debtVoiceActive = false;
  if (debtRecognition) {
    try { debtRecognition.stop(); } catch(e) {}
    debtRecognition = null;
  }
  const btn = document.getElementById("debtMicBtn");
  if (btn) { btn.textContent = "🎤"; btn.style.background = ""; btn.style.color = "var(--blue)"; }
  const vs = document.getElementById("debtVoiceStatus");
  if (vs) vs.style.display = "none";
}

/* ══════════════════════════════════════════
   🤖 BOZORLIK AI AGENTI (SMART ASSISTANT)
══════════════════════════════════════════ */
let aiVoiceActive = false;
let aiRecognition = null;

function bzUpdateAiStatusBadge() {
  const sub = document.getElementById("aiStatusSubtitle");
  if (!sub) return;
  const hasKey = Boolean(localStorage.getItem("bz_ai_key"));
  sub.textContent = hasKey ? "● Oflayn + Claude AI faol" : "● Oflayn aqlli yordamchi faol";
}

function toggleAiSettings() {
  const panel = document.getElementById("aiSettingsPanel");
  if (!panel) return;
  const open = panel.style.display !== "none";
  panel.style.display = open ? "none" : "flex";
  if (!open) {
    const keyInp = document.getElementById("aiApiKeyInp");
    if (keyInp) keyInp.value = localStorage.getItem("bz_ai_key") || "";
  }
}

function saveAiApiKey() {
  const keyInp = document.getElementById("aiApiKeyInp");
  const val = keyInp ? keyInp.value.trim() : "";
  if (val) {
    localStorage.setItem("bz_ai_key", val);
    showToast("✅ API kalit saqlandi");
  } else {
    localStorage.removeItem("bz_ai_key");
    showToast("🗑️ API kalit o'chirildi");
  }
  const panel = document.getElementById("aiSettingsPanel");
  if (panel) panel.style.display = "none";
  bzUpdateAiStatusBadge();
}

function clearAiApiKey() {
  localStorage.removeItem("bz_ai_key");
  const keyInp = document.getElementById("aiApiKeyInp");
  if (keyInp) keyInp.value = "";
  const panel = document.getElementById("aiSettingsPanel");
  if (panel) panel.style.display = "none";
  bzUpdateAiStatusBadge();
  showToast("🗑️ API kalit o'chirildi");
}

function bzClearAiChat() {
  const feed = document.getElementById("aiChatFeed");
  if (!feed) return;
  feed.innerHTML = `<div class="ai-msg bot">
    Salom! Men <b>Bozorlik AI Agenti</b>man 🤖.<br/>
    Tsex xaridlari bo'yicha buyruq yoki savol bering:<br/>
    • <i>"Rahbardan 2 million kassa qo'sh"</i><br/>
    • <i>"Zakazga un 5qop, piyoz 30kg qo'sh"</i><br/>
    • <i>"Go'sht 5kg 500000, yo'l kira 30000 qo'sh"</i><br/>
    • <i>"Aliga 50000 qarz yoz"</i> / <i>"Ali akaga 200000 qarz to'ladim"</i><br/>
    • <i>"Bugungi sverka"</i> / <i>"Go'sht necha pul edi?"</i>
  </div>`;
  showToast("🗑️ Chat tozalandi");
}

function openAiAgentModal() {
  const m = document.getElementById("aiAgentModal");
  if (m) {
    m.classList.add("open");
    bzUpdateAiStatusBadge();
    setTimeout(() => {
      const inp = document.getElementById("aiInput");
      if (inp) inp.focus();
    }, 200);
  }
}

function closeAiAgentModal(e) {
  if (!e || e.target === document.getElementById("aiAgentModal")) {
    const m = document.getElementById("aiAgentModal");
    if (m) m.classList.remove("open");
    stopAiVoice();
  }
}

function bzAiQuickPrompt(txt) {
  const inp = document.getElementById("aiInput");
  if (inp) {
    inp.value = txt;
    bzSendAiMessage();
  }
}

function bzAiAppendMessage(role, htmlText) {
  const feed = document.getElementById("aiChatFeed");
  if (!feed) return;
  const div = document.createElement("div");
  div.className = "ai-msg " + role;
  div.innerHTML = htmlText;
  feed.appendChild(div);
  feed.scrollTop = feed.scrollHeight;
}

async function bzSendAiMessage() {
  const inp = document.getElementById("aiInput");
  if (!inp) return;
  const q = inp.value.trim();
  if (!q) return;

  inp.value = "";
  bzAiAppendMessage("user", esc(q));

  const feed = document.getElementById("aiChatFeed");
  const typingDiv = document.createElement("div");
  typingDiv.className = "ai-msg bot";
  typingDiv.id = "aiTypingIndicator";
  typingDiv.innerHTML = "🤖 <i>O'ylayapman...</i>";
  if (feed) {
    feed.appendChild(typingDiv);
    feed.scrollTop = feed.scrollHeight;
  }

  try {
    const answer = await bzProcessAiAgent(q);
    typingDiv.remove();
    bzAiAppendMessage("bot", answer);
  } catch(e) {
    typingDiv.remove();
    bzAiAppendMessage("bot", "⚠️ Xatolik yuz berdi: " + esc(e.message));
  }
}

function toggleAiVoice() {
  if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
    showToast("⚠️ Браузер овозни қўллаб-қувватламайди.");
    return;
  }
  if (aiVoiceActive) {
    stopAiVoice();
  } else {
    startAiVoice();
  }
}

function startAiVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  aiRecognition = new SR();
  aiRecognition.lang = "uz-UZ";
  aiRecognition.interimResults = false;
  aiRecognition.continuous = false;

  aiRecognition.onstart = () => {
    aiVoiceActive = true;
    const btn = document.getElementById("aiMicBtn");
    if (btn) { btn.textContent = "⏹"; btn.style.background = "var(--red)"; btn.style.color = "#fff"; }
  };

  aiRecognition.onresult = e => {
    let transcript = e.results[0][0].transcript;
    const norm = bzNormalizeSpokenText(transcript);
    const inp = document.getElementById("aiInput");
    if (inp) inp.value = norm;
    stopAiVoice();
    bzSendAiMessage();
  };

  aiRecognition.onerror = () => { stopAiVoice(); showToast("⚠️ Овоз танилмади, қайта уриниб кўринг"); };
  aiRecognition.onend   = () => stopAiVoice();
  aiRecognition.start();
}

function stopAiVoice() {
  aiVoiceActive = false;
  if (aiRecognition) {
    try { aiRecognition.stop(); } catch(e) {}
    aiRecognition = null;
  }
  const btn = document.getElementById("aiMicBtn");
  if (btn) { btn.textContent = "🎤"; btn.style.background = ""; btn.style.color = "var(--blue)"; }
}

/* AI NLP yordamchilari */
function bzAiExpandNumbers(str) {
  if (!str) return "";
  let s = String(str);
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*(?:million|миллион|mln|млн)\b/gi, (_, n) => String(Math.round(parseFloat(n.replace(",", ".")) * 1000000)));
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*(?:ming|минг)\b/gi, (_, n) => String(Math.round(parseFloat(n.replace(",", ".")) * 1000)));
  s = s.replace(/\b(?:million|миллион|mln|млн)\b/gi, "1000000");
  return s;
}
function bzIsExtraExpenseLabel(name) {
  return /yo'?l\s*kira|йўл\s*кира|taksi|такси|dostavka|доставка|arava|арава|yukchi|юкчи|paket|пакет|benzin|бензин|proezd|проезд|\bkira\b|\bкира\b/i.test(String(name || ""));
}
function bzAiParseDateHint(q) {
  const mIso = q.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (mIso && isValidDateStr(mIso[1])) return { date: mIso[1], label: fmtD(mIso[1]) };
  const mDot = q.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/);
  if (mDot) {
    const iso = `${mDot[3]}-${String(mDot[2]).padStart(2, "0")}-${String(mDot[1]).padStart(2, "0")}`;
    if (isValidDateStr(iso)) return { date: iso, label: fmtD(iso) };
  }
  if (/kecha|кеча/i.test(q)) {
    const now = new Date();
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const ds = toLocalDateStr(yest);
    return { date: ds, label: "Kecha (" + fmtD(ds) + ")" };
  }
  if (/bugun|бугун/i.test(q)) {
    const ds = today();
    return { date: ds, label: "Bugun (" + fmtD(ds) + ")" };
  }
  return null;
}

/* AI Agentning ichki tahliliy va boshqaruv mexanizmi */
async function bzProcessAiAgent(query) {
  const expanded = bzAiExpandNumbers(query).trim();
  const q = expanded.toLowerCase();
  const hist = safeGetJSON("bz_history", []);
  const debts = safeGetJSON("bz_debts", []);
  const cashBal = typeof getCashBalance === "function" ? getCashBalance() : 0;
  const cardBal = typeof getCardBalance === "function" ? getCardBalance() : 0;
  const t = today();

  // 1. SVERKA: Ko'rsatish yoki Telegramga yuborish
  if (/sverka|сверка|kunlik\s+hisobot|кунлик\s+ҳисобот/i.test(q)) {
    const hint = bzAiParseDateHint(q);
    const targetDate = hint ? hint.date : getPurchaseDate();
    const rep = buildSverkaReport(targetDate);
    if (/tg|telegram|телеграм|yubor|юбор|jo'?nat|жўнат/i.test(q)) {
      const cfg = getTG();
      if (!cfg.token || !cfg.chatId) {
        return "⚠️ Telegram ulanmagan. Yuqoridagi <b>TG</b> tugmasi orqali token va Chat ID kiriting.";
      }
      await sendTGText(rep);
      return `✈️ <b>${fmtD(targetDate)}</b> sverkasi Telegramga yuborildi!<pre style="white-space:pre-wrap;font-size:.76rem;margin-top:6px;font-family:inherit">${esc(rep)}</pre>`;
    }
    return `<pre style="white-space:pre-wrap;font-size:.78rem;margin:0;font-family:inherit">${esc(rep)}</pre><button type="button" class="ai-inline-btn" onclick="bzAiQuickPrompt('Sverkani Telegramga yubor')">✈️ TG ga yuborish</button>`;
  }

  // 2. ZAKAZLAR: Qo'shish yoki ko'rish
  if (/zakaz|заказ|buyurtma|буюртма|ro'?yxat|рўйхат/i.test(q)) {
    if (/(?:^|[\s,])(?:qo'?sh(?:ib\s*qo'?y|ildi)?|қўш(?:иб\s*қўй|илди)?|yoz(?:ib\s*qo'?y|ildi|ing)?|ёз(?:иб\s*қўй|илди|инг)?|kirit(?:ing)?|кирит(?:инг)?|\+)(?=[\s,]|$)/i.test(q)) {
      const clean = expanded
        .replace(/(?:^|[\s,])(?:zakazga|заказга|buyurtmaga|буюртмага|ro'?yxatga|рўйхатга|zakazlar|заказлар|zakaz|заказ|buyurtma|буюртма|ro'?yxat|рўйхат|qo'?shib\s*qo'?y|қўшиб\s*қўй|qo'?sh|қўш|yozib\s*qo'?y|ёзиб\s*қўй|yoz|ёз|kirit|кирит|\+)(?=[\s,;]|$)/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      const parts = clean.split(/[,\n;]+/).map(s => s.trim()).filter(s => s.length >= 2);
      if (parts.length) {
        const orders = getOrders();
        parts.forEach(txt => {
          orders.push({ id: bzNextId(), text: txt, done: false, boughtPrice: null, createdAt: getPurchaseDate() });
        });
        saveOrders(orders);
        renderOrders();
        bzHaptic("success");
        return `📝 Zakaz ro'yxatiga <b>${parts.length} ta</b> mahsulot qo'shildi:<br>${parts.map(p => "• " + esc(p)).join("<br>")}`;
      }
    }
    const orders = getOrders();
    if (!orders.length) return "📝 Zakaz ro'yxati hozircha bo'sh. <i>\"Zakazga un 5qop, piyoz 30kg qo'sh\"</i> deb yozing.";
    const pending = orders.filter(o => !o.done);
    const done = orders.filter(o => o.done);
    let html = `<b>📝 Zakazlar (${done.length}/${orders.length} bajarilgan):</b><br><br>`;
    if (pending.length) html += `<b>Olinmagan:</b><br>` + pending.map(o => `• ⬜ ${esc(o.text)}`).join("<br>") + "<br>";
    if (done.length) html += `<br><b>Olingan:</b><br>` + done.slice(0, 8).map(o => `• ✅ ${esc(o.text)}${o.boughtPrice ? " — " + fmt(o.boughtPrice) + " сўм" : ""}`).join("<br>");
    return html;
  }

  // 3. KASSAGA KIRIM
  if (/kassa|касса|kirim|кирим/i.test(q) && /qo'?sh|қўш|kirit|кирит|oldim|олдим|olindi|олинди|berdi|берди|tushdi|тушди|\+/i.test(q)) {
    const amtMatch = expanded.replace(/(\d)\s+(?=\d{3}\b)/g, "$1").match(/\b(\d{3,})\b/);
    const amount = amtMatch ? parseInt(amtMatch[1], 10) : 0;
    if (amount >= 100) {
      const fromMatch = expanded.match(/([A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ'ʻʼ`-]+(?:\s+(?:ака|опа|ука|aka|opa|uka))?)(?:дан|dan)\b/i);
      const from = fromMatch ? bzFormatPersonName(fromMatch[1]) : "";
      const newBal = getCashBalance() + amount;
      setCashBalance(newBal);
      addCashInRecord(amount, from, "AI Agent", getPurchaseDate(), newBal);
      updateStats();
      updateDashboard();
      bzHaptic("success");
      return `💵 Kassaga <b>+${fmt(amount)} сўм</b>${from ? ` (👤 ${esc(from)})` : ""} qo'shildi!<br>Joriy kassa: <b>${fmt(newBal)} сўм</b>`;
    }
  }

  // 4. QARZ TO'LASH (qisman yoki to'liq, FIFO)
  if (/qarz|қарз/i.test(q) && /to'?la|тўла|yop|ёп|uzdi|узди|qaytar|қайтар/i.test(q)) {
    const amtMatch = expanded.replace(/(\d)\s+(?=\d{3}\b)/g, "$1").match(/\b(\d{3,})\b/);
    const payAmt = amtMatch ? parseInt(amtMatch[1], 10) : 0;
    if (payAmt >= 100) {
      loadAllDebts();
      const fromCash = !/kassadan\s*emas|кассадан\s*эмас|boshqa|бошқа/i.test(q);
      const cQ = bzCanonicalName(expanded);
      let targetWho = "";
      const uniqueDebtors = [...new Set(allDebtsArray.map(d => (d.who || "").trim()).filter(Boolean))];
      const matchedDebtor = uniqueDebtors
        .sort((a, b) => b.length - a.length)
        .find(w => cQ.includes(bzCanonicalName(w)));
      if (matchedDebtor) {
        targetWho = matchedDebtor;
      } else {
        const whoM = expanded.match(/([A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ'ʻʼ`-]+(?:\s+(?:ака|опа|ука|aka|opa|uka))?)(?:га|ga|ка|ka|қа|qa|дан|dan)\b/i);
        if (whoM) targetWho = bzFormatPersonName(whoM[1]);
        else if (uniqueDebtors.length === 1) targetWho = uniqueDebtors[0];
      }

      const cTarget = bzCanonicalName(targetWho);
      const candidates = allDebtsArray
        .filter(d => cTarget ? bzCanonicalName(d.who) === cTarget : true)
        .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
      if (!candidates.length) {
        return targetWho ? `⚠️ <b>${esc(targetWho)}</b> bo'yicha faol qarz topilmadi.` : "⚠️ Faol qarzlar topilmadi.";
      }

      let rem = payAmt;
      let totalPaid = 0;
      const now = new Date();
      const timeStr = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
      const pays = getDebtPayments();
      const paidDetails = [];

      for (const d of candidates) {
        if (rem <= 0) break;
        const idx = allDebtsArray.indexOf(d);
        if (idx < 0) continue;
        const chunk = Math.min(rem, d.totalPrice || 0);
        if (chunk <= 0) continue;
        const isFull = chunk === d.totalPrice;
        const rec = {
          id: bzNextId(),
          debtId: d.id,
          debtName: d.name,
          who: d.who || targetWho || "",
          market: d.market || "",
          amount: chunk,
          fromCash,
          date: getPurchaseDate(),
          time: timeStr,
          note: "AI Agent",
          fullPaid: isFull
        };
        if (typeof bzSaveDebtPayment === "function") bzSaveDebtPayment(rec);
        pays.unshift(rec);
        totalPaid += chunk;
        rem -= chunk;

        if (isFull) {
          allDebtsArray.splice(idx, 1);
          if (typeof bzDeleteDebt === "function") bzDeleteDebt(d);
          paidDetails.push(`✅ ${esc(d.name)} — ${fmt(chunk)} сўм (yopildi)`);
        } else {
          d.originalAmount = d.originalAmount || d.totalPrice;
          d.paidAmount = (d.paidAmount || 0) + chunk;
          d.totalPrice = d.totalPrice - chunk;
          const prevPays = Array.isArray(d.payments) ? d.payments : Object.values(d.payments || {});
          d.payments = [...prevPays, rec];
          if (typeof bzSaveDebt === "function") bzSaveDebt(d);
          paidDetails.push(`💵 ${esc(d.name)} — ${fmt(chunk)} сўм (qoldi: ${fmt(d.totalPrice)} сўм)`);
        }
      }

      if (totalPaid > 0) {
        saveDebtPayments(pays);
        saveAllDebtsToStorage();
        if (fromCash) setCashBalance(getCashBalance() - totalPaid);
        renderAllDebts();
        renderSupplierQuickChips();
        updateStats();
        updateDashboard();
        bzHaptic("success");
        return `✅ <b>${targetWho ? esc(targetWho) + " — " : ""}${fmt(totalPaid)} сўм</b> qarz to'landi${fromCash ? " (kassadan)" : ""}:<br>${paidDetails.join("<br>")}${rem > 0 ? `<br><i>Ortiqcha summa: ${fmt(rem)} сўм</i>` : ""}`;
      }
    }
  }

  // 5. QARZ QO'SHISH (tovarli yoki tovarsiz pul qarzi, ismni avtomatik aniqlash bilan)
  if (/qarz|қарз/i.test(q) && /(?:^|[\s,])(?:qo'?sh(?:ib\s*qo'?y|ildi)?|қўш(?:иб\s*қўй|илди)?|yoz(?:ib\s*qo'?y|ildi|ing)?|ёз(?:иб\s*қўй|илди|инг)?|berdim|бердим|berildi|берилди|oldim|олдим|oldi|олди|olindi|олинди|\+)(?=[\s,]|$)/i.test(q)) {
    const clean = expanded
      .replace(/(?:^|[\s,])(?:qarzga|қарзга|qarzni|қарзни|qarz|қарз|qo'?shib\s*qo'?y|қўшиб\s*қўй|qo'?shildi|қўшилди|qo'?sh|қўш|yozildi|ёзилди|yozib\s*qo'?y|ёзиб\s*қўй|yozing|ёзинг|yoz|ёз|berildi|берилди|berdim|бердим|oldim|олдим|oldi|олди|olindi|олинди|\+)(?=[\s,;]|$)/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const extracted = bzExtractDebtWhoFromText(clean, true);
    const parseTarget = extracted ? extracted.cleanText : clean;
    let p = parse(parseTarget);
    let who = extracted && extracted.who ? extracted.who : "";

    // Tovarsiz pul qarzi: "Aliga 50000", "Али акадан 200000" (lekin "Паприка 50000" tovar bo'lib qolsin)
    if (p && !p.kg && !who) {
      const mCash = p.name.match(/^([A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ'ʻʼ`-]+(?:\s+(?:ака|опа|ука|aka|opa|uka))?)(дан|dan|га|ga|ка|ka|қа|qa)$/i);
      if (mCash) {
        const stem = mCash[1].trim();
        const suf = mCash[2].toLowerCase();
        const cStem = bzCanonicalName(stem);
        const isKnown = bzCollectKnownDebtPeople().some(per => bzCanonicalName(per.name) === cStem);
        if (isKnown || suf === "dan" || suf === "дан" || suf === "ga" || suf === "га") {
          who = bzFormatPersonName(stem);
          p.name = "Қарз";
        }
      }
    }
    if (!p) {
      const cashOnly = clean.replace(/(\d)\s+(?=\d{3}\b)/g, "$1").match(/^([A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ'ʻʼ`-]+(?:\s+(?:ака|опа|ука|aka|opa|uka))?)(?:дан|dan|га|ga|ка|ka|қа|qa)?\s+(\d{3,})$/i);
      if (cashOnly) {
        who = bzFormatPersonName(cashOnly[1]);
        const amt = parseInt(cashOnly[2], 10);
        if (amt > 0) p = { name: "Қарз", kg: null, unit: null, unitPrice: null, totalPrice: amt };
      }
    }

    if (p) {
      const mkt = getMarket();
      if (!who && p.name !== "Қарз") {
        const pred = bzPredictDebtWhoByItem(p.name, mkt);
        who = pred ? pred.who : "";
      }
      loadAllDebts();
      const newDebt = {
        ...p,
        date: getPurchaseDate(),
        who,
        market: mkt,
        savedAt: today(),
        id: bzNextId()
      };
      if (typeof bzSaveDebt === "function") bzSaveDebt(newDebt);
      allDebtsArray.push(newDebt);
      saveAllDebtsToStorage();
      if (who && p.name !== "Қарз") bzLearnDebtWho(p.name, who, mkt);
      renderAllDebts();
      renderSupplierQuickChips();
      updateStats();
      bzHaptic("success");
      return `📋 <b>${esc(p.name)}</b>${who ? ` (👤 ${esc(who)})` : ""} — ${fmt(p.totalPrice)} сўм қарзлар рўйхатига қўшилди!<br>Жами барча қарзлар: <b>${fmt(allDebtsArray.reduce((s,d)=>s+d.totalPrice,0))} сўм</b>`;
    }
  }

  // 6. BITTA YOKI BIR NECHTA TOVAR / QO'SHIMCHA XARAJAT QO'SHISH
  const hasAddVerb = /(?:^|[\s,;])(?:qo'?sh(?:ib\s*qo'?y|ildi)?|қўш(?:иб\s*қўй|илди)?|yoz(?:ib\s*qo'?y|ildi|ing)?|ёз(?:иб\s*қўй|илди|инг)?|olindi|олинди|oldim|олдим|oldi|олди|berdim|бердим|ketdi|кетди|плюс|\+)(?=[\s,;]|$)/i.test(q);
  const hasMultiSep = /[,;\n]/.test(expanded);
  if (!/qarz|қарз|zakaz|заказ|kassa|касса/i.test(q) && (hasAddVerb || hasMultiSep)) {
    const rawSegs = expanded.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
    const addedCash = [];
    const addedExtra = [];
    rawSegs.forEach(seg => {
      const cleaned = seg
        .replace(/(?:^|\s)(?:naqdga|нақдга|kartaga|картага|naqd|нақд|karta|карта|qo'?shib\s*qo'?y|қўшиб\s*қўй|qo'?shildi|қўшилди|qo'?sh|қўш|yozildi|ёзилди|yozib\s*qo'?y|ёзиб\s*қўй|yozing|ёзинг|yoz|ёз|olindi|олинди|oldim|олдим|oldi|олди|berdim|бердим|ketdi|кетди|плюс|\+|qil)(?=\s|$)/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      const p = parse(cleaned);
      if (!p) return;
      if (bzIsExtraExpenseLabel(p.name)) {
        const label = p.name.charAt(0).toUpperCase() + p.name.slice(1);
        extraExpenses.push({ id: bzNextId(), label, amount: p.totalPrice, date: getPurchaseDate() });
        addedExtra.push({ label, amount: p.totalPrice });
      } else {
        p.seq = itemSeq++;
        p.market = getMarket();
        p.date = getPurchaseDate();
        cashItems.push(p);
        addedCash.push(p);
      }
    });
    if (addedCash.length || addedExtra.length) {
      if (addedCash.length) renderCash();
      if (addedExtra.length) renderExtraExpenses();
      updateStats();
      bzHaptic("success");
      let msg = "";
      if (addedCash.length) {
        msg += `✅ <b>Savatga qo'shildi (${addedCash.length} ta):</b><br>` +
          addedCash.map(p => `• ${esc(p.name)}${p.kg ? " " + esc(formatQty(p)) : ""} — ${fmt(p.totalPrice)} сўм`).join("<br>");
      }
      if (addedExtra.length) {
        msg += (msg ? "<br>" : "") + `🚚 <b>Qo'shimcha xarajat (${addedExtra.length} ta):</b><br>` +
          addedExtra.map(x => `• ${esc(x.label)} — ${fmt(x.amount)} сўм`).join("<br>");
      }
      const cartSum = cashItems.reduce((s, i) => s + i.totalPrice, 0) + extraExpenses.reduce((s, x) => s + (x.amount || 0), 0);
      msg += `<br>Joriy savat + qo'shimcha: <b>${fmt(cartSum)} сўм</b>`;
      return msg;
    }
  }

  // 7. HISOBOT EKSPORT (PDF / EXCEL)
  if (/eksport|экспорт|pdf|пдф|excel|эксель|csv|hisobot.*yukla|хисобот.*юкла/i.test(q)) {
    setTimeout(() => { openReportModal('month'); }, 400);
    return "📑 <b>Молиявий ҳисобот экспорт ойнаси очилди!</b><br>Ушбу ойнадан харажатлар ва қарзларни PDF ёки Excel (CSV) форматида юклаб олишингиз мумкин.";
  }

  // 8. QARZLAR TAHLILI (TG yuborish, aniq shaxs, bugungi qarz, tanlangan sana yoki hammasi — umumiy "bugun"dan oldin!)
  if (/qarz|қарз|kimda|кимда|qarzdor/i.test(q)) {
    if (/tg|telegram|телеграм|yubor|юбор|jo'?nat|жўнат/i.test(q)) {
      const hint = bzAiParseDateHint(q);
      const activeFilter = getDebtFilterDate();
      const targetDate = hint ? hint.date : activeFilter;
      const isDetailed = /batafsil|батафсил|tovarlar|товарлар/i.test(q);
      const cfg = getTG();
      if (!cfg.token || !cfg.chatId) {
        return "⚠️ Telegram ulanmagan. Yuqoridagi <b>TG</b> tugmasi orqali token va Chat ID kiriting.";
      }
      if (isDetailed && targetDate) {
        const rep = buildDateDebtsReport(targetDate, false);
        if (!rep) {
          return `📅 <b>${fmtD(targetDate)}</b> sanasida faol qarz topilmadi, shuning uchun Telegramga yuborilmadi.`;
        }
        const ok = await sendTGText(rep, "✈️ " + fmtD(targetDate) + " қарзлари Телеграмга юборилди!");
        if (!ok) {
          return `⚠️ <b>${fmtD(targetDate)}</b> qarzlarini Telegramga yuborib bo'lmadi.`;
        }
        return `✈️ <b>${fmtD(targetDate)}</b> qarzlari (batafsil) Telegramga yuborildi!<pre style="white-space:pre-wrap;font-size:.76rem;margin-top:6px;font-family:inherit">${esc(rep)}</pre>`;
      }
      const d = targetDate || today();
      const rep = buildDebtSummaryReport(d);
      const toastMsg = targetDate
        ? "✈️ " + fmtD(targetDate) + " қарз ҳисоботи Телеграмга юборилди!"
        : "✈️ Қарзлар ҳисоботи Телеграмга юборилди!";
      const ok = await sendTGText(rep, toastMsg);
      if (!ok) {
        return "⚠️ Qarzlar hisobotini Telegramga yuborib bo'lmadi.";
      }
      return `✈️ <b>${fmtD(d)}</b> qarz hisoboti Telegramga yuborildi!<pre style="white-space:pre-wrap;font-size:.76rem;margin-top:6px;font-family:inherit">${esc(rep)}</pre>`;
    }
    if (!debts.length) return "🎉 Ajoyib! Hozirda hech qanday qarzdorlik mavjud emas.";
    const cQ = bzCanonicalName(q);
    const uniqueDebtors = [...new Set(debts.map(d => (d.who || "").trim()).filter(Boolean))];
    const matchedWho = uniqueDebtors
      .sort((a, b) => b.length - a.length)
      .find(w => bzCanonicalName(w).length >= 2 && cQ.includes(bzCanonicalName(w)));
    if (matchedWho) {
      const pDebts = debts.filter(d => bzCanonicalName(d.who) === bzCanonicalName(matchedWho));
      const sum = pDebts.reduce((s, d) => s + (d.totalPrice || 0), 0);
      const rows = pDebts.slice(0, 8).map(d => `• ${esc(d.name)}${d.kg ? " " + esc(formatQty(d)) : ""} — ${fmt(d.totalPrice)} сўм (${fmtD(d.date)})`).join("<br>");
      return `<b>👤 ${esc(matchedWho)} — jami qarz: <span style="color:var(--red)">${fmt(sum)} сўм</span></b> (${pDebts.length} ta):<br><br>${rows}`;
    }
    const totalDebt = debts.reduce((s, d) => s + (d.totalPrice || 0), 0);
    if (/bugun|бугун/i.test(q)) {
      const todayDebts = debts.filter(d => d.date === t);
      const tSum = todayDebts.reduce((s, d) => s + (d.totalPrice || 0), 0);
      return `<b>📋 Bugungi qarzlar:</b><br>• Bugun yozilgan: <b>${fmt(tSum)} сўм</b> (${todayDebts.length} ta)<br>• Eski qarzlar: <b>${fmt(totalDebt - tSum)} сўм</b><br>• Jami faol qarz: <b style="color:var(--red)">${fmt(totalDebt)} сўм</b><br><button type="button" class="ai-inline-btn" onclick="bzAiQuickPrompt('Bugungi qarzlarni Telegramga yubor')">✈️ Bugungi qarzlarni TG ga yuborish</button>`;
    }
    const dateHint = bzAiParseDateHint(q);
    if (dateHint && dateHint.date !== t) {
      const dDebts = debts.filter(d => d.date === dateHint.date);
      if (!dDebts.length) return `📅 <b>${esc(dateHint.label)}</b> sanasida faol qarz topilmadi.`;
      const dSum = dDebts.reduce((s, d) => s + (d.totalPrice || 0), 0);
      const rows = dDebts.slice(0, 8).map(d => `• ${esc(d.name)}${d.kg ? " " + esc(formatQty(d)) : ""} — ${fmt(d.totalPrice)} сўм${d.who ? " (👤 " + esc(d.who) + ")" : ""}`).join("<br>");
      return `<b>📋 ${esc(dateHint.label)} qarzlari (${dDebts.length} ta):</b><br>• Jami: <b style="color:var(--red)">${fmt(dSum)} сўм</b><br><br>${rows}<br><button type="button" class="ai-inline-btn" onclick="bzAiQuickPrompt('${dateHint.date} qarzlarini Telegramga yubor')">✈️ TG ga yuborish</button>`;
    }
    const whoMap = {};
    debts.forEach(d => {
      const w = d.who ? d.who.trim() : "Noma'lum";
      whoMap[w] = (whoMap[w] || 0) + (d.totalPrice || 0);
    });
    const topDebtors = Object.entries(whoMap).sort((a, b) => b[1] - a[1]);
    const debtDetails = topDebtors.slice(0, 5).map(([name, sum]) => `• 👤 <b>${esc(name)}:</b> ${fmt(sum)} сўм`).join("<br>");
    return `<b>📋 Qarzdorlik tahlili:</b><br><br>• <b>Jami qarz:</b> <span style="color:var(--red);font-weight:700">${fmt(totalDebt)} сўм</span> (${debts.length} ta yozuv)<br>• <b>Asosiy qarzdorlar:</b><br>${debtDetails}`;
  }

  // 9. ANIQ TOVAR NARX TARIXI (oflayn)
  if (/narx|нарх|necha\s*pul|неча\s*пул|qancha\s*edi|қанча\s*эди|qimmat|қиммат|arzon|арзон|oxirgi\s*marta|охирги\s*марта/i.test(q)) {
    const cQ = bzCanonicalName(q);
    const allNames = new Set();
    hist.forEach(e => [...(e.cashItems || []), ...(e.cardItems || [])].forEach(it => { if (it && it.name) allNames.add(it.name.trim()); }));
    const matchedName = [...allNames]
      .sort((a, b) => b.length - a.length)
      .find(n => {
        const cn = bzCanonicalName(n);
        return cn.length >= 2 && cQ.includes(cn);
      });
    if (matchedName) {
      const cTarget = bzCanonicalName(matchedName);
      const recs = [];
      sortHistoryDesc([...hist]).forEach(e => {
        [...(e.cashItems || []), ...(e.cardItems || [])].forEach(it => {
          if (it && it.name && bzCanonicalName(it.name) === cTarget) {
            recs.push({ price: it.unitPrice || it.totalPrice, unit: it.unitPrice ? itemUnit(it) : "", date: e.date, market: e.market || "—", total: it.totalPrice || 0 });
          }
        });
      });
      if (recs.length) {
        const latest = recs[0];
        const prev = recs[1];
        const prices = recs.map(r => r.price).filter(p => p > 0);
        const minP = Math.min(...prices), maxP = Math.max(...prices);
        const sumAll = recs.reduce((s, r) => s + r.total, 0);
        let deltaHtml = "";
        if (prev && prev.price > 0) {
          const diff = latest.price - prev.price;
          const pct = Math.round((Math.abs(diff) / prev.price) * 100);
          deltaHtml = diff > 0 ? `<br>• O'zgarish: <b style="color:var(--red)">📈 +${fmt(diff)} сўм (+${pct}%)</b>` : diff < 0 ? `<br>• O'zgarish: <b style="color:var(--green)">📉 ${fmt(diff)} сўм (-${pct}%)</b>` : `<br>• O'zgarish: <b style="color:var(--blue)">➡️ O'zgarmagan</b>`;
        }
        return `<b>📈 ${esc(matchedName)} narx tarixi:</b><br>• Oxirgi narx: <b>${fmt(latest.price)} сўм${latest.unit ? "/" + esc(latest.unit) : ""}</b> (${fmtD(latest.date)} · ${esc(latest.market)})${deltaHtml}<br>• Oraliq: ${fmt(minP)} — ${fmt(maxP)} сўм<br>• Jami sarflangan: <b>${fmt(sumAll)} сўм</b> (${recs.length} marta)`;
      }
    }
  }

  // 10. DAVR BO'YICHA XARAJAT (kecha, hafta, shu oy, o'tgan oy, aniq sana)
  if (/kecha|кеча|hafta|ҳафта|shu\s*oy|шу\s*ой|oylik|ойлик|o'?tgan\s*oy|ўтган\s*ой|\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4}/i.test(q)) {
    const now = new Date();
    let label = "", filtered = [];
    const hint = bzAiParseDateHint(q);
    if (hint) {
      label = hint.label;
      filtered = hist.filter(e => e.date === hint.date);
    } else if (/hafta|ҳафта/i.test(q)) {
      const cut = toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
      label = "Oxirgi 7 kun (" + fmtD(cut) + " — " + fmtD(t) + ")";
      filtered = hist.filter(e => e.date && e.date >= cut);
    } else if (/o'?tgan\s*oy|ўтган\s*ой/i.test(q)) {
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const ym = `${lm.getFullYear()}-${String(lm.getMonth() + 1).padStart(2, "0")}`;
      label = fmtMonth(ym);
      filtered = hist.filter(e => e.date && e.date.startsWith(ym));
    } else {
      const ym = t.slice(0, 7);
      label = "Shu oy (" + fmtMonth(ym) + ")";
      filtered = hist.filter(e => e.date && e.date.startsWith(ym));
    }
    if (!filtered.length) return `📅 <b>${esc(label)}</b> uchun xarajatlar topilmadi.`;
    const total = filtered.reduce((s, e) => s + entryTotalSpent(e), 0);
    const extras = filtered.reduce((s, e) => s + (e.extraTotal || 0), 0);
    const mkts = {}, items = {};
    filtered.forEach(e => {
      mkts[e.market || "Boshqa"] = (mkts[e.market || "Boshqa"] || 0) + entryTotalSpent(e);
      [...(e.cashItems || []), ...(e.cardItems || [])].forEach(i => { if (i && i.name) items[i.name] = (items[i.name] || 0) + (i.totalPrice || 0); });
    });
    const topMkt = Object.entries(mkts).sort((a, b) => b[1] - a[1])[0];
    const top3 = Object.entries(items).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([n, s]) => `• ${esc(n)} — ${fmt(s)} сўм`).join("<br>");
    return `<b>📅 ${esc(label)}:</b><br>• Jami xarajat: <b>${fmt(total)} сўм</b> (${filtered.length} ta bozor safari)${extras > 0 ? `<br>• Shundan qo'shimcha: ${fmt(extras)} сўм` : ""}<br>• Eng ko'p bozor: <b>${esc(topMkt ? topMkt[0] : "—")}</b>${top3 ? `<br><br><b>Top tovarlar:</b><br>${top3}` : ""}`;
  }

  // 11. BUGUNGI UMUMIY HOLAT
  if (/bugun|бугун|holat|ҳисобот|hisobot|qoldiq|қолдиқ|kassa|касса|balans|баланс/i.test(q)) {
    const todayHist = hist.filter(e => e.date === t);
    const todaySpend = todayHist.reduce((s, e) => s + entryTotalSpent(e), 0);
    const todayIn = getCashInLog().filter(c => c.date === t).reduce((s, c) => s + (+c.amount || 0), 0);
    const cartCash = cashItems.reduce((s, i) => s + i.totalPrice, 0);
    const cartExtra = extraExpenses.reduce((s, x) => s + (x.amount || 0), 0);
    const totalRem = cashBal - cartCash - cartExtra;

    return `
      <b>📊 Bugungi umumiy moliyaviy holat:</b><br><br>
      • 💵 <b>Kassa balansi:</b> ${fmt(cashBal)} сўм<br>
      ${todayIn > 0 ? `• ➕ <b>Bugungi kirim:</b> +${fmt(todayIn)} сўм<br>` : ""}
      • 🛒 <b>Hozirgi savatchada:</b> ${cashItems.length} ta tovar (${fmt(cartCash)} сўм)<br>
      ${cartExtra > 0 ? `• 🚚 <b>Qo'shimcha xarajat:</b> ${extraExpenses.length} ta (${fmt(cartExtra)} сўм)<br>` : ""}
      • 📅 <b>Bugun tugatilgan xarajat:</b> ${fmt(todaySpend)} сўм<br>
      • ✅ <b>Kassada sof qoldiq:</b> <b style="color:${totalRem < 0 ? 'var(--red)':'var(--green)'}">${fmt(totalRem)} сўм</b>
    `;
  }

  // 12. BOZORLAR VA TOCHKALAR TAHLILI
  if (/bozor|бозор|tochka|точка|qayer|қайер/i.test(q)) {
    if (!hist.length) return "Tarixda hali xaridlar mavjud emas. Bir necha xaridlardan so'ng to'liq tahlil bera olaman.";
    const mktMap = {};
    hist.forEach(e => {
      const m = e.market || "Boshqa";
      mktMap[m] = (mktMap[m] || 0) + entryTotalSpent(e);
    });
    const sorted = Object.entries(mktMap).sort((a, b) => b[1] - a[1]);
    const top = sorted[0];
    const totalAll = Object.values(mktMap).reduce((a, b) => a + b, 0);
    const pct = totalAll > 0 ? Math.round((top[1] / totalAll) * 100) : 0;
    const list = sorted.map(([m, s]) => `• 📍 <b>${esc(m)}:</b> ${fmt(s)} сўм (${totalAll > 0 ? Math.round((s / totalAll) * 100) : 0}%)`).join("<br>");
    return `<b>📍 Savdo nuqtalari (Bozorlar) tahlili:</b><br><br>Eng ko'p mablag' <b>${esc(top[0])}</b> bozoriga sarflangan (${fmt(top[1])} сўм, umumiy xarajatning ${pct}% qismi).<br><br><b>Tochkalar bo'yicha taqsimot:</b><br>${list}`;
  }

  // 13. TAVSIYALAR
  if (/tavsiya|тавсия|nima\s+ol|maslahat|keyingi|rejala/i.test(q)) {
    const items = {};
    hist.forEach(e => {
      [...(e.cashItems || []), ...(e.cardItems || [])].forEach(i => {
        if (!i || !i.name) return;
        items[i.name] = (items[i.name] || 0) + 1;
      });
    });
    const frequent = Object.entries(items).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!frequent.length) return "💡 Muntazam xaridlaringiz shakllangach, bu yerda shaxsiy tavsiyalarni ko'rsataman.";
    const str = frequent.map(([n, c]) => `• 🛒 <b>${esc(n)}</b> (${c} marta xarid qilingan)`).join("<br>");
    return `<b>💡 Sizning eng doimiy xaridlaringiz:</b><br><br>${str}<br><br>Bozorga borishdan oldin ushbu mahsulotlarning zaxirasini tekshirib olishingizni maslahat beraman.`;
  }

  // 14. TASHQI GENERATIV LLM (agar API kaliti saqlangan bo'lsa)
  const aiKey = localStorage.getItem("bz_ai_key");
  if (aiKey) {
    try {
      const todaySpend = hist.filter(e => e.date === t).reduce((s, e) => s + entryTotalSpent(e), 0);
      const pendingOrders = getOrders().filter(o => !o.done).length;
      const debtByWho = {};
      debts.forEach(d => { const w = d.who || "Noma'lum"; debtByWho[w] = (debtByWho[w] || 0) + (d.totalPrice || 0); });
      const recentHist = sortHistoryDesc([...hist]).slice(0, 5).map(e => `${e.date} ${e.market}: ${entryTotalSpent(e)} so'm`).join("; ");
      const debtSummary = Object.entries(debtByWho).slice(0, 6).map(([w, s]) => `${w}: ${s} so'm`).join("; ") || "yo'q";
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": aiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 350,
          messages: [{
            role: "user",
            content: `Sen "Bozorlik" tsex bozor xarajatlari ilovasining aqlli AI assistentisan.
Ma'lumotlar:
- Naqd kassa: ${cashBal} so'm, Karta: ${cardBal} so'm
- Bugungi xarajat: ${todaySpend} so'm
- Bajarilmagan zakazlar: ${pendingOrders} ta
- Faol qarzlar: ${debtSummary}
- Oxirgi 5 xarid: ${recentHist || "yo'q"}
Savol: "${query}".
O'zbek tilida qisqa, aniq va do'stona javob ber.`
          }]
        })
      });
      if (res.ok) {
        const data = await res.json();
        const txt = data.content?.[0]?.text;
        if (txt) return esc(txt).replace(/\n/g, "<br>");
      }
    } catch(err) {}
  }

  // 15. STANDART YORDAM
  return `
    Men <b>Bozorlik AI Agenti</b>man! 🤖<br><br>
    Quyidagi buyruq yoki savollarni berishingiz mumkin:<br>
    • <i>"Rahbardan 2 million kassa qo'sh"</i> — kassaga kirim<br>
    • <i>"Zakazga un 5qop, piyoz 30kg qo'sh"</i> — zakaz qo'shish<br>
    • <i>"Go'sht 5kg 500000, yo'l kira 30000 qo'sh"</i> — ko'p tovar + qo'shimcha xarajat<br>
    • <i>"Aliga 50000 qarz yoz"</i> / <i>"Ali akaga 200000 qarz to'ladim"</i><br>
    • <i>"Bugungi sverka"</i> / <i>"Sverkani Telegramga yubor"</i><br>
    • <i>"Go'sht oxirgi marta necha pul edi?"</i> / <i>"Shu hafta qancha sarfladim?"</i>
  `;
}

/* ══════════════════════════════════════════
   🎉 КОНФЕТТИ АНИМАЦИЯ
══════════════════════════════════════════ */
function launchConfetti() {
  const canvas = document.getElementById("confettiCanvas");
  if (!canvas) return;
  canvas.style.display = "block";
  const ctx = canvas.getContext("2d");
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#007aff","#34c759","#ff9500","#ff3b30","#af52de","#5ac8fa","#ffcc00"];
  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: -10 - Math.random() * 100,
    r: 4 + Math.random() * 6,
    c: colors[Math.floor(Math.random() * colors.length)],
    vy: 2 + Math.random() * 4,
    vx: (Math.random() - 0.5) * 3,
    rot: Math.random() * 360,
    rSpeed: (Math.random() - 0.5) * 6
  }));

  let frame;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    pieces.forEach(p => {
      p.y += p.vy; p.x += p.vx; p.rot += p.rSpeed;
      if (p.y < canvas.height + 20) alive = true;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    });
    if (alive) { frame = requestAnimationFrame(draw); }
    else { canvas.style.display = "none"; cancelAnimationFrame(frame); }
  }
  draw();
  setTimeout(() => { canvas.style.display = "none"; cancelAnimationFrame(frame); }, 4000);
}

/* ══════════════════════════════════════════
   ✨ ТОВАР ҚЎШИШ АНИМАЦИЯСИ
══════════════════════════════════════════ */
function animateItemAdd(itemEl) {
  if (!itemEl) return;
  if (typeof requestAnimationFrame === "undefined") {
    itemEl.style.opacity = "1";
    itemEl.style.transform = "translateY(0) scale(1)";
    return;
  }
  itemEl.style.opacity = "0";
  itemEl.style.transform = "translateY(-12px) scale(0.95)";
  itemEl.style.transition = "all 0.3s cubic-bezier(.34,1.56,.64,1)";
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      itemEl.style.opacity = "1";
      itemEl.style.transform = "translateY(0) scale(1)";
    });
  });
}

function animateItemRemove(itemEl, cb) {
  if (!itemEl) { cb && cb(); return; }
  itemEl.style.transition = "all 0.22s ease";
  itemEl.style.opacity = "0";
  itemEl.style.transform = "translateX(40px)";
  itemEl.style.maxHeight = itemEl.offsetHeight + "px";
  setTimeout(() => {
    itemEl.style.maxHeight = "0";
    itemEl.style.marginBottom = "0";
    itemEl.style.padding = "0";
  }, 180);
  setTimeout(() => { cb && cb(); }, 350);
}

/* ══════════════════════════════════════════
   📬 ҲАФТАЛИК / ОЙЛИК ҲИСОБОТ → TG
══════════════════════════════════════════ */
function buildReport(days, label) {
  const h = safeGetJSON("bz_history", []);
  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  const cutStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth()+1).padStart(2,"0")}-${String(cutoff.getDate()).padStart(2,"0")}`;

  const period = h.filter(e => (e.date || "") >= cutStr);
  if (!period.length) return null;

  const total   = period.reduce((s, e) => s + entryTotalSpent(e), 0);
  const markets = {};
  const items   = {};

  period.forEach(e => {
    markets[e.market] = (markets[e.market] || 0) + entryTotalSpent(e);
    const allItems = [...(e.cashItems||[]), ...(e.cardItems||[])];
    allItems.forEach(it => {
      items[it.name] = (items[it.name] || 0) + it.totalPrice;
    });
  });

  const topMarket = Object.entries(markets).sort((a,b) => b[1]-a[1])[0];
  const topItem   = Object.entries(items).sort((a,b) => b[1]-a[1])[0];
  const topItems  = Object.entries(items).sort((a,b) => b[1]-a[1]).slice(0, 5);

  let txt = `📊 ${label} ҲИСОБОТ — BOZORLIK\n`;
  txt += `📅 ${fmtD(cutStr)} — ${fmtD(today())}\n`;
  txt += `${"─".repeat(26)}\n`;
  txt += `🛒 Бозор сони: ${period.length} та\n`;
  txt += `💰 Жами харажат: ${fmt(total)} сўм\n`;
  txt += `📍 Энг кўп: ${topMarket ? topMarket[0] + " — " + fmt(topMarket[1]) + " сўм" : "—"}\n`;
  txt += `${"─".repeat(26)}\n`;
  txt += `🏆 Топ товарлар:\n`;
  topItems.forEach((it, i) => {
    txt += `  ${i+1}. ${it[0]} — ${fmt(it[1])} сўм\n`;
  });
  txt += `${"─".repeat(26)}\n`;
  txt += `📈 Ўртача кунлик: ${fmt(Math.round(total / days))} сўм`;
  return txt;
}

async function sendWeeklyReport() {
  const txt = buildReport(7, "ҲАФТАЛИК");
  if (!txt) { showToast("⚠️ Ҳафтада маълумот йўқ"); return; }
  await sendTGText(txt);
}

async function sendMonthlyReport() {
  const txt = buildReport(30, "ОЙЛИК");
  if (!txt) { showToast("⚠️ Ойда маълумот йўқ"); return; }
  await sendTGText(txt);
}

function buildReportData(days) {
  const h = safeGetJSON("bz_history", []);
  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  const cutStr = toLocalDateStr(cutoff);
  const period = h.filter(e => (e.date || "") >= cutStr);
  if (!period.length) return null;
  const total = period.reduce((s, e) => s + entryTotalSpent(e), 0);
  const markets = {}, items = {};
  period.forEach(e => {
    markets[e.market] = (markets[e.market] || 0) + entryTotalSpent(e);
    [...(e.cashItems||[]), ...(e.cardItems||[])].forEach(it => { items[it.name] = (items[it.name] || 0) + it.totalPrice; });
  });
  const topMarket = Object.entries(markets).sort((a,b) => b[1]-a[1])[0];
  const topItem   = Object.entries(items).sort((a,b) => b[1]-a[1])[0];
  return {
    generatedAt: today(),
    fromDate: cutStr,
    toDate: today(),
    tripCount: period.length,
    totalSpent: total,
    topMarket: topMarket ? topMarket[0] + " — " + fmt(topMarket[1]) + " сўм" : "—",
    topItem: topItem ? topItem[0] + " — " + fmt(topItem[1]) + " сўм" : "—",
    avgDaily: Math.round(total / days)
  };
}

async function sendTGText(text, successMsg) {
  const cfg = getTG();
  if (!cfg.token || !cfg.chatId) { showToast("⚠️ Телеграм улаш керак"); return false; }
  try {
    const res = await fetch(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: cfg.chatId, text })
    });
    const data = await res.json();
    if (data && data.ok) {
      showToast(successMsg || "✈️ Ҳисобот Телеграмга юборилди!");
      return true;
    }
    showToast("⚠️ TG: " + (data?.description || "Хатолик"));
    return false;
  } catch(e) {
    showToast("❌ Хатолик: " + e.message);
    return false;
  }
}


/* ══════════════════════════════════════════
   🧮 ИХЧАМ КАЛЬКУЛЯТОР
══════════════════════════════════════════ */
let calcExpr = "";
let calcCurrent = "0";
let calcJustEvaluated = false;

function bzCopyFallback(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    ta.setAttribute("readonly", "");
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (ok) {
      showToast("📋 Нусха олинди: " + text);
    } else {
      showToast("⚠️ Нусха олиб бўлмади: " + text);
    }
  } catch (err) {
    showToast("⚠️ Нусха олиб бўлмади");
  }
}

function openCalcModal() {
  bzHaptic("light");
  const m = document.getElementById("calcModal");
  if (m) {
    m.classList.add("open");
    calcUpdateDisplay();
  }
}

function closeCalcModal(e) {
  if (!e || e.target === document.getElementById("calcModal")) {
    const m = document.getElementById("calcModal");
    if (m) m.classList.remove("open");
  }
}

function calcUpdateDisplay() {
  const exprEl = document.getElementById("calcExprView");
  const resEl = document.getElementById("calcResultView");
  if (exprEl) exprEl.innerHTML = calcExpr || "&nbsp;";
  if (resEl) {
    let displayStr = calcCurrent;
    if (displayStr === "") {
      if (calcExpr) {
        const prevVal = calcEvalSafe(calcExpr.trim().replace(/[×÷\−\+\*\/\-]$/, "").trim());
        displayStr = String(prevVal);
      } else {
        displayStr = "0";
      }
    }
    if (displayStr === "0") {
      resEl.textContent = "0";
    } else if (displayStr.endsWith(".")) {
      const whole = displayStr.slice(0, -1);
      resEl.textContent = (isNaN(+whole) ? whole : fmt(+whole)) + ".";
    } else if (displayStr.includes(".")) {
      const [whole, dec] = displayStr.split(".");
      resEl.textContent = (isNaN(+whole) ? whole : fmt(+whole)) + "." + dec;
    } else {
      resEl.textContent = isNaN(+displayStr) ? displayStr : fmt(+displayStr);
    }

    if (resEl.textContent.length > 12) {
      resEl.style.fontSize = "1.35rem";
    } else if (resEl.textContent.length > 9) {
      resEl.style.fontSize = "1.55rem";
    } else {
      resEl.style.fontSize = "1.85rem";
    }
  }
}

function calcInputDigit(digit) {
  bzHaptic("light");
  if (calcJustEvaluated) {
    calcExpr = "";
    calcCurrent = digit === "00" ? "0" : digit;
    calcJustEvaluated = false;
  } else {
    if (calcCurrent.length >= 14) return;
    if (calcCurrent === "0" || calcCurrent === "") {
      calcCurrent = digit === "00" ? "0" : digit;
    } else {
      calcCurrent += digit;
    }
  }
  calcUpdateDisplay();
}

function calcInputDot() {
  bzHaptic("light");
  if (calcJustEvaluated) {
    calcExpr = "";
    calcCurrent = "0.";
    calcJustEvaluated = false;
  } else {
    if (!calcCurrent) calcCurrent = "0.";
    else if (!calcCurrent.includes(".")) calcCurrent += ".";
  }
  calcUpdateDisplay();
}

function calcInputBackspace() {
  bzHaptic("light");
  if (calcJustEvaluated) {
    calcExpr = "";
    calcCurrent = "0";
    calcJustEvaluated = false;
  } else if (calcCurrent.length > 1) {
    calcCurrent = calcCurrent.slice(0, -1);
  } else if (calcCurrent === "" && calcExpr !== "") {
    const m = calcExpr.match(/^(.+?)\s+[×÷\−\+\*\/\-]\s+$/);
    if (m && m[1]) {
      calcCurrent = m[1].trim();
      calcExpr = "";
    } else {
      calcCurrent = "0";
      calcExpr = "";
    }
  } else {
    calcCurrent = "0";
  }
  calcUpdateDisplay();
}

function calcInputClear() {
  bzHaptic("medium");
  calcExpr = "";
  calcCurrent = "0";
  calcJustEvaluated = false;
  calcUpdateDisplay();
}

function calcInputPercent() {
  bzHaptic("light");
  const val = parseFloat(calcCurrent || "0");
  if (!isNaN(val)) {
    const res = Math.round((val / 100) * 10000) / 10000;
    calcCurrent = String(res);
    if (calcJustEvaluated) {
      calcExpr = "";
      calcJustEvaluated = false;
    }
    calcUpdateDisplay();
  }
}

function calcOpSymbol(op) {
  if (op === "*" || op === "×") return "×";
  if (op === "/" || op === "÷") return "÷";
  if (op === "-" || op === "−") return "−";
  return "+";
}

function calcEvalSafe(exprStr) {
  let sanitized = String(exprStr || "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/,/g, ".");
  sanitized = sanitized.replace(/(?<=\d)\s+(?=\d)/g, "");
  sanitized = sanitized.trim().replace(/[\+\-\*\/]+$/, "").trim();
  if (!sanitized) return 0;
  if (!/^[0-9\.\s\+\-\*\/]+$/.test(sanitized)) return 0;
  try {
    const res = Function("return (" + sanitized + ")")();
    if (!isFinite(res) || isNaN(res)) return 0;
    return Math.round(res * 10000) / 10000;
  } catch (e) {
    return 0;
  }
}

function calcInputOp(op) {
  bzHaptic("light");
  const sym = calcOpSymbol(op);
  if (calcJustEvaluated) {
    calcExpr = (calcCurrent || "0") + " " + sym + " ";
    calcCurrent = "";
    calcJustEvaluated = false;
  } else if (calcCurrent !== "") {
    if (calcExpr !== "") {
      const intermediate = calcEvalSafe(calcExpr + calcCurrent);
      calcExpr = intermediate + " " + sym + " ";
      calcCurrent = "";
    } else {
      calcExpr = calcCurrent + " " + sym + " ";
      calcCurrent = "";
    }
  } else if (calcExpr !== "") {
    calcExpr = calcExpr.replace(/\s[×÷\−\+\*\/\-]\s$/, " " + sym + " ");
  } else {
    calcExpr = "0 " + sym + " ";
  }
  calcUpdateDisplay();
}

function calcInputEquals() {
  bzHaptic("medium");
  if (calcJustEvaluated || calcExpr === "") return;
  if (calcCurrent !== "") {
    const fullExpr = calcExpr + calcCurrent;
    const result = calcEvalSafe(fullExpr);
    calcExpr = fullExpr + " =";
    calcCurrent = String(result);
  } else {
    const trimmed = calcExpr.trim().replace(/[×÷\−\+\*\/\-]$/, "").trim();
    const result = calcEvalSafe(trimmed);
    calcExpr = trimmed + " =";
    calcCurrent = String(result);
  }
  calcJustEvaluated = true;
  calcUpdateDisplay();
}

function calcGetEvaluatedValue() {
  if (calcExpr && !calcJustEvaluated) {
    if (calcCurrent !== "") {
      return calcEvalSafe(calcExpr + calcCurrent);
    }
    const trimmed = calcExpr.trim().replace(/[×÷\−\+\*\/\-]$/, "").trim();
    return calcEvalSafe(trimmed);
  }
  const val = parseFloat(calcCurrent || "0");
  return isNaN(val) ? 0 : val;
}

function calcApplyToCart() {
  bzHaptic("success");
  const val = calcGetEvaluatedValue();
  if (val <= 0) {
    showToast("⚠️ Сумма 0 дан катта бўлиши керак");
    return;
  }
  const formattedVal = Math.floor(val) === val ? String(val) : String(Math.round(val * 100) / 100);
  const activeTab = document.querySelector(".tab.active");
  const isDebt = activeTab && activeTab.id === "tab-debt";
  const inpId = isDebt ? "debtInp" : "cashInp";
  const inp = document.getElementById(inpId) || document.getElementById("cashInp");
  if (inp) {
    const cur = inp.value.trim();
    if (!cur) {
      inp.value = formattedVal;
    } else if (/^[\d.,\s]+$/.test(cur)) {
      inp.value = formattedVal;
    } else {
      const baseName = cur.replace(/\s+\d[\d\s.,]*$/, "").trim();
      inp.value = (baseName ? baseName + " " : "") + formattedVal;
    }
    inp.focus();
    const len = inp.value.length;
    try { inp.setSelectionRange(len, len); } catch (e) {}
  }
  closeCalcModal();
  if (!isDebt) goTab("main");
  showToast("🛒 Сумма киритилди: " + fmt(val) + " сўм");
}

function calcCopyResult() {
  bzHaptic("light");
  const val = calcGetEvaluatedValue();
  const formattedVal = Math.floor(val) === val ? String(val) : String(Math.round(val * 100) / 100);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(formattedVal).then(() => {
      showToast("📋 Нусха олинди: " + fmt(val) + " сўм");
    }).catch(() => {
      bzCopyFallback(formattedVal);
    });
  } else {
    bzCopyFallback(formattedVal);
  }
}

document.addEventListener("keydown", e => {
  const m = document.getElementById("calcModal");
  if (!m || !m.classList.contains("open")) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key >= "0" && e.key <= "9") {
    e.preventDefault();
    calcInputDigit(e.key);
  } else if (e.key === "." || e.key === ",") {
    e.preventDefault();
    calcInputDot();
  } else if (e.key === "+" || e.key === "-" || e.key === "*" || e.key === "/") {
    e.preventDefault();
    calcInputOp(e.key);
  } else if (e.key === "Enter" || e.key === "=") {
    e.preventDefault();
    calcInputEquals();
  } else if (e.key === "Backspace") {
    e.preventDefault();
    calcInputBackspace();
  } else if (e.key === "Delete") {
    e.preventDefault();
    calcInputBackspace();
  } else if (e.key === "Escape") {
    e.preventDefault();
    closeCalcModal();
  } else if (e.key.toLowerCase() === "c") {
    e.preventDefault();
    calcInputClear();
  } else if (e.key === "%") {
    e.preventDefault();
    calcInputPercent();
  }
});

/* ══════════════════════════════════════════
   📜 КАССА КИРИМ ТАРИХИ (CASH-IN JOURNAL)
══════════════════════════════════════════ */
function getCashInLog() {
  return safeGetJSON("bz_cash_in", []);
}
function saveCashInLog(arr) {
  sortHistoryDesc(arr);
  localStorage.setItem("bz_cash_in", JSON.stringify(arr));
}
function addCashInRecord(amount, from = "", note = "", dateStr = "", balanceAfter = null) {
  const now = new Date();
  const rec = {
    id: bzNextId(),
    amount: +amount || 0,
    from: String(from || "").trim(),
    note: String(note || "").trim(),
    date: isValidDateStr(dateStr) ? dateStr : getPurchaseDate(),
    time: now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
    balanceAfter: balanceAfter != null ? balanceAfter : getCashBalance()
  };
  if (typeof bzSaveCashInEntry === "function") bzSaveCashInEntry(rec);
  const log = getCashInLog();
  log.unshift(rec);
  saveCashInLog(log);
  return rec;
}
function openCashInModal() {
  renderCashInModal();
  const m = document.getElementById("cashInModal");
  if (m) m.classList.add("open");
}
function closeCashInModal(e) {
  if (!e || e.target === document.getElementById("cashInModal")) {
    const m = document.getElementById("cashInModal");
    if (m) m.classList.remove("open");
  }
}
function renderCashInModal() {
  const log = sortHistoryDesc([...getCashInLog()]);
  const sum = log.reduce((s, r) => s + (+r.amount || 0), 0);
  const sumEl = document.getElementById("cashInSummary");
  if (sumEl) sumEl.innerHTML = `Жами кирим: <b>${fmt(sum)} сўм</b> &nbsp;·&nbsp; ${log.length} та ёзув`;
  const listEl = document.getElementById("cashInList");
  if (!listEl) return;
  if (!log.length) {
    listEl.innerHTML = `<div class="empty-state"><span class="empty-icon">💵</span>Ҳали кирим тарихи йўқ</div>`;
    return;
  }
  listEl.innerHTML = log.map(r => `
    <div class="cashin-row">
      <div class="item-body">
        <div class="item-name" style="color:var(--green)">+${fmt(r.amount)} сўм</div>
        <div class="item-sub">📅 ${fmtD(r.date)} ${esc(r.time || "")}${r.from ? " · 👤 " + esc(r.from) : ""}${r.note ? " · " + esc(r.note) : ""}</div>
      </div>
      <button type="button" class="row-btn" data-id="${esc(String(r.id)).replace(/"/g, "&quot;")}" onclick="deleteCashInEntry(this.dataset.id)">✕</button>
    </div>`).join("");
}
function deleteCashInEntry(id) {
  const log = getCashInLog();
  const idx = log.findIndex(r => String(r.id) === String(id));
  if (idx < 0) return;
  const rec = log[idx];
  if (!confirm(`+${fmt(rec.amount)} сўм кирим ўчирилсинми?\nКасса балансидан ҳам айирилади.`)) return;
  log.splice(idx, 1);
  saveCashInLog(log);
  if (typeof bzDeleteCashInEntry === "function") bzDeleteCashInEntry(rec);
  setCashBalance(getCashBalance() - (+rec.amount || 0));
  updateStats();
  renderCashInModal();
  showToast("🗑️ Кирим ёзуви ўчирилди");
}

/* ══════════════════════════════════════════
   📝 ЗАКАЗ / ХАРИД РЎЙХАТИ (ЧЕК-ЛИСТ)
══════════════════════════════════════════ */
function getOrders() {
  return safeGetJSON("bz_orders", []);
}
function saveOrders(arr) {
  localStorage.setItem("bz_orders", JSON.stringify(arr));
  if (typeof bzSaveOrders === "function" && !window._bzSyncingOrders) bzSaveOrders(arr);
}
function toggleOrderCard() {
  const body = document.getElementById("orderBody");
  const chev = document.getElementById("orderChevron");
  if (!body) return;
  const collapsed = body.style.display !== "none";
  body.style.display = collapsed ? "none" : "";
  if (chev) chev.classList.toggle("collapsed", collapsed);
  localStorage.setItem("bz_order_collapsed", collapsed ? "1" : "0");
}
function addOrderItem() {
  const inp = document.getElementById("orderInp");
  if (!inp) return;
  const raw = inp.value.trim();
  if (!raw) return;
  const parts = raw.split(/[,\n]+/).map(s => s.trim()).filter(Boolean);
  if (!parts.length) return;
  const orders = getOrders();
  parts.forEach((txt) => {
    orders.push({
      id: bzNextId(),
      text: txt,
      done: false,
      boughtPrice: null,
      createdAt: getPurchaseDate()
    });
  });
  saveOrders(orders);
  inp.value = "";
  renderOrders();
  showToast(`📝 ${parts.length} та заказ қўшилди`);
}
function toggleOrderDone(id) {
  const orders = getOrders();
  const ord = orders.find(o => String(o.id) === String(id));
  if (!ord) return;
  ord.done = !ord.done;
  saveOrders(orders);
  renderOrders();
}
function deleteOrderItem(id) {
  const orders = getOrders().filter(o => String(o.id) !== String(id));
  saveOrders(orders);
  if (String(_activeOrderId) === String(id)) _activeOrderId = null;
  renderOrders();
}
function clearDoneOrders() {
  const orders = getOrders().filter(o => !o.done);
  saveOrders(orders);
  renderOrders();
  showToast("✓ Олинган заказлар тозаланди");
}
function clearAllOrders() {
  if (!getOrders().length) return;
  if (!confirm("Барча заказ рўйхати ўчирилсинми?")) return;
  saveOrders([]);
  _activeOrderId = null;
  renderOrders();
  showToast("🗑️ Заказ рўйхати тозаланди");
}
function buyOrderItem(id) {
  const ord = getOrders().find(o => String(o.id) === String(id));
  if (!ord) return;
  _activeOrderId = ord.id;
  const inp = document.getElementById("cashInp");
  if (inp) {
    inp.value = ord.text + " ";
    inp.focus();
    const len = inp.value.length;
    try { inp.setSelectionRange(len, len); } catch (e) {}
    try { inp.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }
  bzUpdatePriceCompare();
  showToast("✏️ Нархини киритиб + босинг");
}
function renderOrders() {
  const orders = getOrders();
  const listEl = document.getElementById("orderList");
  const cntEl = document.getElementById("order-count");
  const footerEl = document.getElementById("orderFooter");
  const doneCnt = orders.filter(o => o.done).length;
  if (cntEl) cntEl.textContent = `${doneCnt}/${orders.length}`;
  if (footerEl) footerEl.style.display = orders.length ? "flex" : "none";
  if (!listEl) return;
  if (!orders.length) {
    listEl.innerHTML = `<div style="color:var(--text2);font-size:.78rem;padding:6px 0">Заказлар йўқ. Масалан: <i>Гўшт 20кг, Ун 5қоп</i></div>`;
    return;
  }
  const sorted = [...orders.filter(o => !o.done), ...orders.filter(o => o.done)];
  listEl.innerHTML = sorted.map(o => {
    const safeId = esc(String(o.id)).replace(/"/g, "&quot;");
    return `
    <div class="order-item ${o.done ? "done" : ""}">
      <button type="button" class="order-check" data-id="${safeId}" onclick="toggleOrderDone(this.dataset.id)" aria-label="Белгилаш">${o.done ? "✓" : ""}</button>
      <div class="order-text-wrap" data-id="${safeId}" onclick="${o.done ? "toggleOrderDone(this.dataset.id)" : "buyOrderItem(this.dataset.id)"}">
        <div class="order-text">${esc(o.text)}</div>
        ${o.done && o.boughtPrice ? `<div class="order-meta">Олинди: ${fmt(o.boughtPrice)} сўм</div>` : ""}
      </div>
      ${!o.done ? `<button type="button" class="order-buy-btn" data-id="${safeId}" onclick="buyOrderItem(this.dataset.id)">Олиш</button>` : ""}
      <button type="button" class="row-btn" data-id="${safeId}" onclick="deleteOrderItem(this.dataset.id)">✕</button>
    </div>`;
  }).join("");
}

/* ══════════════════════════════════════════
   🚚 ҚЎШИМЧА ХАРАЖАТЛАР (ЙЎЛ КИРА, ДОСТАВКА, ...)
══════════════════════════════════════════ */
function quickFillExtra(label) {
  const nEl = document.getElementById("extraNameInp");
  const aEl = document.getElementById("extraAmtInp");
  if (nEl) nEl.value = label;
  if (aEl) aEl.focus();
}
function addExtraExpense() {
  const nEl = document.getElementById("extraNameInp");
  const aEl = document.getElementById("extraAmtInp");
  const label = nEl ? nEl.value.trim() : "";
  const amount = aEl ? Math.round(+aEl.value) : 0;
  if (!label) { showToast("⚠️ Харажат номини киритинг"); if (nEl) nEl.focus(); return; }
  if (!amount || amount <= 0) { showToast("⚠️ Суммани киритинг"); if (aEl) aEl.focus(); return; }
  extraExpenses.push({
    id: bzNextId(),
    label,
    amount,
    date: getPurchaseDate()
  });
  if (nEl) nEl.value = "";
  if (aEl) aEl.value = "";
  renderExtraExpenses();
  updateStats();
  showToast(`🚚 ${label}: ${fmt(amount)} сўм қўшилди`);
}
function delExtraExpense(i) {
  extraExpenses.splice(i, 1);
  renderExtraExpenses();
  updateStats();
}
function renderExtraExpenses() {
  const list = document.getElementById("extraList");
  const cntEl = document.getElementById("extra-count");
  const subEl = document.getElementById("extraSub");
  const subValEl = document.getElementById("extraSubVal");
  if (cntEl) cntEl.textContent = extraExpenses.length;
  if (!list) return;
  if (!extraExpenses.length) {
    list.innerHTML = `<div style="color:var(--text2);font-size:.78rem;padding:4px 0">Қўшимча харажат йўқ</div>`;
    if (subEl) subEl.style.display = "none";
    return;
  }
  list.innerHTML = extraExpenses.map((x, i) => `
    <div class="item-row">
      <div class="item-body">
        <div class="item-name">🚚 ${esc(x.label)}</div>
      </div>
      <span class="item-price">${fmt(x.amount)}</span>
      <button type="button" class="row-btn" onclick="delExtraExpense(${i})">✕</button>
    </div>`).join("");
  const total = extraExpenses.reduce((s, x) => s + (x.amount || 0), 0);
  if (subEl) subEl.style.display = "block";
  if (subValEl) subValEl.textContent = fmt(total);
}

/* ══════════════════════════════════════════
   👥 СОТУВЧИЛАР (ПОСТАВШИКЛАР)
══════════════════════════════════════════ */
function getSuppliers() {
  return safeGetJSON("bz_suppliers", []);
}
function saveSuppliers(arr) {
  localStorage.setItem("bz_suppliers", JSON.stringify(arr));
}
function openSuppliersModal() {
  renderSuppliersModal();
  const m = document.getElementById("suppliersModal");
  if (m) m.classList.add("open");
}
function closeSuppliersModal(e) {
  if (!e || e.target === document.getElementById("suppliersModal")) {
    const m = document.getElementById("suppliersModal");
    if (m) m.classList.remove("open");
  }
}
function addSupplier() {
  const nameEl = document.getElementById("supName");
  const mktEl = document.getElementById("supMarket");
  const phoneEl = document.getElementById("supPhone");
  const noteEl = document.getElementById("supNote");
  const name = nameEl ? nameEl.value.trim() : "";
  if (!name) { showToast("⚠️ Сотувчи исмини киритинг"); if (nameEl) nameEl.focus(); return; }
  const sup = {
    id: bzNextId(),
    name,
    market: mktEl ? mktEl.value.trim() : "",
    phone: phoneEl ? phoneEl.value.trim() : "",
    note: noteEl ? noteEl.value.trim() : ""
  };
  if (typeof bzSaveSupplier === "function") bzSaveSupplier(sup);
  const sups = getSuppliers();
  sups.push(sup);
  saveSuppliers(sups);
  if (nameEl) nameEl.value = "";
  if (mktEl) mktEl.value = "";
  if (phoneEl) phoneEl.value = "";
  if (noteEl) noteEl.value = "";
  renderSuppliersModal();
  renderSupplierQuickChips();
  showToast("✅ Сотувчи сақланди: " + name);
}
function deleteSupplier(id) {
  const sups = getSuppliers();
  const idx = sups.findIndex(s => String(s.id) === String(id));
  if (idx < 0) return;
  const sup = sups[idx];
  if (!confirm(`"${sup.name}" сотувчи ўчирилсинми?`)) return;
  sups.splice(idx, 1);
  saveSuppliers(sups);
  if (typeof bzDeleteSupplier === "function") bzDeleteSupplier(sup);
  renderSuppliersModal();
  renderSupplierQuickChips();
  showToast("🗑️ Сотувчи ўчирилди");
}
function pickSupplierForDebt(name, market) {
  const whoEl = document.getElementById("debtWho");
  if (whoEl) {
    whoEl.value = name || "";
    whoEl.classList.remove("auto-filled");
  }
  _debtWhoManual = Boolean(name);
  _debtWhoAutoFilled = false;
  bzHideDebtWhoHint();
  if (market) bzAutoSelectMarket(market);
  closeSuppliersModal();
  goTab("debt");
  const inp = document.getElementById("debtInp");
  if (inp) inp.focus();
  showToast("👤 Танланди: " + name);
}
function renderSupplierQuickChips() {
  const cont = document.getElementById("supplierQuickChips");
  if (!cont) return;
  const sups = getSuppliers();
  const seen = new Set();
  const chips = [];
  sups.forEach(s => {
    const k = bzCanonicalName(s.name);
    if (!k || seen.has(k)) return;
    seen.add(k);
    chips.push({ name: s.name, market: s.market || "" });
  });
  // Ko'p uchraydigan qarz beruvchilarni ham qo'shamiz
  const freq = {};
  safeGetJSON("bz_debts", []).forEach(d => {
    if (!d.who) return;
    const k = bzCanonicalName(d.who);
    if (!k || seen.has(k)) return;
    freq[k] = freq[k] || { name: d.who.trim(), market: d.market || "", count: 0 };
    freq[k].count++;
  });
  Object.values(getDebtWhoMap()).forEach(m => {
    if (!m || !m.who) return;
    const k = bzCanonicalName(m.who);
    if (!k || seen.has(k)) return;
    freq[k] = freq[k] || { name: m.who.trim(), market: m.market || "", count: 0 };
    freq[k].count += (m.count || 1);
  });
  Object.values(freq).sort((a, b) => b.count - a.count).forEach(p => {
    if (chips.length < 8) {
      seen.add(bzCanonicalName(p.name));
      chips.push({ name: p.name, market: p.market });
    }
  });
  if (!chips.length) { cont.innerHTML = ""; return; }
  cont.innerHTML = chips.slice(0, 8).map(s => {
    const safeName = esc(s.name).replace(/"/g, "&quot;");
    const safeMkt = esc(s.market || "").replace(/"/g, "&quot;");
    return `<button type="button" class="supplier-chip" data-name="${safeName}" data-market="${safeMkt}" onclick="pickSupplierForDebt(this.dataset.name, this.dataset.market)">👤 ${esc(s.name)}</button>`;
  }).join("");
}

/* ══════════════════════════════════════════
   ✨ ҚАРЗ КИМГА ЭКАНЛИГИНИ АВТОМАТИК АНИҚЛАШ
══════════════════════════════════════════ */
function getDebtWhoMap() {
  const m = safeGetJSON("bz_debt_who_map", {});
  return (m && typeof m === "object" && !Array.isArray(m)) ? m : {};
}
function saveDebtWhoMap(map) {
  localStorage.setItem("bz_debt_who_map", JSON.stringify(map));
  if (typeof bzSaveDebtWhoMap === "function" && !window._bzSyncingDebtWhoMap) {
    bzSaveDebtWhoMap(map);
  }
}
function bzNormalizeAlts(rawAlts) {
  const out = {};
  if (!rawAlts || typeof rawAlts !== "object") return out;
  Object.entries(rawAlts).forEach(([k, v]) => {
    if (v && typeof v === "object" && v.name) {
      const name = String(v.name).trim();
      const cnt = +v.count || 0;
      if (name && cnt > 0) out[name] = (out[name] || 0) + cnt;
    } else {
      const name = String(k).trim();
      const cnt = +v || 0;
      if (name && cnt > 0) out[name] = (out[name] || 0) + cnt;
    }
  });
  return out;
}
function bzLearnDebtWho(itemName, who, market = "") {
  const cleanWho = String(who || "").trim();
  const key = bzCanonicalName(itemName);
  if (!cleanWho || !key || key.length < 2) return;
  const map = getDebtWhoMap();
  const prev = map[key] || { who: cleanWho, market: market || "", count: 0, lastDate: today(), alts: {} };
  const alts = bzNormalizeAlts(prev.alts);
  if (!Object.keys(alts).length && prev.who && prev.count > 0) {
    alts[prev.who] = prev.count;
  }
  alts[cleanWho] = (alts[cleanWho] || 0) + 1;
  const topEntry = Object.entries(alts).sort((a, b) => b[1] - a[1])[0];
  map[key] = {
    who: topEntry ? topEntry[0] : cleanWho,
    market: market || prev.market || "",
    count: (prev.count || 0) + 1,
    lastDate: today(),
    alts
  };
  saveDebtWhoMap(map);
}
function bzCollectKnownDebtPeople() {
  const seen = new Map();
  const add = (name, market = "", note = "") => {
    const clean = String(name || "").trim();
    const k = bzCanonicalName(clean);
    if (!k || k.length < 2) return;
    if (!seen.has(k)) seen.set(k, { name: clean, market: market || "", note: note || "" });
    else if (note && !seen.get(k).note) seen.get(k).note = note;
  };
  getSuppliers().forEach(s => add(s.name, s.market, s.note));
  safeGetJSON("bz_debts", []).forEach(d => add(d.who, d.market));
  getDebtPayments().forEach(p => add(p.who, p.market));
  Object.values(getDebtWhoMap()).forEach(v => {
    if (v && v.who) add(v.who, v.market);
    if (v && v.alts) Object.keys(bzNormalizeAlts(v.alts)).forEach(n => add(n, v.market));
  });
  return Array.from(seen.values());
}
function bzFormatPersonName(rawName) {
  const clean = String(rawName || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  const cRaw = bzCanonicalName(clean);
  const known = bzCollectKnownDebtPeople().find(p => bzCanonicalName(p.name) === cRaw);
  if (known) return known.name;
  const titles = new Set(["ака", "опа", "ука", "aka", "opa", "uka"]);
  return clean.split(" ").map((w, i) => {
    const lw = w.toLowerCase();
    if (i > 0 && titles.has(lw)) return lw;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(" ");
}
function bzExtractDebtWhoFromText(rawText, requireFullParse = false) {
  if (!rawText || typeof rawText !== "string") return null;
  const s = rawText.trim();
  if (!s) return null;
  const validRest = (rest) => {
    const r = rest.trim();
    if (r.length < 2) return false;
    if (!/^[A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ]/.test(r)) return false;
    if (requireFullParse) return Boolean(parse(r));
    return /[A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ]{2,}/.test(r);
  };

  // 1. "Али ака: Сабзи 40000" ёки "Али - Сабзи 40000"
  const mColon = s.match(/^([A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ'ʻʼ`\s-]{2,30}?)\s*(?::|\s-\s)\s*(.+)$/);
  if (mColon && validRest(mColon[2])) {
    return { who: bzFormatPersonName(mColon[1]), cleanText: mColon[2].trim(), source: "text" };
  }

  // 2. "Алидан гўшт 150000", "Али акадан гўшт 5кг 500000", "Валига ун 5қоп * 180000"
  const mPre = s.match(/^([A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ'ʻʼ`-]+(?:\s+(?:ака|опа|ука|aka|opa|uka))?)(?:дан|dan|га|ga|ка|ka|қа|qa)\s+(.+)$/i);
  if (mPre && validRest(mPre[2]) && mPre[1].replace(/\s+/g, "").length >= 2) {
    return { who: bzFormatPersonName(mPre[1]), cleanText: mPre[2].trim(), source: "text" };
  }

  // 3. "Пиёз 10кг 50000 Ботирдан" (охирида исм+қўшимча — фақат олдинги қисм тўлиқ parse бўлса)
  const mSuf = s.match(/^(.+?)\s+([A-Za-zА-Яа-яЁёЎҚҒҲўқғҳ'ʻʼ`-]+(?:\s+(?:ака|опа|ука|aka|opa|uka))?)(?:дан|dan|га|ga|ка|ka|қа|qa)$/i);
  if (mSuf && parse(mSuf[1].trim()) && mSuf[2].replace(/\s+/g, "").length >= 2) {
    return { who: bzFormatPersonName(mSuf[2]), cleanText: mSuf[1].trim(), source: "text" };
  }

  // 4. Таниқли сотувчи/қарз берувчи номи матн бошида ёки охирида
  const people = bzCollectKnownDebtPeople().sort((a, b) => b.name.length - a.name.length);
  const sWords = s.split(/\s+/);
  for (const person of people) {
    const pWords = person.name.trim().split(/\s+/);
    if (sWords.length <= pWords.length) continue;
    const headRaw = sWords.slice(0, pWords.length).join(" ");
    const headStem = headRaw.replace(/(?:дан|dan|га|ga|ка|ka|қа|qa)$/i, "");
    const cPerson = bzCanonicalName(person.name);
    if (bzCanonicalName(headRaw) === cPerson || bzCanonicalName(headStem) === cPerson) {
      const rest = sWords.slice(pWords.length).join(" ");
      if (validRest(rest)) {
        return { who: person.name, cleanText: rest, source: "text" };
      }
    }
    const tailRaw = sWords.slice(-pWords.length).join(" ");
    const tailStem = tailRaw.replace(/(?:дан|dan|га|ga|ка|ka|қа|qa)$/i, "");
    if (bzCanonicalName(tailRaw) === cPerson || bzCanonicalName(tailStem) === cPerson) {
      const before = sWords.slice(0, -pWords.length).join(" ");
      if (parse(before)) {
        return { who: person.name, cleanText: before, source: "text" };
      }
    }
  }
  return null;
}
function bzPredictDebtWhoByItem(itemName, market = "") {
  const cItem = bzCanonicalName(itemName);
  if (!cItem || cItem.length < 2) return null;
  const scores = {};
  const bump = (who, pts, reason) => {
    const clean = String(who || "").trim();
    if (!clean) return;
    if (!scores[clean]) scores[clean] = { who: clean, score: 0, reason };
    scores[clean].score += pts;
    if (pts >= 50) scores[clean].reason = reason;
  };

  // 1. Ўрганилган харита (bz_debt_who_map)
  Object.entries(getDebtWhoMap()).forEach(([k, v]) => {
    if (!v || !v.who) return;
    const mktBonus = (market && v.market && v.market === market) ? 15 : 0;
    if (k === cItem) {
      const basePts = 100 + (v.count || 1) * 10 + mktBonus;
      const normAlts = bzNormalizeAlts(v.alts);
      if (Object.keys(normAlts).length) {
        Object.entries(normAlts).forEach(([altName, altCnt]) => {
          bump(altName, 100 + (altCnt || 1) * 10 + mktBonus, "олдинги қарздан");
        });
      } else {
        bump(v.who, basePts, "олдинги қарздан");
      }
    } else if (cItem.length >= 3 && (k.startsWith(cItem) || k.includes(cItem) || (k.length >= 3 && cItem.includes(k)))) {
      bump(v.who, 40 + (v.count || 1) * 5 + mktBonus, "ўхшаш товардан");
    }
  });

  // 2. Фаол қарзлар ва тўловлар тарихи
  [...safeGetJSON("bz_debts", []), ...getDebtPayments()].forEach(d => {
    if (!d || !d.who) return;
    const cName = bzCanonicalName(d.name || d.debtName || "");
    if (!cName) return;
    const mktBonus = (market && d.market && d.market === market) ? 10 : 0;
    if (cName === cItem) {
      bump(d.who, 60 + mktBonus, "олдинги қарздан");
    } else if (cItem.length >= 3 && (cName.startsWith(cItem) || cName.includes(cItem))) {
      bump(d.who, 25 + mktBonus, "ўхшаш товардан");
    }
  });

  // 3. Сотувчи изоҳи / растаси
  getSuppliers().forEach(s => {
    if (!s || !s.name || !s.note) return;
    const cNote = bzCanonicalName(s.note);
    if (cItem.length >= 3 && cNote.includes(cItem)) {
      const mktBonus = (market && s.market && s.market === market) ? 15 : 0;
      bump(s.name, 50 + mktBonus, "сотувчи изоҳидан");
    }
  });

  const ranked = Object.values(scores).sort((a, b) => b.score - a.score);
  if (!ranked.length) return null;
  return {
    who: ranked[0].who,
    reason: ranked[0].reason,
    alternatives: ranked.slice(1, 4).map(r => r.who)
  };
}
function bzDetectDebtWho(rawText) {
  if (!rawText || !rawText.trim()) return null;
  const extracted = bzExtractDebtWhoFromText(rawText, false);
  if (extracted && extracted.who) {
    return { who: extracted.who, cleanText: extracted.cleanText, source: "text", reason: "матндан", alternatives: [] };
  }
  const parsed = parse(rawText);
  const itemName = parsed ? parsed.name : rawText.trim().replace(/\s+[\d.,*()].*$/, "").trim();
  const pred = bzPredictDebtWhoByItem(itemName, getMarket());
  if (pred) {
    return { who: pred.who, cleanText: rawText, source: "history", reason: pred.reason, alternatives: pred.alternatives };
  }
  return null;
}
function bzHideDebtWhoHint() {
  const hint = document.getElementById("debtWhoAutoHint");
  if (hint) { hint.style.display = "none"; hint.innerHTML = ""; }
}
function onDebtWhoManualInput() {
  const whoEl = document.getElementById("debtWho");
  _debtWhoManual = Boolean(whoEl && whoEl.value.trim());
  _debtWhoAutoFilled = false;
  if (whoEl) whoEl.classList.remove("auto-filled");
  bzHideDebtWhoHint();
}
function selectAutoDebtWho(name) {
  const whoEl = document.getElementById("debtWho");
  if (whoEl) {
    whoEl.value = name || "";
    whoEl.classList.remove("auto-filled");
  }
  _debtWhoManual = true;
  _debtWhoAutoFilled = false;
  bzHideDebtWhoHint();
}
function clearAutoDebtWho() {
  const whoEl = document.getElementById("debtWho");
  if (whoEl) {
    whoEl.value = "";
    whoEl.classList.remove("auto-filled");
  }
  _debtWhoManual = true;
  _debtWhoAutoFilled = false;
  bzHideDebtWhoHint();
}
function onDebtInputChange() {
  const inp = document.getElementById("debtInp");
  const whoEl = document.getElementById("debtWho");
  const hint = document.getElementById("debtWhoAutoHint");
  const val = inp ? inp.value.trim() : "";

  if (!val) {
    _debtWhoManual = false;
    if (_debtWhoAutoFilled && whoEl) {
      whoEl.value = "";
      whoEl.classList.remove("auto-filled");
    }
    _debtWhoAutoFilled = false;
    bzHideDebtWhoHint();
    return;
  }

  if (_debtWhoManual) return;

  const res = bzDetectDebtWho(val);
  if (res && res.who) {
    if (whoEl) {
      whoEl.value = res.who;
      whoEl.classList.add("auto-filled");
    }
    _debtWhoAutoFilled = true;
    if (hint) {
      const altsHtml = (res.alternatives || []).length
        ? `<div class="debt-auto-alts">${res.alternatives.map(a => `<button type="button" class="debt-auto-alt-btn" data-who="${esc(a).replace(/"/g, "&quot;")}" onclick="selectAutoDebtWho(this.dataset.who)">${esc(a)}</button>`).join("")}</div>`
        : "";
      hint.innerHTML = `<div style="flex:1;min-width:0">✨ Автоматик: <b>${esc(res.who)}</b> <span style="opacity:.75;font-weight:500">(${esc(res.reason)})</span>${altsHtml}</div><button type="button" class="debt-auto-clear" onclick="clearAutoDebtWho()" title="Тозалаш">✕</button>`;
      hint.style.display = "flex";
    }
  } else if (_debtWhoAutoFilled) {
    if (whoEl) {
      whoEl.value = "";
      whoEl.classList.remove("auto-filled");
    }
    _debtWhoAutoFilled = false;
    bzHideDebtWhoHint();
  }
}
function renderSuppliersModal() {
  const listEl = document.getElementById("suppliersList");
  if (!listEl) return;
  const sups = getSuppliers();
  const debts = safeGetJSON("bz_debts", []);
  if (!sups.length) {
    listEl.innerHTML = `<div class="empty-state"><span class="empty-icon">👥</span>Ҳали сотувчи қўшилмаган</div>`;
    return;
  }
  listEl.innerHTML = sups.map(s => {
    const cSup = bzCanonicalName(s.name);
    const debtSum = debts
      .filter(d => cSup && bzCanonicalName(d.who) === cSup)
      .reduce((acc, d) => acc + (d.totalPrice || 0), 0);
    const safeName = esc(s.name).replace(/"/g, "&quot;");
    const safeMkt = esc(s.market || "").replace(/"/g, "&quot;");
    const safeId = esc(String(s.id)).replace(/"/g, "&quot;");
    const safeTel = s.phone ? s.phone.replace(/[^\d+]/g, "") : "";
    return `
      <div class="supplier-card">
        <div class="item-body">
          <div class="item-name">👤 ${esc(s.name)}${s.market ? ` <span style="font-weight:400;font-size:.74rem;color:var(--text2)">· ${esc(s.market)}</span>` : ""}</div>
          <div class="item-sub">
            ${s.phone ? `<a href="tel:${esc(safeTel)}" style="color:var(--blue);text-decoration:none">📞 ${esc(s.phone)}</a>` : ""}
            ${s.note ? ` · ${esc(s.note)}` : ""}
          </div>
          ${debtSum > 0 ? `<div class="debt-progress" style="color:var(--red);background:var(--red-bg)">Қарз: ${fmt(debtSum)} сўм</div>` : ""}
        </div>
        <button type="button" class="order-buy-btn" data-name="${safeName}" data-market="${safeMkt}" onclick="pickSupplierForDebt(this.dataset.name, this.dataset.market)">📋 Қарз</button>
        <button type="button" class="row-btn" data-id="${safeId}" onclick="deleteSupplier(this.dataset.id)">✕</button>
      </div>`;
  }).join("");
}

/* ══════════════════════════════════════════
   💵 ҚАРЗНИ ҚИСМАН ЁКИ ТЎЛИҚ ТЎЛАШ
══════════════════════════════════════════ */
function getDebtPayments() {
  return safeGetJSON("bz_debt_payments", []);
}
function saveDebtPayments(arr) {
  sortHistoryDesc(arr);
  localStorage.setItem("bz_debt_payments", JSON.stringify(arr));
}
function openDebtPayModal(idx) {
  loadAllDebts();
  const d = allDebtsArray[idx];
  if (!d) return;
  _payingDebtIdx = idx;
  const infoEl = document.getElementById("debtPayInfo");
  if (infoEl) {
    infoEl.innerHTML = `<b>${esc(d.name)}</b>${d.kg ? " " + esc(formatQty(d)) : ""}<br>👤 ${esc(d.who || "—")} · 📍 ${esc(d.market || "—")}<br>Қолдиқ қарз: <b style="color:var(--red)">${fmt(d.totalPrice)} сўм</b>`;
  }
  const amtEl = document.getElementById("debtPayAmount");
  if (amtEl) amtEl.value = d.totalPrice;
  const cashChk = document.getElementById("debtPayFromCash");
  if (cashChk) cashChk.checked = true;
  const noteEl = document.getElementById("debtPayNote");
  if (noteEl) noteEl.value = "";
  const m = document.getElementById("debtPayModal");
  if (m) m.classList.add("open");
}
function closeDebtPayModal(e) {
  if (!e || e.target === document.getElementById("debtPayModal")) {
    const m = document.getElementById("debtPayModal");
    if (m) m.classList.remove("open");
    _payingDebtIdx = null;
  }
}
function confirmDebtPayment() {
  loadAllDebts();
  if (_payingDebtIdx === null || !allDebtsArray[_payingDebtIdx]) {
    showToast("⚠️ Қарз топилмади");
    return;
  }
  const d = allDebtsArray[_payingDebtIdx];
  const amtEl = document.getElementById("debtPayAmount");
  const cashChk = document.getElementById("debtPayFromCash");
  const noteEl = document.getElementById("debtPayNote");
  const payAmt = amtEl ? Math.round(+amtEl.value) : 0;
  if (!payAmt || payAmt <= 0) { showToast("⚠️ Тўлов суммасини киритинг"); return; }
  if (payAmt > d.totalPrice) { showToast("⚠️ Сумма қарздан катта бўлмаслиги керак"); return; }

  const fromCash = cashChk ? Boolean(cashChk.checked) : true;
  const note = noteEl ? noteEl.value.trim() : "";
  const now = new Date();
  const isFull = payAmt === d.totalPrice;
  const rec = {
    id: bzNextId(),
    debtId: d.id,
    debtName: d.name,
    who: d.who || "",
    market: d.market || "",
    amount: payAmt,
    fromCash,
    date: getPurchaseDate(),
    time: now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
    note,
    fullPaid: isFull
  };

  if (typeof bzSaveDebtPayment === "function") bzSaveDebtPayment(rec);
  const pays = getDebtPayments();
  pays.unshift(rec);
  saveDebtPayments(pays);

  if (fromCash) {
    setCashBalance(getCashBalance() - payAmt);
  }

  if (isFull) {
    allDebtsArray.splice(_payingDebtIdx, 1);
    saveAllDebtsToStorage();
    if (typeof bzDeleteDebt === "function") bzDeleteDebt(d);
    showToast(`✅ Қарз тўлиқ ёпилди: ${fmt(payAmt)} сўм`);
  } else {
    d.originalAmount = d.originalAmount || d.totalPrice;
    d.paidAmount = (d.paidAmount || 0) + payAmt;
    d.totalPrice = d.totalPrice - payAmt;
    const prevPays = Array.isArray(d.payments) ? d.payments : Object.values(d.payments || {});
    d.payments = [...prevPays, rec];
    if (typeof bzSaveDebt === "function") bzSaveDebt(d);
    saveAllDebtsToStorage();
    showToast(`✅ Тўланди: ${fmt(payAmt)} сўм. Қолди: ${fmt(d.totalPrice)} сўм`);
  }

  closeDebtPayModal();
  renderAllDebts();
  const supM = document.getElementById("suppliersModal");
  if (supM && supM.classList.contains("open")) renderSuppliersModal();
  updateStats();
  updateDashboard();
}
function openDebtPaymentsModal() {
  renderDebtPaymentsModal();
  const m = document.getElementById("debtPaymentsModal");
  if (m) m.classList.add("open");
}
function closeDebtPaymentsModal(e) {
  if (!e || e.target === document.getElementById("debtPaymentsModal")) {
    const m = document.getElementById("debtPaymentsModal");
    if (m) m.classList.remove("open");
  }
}
function renderDebtPaymentsModal() {
  const pays = sortHistoryDesc([...getDebtPayments()]);
  const total = pays.reduce((s, p) => s + (+p.amount || 0), 0);
  const sumEl = document.getElementById("debtPayHistSummary");
  if (sumEl) sumEl.innerHTML = `Жами тўланган: <b>${fmt(total)} сўм</b> &nbsp;·&nbsp; ${pays.length} та тўлов`;
  const listEl = document.getElementById("debtPayHistList");
  if (!listEl) return;
  if (!pays.length) {
    listEl.innerHTML = `<div class="empty-state"><span class="empty-icon">📜</span>Ҳали қарз тўловлари йўқ</div>`;
    return;
  }
  listEl.innerHTML = pays.map(p => `
    <div class="cashin-row">
      <div class="item-body">
        <div class="item-name">${esc(p.debtName)}${p.fullPaid ? " ✅" : " (қисман)"}</div>
        <div class="item-sub">📅 ${fmtD(p.date)} ${esc(p.time || "")}${p.who ? " · 👤 " + esc(p.who) : ""}${p.fromCash ? " · 💵 Кассадан" : " · Бошқа манба"}${p.note ? " · " + esc(p.note) : ""}</div>
      </div>
      <span class="item-price" style="color:var(--green)">${fmt(p.amount)}</span>
    </div>`).join("");
}

/* ══════════════════════════════════════════
   📊 КУНЛИК КАССА СВЕРКАСИ
══════════════════════════════════════════ */
function buildSverkaReport(targetDate) {
  const d = isValidDateStr(targetDate) ? targetDate : today();
  const isToday = d === today();
  const cashInLog = getCashInLog().filter(c => c.date === d);
  const histDay = safeGetJSON("bz_history", []).filter(e => e.date === d);
  const paysDay = getDebtPayments().filter(p => p.date === d);
  const debtsAll = safeGetJSON("bz_debts", []);
  const debtsDay = debtsAll.filter(x => x.date === d);

  const cashInSum = cashInLog.reduce((s, c) => s + (+c.amount || 0), 0);
  const goodsCash = histDay.reduce((s, e) => s + (e.cashTotal ?? e.spent ?? 0), 0);
  const goodsCard = histDay.reduce((s, e) => s + (e.cardTotal || 0), 0);
  const goodsTotal = goodsCash + goodsCard;
  const extraSum = histDay.reduce((s, e) => s + (e.extraTotal || 0), 0);
  const debtPaidCash = paysDay.filter(p => p.fromCash).reduce((s, p) => s + (+p.amount || 0), 0);
  const debtPaidOther = paysDay.filter(p => !p.fromCash).reduce((s, p) => s + (+p.amount || 0), 0);
  const newDebtSum = debtsDay.reduce((s, x) => s + (+x.totalPrice || 0), 0);
  const activeDebtSum = debtsAll.reduce((s, x) => s + (+x.totalPrice || 0), 0);
  const currentKassa = getCashBalance();

  const cashSpentTotal = goodsCash + extraSum + debtPaidCash;
  const openingKassa = currentKassa - cashInSum + cashSpentTotal;

  let r = `📊 КУНЛИК СВЕРКА · ${fmtD(d)}\n`;
  r += `${"─".repeat(26)}\n`;
  if (isToday) {
    r += `🌅 Бошланғич қолдиқ: ${fmt(openingKassa)} сўм\n`;
  }
  r += `➕ Кассага кирим: ${fmt(cashInSum)} сўм`;
  if (cashInLog.length) {
    const sources = cashInLog.filter(c => c.from).map(c => `${c.from}: ${fmt(c.amount)}`).join(", ");
    if (sources) r += ` (${sources})`;
  }
  r += `\n`;
  r += `🛒 Товарлар харажати: ${fmt(goodsTotal)} сўм\n`;
  if (goodsCard > 0) r += `   └ Нақд: ${fmt(goodsCash)} · Карта: ${fmt(goodsCard)}\n`;
  r += `🚚 Қўшимча харажат: ${fmt(extraSum)} сўм\n`;
  r += `💵 Қарз тўланди (нақд): ${fmt(debtPaidCash)} сўм\n`;
  if (debtPaidOther > 0) r += `🏦 Қарз тўланди (бошқа): ${fmt(debtPaidOther)} сўм\n`;
  r += `${"─".repeat(26)}\n`;
  if (isToday) {
    r += `✅ Қўлдаги қолдиқ: ${fmt(currentKassa)} сўм\n`;
  } else {
    r += `📉 Кунлик соф фарқ (нақд): ${fmt(cashInSum - cashSpentTotal)} сўм\n`;
    r += `💼 Жорий касса қолдиғи: ${fmt(currentKassa)} сўм\n`;
  }
  r += `📋 Шу кунги янги қарз: ${fmt(newDebtSum)} сўм\n`;
  r += `📌 Жами фаол қарз: ${fmt(activeDebtSum)} сўм`;
  return r;
}
function openSverkaModal(dateStr) {
  const dateEl = document.getElementById("sverkaDate");
  if (dateEl) dateEl.value = isValidDateStr(dateStr) ? dateStr : getPurchaseDate();
  renderSverkaContent();
  const m = document.getElementById("sverkaModal");
  if (m) m.classList.add("open");
}
function closeSverkaModal(e) {
  if (!e || e.target === document.getElementById("sverkaModal")) {
    const m = document.getElementById("sverkaModal");
    if (m) m.classList.remove("open");
  }
}
function renderSverkaContent() {
  const dateEl = document.getElementById("sverkaDate");
  const d = dateEl && isValidDateStr(dateEl.value) ? dateEl.value : today();
  const contentEl = document.getElementById("sverkaContent");
  if (contentEl) contentEl.textContent = buildSverkaReport(d);
}
function copySverkaReport() {
  const el = document.getElementById("sverkaContent");
  const txt = el ? el.textContent : "";
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("📋 Сверка нусха олинди")).catch(() => bzCopyFallback(txt));
  } else {
    bzCopyFallback(txt);
  }
}
async function sendSverkaReport() {
  const el = document.getElementById("sverkaContent");
  const txt = el ? el.textContent : "";
  if (!txt) return;
  await sendTGText(txt);
}

/* ══════════════════════════════════════════
   🔁 ЗАКУПКАНИ 1 ТУГМАДА ТАКРОРЛАШ
══════════════════════════════════════════ */
function repeatPurchaseItems(entry) {
  if (!entry) { showToast("⚠️ Тарихда закупка топилмади"); return; }
  const items = [...(entry.cashItems || []), ...(entry.cardItems || [])];
  const extras = entry.extraExpenses || [];
  if (!items.length && !extras.length) {
    showToast("⚠️ Бу ёзувда товарлар йўқ");
    return;
  }
  if (cashItems.length > 0 || extraExpenses.length > 0) {
    if (!confirm("Саватда товарлар бор. Ёнига қўшиб юклайми?")) return;
  }
  const d = getPurchaseDate();
  const mkt = entry.market || getMarket();
  items.forEach(it => {
    cashItems.push({
      name: it.name,
      kg: it.kg || null,
      unit: it.kg ? itemUnit(it) : null,
      unitPrice: it.unitPrice || null,
      totalPrice: it.totalPrice || 0,
      seq: itemSeq++,
      market: mkt,
      date: d
    });
  });
  extras.forEach(x => {
    extraExpenses.push({
      id: bzNextId(),
      label: x.label,
      amount: x.amount,
      date: d
    });
  });
  if (entry.market) {
    const btn = Array.from(document.querySelectorAll(".market-btn"))
      .find(b => b.querySelector(".mb-name")?.textContent.trim() === entry.market);
    if (btn) {
      selectMarket(btn, entry.market);
    } else {
      const otherBtn = Array.from(document.querySelectorAll(".market-btn"))
        .find(b => b.querySelector(".mb-name")?.textContent.trim() === "Бошқа");
      if (otherBtn) {
        selectMarket(otherBtn, "Бошқа");
        const cm = document.getElementById("customMarket");
        if (cm) cm.value = entry.market;
      }
    }
  }
  renderCash();
  renderExtraExpenses();
  updateStats();
  goTab("main");
  showToast(`🔁 ${items.length} та товар юкланди! Нархларни текширинг`);
}
function repeatLastPurchase() {
  const h = sortHistoryDesc([...safeGetJSON("bz_history", [])]);
  if (!h.length) { showToast("⚠️ Тарихда ҳали закупка йўқ"); return; }
  repeatPurchaseItems(h[0]);
}
function repeatHistEntry(realIdx) {
  const h = safeGetJSON("bz_history", []);
  repeatPurchaseItems(h[realIdx]);
}

document.addEventListener("DOMContentLoaded", () => {
  initDark();
  updateTgPill();
  const purchaseDateEl = document.getElementById("purchaseDate");
  if (purchaseDateEl) purchaseDateEl.value = today();
  updatePurchaseDateUI();
  const debtDateEl = document.getElementById("debtDate");
  if (debtDateEl) debtDateEl.value = today();
  const histMonthEl = document.getElementById("histMonth");
  if (histMonthEl) histMonthEl.value = today().slice(0, 7);
  if (localStorage.getItem("bz_order_collapsed") === "1") {
    const ob = document.getElementById("orderBody");
    const oc = document.getElementById("orderChevron");
    if (ob) ob.style.display = "none";
    if (oc) oc.classList.add("collapsed");
  }
  renderOrders();
  renderCash();
  renderExtraExpenses();
  renderTemplates();
  renderSupplierQuickChips();
  loadAllDebts();
  renderAllDebts();

  const cashBalance = getCashBalance();
  const incEl = document.getElementById("income");
  if (incEl) { incEl.value = fmt(cashBalance) + " сўм"; incEl.readOnly = true; }

  const cardBalance = getCardBalance();
  const cardIncEl = document.getElementById("cardIncome");
  if (cardIncEl) { cardIncEl.value = fmt(cardBalance) + " сўм"; cardIncEl.readOnly = true; }

  renderCard();

  updateStats();

  const firstMarketBtn = document.querySelector(".market-btn");
  if (firstMarketBtn) {
    firstMarketBtn.classList.add("selected");
    selectedMarket = "Куйлик";
  }

  // Свайп жести
  initSwipe();

  // Нотификация
  initNotifications();

  // Dashboard
  updateDashboard();

  // Telegram Bot polling
  setTimeout(bzStartTgBot, 3000);
  // GPS bozor rejimi
  bzLoadMarketGeo();
  bzStartGps();
  bzInitMarketLongPress();
  // Narx tarixi hint
  setTimeout(bzAttachPriceHints, 500);
  // Hisobot scheduler
  bzStartReportScheduler();

  // Quick Chips gorizontal scroll (desktop sichqoncha g'ildiragi)
  const qcScroll = document.getElementById("quickChipsScroll");
  if (qcScroll) {
    qcScroll.addEventListener("wheel", e => {
      if (e.deltaY !== 0 && !e.deltaX) {
        e.preventDefault();
        qcScroll.scrollLeft += e.deltaY;
      }
    }, { passive: false });
  }

});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  navigator.serviceWorker.register("./sw.js").catch(()=>{});
}
