/* site.js — bilingual Ziwei site with full chart-specific dictionary lookup */
(function () {
  "use strict";
  var LANG = document.documentElement.lang || "en";
  var IS_HANT = LANG === "zh-Hant";
  var DIMS = ["overview","personality","love","career","wealth","health",
    "family","children","move","friends","home","spirit","parents"];
  var DIMZH = {overview:"命格總覽",personality:"性格",love:"感情",career:"事業",
    wealth:"財運",health:"健康",family:"兄弟",children:"子女",move:"遷移",
    friends:"人際",home:"田宅",spirit:"福德",parents:"父母"};

  var dictFull = null, dictHant = null, en = null;

  // gzip fetch helper (DecompressionStream) with plain-json fallback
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
  var dictFullReady = loadJSON("dict-full-hant.json.gz").then(function (d) { dictFull = d.dict; })
    .catch(function () { /* fallback below */ });
  var dictHantReady = loadJSON("dict-hant.json").then(function (d) { dictHant = d; }).catch(function () {});
  var enReady = fetch("en.json").then(function (r) { return r.json(); }).then(function (d) { en = d; }).catch(function () {});
  var allReady = Promise.all([dictFullReady, dictHantReady, enReady]);

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }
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
      ? "ℹ️ " + year + " 年落在 v3.0 舊版資料區間（1924–1983）；本站字典源自 v4.0（1950 起），此解讀按命盤結構匹配，僅供參考。"
      : "ℹ️ " + year + " falls in the legacy v3.0 range (1924–1983); this dictionary is from v4.0 (1950+). Chart-matched reading, for reference.";
    if (year <= 2026) return IS_HANT
      ? "✅ " + year + " 年在 v4.0 資料覆蓋範圍（1950–2026）內，按命盤結構逐盤精確匹配。"
      : "✅ " + year + " is within v4.0 dataset range (1950–2026); chart-specific match.";
    return IS_HANT
      ? "ℹ️ " + year + " 年超出資料集範圍（最晚 2026 年），按命盤結構匹配，僅供參考。"
      : "ℹ️ " + year + " is beyond the dataset range (up to 2026); chart-matched reading, for reference.";
  }

  // look up dictionary entry; returns {entry, source} where source = 'full' | 'archetype' | null
  function lookup(c) {
    if (dictFull && c.key && dictFull[c.key]) return { entry: dictFull[c.key], source: "full" };
    // fallback: 15-archetype dict by ming star
    if (dictHant) {
      var label = hant(c.mingLabel);
      for (var i=0;i<dictHant.length;i++) if (hant(dictHant[i].ms) === label)
        return { entry: dictHant[i].c, source: "archetype" };
    }
    return { entry: null, source: null };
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
      // English: star-based lead + original Chinese collapsible
      if (!IS_HANT) {
        var starKey = c.mingLabel;
        var starInfo = en && (en.stars[starKey] || en.stars[hant(starKey)]) ? (en.stars[starKey] || en.stars[hant(starKey)]) : null;
        var starLine = starInfo ? "<strong>"+esc(starInfo[0])+"</strong> — "+esc(starInfo[1])+"" : "";
        var dimLead = en && en.dimLeads && en.dimLeads[d] ? en.dimLeads[d] : "";
        html += '<p class="en-lead">'+(starLine ? starLine+'<br>' : '')+esc(dimLead)+'</p>';
        html += '<p class="en-note">The full traditional reading is preserved below in Chinese.</p>';
        html += '<details><summary>Show original reading (繁體中文)</summary><div class="hant-body">';
      }
      // stable segments (full dictionary) OR full section text (archetype fallback)
      if (source === "full") {
        var order = ["narrative","一句话定调","核心论断","四化路径分析 · 落到你这盘"];
        var labelMap = {"narrative":"總覽","一句话定调":"一句話定調","核心论断":"核心論斷","四化路径分析 · 落到你这盘":"四化路徑"};
        for (var k=0;k<order.length;k++) {
          var key = order[k];
          if (seg[key]) {
            var nm = IS_HANT ? (labelMap[key]||key) : (en && en.sections[key] ? en.sections[key] : key);
            html += '<div class="sec-block"><h4>'+esc(nm)+'</h4><p>'+esc(seg[key])+'</p></div>';
          }
        }
      } else {
        var ns = [];
        var re = new RegExp("\\*\\*\u3010([^\u3011]+)\u3011\\*\\*","g"), m;
        while ((m = re.exec(seg||""))) ns.push(m[1]);
        for (var j=0;j<ns.length;j++) {
          var nm2 = ns[j];
          var body = (function(txt,n){var rr=new RegExp("\\*\\*\u3010"+n+"\u3011\\*\\*\\s*([\\s\\S]*?)(?=\\*\\*\u3010|$)");var mm=rr.exec(txt);return mm?mm[1].trim():"";})(seg,nm2);
          var enSec = en && en.sections[nm2] ? en.sections[nm2] : nm2;
          html += '<div class="sec-block"><h4>'+esc(IS_HANT?nm2:enSec)+'</h4><p>'+esc(body)+'</p></div>';
        }
      }
      if (!IS_HANT) html += '</div></details>';
      html += '</div>';
    }
    return html;
  }

  async function run() {
    // wait for dictionary (with 15s timeout guard) before deciding fallback
    try { await Promise.race([allReady, new Promise(function(res){ setTimeout(res, 15000); })]); }
    catch (e) {}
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
        var mj=(pal.majors||[]).map(function(s){return '<span class="mj">'+esc(IS_HANT?hant(s):s)+'</span>';}).join(" ");
        var mn=(pal.minors||[]).map(function(s){return esc(IS_HANT?hant(s):s);}).join(" ");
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
    var srcLabel = found.source === "full"
      ? (IS_HANT?"逐盤精確":"chart-specific")
      : (IS_HANT?"主星代表盤":"major-star archetype");
    result.innerHTML = '<h2>'+(IS_HANT?"十三維解讀":"13 Dimensions")+
      ' <span class="sub">('+esc(srcLabel)+')</span></h2>'+
      renderSegments(found.entry, found.source, hant(c.mingLabel), c);
    if (box) box.scrollIntoView({behavior:"smooth"});
  }

  function init(){
    var hs=[["子 00:00-00:59",0],["丑 01:00-02:59",1],["寅 03:00-04:59",2],["卯 05:00-06:59",3],
      ["辰 07:00-08:59",4],["巳 09:00-10:59",5],["午 11:00-12:59",6],["未 13:00-14:59",7],
      ["申 15:00-16:59",8],["酉 17:00-18:59",9],["戌 19:00-20:59",10],["亥 21:00-22:59",11]];
    var sel=document.getElementById("hour");
    if(sel) hs.forEach(function(a){var o=document.createElement("option");o.value=a[1];o.textContent=a[0];if(a[1]===6)o.selected=true;sel.appendChild(o);});
    var btn=document.getElementById("runBtn"); if(btn) btn.addEventListener("click",run);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
  window.ZiweiSite={run:run};
})();
