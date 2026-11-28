/* ==========================================================================
   HARVEST CALENDAR NAIJA – js/mystate.js  (the /my-state page)
   1. Pick your state -> we find its farming zone (js/zones.js).
   2. Every crop's planting and harvest months are adjusted for that zone.
   3. Tick crops -> "Add reminders to my phone" makes a calendar file (.ics).
   Your state and ticked crops are remembered on this phone only.
   Needs js/data.js and js/zones.js (it waits until they have loaded).
   ========================================================================== */
document.addEventListener("DOMContentLoaded", function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  if (!$("msState") || typeof CROPS === "undefined" || !window.HCZones) return;
  var Z = window.HCZones, MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var NOW = new Date().getMonth() + 1;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var put = function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
  var q = new URLSearchParams(location.search);
  var picked = []; try { picked = JSON.parse(get("hc-remind") || "[]").filter(function (id) { return CROPS.some(function (c) { return c.id === id; }); }); } catch (e) { picked = []; }
  if (q.get("crop") && picked.indexOf(q.get("crop")) === -1 && CROPS.some(function (c) { return c.id === q.get("crop"); })) picked.push(q.get("crop"));

  var startState = q.get("state") || get("hc-state") || "";
  if (STATES.some(function (s) { return s.id === startState; })) $("msState").value = startState;

  function state() { var id = $("msState").value; return STATES.filter(function (s) { return s.id === id; })[0] || null; }
  function strip(p, h) {
    return '<div class="month-strip ms-strip" aria-hidden="true">' + MON3.map(function (m, i) {
      var P = p.indexOf(i + 1) > -1, H = h.indexOf(i + 1) > -1;
      return '<span class="' + (P && H ? "b" : P ? "p" : H ? "h" : "") + (i + 1 === NOW ? " now" : "") + '">' + m.charAt(0) + "</span>";
    }).join("") + "</div>";
  }
  function card(c, L) {
    var on = picked.indexOf(c.id) > -1;
    var said = "Plant " + Z.label(L.p) + ". Harvest " + Z.label(L.h) + ".";
    return '<article class="ms-crop' + (on ? " on" : "") + '">' +
      '<label class="ms-pick"><input type="checkbox" data-id="' + c.id + '"' + (on ? " checked" : "") + '><span><b>' + esc(c.e || "") + " " + esc(c.n) + '</b><small>Remind me</small></span></label>' +
      '<p class="ms-when"><span class="ms-tag p">Plant</span> ' + esc(Z.label(L.p)) + (L.dry.length ? ' <em class="ms-dry">' + esc(Z.label(L.dry)) + ": dry season, needs irrigation or fadama land</em>" : "") + "</p>" +
      '<p class="ms-when"><span class="ms-tag h">Harvest</span> ' + esc(Z.label(L.h)) + (L.perennial ? ' <em class="ms-dry">(set by the plant, not the planting month)</em>' : "") + "</p>" +
      strip(L.p, L.h) + '<span class="visually-hidden">' + esc(said) + "</span>" +
      (L.national ? '<p class="ms-note">ℹ️ We could not adjust this crop for your zone, so these are the national months. Ask your extension officer.</p>' : "") +
      (L.shifted ? '<p class="ms-note">⚠️ None of the usual months fit your zone, so we show the start of your rains. Ask your extension officer first.</p>' : "") +
      '<a class="ms-link" href="/crops/' + c.id + '/">Full guide →</a></article>';
  }

  function draw() {
    var s = state();
    $("msWrap").hidden = !s; $("msPickFirst").hidden = !!s;
    if (!s) return;
    put("hc-state", s.id);
    var key = Z.zoneKeyOf(s), zone = Z.FARM_ZONES[key];
    var same = STATES.filter(function (x) { return Z.zoneKeyOf(x) === key; }).map(function (x) { return x.n; });
    $("msZone").innerHTML = '<div class="ms-zone-top" style="border-color:' + zone.color + '"><small>Your farming zone (general guide)</small><b>' + esc(zone.name) + '</b><span>' + esc(zone.eco) + "</span></div>" +
      '<p><b>Usual rains:</b> ' + esc(zone.rains) + ". <b>Same zone:</b> " + esc(same.join(", ")) + ".</p>" +
      '<p class="note">These months are <b>estimates</b> for the whole zone, worked out from the national months on this site and your zone\'s usual rains. Rains change from year to year and farm to farm. Check <a href="/planting.html?state=' + s.id + '">Plant Now</a> before you plant, and confirm with your ADP extension officer.</p>';
    var cat = $("msCat").value, find = $("msFind").value.trim().toLowerCase();
    var list = CROPS.filter(function (c) { return (cat === "all" || c.c === cat) && (!find || (c.n + " " + (c.l || "")).toLowerCase().indexOf(find) > -1); });
    var fit = [], other = [];
    list.forEach(function (c) { var L = Z.localMonths(c, key, s); (L.fits ? fit : other).push(card(c, L)); });
    $("msCount").textContent = fit.length + " crops that grow well in " + (s.n === "FCT" ? "the FCT" : s.n + " State") + "'s region";
    $("msList").innerHTML = fit.join("") || '<p class="note">No crop matches. Try another group or word.</p>';
    $("msOtherCount").textContent = other.length;
    $("msOther").innerHTML = other.join("");
    $("msOtherBox").hidden = !other.length;
    drawPicked();
  }

  function drawPicked() {
    var n = picked.length;
    $("msIcs").textContent = n ? "📲 Add reminders to my phone (" + n + " crop" + (n > 1 ? "s" : "") + ")" : "📲 Add reminders to my phone";
    $("msPickedList").innerHTML = n ? picked.map(function (id) { var c = CROPS.filter(function (x) { return x.id === id; })[0]; return '<li><button type="button" class="ms-chip" data-remove="' + id + '" aria-label="Remove ' + esc(c.n) + '">' + esc(c.e || "") + " " + esc(c.n) + " ✕</button></li>"; }).join("") : '<li class="note">No crops ticked yet. Tick "Remind me" on the crops you grow.</li>';
  }

  function toggle(id, on) {
    picked = picked.filter(function (x) { return x !== id; });
    if (on) picked.push(id);
    put("hc-remind", JSON.stringify(picked));
    document.querySelectorAll('input[data-id="' + id + '"]').forEach(function (b) { b.checked = on; b.closest(".ms-crop").classList.toggle("on", on); });
    drawPicked();
  }

  function makeFile() {
    var s = state(), msg = $("msMsg");
    if (!s) { msg.textContent = "Choose your state first."; return; }
    if (!picked.length) { msg.textContent = "Tick \"Remind me\" on at least one crop first."; return; }
    var key = Z.zoneKeyOf(s), events = [];
    picked.forEach(function (id) {
      var c = CROPS.filter(function (x) { return x.id === id; })[0], L = Z.localMonths(c, key, s);
      if ($("msWantPlant").checked) events = events.concat(Z.eventsFor(c, L.p, "plant"));
      if ($("msWantHarvest").checked) events = events.concat(Z.eventsFor(c, L.h, "harvest"));
    });
    if (!events.length) { msg.textContent = "Choose planting, harvest or both."; return; }
    var text = Z.makeICS(events, { zoneName: Z.FARM_ZONES[key].name, yearly: $("msYearly").checked, site: location.origin });
    var blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "harvest-reminders-" + s.id + ".ics";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    msg.innerHTML = "✅ Made " + events.length + " reminder" + (events.length > 1 ? "s" : "") + ". Open the downloaded file <b>harvest-reminders-" + esc(s.id) + ".ics</b> and choose your calendar app to add them.";
    $("msPreview").innerHTML = events.map(function (e) {
      return "<li>" + (e.kind === "plant" ? "🌱 Plant " : "🧺 Harvest ") + esc(e.crop.n.toLowerCase()) + ": " + (e.from === e.to ? MON3[e.from - 1] : MON3[e.from - 1] + " to " + MON3[e.to - 1]) + " <small>(reminder on 1 " + MON3[e.from - 1] + ")</small></li>";
    }).join("");
  }

  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.matches && t.matches("input[data-id]")) toggle(t.getAttribute("data-id"), t.checked);
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-remove]");
    if (b) toggle(b.getAttribute("data-remove"), false);
  });
  $("msState").addEventListener("change", draw);
  $("msCat").addEventListener("change", draw);
  $("msFind").addEventListener("input", draw);
  $("msIcs").addEventListener("click", makeFile);
  draw();
  if (q.get("crop")) { var el = document.querySelector('input[data-id="' + q.get("crop") + '"]'); if (el) el.closest(".ms-crop").scrollIntoView({ block: "center" }); }
});
