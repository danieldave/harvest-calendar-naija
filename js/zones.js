/* ==========================================================================
   HARVEST CALENDAR NAIJA – js/zones.js  ("My state" + phone reminders)
   --------------------------------------------------------------------------
   1. FARMING ZONES. Nigeria's 36 states + FCT are grouped into 5 broad
      agro-ecological zones, using the vegetation (eco) already written for
      each state in js/data.js. GENERAL GUIDANCE ONLY: rain differs from
      farm to farm and year to year.
   2. MY-ZONE MONTHS. The planting months in js/data.js are for all of
      Nigeria. For your zone we keep only the months that fall inside your
      zone's usual rain-fed planting window (rains start + about 3 months),
      plus dry-season months, which always need irrigation or fadama land.
      Harvest months move with the planting months, using the crop's own
      usual growing time (worked out from the national months).
      Tree crops, fruit trees and all-year crops keep their national harvest
      months, because the tree, not the planting month, decides them.
      These are ESTIMATES, and every page says so.
   3. PHONE REMINDERS. Builds a standard calendar file (.ics) that Google
      Calendar, Samsung Calendar and iPhone Calendar can open. Made on the
      phone; nothing is sent to us.
   Shared by the browser (window.HCZones) and tools/test.js (module.exports).
   ========================================================================== */
(function (root) {
  "use strict";
  var MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // wet = usual rainy months; window = months when rain-fed crops are usually planted
  var FARM_ZONES = {
    south:   { name: "Humid South", eco: "Rainforest, swamp and forest-edge savanna", rains: "March to November, with two rainy seasons and a short \"August break\"",
               wet: [3, 4, 5, 6, 7, 8, 9, 10, 11], window: [3, 4, 5, 6, 7, 8, 9], color: "#2e9e5b" },
    middle:  { name: "Middle Belt", eco: "Southern Guinea savanna", rains: "April to October",
               wet: [4, 5, 6, 7, 8, 9, 10], window: [4, 5, 6, 7, 8], color: "#6aa33a" },
    plateau: { name: "Jos Plateau highland", eco: "Cool highland, about 1,200 m above sea level", rains: "April to October",
               wet: [4, 5, 6, 7, 8, 9, 10], window: [4, 5, 6, 7, 8], color: "#22867a" },
    guinea:  { name: "Northern Guinea savanna", eco: "Northern Guinea savanna", rains: "May to October",
               wet: [5, 6, 7, 8, 9, 10], window: [5, 6, 7], color: "#c99400" },
    sahel:   { name: "Far North", eco: "Sudan and Sahel savanna (hot, short rains)", rains: "June to September",
               wet: [6, 7, 8, 9], window: [6, 7], color: "#d36b2a" }
  };

  // Which zone a state is in, from its vegetation in js/data.js
  function zoneKeyOf(state) {
    var e = String(state && state.eco || "").toLowerCase();
    if (e.indexOf("sahel") !== -1) return "sahel";
    if (e.indexOf("plateau") !== -1) return "plateau";
    if (e.indexOf("northern guinea") !== -1) return "guinea";
    if (e.indexOf("southern guinea") !== -1) return "middle";
    return "south";                     // humid rainforest, swamp forest, derived savanna
  }

  var has = function (a, x) { return a.indexOf(x) !== -1; };
  var wrap = function (m) { return ((m - 1) % 12 + 12) % 12 + 1; };
  var sortMonths = function (a) { return a.filter(function (m, i) { return a.indexOf(m) === i; }).sort(function (x, y) { return x - y; }); };
  // Trees, fruit trees and crops harvested (almost) all year: harvest does not follow the planting month
  function perennial(crop) { return crop.c === "tree" || (crop.c === "fruit" && ["watermelon", "pineapple"].indexOf(crop.id) === -1) || crop.h.length >= 9; }

  // Usual months from planting to harvest. The national months mix the South
  // (early) and the North (late), so the LONGEST gap is the safest guess.
  function growMonths(crop) {
    var g = 0;
    crop.p.forEach(function (p) {
      for (var k = 1; k <= 10; k++) if (has(crop.h, wrap(p + k))) { g = Math.max(g, k); break; }
    });
    return g || 3;
  }

  /* My-zone months for one crop.
     Returns { p, h, dry, shifted, national, perennial, fits }
       p        = planting months for this zone
       dry      = the planting months in the dry season: only with irrigation
                  or on fadama (wet valley) land
       shifted  = true when none of the national rain-fed months fit this zone,
                  so we used the first months of this zone's rains instead
       national = true when we could not adjust the crop, so these are the
                  national months (late-rains and cool-season crops)
       fits     = the crop is usually grown in this state's region (js/data.js) */
  var CORE_RAINS = [4, 5, 6, 7, 8], DRY_PLANTING = [10, 11, 12, 1, 2];
  function localMonths(crop, zoneKey, state) {
    var Z = FARM_ZONES[zoneKey] || FARM_ZONES.south;
    var rainFed = crop.p.filter(function (m) { return has(Z.window, m); });
    // Dry-season crops (wheat, onion, irrigated rice, watermelon...) are planted in Nov, Dec or Jan somewhere in Nigeria
    var dryCrop = crop.p.some(function (m) { return m === 11 || m === 12 || m === 1; });
    var dry = dryCrop ? crop.p.filter(function (m) { return has(DRY_PLANTING, m) && !has(Z.wet, m); }) : [];
    var shifted = false;
    if (!rainFed.length && crop.p.some(function (m) { return has(CORE_RAINS, m); })) { rainFed = Z.window.slice(0, 2); shifted = true; }
    var p = sortMonths(rainFed.concat(dry));
    // Late-rains and cool-season crops (cauliflower, garlic) do not fit either rule: keep the national months
    var national = false;
    if (!p.length) { p = sortMonths(crop.p); national = true; }
    var per = perennial(crop), h;
    if (per) h = crop.h.slice();
    else {
      var g = growMonths(crop), set = [];
      p.forEach(function (m) {
        var got = [g - 1, g, g + 1].map(function (k) { return wrap(m + k); }).filter(function (x) { return has(crop.h, x); });
        set = set.concat(got.length ? got : [wrap(m + g)]);
      });
      h = sortMonths(set);
    }
    return { p: p, h: h, dry: sortMonths(dry), shifted: shifted, national: national, perennial: per, fits: !state || has(crop.z, state.z) };
  }

  // [11,12,1,2] -> "Nov to Feb"; [3,4,8] -> "Mar to Apr, Aug"
  function runs(ms) {
    var set = sortMonths(ms);
    if (set.length === 12) return [[1, 12]];
    if (!set.length) return [];
    var gap = 1; while (has(set, gap)) gap++;
    var out = [], start = null;
    for (var k = 1; k <= 12; k++) {
      var m = wrap(gap + k), next = wrap(m + 1);    // start just after an empty month
      if (has(set, m) && start === null) start = m;
      if (start !== null && !has(set, next)) { out.push([start, m]); start = null; }
    }
    return out;
  }
  function label(ms) {
    if (sortMonths(ms).length === 12) return "All year";
    return runs(ms).map(function (r) { return r[0] === r[1] ? MON3[r[0] - 1] : MON3[r[0] - 1] + " to " + MON3[r[1] - 1]; }).join(", ") || "-";
  }

  /* ---------- 3. the calendar file (.ics) ---------- */
  var icsText = function (s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); };
  function fold(line) {                 // calendar files want lines of 75 characters or fewer
    var out = [], s = line;
    while (s.length > 73) { out.push(s.slice(0, 73)); s = " " + s.slice(73); }
    out.push(s); return out.join("\r\n");
  }
  var ymd = function (d) { return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); };

  /* events: [{ crop, kind: "plant" | "harvest", from: month, to: month }]
     Each event starts on the 1st day of the first month, the next time that month
     comes round (this month counts if today is before the 25th). */
  function makeICS(events, opts) {
    opts = opts || {};
    var now = opts.now || new Date();
    var stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    var site = opts.site || "https://harvest-calendar-naija.vercel.app";
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ByteBusters Yewa College//Harvest Calendar Naija//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Harvest Calendar Naija"];
    events.forEach(function (ev, i) {
      var y = now.getFullYear();
      if (ev.from - 1 < now.getMonth() || (ev.from - 1 === now.getMonth() && now.getDate() >= 25)) y++;
      var start = new Date(y, ev.from - 1, 1), end = new Date(y, ev.from - 1, 2);
      var span = ev.from === ev.to ? MON3[ev.from - 1] : MON3[ev.from - 1] + " to " + MON3[ev.to - 1];
      var verb = ev.kind === "plant" ? "Plant" : "Harvest";
      var summary = (ev.crop.e ? ev.crop.e + " " : "") + verb + " " + ev.crop.n.toLowerCase() + " (" + span + ")";
      var desc = verb + " window for " + ev.crop.n.toLowerCase() + (opts.zoneName ? " in the " + opts.zoneName + " zone" : "") + ": " + span + ". " +
        (ev.kind === "plant" ? "Plant rain-fed crops only after the rains have truly started (about 20 mm in 3 days). Check " + site + "/planting first. " : "") +
        "General guide only: confirm dates with your ADP extension officer. From Harvest Calendar Naija, made by the ByteBusters team at Yewa College.";
      lines.push("BEGIN:VEVENT",
        "UID:" + ev.crop.id + "-" + ev.kind + "-" + ev.from + "-" + i + "-" + stamp + "@harvest-calendar-naija",
        "DTSTAMP:" + stamp,
        "DTSTART;VALUE=DATE:" + ymd(start),
        "DTEND;VALUE=DATE:" + ymd(end),
        fold("SUMMARY:" + icsText(summary)),
        fold("DESCRIPTION:" + icsText(desc)),
        fold("URL:" + site + "/crops/" + ev.crop.id + "/"),
        "TRANSP:TRANSPARENT");
      if (opts.yearly) lines.push("RRULE:FREQ=YEARLY;COUNT=3");
      lines.push("BEGIN:VALARM", "ACTION:DISPLAY", fold("DESCRIPTION:" + icsText(summary)), "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }

  // One event per run of months: maize planted Mar to Apr and Aug = 2 events
  function eventsFor(crop, months, kind) {
    return runs(months).filter(function (r) { return !(r[0] === 1 && r[1] === 12); }).map(function (r) { return { crop: crop, kind: kind, from: r[0], to: r[1] }; });
  }

  var API = { FARM_ZONES: FARM_ZONES, zoneKeyOf: zoneKeyOf, localMonths: localMonths, growMonths: growMonths, runs: runs, label: label, makeICS: makeICS, eventsFor: eventsFor };
  root.HCZones = API;
  if (typeof module !== "undefined") module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
