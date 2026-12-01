/* site.js — shared logic for the bilingual Ziwei demo site */
(function () {
  "use strict";

  var LANG = document.documentElement.lang || "en";
  var IS_HANT = LANG === "zh-Hant";

  var DIMS = ["overview", "personality", "love", "career", "wealth", "health",
    "family", "children", "move", "friends", "home", "spirit", "parents"];
  var L = "\u3010", R = "\u3011";

  function sec(txt, name) {
    if (!txt) return "";
    var re = new RegExp("\\*\\*" + L + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + R + "\\*\\*\\s*([\\s\\S]*?)(?=\\*\\*" + L + "|$)");
    var m = re.exec(txt);
    return m ? m[1].trim() : "";
  }

  function names(txt) {
    var re = new RegExp("\\*\\*" + L + "([^" + R + "]+)" + R + "\\*\\*", "g");
    var out = [], m;
    while ((m = re.exec(txt || ""))) out.push(m[1]);
    return out;
  }

  // load resources in parallel
  var dictHant = null, en = null;
  fetch("dict-hant.json").then(function (r) { return r.json(); })
    .then(function (d) { dictHant = d; });
  fetch("en.json").then(function (r) { return r.json(); })
    .then(function (d) { en = d; });

  function byMs(dict) {
    var m = {};
    for (var i = 0; i < dict.length; i++) m[dict[i].ms] = dict[i];
    return m;
  }

  // map iztro major star -> dict key (dictionary keys are Hant star names)
  function toHant(s) { return s; } // bundle already provides simplified matching via window.ZiweiDemo

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function buildChart(dateStr, hourIdx, gender) {
    var Z = window.ZiweiDemo;
    if (!Z) throw new Error("chart engine not loaded");
    return Z.chartForSolar(dateStr, hourIdx, gender);
  }

  // find matching entry in the Hant dictionary by ming star label
  function findEntry(hantMingLabel) {
    var d = byMs(dictHant || []);
    return d[hantMingLabel] || null;
  }

  // simplified->traditional for star labels coming from iztro (bundle returns simplified)
  var S2T_MAP = {
    "巨门": "巨門", "天机": "天機", "太阳": "太陽", "武曲": "武曲", "天同": "天同",
    "廉贞": "廉貞", "天府": "天府", "太阴": "太陰", "贪狼": "貪狼", "破军": "破軍",
    "紫微": "紫微", "七杀": "七殺", "天相": "天相", "天梁": "天梁", "noStar": "noStar",
    "左辅": "左輔", "右弼": "右弼", "文昌": "文昌", "文曲": "文曲", "天魁": "天魁",
    "天钺": "天鉞", "禄存": "祿存", "天马": "天馬", "擎羊": "擎羊", "陀罗": "陀羅",
    "火星": "火星", "铃星": "鈴星", "地空": "地空", "地劫": "地劫",
    "化禄": "化祿", "化权": "化權", "化科": "化科", "化忌": "化忌",
    "早子时": "早子時", "晚子时": "晚子時", "子时": "子時", "丑时": "丑時",
    "寅时": "寅時", "卯时": "卯時", "辰时": "辰時", "巳时": "巳時", "午时": "午時",
    "未时": "未時", "申时": "申時", "酉时": "酉時", "戌时": "戌時", "亥时": "亥時"
  };
  function hantLabel(simpleLabel) { return S2T_MAP[simpleLabel] || simpleLabel; }

  function yearNote(year) {
    if (year < 1924) return IS_HANT
      ? "ℹ️ " + year + " 年出生早於開源資料集範圍（最早 1924 年）。解讀為「命宮主星通用代表盤」，排盤準確，但非逐字還原。"
      : "ℹ️ Born in " + year + ", earlier than the open dataset coverage (from 1924). The reading uses a major-star archetype; the chart itself is accurate but the text is not chart-specific.";
    if (year < 1950) return IS_HANT
      ? "ℹ️ " + year + " 年落在 v3.0 舊版資料區間（1924–1983）。本站解讀字典來自 v4.0（1950 起）代表盤，故為「通用主星解讀」。"
      : "ℹ️ " + year + " falls in the v3.0 legacy dataset range (1924–1983). This site uses v4.0 (from 1950) archetypes, so the reading is a major-star archetype.";
    if (year <= 2026) return IS_HANT
      ? "✅ " + year + " 年在 v4.0 資料覆蓋範圍（1950–2026）內。按命宮主星匹配代表盤展示。"
      : "✅ " + year + " is within the v4.0 dataset range (1950–2026), matched by major-star archetype.";
    return IS_HANT
      ? "ℹ️ " + year + " 年超出開源資料集範圍（最晚 2026 年）。解讀為「命宮主星通用代表盤」，僅供參考。"
      : "ℹ️ Born in " + year + ", beyond the open dataset coverage (up to 2026). The reading is a major-star archetype, for reference only.";
  }

  function renderReading(entry, mingLabel, simpleLabel) {
    var html = "";
    for (var i = 0; i < DIMS.length; i++) {
      var d = DIMS[i];
      var txt = entry.c[d];
      var dimEn = en && en.dims[d] ? en.dims[d] : [d, ""];
      var dimZhNames = {
        overview: "命格總覽", personality: "性格", love: "感情", career: "事業",
        wealth: "財運", health: "健康", family: "兄弟", children: "子女",
        move: "遷移", friends: "人際", home: "田宅", spirit: "福德", parents: "父母"
      };
      var title = IS_HANT ? dimZhNames[d] : dimEn[0];
      var subtitle = IS_HANT ? "" : dimEn[1];
      html += '<div class="dim-card"><h3>' + esc(title) + '</h3>';
      if (subtitle) html += '<p class="dim-sub">' + esc(subtitle) + '</p>';

      // English version: show star-based archetype + keep Hant original collapsible
      if (!IS_HANT) {
        var starKey = simpleLabel || mingLabel;
        // en.json keys are simplified; try both simplified and traditional
        var starInfo = en && (en.stars[starKey] || en.stars[mingLabel])
          ? (en.stars[starKey] || en.stars[mingLabel]) : null;
        var starLine = starInfo
          ? "<strong>" + esc(starInfo[0]) + "</strong> — " + esc(starInfo[1])
          : "A chart read through the lens of " + esc(mingLabel) + ".";
        html += '<p class="en-lead">' + starLine + '</p>';
        html += '<p class="en-note">The full traditional reading is preserved below in Chinese.</p>';
        html += '<details><summary>Show original reading (繁體中文)</summary><div class="hant-body">';
      }

      // section content
      var ns = names(txt);
      for (var j = 0; j < ns.length; j++) {
        var nm = ns[j];
        var body = sec(txt, nm);
        var enSec = en && en.sections[nm] ? en.sections[nm] : nm;
        var showName = IS_HANT ? nm : enSec;
        html += '<div class="sec-block"><h4>' + esc(showName) + '</h4><p>' + esc(body) + '</p></div>';
      }
      if (!IS_HANT) html += '</div></details>';
      html += '</div>';
    }
    return html;
  }

  function run() {
    var err = document.getElementById("err");
    if (err) err.textContent = "";
    var dateEl = document.getElementById("date");
    if (!dateEl || !dateEl.value) return;
    var parts = dateEl.value.split("-").map(Number);
    var y = parts[0], mo = parts[1], d = parts[2];
    var hour = parseInt(document.getElementById("hour").value, 10);
    var gender = document.getElementById("gender").value;
    var dateStr = y + "-" + mo + "-" + d;

    var c;
    try { c = buildChart(dateStr, hour, gender); }
    catch (e) { if (err) err.textContent = "Chart failed: " + e.message; return; }

    // wait for data
    if (!dictHant || !en) {
      if (err) err.textContent = (IS_HANT ? "資料載入中，請稍候再試。" : "Loading data, please retry in a moment.");
      return;
    }

    var mingLabel = hantLabel(c.mingLabel);
    var entry = findEntry(mingLabel);

    var note = document.getElementById("yearnote");
    if (note) { note.textContent = yearNote(y); note.style.display = "block"; }

    var box = document.getElementById("chartBox");
    if (box) {
      box.style.display = "block";
      var meta = document.getElementById("meta");
      if (meta) {
        meta.innerHTML =
          '<span>' + (IS_HANT ? "公曆" : "Solar") + ' <b>' + esc(c.solar) + '</b></span>' +
          '<span>' + (IS_HANT ? "農曆" : "Lunar") + ' <b>' + esc(c.lunar) + '</b></span>' +
          '<span>' + (IS_HANT ? "時辰" : "Hour") + ' <b>' + esc(IS_HANT ? (S2T_MAP[c.time] || c.time) : c.time) + '</b></span>' +
          '<span>' + (IS_HANT ? "五行局" : "Element") + ' <b>' + esc(c.wuxing) + '</b></span>' +
          '<span>' + (IS_HANT ? "命宮主星" : "Ming star") + ' <b>' + esc((IS_HANT ? c.mingStars.map(function(s){return S2T_MAP[s]||s;}) : c.mingStars).join("、") || (IS_HANT ? "無主星" : "none")) + '</b></span>';
      }
      var chart = document.getElementById("chart");
      if (chart) {
        chart.innerHTML = c.palaces.map(function (p) {
          var mj = (p.majors || []).map(function (s) {
            var name = IS_HANT ? (S2T_MAP[s] || s) : s;
            return '<span class="mj">' + esc(name) + '</span>';
          }).join(" ");
          var mn = (p.minors || []).map(function (s) { return esc(IS_HANT ? (S2T_MAP[s] || s) : s); }).join(" ");
          return '<div class="pl"><div class="pn">' + esc(p.name) + ' · ' + esc(p.stem) + esc(p.branch) + '</div>' +
            (mj || '<span style="color:#bbb">' + (IS_HANT ? "空宮" : "empty") + '</span>') +
            '<div class="minors">' + mn + '</div></div>';
        }).join("");
      }
    }

    var result = document.getElementById("result");
    if (!result) return;
    if (!entry) {
      result.innerHTML = '<div class="card empty">' + (IS_HANT
        ? "字典暫無「" + esc(mingLabel) + "」代表盤。"
        : "No archetype for " + esc(mingLabel) + " in this demo.") + '</div>';
      return;
    }
    result.innerHTML = '<h2>' + (IS_HANT ? "十三維解讀" : "13 Dimensions") +
      ' <span class="sub">(' + esc(mingLabel) + ')</span></h2>' + renderReading(entry, mingLabel, c.mingLabel);
    if (box) box.scrollIntoView({ behavior: "smooth" });
  }

  function init() {
    var hourSel = document.getElementById("hour");
    if (hourSel) {
      var hours = [
        ["子 00:00-00:59", 0], ["丑 01:00-02:59", 1], ["寅 03:00-04:59", 2], ["卯 05:00-06:59", 3],
        ["辰 07:00-08:59", 4], ["巳 09:00-10:59", 5], ["午 11:00-12:59", 6], ["未 13:00-14:59", 7],
        ["申 15:00-16:59", 8], ["酉 17:00-18:59", 9], ["戌 19:00-20:59", 10], ["亥 21:00-22:59", 11]
      ];
      hours.forEach(function (a) {
        var o = document.createElement("option");
        o.value = a[1]; o.textContent = a[0];
        if (a[1] === 6) o.selected = true;
        hourSel.appendChild(o);
      });
    }
    var btn = document.getElementById("runBtn");
    if (btn) btn.addEventListener("click", run);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.ZiweiSite = { run: run };
})();
