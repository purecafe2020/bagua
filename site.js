/* site.js — bilingual Ziwei site: chart-specific lookup + live palace reading + paid unlock */
(function () {
  "use strict";
  var LANG = document.documentElement.lang || "en";
  var IS_HANT = LANG === "zh-Hant";
  var DIMS = ["overview","personality","love","career","wealth","health",
    "family","children","move","friends","home","spirit","parents"];
  var DIMZH = {overview:"命格總覽",personality:"性格",love:"感情",career:"事業",
    wealth:"財運",health:"健康",family:"兄弟",children:"子女",move:"遷移",
    friends:"人際",home:"田宅",spirit:"福德",parents:"父母"};
  var L = "\u3010", R = "\u3011";
  // 每维对应主宫（用于三方四正实时生成）
  var PALACE_OF_DIM = {overview:"命宫",personality:"命宫",love:"夫妻",career:"官禄",
    wealth:"财帛",health:"疾厄",family:"兄弟",children:"子女",move:"迁移",
    friends:"仆役",home:"田宅",spirit:"福德",parents:"父母"};
  // 三合：本宫 + 隔4 + 隔8；对宫：+6。用十二宫地支序
  var BRANCH_ORDER = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
  // ==== 收费配置（四币并列；把 PLACEHOLDER 换成你的真实信息）====
  // PayPal.me 支持带金额: https://www.paypal.me/用户名/19.99
  var PAY_CONFIG = {
    usd:  { label: "USD $19.99",  url: "https://www.paypal.me/PLACEHOLDER/19.99" },  // TODO: PayPal 用户名
    hkd:  { label: "HKD $158",    url: "https://www.paypal.me/PLACEHOLDER/158HKD" }, // TODO: PayPal 用户名(港币需账户支持)
    sgd:  { label: "SGD $29",     url: "https://www.paypal.me/PLACEHOLDER/29SGD" },  // TODO: PayPal 用户名(新元需账户支持)
    cny:  { label: "CNY ¥138",    wechat: "wechat-qr.png", alipay: "alipay-qr.png" } // TODO: 微信/支付宝收款码图片
  };
  // 解锁码白名单：只存哈希(djb2)，明文码不写进JS。付款后把对应明文码发给客户。
  // 当前有效码: ZIWEI-2026-ALPHA / ZIWEI-2026-BETA / ZIWEI-2026-GAMMA
  var CODE_HASHES = ["f6c113b7","6491ebcd","f7279274"];
  function djb2(s){ var x=5381; for(var i=0;i<s.length;i++){ x=(((x<<5)+x)+s.charCodeAt(i))>>>0; } return ("00000000"+x.toString(16)).slice(-8); }

  var dictFull = null, dictHant = null, en = null;

  function loadJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("fetch " + r.status);
      if (url.indexOf(".gz") >= 0 && window.DecompressionStream) {
        var ds = new DecompressionStream("gzip");
        return new Response(r.body.pipeThrough(ds)).json();
      }
      return r.json();
    });
  }
  var dictFullReady = loadJSON("dict-full-hant.json.gz").then(function (d) { dictFull = d.dict; }).catch(function () {});
  var dictHantReady = loadJSON("dict-hant.json").then(function (d) { dictHant = d; }).catch(function () {});
  var enReady = fetch("en.json").then(function (r) { return r.json(); }).then(function (d) { en = d; }).catch(function () {});
  var allReady = Promise.all([dictFullReady, dictHantReady, enReady]);

  function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
  var S2T = {
    "巨门":"巨門","天机":"天機","太阳":"太陽","廉贞":"廉貞","太阴":"太陰","贪狼":"貪狼",
    "破军":"破軍","七杀":"七殺","左辅":"左輔","右弼":"右弼","天钺":"天鉞","禄存":"祿存",
    "天马":"天馬","陀罗":"陀羅","铃星":"鈴星","化禄":"化祿","化权":"化權","化科":"化科","化忌":"化忌",
    "早子时":"早子時","晚子时":"晚子時","子时":"子時","丑时":"丑時","寅时":"寅時","卯时":"卯時",
    "辰时":"辰時","巳时":"巳時","午时":"午時","未时":"未時","申时":"申時","酉时":"酉時","戌时":"戌時","亥时":"亥時"
  };
  function hant(s){ return S2T[s] || s; }

  function buildChart(dateStr, hourIdx, gender) {
    var Z = window.ZiweiDemo;
    if (!Z) throw new Error("chart engine not loaded");
    return Z.chartForSolar(dateStr, hourIdx, gender);
  }

  function yearNote(year) {
    if (year < 1950) return IS_HANT
      ? "ℹ️ "+year+" 年落在 v3.0 舊版資料區間（1924–1983）；本站字典源自 v4.0（1950 起），此解讀按命盤結構匹配，僅供參考。"
      : "ℹ️ Born in "+year+", earlier than the v4.0 dataset (1950+); chart-matched reading, for reference.";
    if (year <= 2026) return IS_HANT
      ? "✅ "+year+" 年在 v4.0 資料覆蓋範圍（1950–2026）內，按命盤結構逐盤精確匹配。"
      : "✅ "+year+" is within v4.0 dataset range (1950–2026); chart-specific match.";
    return IS_HANT
      ? "ℹ️ "+year+" 年超出資料集範圍（最晚 2026 年），按命盤結構匹配，僅供參考。"
      : "ℹ️ Born in "+year+", beyond the dataset (up to 2026); chart-matched reading, for reference.";
  }

  function lookup(c) {
    if (dictFull && c.key && dictFull[c.key]) return { entry: dictFull[c.key], source: "full" };
    if (dictHant) {
      var label = hant(c.mingLabel);
      for (var i=0;i<dictHant.length;i++) if (hant(dictHant[i].ms) === label)
        return { entry: dictHant[i].c, source: "archetype" };
    }
    return { entry: null, source: null };
  }

  // 实时生成"三方四正联动"段——真逐盘，基于 iztro 排盘
  function liveSanfang(c, dim) {
    var pname = PALACE_OF_DIM[dim];
    var palaces = c.palaces || [];
    var target = null;
    for (var i=0;i<palaces.length;i++) if (palaces[i].name === pname) { target = palaces[i]; break; }
    if (!target) return "";
    var bi = BRANCH_ORDER.indexOf(target.branch);
    if (bi < 0) return "";
    function palaceAt(offset) {
      var br = BRANCH_ORDER[(bi+offset)%12];
      for (var j=0;j<palaces.length;j++) if (palaces[j].branch === br) return palaces[j];
      return null;
    }
    function starList(p) {
      if (!p) return "";
      var m = (p.majors||[]).map(function(s){ return hant(String(s).replace(/\([^)]*\)/g,"")); });
      return m.length ? m.join("、") : "空宮";
    }
    var names = ["本宮","三合宮","對宮"];
    var offsets = [0,4,8,6];
    var parts = [];
    for (var k=0;k<offsets.length;k++) {
      var pp = palaceAt(offsets[k]);
      var label = k===0?"本宮":(k===3?"對宮":"三合宮");
      parts.push(label+"（"+esc(target.stem||"")+(pp?esc(pp.branch):"")+"）："+esc(starList(pp)));
    }
    return IS_HANT
      ? "本宮、三合、對宮星曜配置："+parts.join("；")+"。"
      : "Palace layout — "+parts.join("; ")+".";
  }

  // 收费状态：只认解锁码验证后的 localStorage，不再用可伪造的 URL 参数
  function isUnlocked() {
    try { return localStorage.getItem("ziwei_unlocked") === "1"; } catch(e){ return false; }
  }
  var UNLOCKED = isUnlocked();

  function verifyCode() {
    var inp = document.getElementById("unlockCode");
    var msg = document.getElementById("unlockMsg");
    if (!inp) return;
    var raw = inp.value.trim().toUpperCase();
    if (raw && CODE_HASHES.indexOf(djb2(raw)) >= 0) {
      try { localStorage.setItem("ziwei_unlocked","1"); } catch(e){}
      if (msg) msg.textContent = IS_HANT ? "✅ 解鎖成功！正在重新載入…" : "✅ Unlocked! Reloading…";
      setTimeout(function(){ location.reload(); }, 600);
    } else {
      if (msg) msg.textContent = IS_HANT ? "❌ 驗證碼無效，請檢查後重試。" : "❌ Invalid code, please check and retry.";
    }
  }

  function lockBanner() {
    if (UNLOCKED) return "";
    var title = IS_HANT ? "🔒 完整解讀需解鎖" : "🔒 Unlock the full reading";
    var body = IS_HANT
      ? "免費版可見「一句話定調」與「總覽」。付費後輸入驗證碼，解鎖核心論斷、三方四正、四化路徑等全部 13 維深度內容。"
      : "Free shows the one-line summary and overview. Pay, then enter your code to unlock core reading, palace interactions and all 13 dimensions.";
    var payTitle = IS_HANT ? "① 選擇付款方式" : "① Choose a payment method";
    var codeTitle = IS_HANT ? "② 付款後輸入驗證碼" : "② Enter your code after payment";
    var ph = IS_HANT ? "輸入驗證碼（如 ZIWEI-XXXX-XXXX）" : "Enter code (e.g. ZIWEI-XXXX-XXXX)";
    var btn = IS_HANT ? "解鎖" : "Unlock";
    var note = IS_HANT
      ? "（付款方式為示範占位；上線前需在 site.js 的 PAY_CONFIG 填入你的收款連結/收款碼圖片）"
      : "(Payment options are placeholders — fill PAY_CONFIG in site.js before launch)";
    var usdBtn = '<a class="pay-btn" href="'+esc(PAY_CONFIG.usd.url)+'" target="_blank" rel="noopener">'+esc(PAY_CONFIG.usd.label)+'</a>';
    var hkdBtn = '<a class="pay-btn pay-alt" href="'+esc(PAY_CONFIG.hkd.url)+'" target="_blank" rel="noopener">'+esc(PAY_CONFIG.hkd.label)+'</a>';
    var sgdBtn = '<a class="pay-btn pay-alt" href="'+esc(PAY_CONFIG.sgd.url)+'" target="_blank" rel="noopener">'+esc(PAY_CONFIG.sgd.label)+'</a>';
    var cnyBlock = '<div class="pay-qrs"><span class="pay-group-label">'+esc(PAY_CONFIG.cny.label)+'</span><div class="pay-qr-row">'+
      '<div class="pay-qr"><span>'+(IS_HANT?"微信支付":"WeChat Pay")+'</span><img src="'+esc(PAY_CONFIG.cny.wechat)+'" alt="WeChat Pay QR" onerror="this.style.display=\'none\'"></div>'+
      '<div class="pay-qr"><span>'+(IS_HANT?"支付寶":"Alipay")+'</span><img src="'+esc(PAY_CONFIG.cny.alipay)+'" alt="Alipay QR" onerror="this.style.display=\'none\'"></div>'+
      '</div></div>';
    return '<div class="paywall"><h3>'+title+'</h3><p>'+body+'</p>'+
      '<h4>'+payTitle+'</h4><div class="pay-options">'+
        usdBtn+hkdBtn+sgdBtn+
      '</div>'+ cnyBlock +
      '<h4>'+codeTitle+'</h4><div class="unlock-row">'+
        '<input type="text" id="unlockCode" placeholder="'+ph+'" />'+
        '<button id="unlockBtn">'+btn+'</button></div>'+
        '<p id="unlockMsg" class="hint"></p>'+
      '<p class="hint">'+note+'</p></div>';
  }

  function renderSegments(dims, source, mingLabel, c) {
    var html = "";
    for (var i=0;i<DIMS.length;i++) {
      var d = DIMS[i];
      var title = IS_HANT ? DIMZH[d] : (en && en.dims[d] ? en.dims[d][0] : d);
      var subtitle = (!IS_HANT && en && en.dims[d]) ? en.dims[d][1] : "";
      html += '<div class="dim-card"><h3>' + esc(title) + '</h3>';
      if (subtitle) html += '<p class="dim-sub">' + esc(subtitle) + '</p>';

      var seg = dims[d] || {};
      if (!IS_HANT) {
        var starKey = c.mingLabel;
        var starInfo = en && (en.stars[starKey] || en.stars[hant(starKey)]) ? (en.stars[starKey] || en.stars[hant(starKey)]) : null;
        var starLine = starInfo ? "<strong>"+esc(starInfo[0])+"</strong> — "+esc(starInfo[1]) : "";
        var dimLead = en && en.dimLeads && en.dimLeads[d] ? en.dimLeads[d] : "";
        html += '<p class="en-lead">'+(starLine ? starLine+'<br>' : '')+esc(dimLead)+'</p>';
        html += '<details><summary>Show original reading (繁體中文)</summary><div class="hant-body">';
      }

      // 免费段：narrative + 一句话定调
      var freeKeys = ["narrative","一句话定调"];
      var freeLabels = {"narrative":"總覽","一句话定调":"一句話定調"};
      for (var fk=0; fk<freeKeys.length; fk++) {
        var key = freeKeys[fk], val = seg[key];
        if (!val && source !== "full") val = (function(){ var rr=new RegExp("\\*\\*"+L+key+R+"\\*\\*\\s*([\\s\\S]*?)(?=\\*\\*"+L+"|$)"),mm=rr.exec(dims[d]||""); return mm?mm[1].trim():""; })();
        if (val) {
          var nm = IS_HANT ? freeLabels[key] : (en && en.sections[key] ? en.sections[key] : key);
          html += '<div class="sec-block"><h4>'+esc(nm)+'</h4><p>'+esc(val)+'</p></div>';
        }
      }
      // 付费段
      if (!UNLOCKED) {
        html += '<div class="sec-block locked"><h4>🔒 '+(IS_HANT?"深度內容":"Deeper reading")+'</h4>'+
          '<p class="blur">'+(IS_HANT?"核心論斷 · 三方四正 · 四化路徑 · 經典出處 …（解鎖後可見）":"Core reading · palace interactions · four transformations · sources … (unlock to reveal)")+'</p></div>';
      } else {
        if (source === "full") {
          var paidKeys = ["核心论断","四化路径分析 · 落到你这盘","命盘依据","经典出处"];
          var paidLabels = {"核心论断":"核心論斷","四化路径分析 · 落到你这盘":"四化路徑","命盘依据":"命盤依據","经典出处":"經典出處"};
          for (var pk=0;pk<paidKeys.length;pk++) {
            var kk=paidKeys[pk];
            if (seg[kk]) {
              var nm2 = IS_HANT ? paidLabels[kk] : (en && en.sections[kk] ? en.sections[kk] : kk);
              html += '<div class="sec-block"><h4>'+esc(nm2)+'</h4><p>'+esc(seg[kk])+'</p></div>';
            }
          }
        }
        // 实时三方四正（真逐盘）
        var sf = liveSanfang(c, d);
        if (sf) html += '<div class="sec-block"><h4>'+(IS_HANT?"三方四正聯動（本盤實時）":"Palace Interactions (live)")+'</h4><p>'+esc(sf)+'</p></div>';
      }
      if (!IS_HANT) html += '</div></details>';
      html += '</div>';
    }
    return html;
  }

  async function run() {
    try { await Promise.race([allReady, new Promise(function(res){ setTimeout(res, 15000); })]); } catch (e) {}
    var err = document.getElementById("err");
    if (err) err.textContent = "";
    var dateEl = document.getElementById("date");
    if (!dateEl || !dateEl.value) return;
    var p = dateEl.value.split("-").map(Number);
    var y=p[0], mo=p[1], d=p[2];
    var hour = parseInt(document.getElementById("hour").value,10);
    var gender = document.getElementById("gender").value;
    var c;
    try { c = buildChart(y+"-"+mo+"-"+d, hour, gender); }
    catch(e){ if(err) err.textContent = "Chart failed: "+e.message; return; }

    var note = document.getElementById("yearnote");
    if (note) { note.textContent = yearNote(y); note.style.display = "block"; }
    var box = document.getElementById("chartBox");
    if (box) {
      box.style.display = "block";
      var meta = document.getElementById("meta");
      if (meta) meta.innerHTML =
        '<span>'+(IS_HANT?"公曆":"Solar")+' <b>'+esc(c.solar)+'</b></span>'+
        '<span>'+(IS_HANT?"農曆":"Lunar")+' <b>'+esc(c.lunar)+'</b></span>'+
        '<span>'+(IS_HANT?"時辰":"Hour")+' <b>'+esc(IS_HANT?hant(c.time):c.time)+'</b></span>'+
        '<span>'+(IS_HANT?"五行局":"Element")+' <b>'+esc(c.wuxing)+'</b></span>'+
        '<span>'+(IS_HANT?"命宮主星":"Ming star")+' <b>'+esc((IS_HANT?c.mingStars.map(hant):c.mingStars).join("、")||(IS_HANT?"無主星":"none"))+'</b></span>';
      var chart = document.getElementById("chart");
      if (chart) chart.innerHTML = c.palaces.map(function(pal){
        var mj=(pal.majors||[]).map(function(s){return '<span class="mj">'+esc(IS_HANT?hant(String(s).replace(/\([^)]*\)/g,"")):s)+'</span>';}).join(" ");
        var mn=(pal.minors||[]).map(function(s){return esc(IS_HANT?hant(String(s).replace(/\([^)]*\)/g,"")):s);}).join(" ");
        return '<div class="pl"><div class="pn">'+esc(pal.name)+' · '+esc(pal.stem)+esc(pal.branch)+'</div>'+
          (mj||'<span style="color:#bbb">'+(IS_HANT?"空宮":"empty")+'</span>')+'<div class="minors">'+mn+'</div></div>';
      }).join("");
    }
    var result = document.getElementById("result");
    if (!result) return;
    if (!dictFull && !dictHant) {
      result.innerHTML = '<div class="card empty">'+(IS_HANT?"資料載入中，請稍候。":"Loading data, please retry.")+'</div>';
      return;
    }
    var found = lookup(c);
    if (!found.entry) {
      result.innerHTML = '<div class="card empty">'+(IS_HANT?"暫無此命盤的解讀。":"No reading available for this chart.")+'</div>';
      return;
    }
    var srcLabel = found.source === "full" ? (IS_HANT?"逐盤精確":"chart-specific") : (IS_HANT?"主星代表盤":"major-star archetype");
    result.innerHTML = '<h2>'+(IS_HANT?"十三維解讀":"13 Dimensions")+' <span class="sub">('+esc(srcLabel)+')</span></h2>'+
      lockBanner()+renderSegments(found.entry, found.source, hant(c.mingLabel), c);
    if (box) box.scrollIntoView({behavior:"smooth"});
  }

  function init(){
    var hs=[["子 00:00-00:59",0],["丑 01:00-02:59",1],["寅 03:00-04:59",2],["卯 05:00-06:59",3],
      ["辰 07:00-08:59",4],["巳 09:00-10:59",5],["午 11:00-12:59",6],["未 13:00-14:59",7],
      ["申 15:00-16:59",8],["酉 17:00-18:59",9],["戌 19:00-20:59",10],["亥 21:00-22:59",11]];
    var sel=document.getElementById("hour");
    if(sel) hs.forEach(function(a){var o=document.createElement("option");o.value=a[1];o.textContent=a[0];if(a[1]===6)o.selected=true;sel.appendChild(o);});
    var btn=document.getElementById("runBtn"); if(btn) btn.addEventListener("click",run);
    // 事件委托：解锁按钮/输入框是动态生成的
    document.addEventListener("click", function(e){
      if (e.target && e.target.id === "unlockBtn") verifyCode();
    });
    document.addEventListener("keydown", function(e){
      if (e.target && e.target.id === "unlockCode" && e.key === "Enter") verifyCode();
    });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
  window.ZiweiSite={run:run};
})();
