/* ══════════════════════════════════════════
   🔥 FIREBASE REAL-TIME DATABASE ИНТЕГРАЦИЯ
   Bozorlik PWA — To'liq tuzatilgan versiya
══════════════════════════════════════════ */

// ─── 1. FIREBASE КОНФИГУРАЦИЯ ────────────────────────────────────────────────
const BZ_FIREBASE_CONFIG = {
  apiKey:            "AIzaSyDZD1UMcrL38mJV1EiG-Gkwrvzg8iPquXY",
  authDomain:        "bozorpro-cf5b2.firebaseapp.com",
  databaseURL:       "https://bozorpro-cf5b2-default-rtdb.firebaseio.com",
  projectId:         "bozorpro-cf5b2",
  storageBucket:     "bozorpro-cf5b2.firebasestorage.app",
  messagingSenderId: "919749340480",
  appId:             "1:919749340480:web:76073c1aeb82c24823dea5"
};

// ─── 2. ГЛОБАЛ ҲОЛАТ ─────────────────────────────────────────────────────────
window.BZ_FB = {
  db:        null,
  uid:       null,
  connected: false,
  patched:   false
};

// ─── 3. FIREBASE SDK ЮКЛАШ ───────────────────────────────────────────────────
function loadFirebaseSDK(callback) {
  const scripts = [
    "https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js",
    "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth-compat.js",
    "https://www.gstatic.com/firebasejs/10.12.0/firebase-database-compat.js"
  ];
  let loaded = 0;
  scripts.forEach(src => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => { if (++loaded === scripts.length) callback(); };
    s.onerror = () => console.warn("Firebase SDK юкланмади:", src);
    document.head.appendChild(s);
  });
}

// ─── 4. ИНИЦИАЛИЗАЦИЯ ────────────────────────────────────────────────────────
function initFirebase() {
  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(BZ_FIREBASE_CONFIG);
    }
  } catch(e) {
    console.warn("Firebase init xato:", e);
    return;
  }

  window.BZ_FB.db = firebase.database();

  // ─── PIN HIMOYA ─────────────────────────────────────────────────────────────
  const BZ_PIN = localStorage.getItem("bz_pin") || "1234"; // Standart: 1234 (localStorage dan o'zgartirish mumkin)

  function bzShowPinScreen(onSuccess) {
    if (sessionStorage.getItem("bz_pin_ok") === "1") { onSuccess(); return; }

    const overlay = document.createElement("div");
    overlay.id = "bzPinOverlay";
    overlay.style.cssText = "position:fixed;inset:0;background:var(--bg,#f0f4ff);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px";
    overlay.innerHTML = `
      <img src="icon-192.png" style="width:80px;height:80px;border-radius:20px;margin-bottom:8px"/>
      <p style="font-size:1.1rem;font-weight:700;color:var(--text,#111);margin:0">Bozorlik</p>
      <p style="font-size:.85rem;color:var(--text2,#888);margin:0">PIN kodni kiriting</p>
      <div style="display:flex;gap:10px;margin:8px 0" id="bzPinDots">
        ${[0,1,2,3].map(i=>`<div id="bzDot${i}" style="width:14px;height:14px;border-radius:50%;background:var(--border,#ddd)"></div>`).join("")}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,72px);gap:10px">
        ${[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map(n=>`
          <button onclick="bzPinPress('${n}')" style="width:72px;height:72px;border-radius:50%;border:none;background:${n===""?"transparent":"var(--card,#fff)"};font-size:1.4rem;font-weight:600;cursor:pointer;color:var(--text,#111);box-shadow:${n===""?"none":"0 2px 8px rgba(0,0,0,.08)"};font-family:inherit">${n}</button>
        `).join("")}
      </div>
      <p id="bzPinErr" style="color:#ff3b30;font-size:.8rem;min-height:18px;margin:0"></p>
    `;
    document.body.appendChild(overlay);

    let entered = "";
    window.bzPinPress = function(val) {
      if (val === "") return;
      if (val === "⌫") { entered = entered.slice(0,-1); }
      else { if (entered.length >= 4) return; entered += val; }
      for (let i=0;i<4;i++) {
        const d = document.getElementById("bzDot"+i);
        if (d) d.style.background = i < entered.length ? "var(--blue,#007aff)" : "var(--border,#ddd)";
      }
      if (entered.length === 4) {
        if (entered === BZ_PIN) {
          sessionStorage.setItem("bz_pin_ok","1");
          overlay.remove();
          onSuccess();
        } else {
          document.getElementById("bzPinErr").textContent = "❌ Noto'g'ri PIN";
          setTimeout(() => {
            entered = "";
            for (let i=0;i<4;i++){const d=document.getElementById("bzDot"+i);if(d)d.style.background="var(--border,#ddd)";}
            document.getElementById("bzPinErr").textContent = "";
          }, 800);
        }
      }
    };
  }

  // Auth tayyor bo'lguncha kutamiz
  function waitForAuth(cb, tries) {
    if (tries === undefined) tries = 0;
    if (typeof firebase.auth === "function") {
      cb();
    } else if (tries < 20) {
      setTimeout(() => waitForAuth(cb, tries + 1), 200);
    } else {
      console.warn("Firebase Auth yuklanmadi");
    }
  }

  bzShowPinScreen(function() {
  waitForAuth(function() {
  firebase.auth().signInAnonymously().catch(err => {
    console.warn("Firebase Auth:", err.message);
  });

  firebase.auth().onAuthStateChanged(user => {
    if (!user) return;

    // DOIMIY UID — bu o'zgarmaydi, hamma qurilmada bir xil
    const FIXED_UID = "DCkCEAHwWxXKxMhkjvvH7TTXQzl1";
    localStorage.setItem("bz_device_uid", FIXED_UID);
    window.BZ_FB.uid = FIXED_UID;
    console.log("✅ UID:", FIXED_UID);
    window.BZ_FB.connected = true;

    // Онлайн/офлайн кузатиш
    firebase.database().ref(".info/connected").on("value", snap => {
      if (snap.val() === true) {
        bzToast("🔥 Firebase ulandi ✓");
      }
    });

    // Real-time listeners
    bzStartListeners();

    bzPatchFunctions();
  });
  }); // waitForAuth end
  }); // bzShowPinScreen end
}

// ─── 5. FIREBASE YO'L HELPER ─────────────────────────────────────────────────
function bzRef(path) {
  const uid = window.BZ_FB.uid;
  if (!uid || !window.BZ_FB.db) return null;
  return window.BZ_FB.db.ref("users/" + uid + "/" + path);
}

// ─── 6. REAL-TIME LISTENERS ──────────────────────────────────────────────────
function bzSafeJSON(key, def) {
  try {
    const v = localStorage.getItem(key);
    return v !== null ? JSON.parse(v) : def;
  } catch (e) {
    console.warn("bzSafeJSON parse error for " + key, e);
    return def;
  }
}

function bzStartListeners() {

  // 6.1 Balanslar
  const balRef = bzRef("balances");
  if (balRef) {
    balRef.on("value", snap => {
      const d = snap.val();
      if (!d) return;
      if (d.cash !== undefined) {
        localStorage.setItem("bz_cash_balance", d.cash);
      }
      if (d.card !== undefined) {
        localStorage.setItem("bz_card_balance", d.card);
      }
      // UI refresh — faqat agar funksiya mavjud bo'lsa
      if (typeof updateStats === "function") {
        // localStorage.setItem patch loop oldini olish uchun flag
        window._bzSyncingBalance = true;
        updateStats();
        window._bzSyncingBalance = false;
      }
    });
  }

  // 6.2 Tarix
  const histRef = bzRef("history");
  if (histRef) {
    let firstSnap = true;
    // Avval oxirgi 500 tasini yuklaymiz — tezroq ishlaydi
    histRef.limitToLast(500).on("value", snap => {
      const wasFirst = firstSnap;
      firstSnap = false;
      const d = snap.val();
      const localHist = bzSafeJSON("bz_history", []);
      if (!d) {
        const unsynced = localHist.filter(x => x && !x.fbKey);
        if (wasFirst && unsynced.length > 0) {
          unsynced.forEach(entry => bzSaveHistoryEntry(entry));
          return;
        }
        window._bzSyncingHistory = true;
        localStorage.setItem("bz_history", "[]");
        window._bzSyncingHistory = false;
        const histTab = document.getElementById("tab-history");
        if (histTab && histTab.classList.contains("active") && typeof renderHistory === "function") renderHistory();
        if (typeof updateDashboard === "function") updateDashboard();
        if (typeof updateStats === "function") updateStats();
        return;
      }
      const cloudEntries = Object.entries(d).map(([k, v]) => ({ ...v, fbKey: v.fbKey || k }));
      // Cloud va localni birlashtirish (offline yozuvlar o'chib ketmasligi uchun)
      const merged = [...cloudEntries];
      localHist.forEach(localEntry => {
        const exists = merged.some(m =>
          (localEntry.fbKey && m.fbKey === localEntry.fbKey) ||
          (localEntry.date === m.date && localEntry.time === m.time && localEntry.market === m.market)
        );
        if (!exists && !localEntry.fbKey) {
          merged.push(localEntry);
          bzSaveHistoryEntry(localEntry);
        }
      });

      const arr = merged.sort((a, b) => {
        const ka = (a.date || "") + (a.time || "");
        const kb = (b.date || "") + (b.time || "");
        return kb.localeCompare(ka);
      });

      window._bzSyncingHistory = true;
      localStorage.setItem("bz_history", JSON.stringify(arr));
      window._bzSyncingHistory = false;

      // UI yangilash
      const histTab = document.getElementById("tab-history");
      if (histTab && histTab.classList.contains("active") && typeof renderHistory === "function") {
        renderHistory();
      }
      if (typeof updateDashboard === "function") updateDashboard();
      if (typeof updateStats === "function") updateStats();
    });
  }

  // 6.3 Qarzlar
  const debtRef = bzRef("debts");
  if (debtRef) {
    let firstSnap = true;
    debtRef.on("value", snap => {
      const wasFirst = firstSnap;
      firstSnap = false;
      const d = snap.val();
      const localDebts = bzSafeJSON("bz_debts", []);
      if (!d) {
        const unsynced = localDebts.filter(x => x && !x.fbKey);
        if (wasFirst && unsynced.length > 0) {
          unsynced.forEach(debt => bzSaveDebt(debt));
          return;
        }
        window._bzSyncingDebts = true;
        localStorage.setItem("bz_debts", "[]");
        window.allDebtsArray = [];
        window._bzSyncingDebts = false;
        const debtTab = document.getElementById("tab-debt");
        if (debtTab && debtTab.classList.contains("active") && typeof renderAllDebts === "function") renderAllDebts();
        if (typeof updateStats === "function") updateStats();
        return;
      }
      const cloudDebts = Object.entries(d).map(([k, v]) => ({ ...v, fbKey: v.fbKey || k }));
      const merged = [...cloudDebts];
      localDebts.forEach(loc => {
        if (!loc) return;
        const exists = merged.some(m =>
          (loc.fbKey && m.fbKey === loc.fbKey) ||
          (loc.id != null && m.id != null && String(loc.id) === String(m.id))
        );
        if (!exists && !loc.fbKey) {
          merged.push(loc);
          bzSaveDebt(loc);
        }
      });
      const arr = merged;

      window._bzSyncingDebts = true;
      localStorage.setItem("bz_debts", JSON.stringify(arr));
      window.allDebtsArray = arr; // app.js global array
      window._bzSyncingDebts = false;

      const debtTab = document.getElementById("tab-debt");
      if (debtTab && debtTab.classList.contains("active") && typeof renderAllDebts === "function") {
        renderAllDebts();
      }
      if (typeof updateStats === "function") updateStats();
    });
  }

  // 6.4 Shablonlar
  const tmplRef = bzRef("templates");
  if (tmplRef) {
    let firstSnap = true;
    tmplRef.on("value", snap => {
      const wasFirst = firstSnap;
      firstSnap = false;
      const d = snap.val();
      const localTmpl = bzSafeJSON("bz_templates", []);
      if (!d) {
        if (wasFirst && localTmpl.length > 0) {
          bzSaveTemplates(localTmpl);
          return;
        }
        window._bzSyncingTemplates = true;
        localStorage.setItem("bz_templates", "[]");
        window._bzSyncingTemplates = false;
        if (typeof renderTemplates === "function") renderTemplates();
        return;
      }
      const arr = Object.values(d);
      window._bzSyncingTemplates = true;
      localStorage.setItem("bz_templates", JSON.stringify(arr));
      window._bzSyncingTemplates = false;
      if (typeof renderTemplates === "function") renderTemplates();
    });
  }

  // 6.5 Sozlamalar
  const settRef = bzRef("settings");
  if (settRef) {
    settRef.on("value", snap => {
      const d = snap.val();

      const localToken = localStorage.getItem("bz_tg_token") || "";
      const localChat  = localStorage.getItem("bz_tg_chat")  || "";

      // Firebase da bo'lsa Firebase dan olamiz, aks holda mavjud local sozlamalarni saqlab qolamiz
      const token = (d && d.tg_token) ? d.tg_token : localToken;
      const chat  = (d && d.tg_chat)  ? d.tg_chat  : localChat;

      if (token) localStorage.setItem("bz_tg_token", token);
      if (chat)  localStorage.setItem("bz_tg_chat",  chat);

      // Agar Firebase bo'sh bo'lsa va localda bor bo'lsa, Firebase ga saqlaymiz
      if ((!d || !d.tg_token) && token && chat) {
        bzSaveSettings({ tg_token: token, tg_chat: chat });
      }

      if (d && d.dark !== undefined) {
        localStorage.setItem("bz_dark", d.dark ? "1" : "0");
      }
      if (typeof updateTgPill === "function") updateTgPill();
    });
  }

  // 6.6 Zakaz ro'yxati (orders)
  const ordRef = bzRef("orders");
  if (ordRef) {
    let firstSnap = true;
    ordRef.on("value", snap => {
      const wasFirst = firstSnap;
      firstSnap = false;
      const d = snap.val();
      const localOrders = bzSafeJSON("bz_orders", []);
      if (!d) {
        if (wasFirst && localOrders.length > 0) {
          bzSaveOrders(localOrders);
          return;
        }
        window._bzSyncingOrders = true;
        localStorage.setItem("bz_orders", "[]");
        window._bzSyncingOrders = false;
        if (typeof renderOrders === "function") renderOrders();
        return;
      }
      const arr = Array.isArray(d) ? d.filter(Boolean) : Object.values(d).filter(Boolean);
      window._bzSyncingOrders = true;
      localStorage.setItem("bz_orders", JSON.stringify(arr));
      window._bzSyncingOrders = false;
      if (typeof renderOrders === "function") renderOrders();
    });
  }

  // 6.7 Kassa kirim tarixi (cash_in)
  const ciRef = bzRef("cash_in");
  if (ciRef) {
    let firstSnap = true;
    ciRef.limitToLast(500).on("value", snap => {
      const wasFirst = firstSnap;
      firstSnap = false;
      const d = snap.val();
      const localLog = bzSafeJSON("bz_cash_in", []);
      if (!d) {
        const unsynced = localLog.filter(x => x && !x.fbKey);
        if (wasFirst && unsynced.length > 0) {
          unsynced.forEach(item => bzSaveCashInEntry(item));
          return;
        }
        window._bzSyncingCashIn = true;
        localStorage.setItem("bz_cash_in", "[]");
        window._bzSyncingCashIn = false;
        const m = document.getElementById("cashInModal");
        if (m && m.classList.contains("open") && typeof renderCashInModal === "function") renderCashInModal();
        return;
      }
      const cloudItems = Object.entries(d).map(([k, v]) => ({ ...v, fbKey: v.fbKey || k }));
      const merged = [...cloudItems];
      localLog.forEach(loc => {
        if (!loc) return;
        const exists = merged.some(m => (loc.fbKey && m.fbKey === loc.fbKey) || (loc.id != null && m.id != null && String(loc.id) === String(m.id)));
        if (!exists && !loc.fbKey) {
          merged.push(loc);
          bzSaveCashInEntry(loc);
        }
      });
      merged.sort((a, b) => ((b.date || "") + (b.time || "")).localeCompare((a.date || "") + (a.time || "")));
      window._bzSyncingCashIn = true;
      localStorage.setItem("bz_cash_in", JSON.stringify(merged));
      window._bzSyncingCashIn = false;
      const m = document.getElementById("cashInModal");
      if (m && m.classList.contains("open") && typeof renderCashInModal === "function") renderCashInModal();
    });
  }

  // 6.8 Sotuvchilar (suppliers)
  const supRef = bzRef("suppliers");
  if (supRef) {
    let firstSnap = true;
    supRef.on("value", snap => {
      const wasFirst = firstSnap;
      firstSnap = false;
      const d = snap.val();
      const localSups = bzSafeJSON("bz_suppliers", []);
      if (!d) {
        const unsynced = localSups.filter(x => x && !x.fbKey);
        if (wasFirst && unsynced.length > 0) {
          unsynced.forEach(s => bzSaveSupplier(s));
          return;
        }
        window._bzSyncingSuppliers = true;
        localStorage.setItem("bz_suppliers", "[]");
        window._bzSyncingSuppliers = false;
        if (typeof renderSupplierQuickChips === "function") renderSupplierQuickChips();
        const m = document.getElementById("suppliersModal");
        if (m && m.classList.contains("open") && typeof renderSuppliersModal === "function") renderSuppliersModal();
        return;
      }
      const cloudSups = Object.entries(d).map(([k, v]) => ({ ...v, fbKey: v.fbKey || k }));
      const merged = [...cloudSups];
      localSups.forEach(loc => {
        if (!loc) return;
        const exists = merged.some(m => (loc.fbKey && m.fbKey === loc.fbKey) || (loc.id != null && m.id != null && String(loc.id) === String(m.id)));
        if (!exists && !loc.fbKey) {
          merged.push(loc);
          bzSaveSupplier(loc);
        }
      });
      window._bzSyncingSuppliers = true;
      localStorage.setItem("bz_suppliers", JSON.stringify(merged));
      window._bzSyncingSuppliers = false;
      if (typeof renderSupplierQuickChips === "function") renderSupplierQuickChips();
      const m = document.getElementById("suppliersModal");
      if (m && m.classList.contains("open") && typeof renderSuppliersModal === "function") renderSuppliersModal();
    });
  }

  // 6.9 Qarz to'lovlari tarixi (debt_payments)
  const dpRef = bzRef("debt_payments");
  if (dpRef) {
    let firstSnap = true;
    dpRef.limitToLast(500).on("value", snap => {
      const wasFirst = firstSnap;
      firstSnap = false;
      const d = snap.val();
      const localPays = bzSafeJSON("bz_debt_payments", []);
      if (!d) {
        const unsynced = localPays.filter(x => x && !x.fbKey);
        if (wasFirst && unsynced.length > 0) {
          unsynced.forEach(p => bzSaveDebtPayment(p));
          return;
        }
        window._bzSyncingDebtPays = true;
        localStorage.setItem("bz_debt_payments", "[]");
        window._bzSyncingDebtPays = false;
        const m = document.getElementById("debtPaymentsModal");
        if (m && m.classList.contains("open") && typeof renderDebtPaymentsModal === "function") renderDebtPaymentsModal();
        return;
      }
      const cloudPays = Object.entries(d).map(([k, v]) => ({ ...v, fbKey: v.fbKey || k }));
      const merged = [...cloudPays];
      localPays.forEach(loc => {
        if (!loc) return;
        const exists = merged.some(m => (loc.fbKey && m.fbKey === loc.fbKey) || (loc.id != null && m.id != null && String(loc.id) === String(m.id)));
        if (!exists && !loc.fbKey) {
          merged.push(loc);
          bzSaveDebtPayment(loc);
        }
      });
      merged.sort((a, b) => ((b.date || "") + (b.time || "")).localeCompare((a.date || "") + (a.time || "")));
      window._bzSyncingDebtPays = true;
      localStorage.setItem("bz_debt_payments", JSON.stringify(merged));
      window._bzSyncingDebtPays = false;
      const m = document.getElementById("debtPaymentsModal");
      if (m && m.classList.contains("open") && typeof renderDebtPaymentsModal === "function") renderDebtPaymentsModal();
    });
  }

  // 6.10 Qarz kimdan/kimga avtomatik xaritasi (debt_who_map)
  const dwmRef = bzRef("debt_who_map");
  if (dwmRef) {
    dwmRef.on("value", snap => {
      const cloudMap = snap.val();
      const localMap = bzSafeJSON("bz_debt_who_map", {});
      if (!cloudMap || typeof cloudMap !== "object") {
        if (Object.keys(localMap).length > 0) bzSaveDebtWhoMap(localMap);
        return;
      }
      const merged = { ...localMap };
      Object.entries(cloudMap).forEach(([k, v]) => {
        if (!v || typeof v !== "object") return;
        const loc = merged[k];
        if (!loc || (v.count || 0) >= (loc.count || 0) || (v.lastDate || "") > (loc.lastDate || "")) {
          merged[k] = v;
        }
      });
      window._bzSyncingDebtWhoMap = true;
      localStorage.setItem("bz_debt_who_map", JSON.stringify(merged));
      window._bzSyncingDebtWhoMap = false;
      if (typeof renderSupplierQuickChips === "function") renderSupplierQuickChips();
    });
  }
}

// ─── 7. YOZISH FUNKSIYALARI ──────────────────────────────────────────────────

function bzSaveBalance(cash, card) {
  const ref = bzRef("balances");
  if (!ref) return;
  ref.update({ cash: +cash || 0, card: +card || 0, updatedAt: Date.now() })
     .catch(e => console.warn("bzSaveBalance:", e));
}

function bzUpdateCashBalance(cash) {
  const ref = bzRef("balances");
  if (!ref) return;
  ref.update({ cash: +cash || 0, updatedAt: Date.now() })
     .catch(e => console.warn("bzUpdateCashBalance:", e));
}

function bzUpdateCardBalance(card) {
  const ref = bzRef("balances");
  if (!ref) return;
  ref.update({ card: +card || 0, updatedAt: Date.now() })
     .catch(e => console.warn("bzUpdateCardBalance:", e));
}

function bzSaveHistoryEntry(entry) {
  const ref = bzRef("history");
  if (!ref) return;
  if (!entry.fbKey) entry.fbKey = ref.push().key;
  ref.child(entry.fbKey).set(entry)
     .catch(e => console.warn("bzSaveHistoryEntry:", e));
}

// Firebase key sanitizer (. # $ / [ ] bo'lmasligi kerak)
function bzSafeKey(id) {
  return String(id || Date.now()).replace(/[\.#$\/\[\]]/g, "_");
}

function bzSaveDebt(debt) {
  const ref = bzRef("debts");
  if (!ref) return;
  const key = debt.fbKey || (debt.id ? bzSafeKey(debt.id) : bzSafeKey(Date.now()));
  debt.fbKey = key;
  ref.child(key).set(debt)
     .catch(e => console.warn("bzSaveDebt:", e));
}

function bzDeleteDebt(debt) {
  if (!debt) return;
  const key = debt.fbKey || (debt.id ? bzSafeKey(debt.id) : null);
  if (!key) return;
  const ref = bzRef("debts/" + key);
  if (!ref) return;
  ref.remove().catch(e => console.warn("bzDeleteDebt:", e));
}

function bzDeleteAllDebts() {
  const ref = bzRef("debts");
  if (!ref) return;
  ref.remove().catch(e => console.warn("bzDeleteAllDebts:", e));
}

function bzClearHistory() {
  const ref = bzRef("history");
  if (!ref) return;
  ref.remove().catch(e => console.warn("bzClearHistory:", e));
}

function bzSaveSettings(obj) {
  const ref = bzRef("settings");
  if (!ref) return;
  ref.update(obj).catch(e => console.warn("bzSaveSettings:", e));
}

function bzSaveTemplates(arr) {
  const ref = bzRef("templates");
  if (!ref) return;
  const obj = {};
  arr.forEach((t, i) => { obj[String(i)] = t; });
  ref.set(obj).catch(e => console.warn("bzSaveTemplates:", e));
}

function bzSaveOrders(arr) {
  const ref = bzRef("orders");
  if (!ref) return;
  const obj = {};
  arr.forEach((o, i) => { obj[String(i)] = o; });
  ref.set(obj).catch(e => console.warn("bzSaveOrders:", e));
}

function bzSaveCashInEntry(entry) {
  const ref = bzRef("cash_in");
  if (!ref || !entry) return;
  const key = entry.fbKey || (entry.id ? bzSafeKey(entry.id) : ref.push().key);
  entry.fbKey = key;
  ref.child(key).set(entry).catch(e => console.warn("bzSaveCashInEntry:", e));
}

function bzDeleteCashInEntry(entry) {
  if (!entry) return;
  const key = entry.fbKey || (entry.id ? bzSafeKey(entry.id) : null);
  if (!key) return;
  const ref = bzRef("cash_in/" + key);
  if (!ref) return;
  ref.remove().catch(e => console.warn("bzDeleteCashInEntry:", e));
}

function bzSaveSupplier(sup) {
  const ref = bzRef("suppliers");
  if (!ref || !sup) return;
  const key = sup.fbKey || (sup.id ? bzSafeKey(sup.id) : ref.push().key);
  sup.fbKey = key;
  ref.child(key).set(sup).catch(e => console.warn("bzSaveSupplier:", e));
}

function bzDeleteSupplier(sup) {
  if (!sup) return;
  const key = sup.fbKey || (sup.id ? bzSafeKey(sup.id) : null);
  if (!key) return;
  const ref = bzRef("suppliers/" + key);
  if (!ref) return;
  ref.remove().catch(e => console.warn("bzDeleteSupplier:", e));
}

function bzSaveDebtPayment(pay) {
  const ref = bzRef("debt_payments");
  if (!ref || !pay) return;
  const key = pay.fbKey || (pay.id ? bzSafeKey(pay.id) : ref.push().key);
  pay.fbKey = key;
  ref.child(key).set(pay).catch(e => console.warn("bzSaveDebtPayment:", e));
}

function bzSaveDebtWhoMap(map) {
  const ref = bzRef("debt_who_map");
  if (!ref || !map || typeof map !== "object") return;
  const clean = {};
  Object.entries(map).forEach(([k, v]) => {
    const safeK = bzSafeKey(k);
    if (!safeK || !v || typeof v !== "object") return;
    const entry = { ...v };
    if (v.alts && typeof v.alts === "object") {
      const safeAlts = {};
      Object.entries(v.alts).forEach(([ak, av]) => {
        const name = (av && typeof av === "object" && av.name) ? String(av.name).trim() : String(ak).trim();
        const count = (av && typeof av === "object") ? (+av.count || 0) : (+av || 0);
        const sAk = bzSafeKey(name);
        if (sAk && name && count > 0) {
          safeAlts[sAk] = { name, count };
        }
      });
      entry.alts = safeAlts;
    }
    clean[safeK] = entry;
  });
  ref.set(clean).catch(e => console.warn("bzSaveDebtWhoMap:", e));
}

// ─── 8. APP.JS FUNKSIYALARINI PATCH QILISH ─────────────────────────────────
function bzPatchFunctions() {
  if (window.BZ_FB.patched) return;
  window.BZ_FB.patched = true;

  // 8.1 saveHistory → Firebase ga qo'shimcha saqlaymiz
  const _saveHistory = window.saveHistory;
  if (typeof _saveHistory === "function") {
    window.saveHistory = function(entry) {
      bzSaveHistoryEntry(entry);
      _saveHistory(entry);
    };
  }

  // 8.2 addDebt → Firebase ga saqlaymiz
  const _addDebt = window.addDebt;
  if (typeof _addDebt === "function") {
    window.addDebt = function() {
      // Oldingi holat
      const prevDebts = bzSafeJSON("bz_debts", []);
      const prevLen = prevDebts.length;
      const res = _addDebt();
      // Yangi holatni olish
      const newDebts = bzSafeJSON("bz_debts", []);
      if (newDebts.length > prevLen) {
        const newDebt = newDebts[newDebts.length - 1];
        bzSaveDebt(newDebt);
        localStorage.setItem("bz_debts", JSON.stringify(newDebts));
        if (window.allDebtsArray) window.allDebtsArray = newDebts;
      }
      return res;
    };
  }

  // 8.3 deleteAllDebt
  const _deleteAllDebt = window.deleteAllDebt;
  if (typeof _deleteAllDebt === "function") {
    window.deleteAllDebt = function(idx) {
      const arr = window.allDebtsArray || bzSafeJSON("bz_debts", []);
      const debt = arr[idx];
      const res = _deleteAllDebt(idx);
      if (res !== false && debt) {
        bzDeleteDebt(debt);
      }
      return res;
    };
  }

  // 8.4 deleteSelectedAllDebts — ommaviy o'chirish
  const _deleteSelectedAllDebts = window.deleteSelectedAllDebts;
  if (typeof _deleteSelectedAllDebts === "function") {
    window.deleteSelectedAllDebts = function() {
      const selected = typeof getAllSelectedDebtIndexes === "function"
        ? getAllSelectedDebtIndexes() : [];
      const arr = window.allDebtsArray || bzSafeJSON("bz_debts", []);
      const toDelete = selected.map(i => arr[i]).filter(Boolean);
      const res = _deleteSelectedAllDebts();
      if (res !== false) {
        toDelete.forEach(d => bzDeleteDebt(d));
      }
      return res;
    };
  }

  // 8.5 clearAllDebts
  const _clearAllDebts = window.clearAllDebts;
  if (typeof _clearAllDebts === "function") {
    window.clearAllDebts = function() {
      const res = _clearAllDebts();
      if (res !== false) {
        bzDeleteAllDebts(); // Firebase dan ham o'chirish
      }
      return res;
    };
  }

  // 8.6 clearHistory
  const _clearHistory = window.clearHistory;
  if (typeof _clearHistory === "function") {
    window.clearHistory = function() {
      const res = _clearHistory();
      if (res !== false) {
        bzClearHistory();
      }
      return res;
    };
  }

  // 8.7 saveTemplates
  const _saveTemplates = window.saveTemplates;
  if (typeof _saveTemplates === "function") {
    window.saveTemplates = function(arr) {
      const res = _saveTemplates(arr);
      bzSaveTemplates(arr);
      return res;
    };
  }

  // 8.8 setCashBalance / setCardBalance (Atomic ref.update)
  const _setCashBalance = window.setCashBalance;
  if (typeof _setCashBalance === "function") {
    window.setCashBalance = function(amount) {
      const result = _setCashBalance(amount);
      if (!window._bzSyncingBalance) {
        bzUpdateCashBalance(amount);
      }
      return result;
    };
  }

  const _setCardBalance = window.setCardBalance;
  if (typeof _setCardBalance === "function") {
    window.setCardBalance = function(amount) {
      const result = _setCardBalance(amount);
      if (!window._bzSyncingBalance) {
        bzUpdateCardBalance(amount);
      }
      return result;
    };
  }


  // 8.12 confirmEditMarket — tarix yozuvida bozor nomini o'zgartirish
  const _confirmEditMarket = window.confirmEditMarket;
  if (typeof _confirmEditMarket === "function") {
    window.confirmEditMarket = function(idx, newMarket, btn) {
      // app.js idx ni ishlatadi — history arraydan to'g'ri entry ni olamiz
      const h = bzSafeJSON("bz_history", []);
      const entry = h[idx];
      const fbKey = entry && entry.fbKey;
      _confirmEditMarket(idx, newMarket, btn);
      // Firebase da yangilash
      if (fbKey && newMarket && newMarket.trim()) {
        const ref = bzRef("history/" + fbKey + "/market");
        if (ref) ref.set(newMarket.trim());
      }
    };
  }

  // 8.13 saveTg — Telegram sozlamalarini Firebase ga sinxronlash
  const _saveTg = window.saveTg;
  if (typeof _saveTg === "function") {
    window.saveTg = function() {
      _saveTg();
      const token = localStorage.getItem("bz_tg_token");
      const chat  = localStorage.getItem("bz_tg_chat");
      if (token && chat) {
        bzSaveSettings({ tg_token: token, tg_chat: chat });
      }
    };
  }

  console.log("✅ Firebase patches qo'yildi");
}

// ─── 9. TOAST HELPER ─────────────────────────────────────────────────────────
let _bzToastTimer = null;
function bzToast(msg) {
  clearTimeout(_bzToastTimer);
  _bzToastTimer = setTimeout(() => {
    if (typeof showToast === "function") showToast(msg);
  }, 600);
}

// ─── 10. ISHGA TUSHIRISH ─────────────────────────────────────────────────────
loadFirebaseSDK(function() {
  // SDK tayyor, ammo DOM va app.js ham tayyor bo'lishi kerak
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFirebase);
  } else {
    // DOM allaqachon tayyor (script defer bo'lsa)
    setTimeout(initFirebase, 100);
  }
});

// ─── 11. FIREBASE DAN TO'G'RIDAN EKSPORT ────────────────────────────────────
window.bzExportFromFirebase = async function() {
  if (!window.BZ_FB.connected) {
    if (typeof showToast === "function") showToast("⚠️ Firebase ulanmagan");
    return;
  }
  if (typeof showToast === "function") showToast("🔄 Firebase dan yuklanmoqda...");

  try {
    const uid = window.BZ_FB.uid;
    const db  = window.BZ_FB.db;

    const [balSnap, histSnap, debtSnap, tmplSnap, settSnap, ordSnap, ciSnap, supSnap, dpSnap, dwmSnap] = await Promise.all([
      db.ref("users/" + uid + "/balances").once("value"),
      db.ref("users/" + uid + "/history").once("value"),
      db.ref("users/" + uid + "/debts").once("value"),
      db.ref("users/" + uid + "/templates").once("value"),
      db.ref("users/" + uid + "/settings").once("value"),
      db.ref("users/" + uid + "/orders").once("value"),
      db.ref("users/" + uid + "/cash_in").once("value"),
      db.ref("users/" + uid + "/suppliers").once("value"),
      db.ref("users/" + uid + "/debt_payments").once("value"),
      db.ref("users/" + uid + "/debt_who_map").once("value"),
    ]);

    const bal      = balSnap.val()  || {};
    const histObj  = histSnap.val() || {};
    const debtObj  = debtSnap.val() || {};
    const tmplObj  = tmplSnap.val() || {};
    const sett     = settSnap.val() || {};
    const ordObj   = ordSnap.val()  || {};
    const ciObj    = ciSnap.val()   || {};
    const supObj   = supSnap.val()  || {};
    const dpObj    = dpSnap.val()   || {};
    const debtWhoMap = dwmSnap.val() || {};

    const history   = Object.values(histObj).sort((a, b) => {
      const ka = (a.date || "") + (a.time || "");
      const kb = (b.date || "") + (b.time || "");
      return kb.localeCompare(ka);
    });
    const debts        = Object.values(debtObj);
    const templates    = Object.values(tmplObj);
    const orders       = Array.isArray(ordObj) ? ordObj.filter(Boolean) : Object.values(ordObj);
    const cashIn       = Object.values(ciObj);
    const suppliers    = Object.values(supObj);
    const debtPayments = Object.values(dpObj);

    const data = {
      version:     3,
      exportedAt:  new Date().toISOString(),
      source:      "firebase",
      history,
      debts,
      templates,
      orders,
      cashIn,
      suppliers,
      debtPayments,
      debtWhoMap,
      cashBalance: bal.cash || 0,
      cardBalance: bal.card || 0,
      tgToken:     sett.tg_token || "",
      tgChat:      sett.tg_chat  || "",
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = "bozorlik_firebase_" + date + ".json";
    a.click();
    URL.revokeObjectURL(url);

    if (typeof showToast === "function") {
      showToast("✅ " + history.length + " tarix, " + debts.length + " qarz yuklandi!");
    }
  } catch(e) {
    console.warn("bzExportFromFirebase:", e);
    if (typeof showToast === "function") showToast("❌ Xatolik: " + e.message);
  }
};
