// Capacity: the explainer film.
// The interface is a recreation of the real week board (layout, colours, labels)
// with an invented week. No task, project or figure here comes from real data.

import { browser, splitWords, EASE_IN_OUT } from "../kit.js";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DATES = ["15 Mar", "16 Mar", "17 Mar", "18 Mar", "19 Mar", "20 Mar", "21 Mar"];
const COL = 158; // width of one day column in the board, px
const HOUR = 19; // height of one hour in a day meter, px (the bar tops out at 10 h = 125 %)
const DAY = 8;
const WEEK = 40;

const PROJECTS = {
  W: { name: "Workshops", color: "#2f6fd6" },
  P: { name: "Proposals", color: "#d0662b" },
  R: { name: "Reports", color: "#9b5bd4" },
  A: { name: "Admin", color: "#2a9d8f" },
  S: { name: "Sales", color: "#d4589c" },
};

// The week at four moments: hours per project for Mon..Fri.
const STATES = [
  [{ W: 4, R: 2 }, { W: 4, P: 6 }, { W: 6 }, {}, { A: 2 }], // as planned: Tuesday is over
  [{ W: 4, R: 2 }, { W: 4 }, { W: 6 }, {}, { A: 2, P: 6 }], // Proposal draft moved to Friday
  [{ W: 4, R: 2 }, { W: 4, R: 2 }, { W: 6, R: 2 }, {}, { A: 2, P: 6 }], // Report writing stretched to Wednesday
  [{ W: 4, R: 2 }, { W: 4, R: 2, S: 2 }, { W: 6, R: 2 }, { S: 6 }, { A: 2, P: 6 }], // Claude booked the pitch deck
];

const fmtH = (hours) => `${hours} h`;
const pct = (value) => `${Math.round(value)}%`;

const icon = {
  week: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>`,
  actuals: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`,
  projects: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`,
  analytics: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 20h18M5 16l4-5 4 3 6-8"/><circle cx="19" cy="6" r="1.5"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  warn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>`,
  both: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h13l-4-4M17 17H4l4 4"/></svg>`,
  logo: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="7" fill="#1f1f24"/><rect x="6" y="12" width="3" height="6" rx="1.5" fill="#c7ef9c"/><rect x="10.5" y="8" width="3" height="10" rx="1.5" fill="#fff"/><rect x="15" y="5" width="3" height="13" rx="1.5" fill="#fff" opacity=".6"/></svg>`,
};

const item = (key, title, meta, project, column, row, extra = "") =>
  `<div class="item ${extra}" data-k="${key}" style="grid-column:${column};grid-row:${row};--c:${PROJECTS[project].color}"><span class="sw"></span><span class="tx"><span class="t">${title}</span><span class="m">${meta}</span></span></div>`;

const board = () => {
  let html = `<div class="corner">Person</div>
    <div class="person"><div class="who"><span class="avatar">D</span><b>DAVID</b></div><div class="hrs p-sum">0 h of 40 h · 0%</div><div class="meter"><i></i></div></div>`;
  DOW.forEach((day, index) => {
    html += `<div class="dayh${index > 4 ? " weekend" : ""}${index === 1 ? " today" : ""}" style="grid-column:${index + 2}"><span class="dn">${day}</span><span class="dd">${DATES[index]}</span></div>`;
  });
  DOW.forEach((_, index) => {
    const segs = Object.entries(PROJECTS)
      .map(([key, project]) => `<i class="seg" data-p="${key}" style="background:linear-gradient(to top,${project.color},color-mix(in srgb,${project.color} 70%,#fff))"></i>`)
      .join("");
    html += `<div class="load${index > 4 ? " weekend" : ""}" data-d="${index}" style="grid-column:${index + 2}">
      <div class="lt"><span class="pct zero">0%</span><span class="hrs">0 h / 8 h</span></div>
      <div class="bar">${segs}<span class="free">Free</span><div class="full"></div></div></div>`;
  });
  html += `<div class="loadspan"></div>
    <div class="lanes">
      <div class="lanebg">${DOW.map((_, index) => `<span class="${index > 4 ? "weekend" : ""}"></span>`).join("")}</div>
      ${item("prep", "Workshop prep", "8 h · 4 h/day · Workshops", "W", "1 / 3", 1)}
      ${item("client", "Client workshop", "6 h · 6 h/day · Workshops", "W", 3, 1)}
      ${item("admin", "Admin", "2 h · 2 h/day · Admin", "A", 5, 1)}
      ${item("report", "Report writing", "2 h · 2 h/day · Reports", "R", 1, 2)}
      ${item("proposal", "Proposal draft", "6 h · 6 h/day · Proposals", "P", 2, 2)}
      ${item("pitch-thu", "Pitch deck", "6 h · Sales", "S", 4, 1, "late")}
      ${item("pitch-tue", "Pitch deck", "2 h · Sales", "S", 2, 3, "late")}
      <i class="slot" data-slot="fri" style="grid-column:5;grid-row:2"></i>
      <i class="slot" data-slot="wed" style="grid-column:3;grid-row:2"></i>
    </div>`;
  return html;
};

const app = `
  <div class="cp-shell">
    <aside class="side">
      <div class="logo">${icon.logo}Capacity</div>
      <nav class="navgrp"><span class="label">Planning</span>
        <a class="nav on">${icon.week}Week board</a>
        <a class="nav">${icon.actuals}Actuals</a>
        <a class="nav">${icon.projects}Projects<span class="count">5</span></a>
        <a class="nav">${icon.analytics}Analytics</a>
      </nav>
      <nav class="navgrp"><span class="label">People</span><a class="nav"><span class="avatar">D</span>David</a></nav>
      <div class="sidefoot">
        <span class="sync ok"><span class="dot"></span><span class="sync-tx">Synced with Notion, both ways</span><span class="btn sm">Sync</span></span>
        <span class="out">Log out</span>
      </div>
    </aside>
    <main class="main">
      <div class="top">
        <div><h1>Week 11</h1><span class="muted">15 Mar – 21 Mar · 8 h day · 40 h week</span></div>
        <div class="weeknav"><span class="btn icon">&lsaquo;</span><span class="btn">This week</span><span class="btn icon">&rsaquo;</span><span class="btn primary">+ Add task</span><span class="avatar me">D</span></div>
      </div>
      <div class="stats">
        <div class="stat t1"><span class="ring"></span><div><div class="label">This week</div><div class="v"><span class="s-total">0 h</span><small class="s-sub">of 40 h · 0%</small></div></div></div>
        <div class="stat t3"><span class="ico">${icon.clock}</span><div><div class="label">Booked Mon–Fri</div><div class="v"><span class="s-work">0 h</span><span class="tag mid s-worktag">0%</span></div></div></div>
        <div class="stat t4"><span class="ico">${icon.warn}</span><div><div class="label">Overbooked days</div><div class="v"><span class="s-over">0</span><span class="tag s-oversub">On target</span></div></div></div>
        <div class="stat t2"><span class="ico">${icon.check}</span><div><div class="label">Free this week</div><div class="v"><span class="s-free">40 h</span><small>Mon–Fri</small></div></div></div>
      </div>
      <div class="card boardcard">
        <div class="boardhead"><h2>Days</h2><div class="seg2"><span class="on">Work</span><span>Calendar</span></div><span class="hint b-sum">0 h of 40 h · 0%</span><span class="hint">Drag a bar to move it, its edge to stretch it over more days.</span></div>
        <div class="board work">${board()}</div>
      </div>
      <div class="card fold"><h2><i class="chev"></i>Projects this week</h2></div>
    </main>
  </div>`;

const notionRows = [
  ["Workshop prep", "15 – 16 Mar", "8"],
  ["Report writing", "15 Mar", "2"],
  ["Proposal draft", "19 Mar", "6"],
  ["Client workshop", "17 Mar", "6"],
  ["Admin", "19 Mar", "2"],
];

export default {
  id: "capacity",
  name: "Capacity",
  number: "07 / 07",
  accent: "#8b7cf6",
  accent2: "#c7ef9c",
  bg: ["#2b2a33", "#15141a"],
  ink: "#f4f3ee",
  dark: true,
  score: { bpm: 116, transpose: 5 },
  // Paced to the voice: every action hangs off a narration cue and there is no fill
  // scene, so the film is as long as the narration needs (about 70 s), not a fixed 90.
  scenes: [
    {
      id: "intro",
      dur: 0,
      music: 0,
      say: ["Every week starts the same way. Someone asks, and I say: sure, I can do that this week.", "Then the hours don't add up."],
      build(s) {
        const asks = [
          ["Workshop prep", 8],
          ["Proposal draft", 6],
          ["Client workshop", 6],
          ["Pitch deck", 8],
          ["Newsletter", 5],
          ["Admin", 4],
          ["Report writing", 6],
        ];
        s.root.innerHTML = `
          <div class="center intro">
            <p class="kicker">Time planning</p>
            <h1 class="headline md">Sure, I can do that<br><em>this week.</em></h1>
            <div class="asks">${asks.map(([name, hours]) => `<span class="ask"><b>${name}</b>${hours} h</span>`).join("")}</div>
            <div class="tally">
              <div class="tally-bar"><i></i><u></u></div>
              <p><b class="tally-n">0 h</b><span>of a 40 h week</span></p>
            </div>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(splitWords(s.$(".headline")), { at: 0.2, stagger: 0.08, dur: 0.6 });
        s.in(".tally", { at: 1, from: "fade", dur: 0.5 });
        // The asks start on "Someone asks" and land one by one; the last one tips the
        // week over as the second line starts.
        const first = s.cue(0) + (s.cueEnd(0) - s.cue(0)) * 0.4;
        const last = s.cue(1) + 0.3;
        let sum = 0;
        s.$$(".ask").forEach((chip, index) => {
          const at = first + ((last - first) * index) / (asks.length - 1);
          sum += asks[index][1];
          const total = sum;
          s.in(chip, { at, from: "pop", dur: 0.4 }).sfx(index === asks.length - 1 ? "pop" : "soft", at);
          s.at(at, () => {
            s.$(".tally-n").textContent = `${total} h`;
            s.$(".tally-bar i").style.width = `${(total / 50) * 100}%`;
            if (total > WEEK) s.$(".tally").classList.add("over");
          });
        });
      },
    },
    {
      id: "day",
      dur: 0,
      say: ["A working day is eight hours.", "My plans kept ignoring that."],
      build(s) {
        s.root.innerHTML = `
          <h2 class="topline">One day. <em>Eight hours.</em></h2>
          <div class="center">
            <div class="dm">
              <div class="dm-head"><b class="dm-pct">0%</b><span class="dm-hrs">0 h / 8 h</span></div>
              <div class="dm-bar">
                <i class="dm-seg a"><b>Workshop prep</b><span>4 h</span></i>
                <i class="dm-seg b"><b>Proposal draft</b><span>3 h</span></i>
                <i class="dm-seg c"><b>Pitch deck</b><span>3 h</span></i>
                <u class="dm-full"><em>8 h = 100%</em></u>
              </div>
            </div>
          </div>`;
        s.in(".topline", { at: 0.05, dur: 0.5 });
        s.in(".dm", { at: 0.1, from: "zoom", dur: 0.6 });
        const fill = (seg, hours, at) => {
          s.cls(`.dm-seg.${seg}`, "on", at).sfx("soft", at);
          s.at(at, () => {
            s.$(".dm-pct").textContent = pct((hours / DAY) * 100);
            s.$(".dm-hrs").textContent = `${hours} h / 8 h`;
            if (hours > DAY) s.$(".dm").classList.add("over");
          });
        };
        // Two tasks fit inside the first line; the third goes over as the second begins.
        fill("a", 4, s.cue(0) + 0.25);
        fill("b", 7, s.cue(0) + (s.cueEnd(0) - s.cue(0)) * 0.5);
        fill("c", 10, s.cue(1) + 0.25);
        s.sfx("pop", s.cue(1) + 0.55);
        s.anim(".dm-pct", [{ scale: "1" }, { scale: "1.25" }, { scale: "1" }], { at: s.cue(1) + 0.35, dur: 0.5 });
      },
    },
    {
      id: "app",
      dur: 0,
      tail: 0.7,
      music: 2,
      say: [
        "So I built Capacity. One board for the week, Monday to Sunday.",
        "Each day has a meter. Eight hours is a hundred percent.",
        "Go over, and the day turns red.",
        "To fix it, I drag the task to another day.",
        "Both meters refill straight away.",
        "Drag the edge of a task, and it stretches over more days, with the same hours on each.",
        "Every change syncs to Notion within seconds, and edits made in Notion come back.",
        "Claude can use it too, through an MCP connector.",
        "I ask it to find room for eight hours of pitch deck.",
        "It reads the week, and books the hours where they fit.",
        "And the board updates while I watch.",
        "No day over eight hours.",
      ],
      build(s) {
        s.root.innerHTML = `
          <h2 class="topline"><span class="step-chip"><b>1</b>The week board</span></h2>
          <div class="cam">${browser("capacity.daviddemos.com", app, "cp-win")}</div>
          <div class="notion">
            <div class="float-head"><span class="tile">N</span><div><b>Notion</b><small>Tasks database</small></div><span class="chip">${icon.both}Two-way</span></div>
            <div class="n-table">
              <div class="n-row n-h"><span>Entry</span><span>Date</span><span>Hours</span></div>
              ${notionRows.map(([entry, date, hours], index) => `<div class="n-row" data-n="${index}"><span>${entry}</span><span class="n-date">${date}</span><span class="n-hours">${hours}</span></div>`).join("")}
            </div>
          </div>
          <div class="claude">
            <div class="float-head"><span class="tile">C</span><div><b>Claude</b><small>Chat</small></div><span class="chip">Capacity · MCP</span></div>
            <div class="cl-body">
              <p class="cl-user">Find room for 8 h of pitch deck this week.</p>
              <p class="cl-tool" data-tool="get"><i></i><code>get_week</code><span>Reading the week</span></p>
              <p class="cl-tool" data-tool="add"><i></i><code>add_entry</code><span>Booking the hours</span></p>
              <p class="cl-reply">Tuesday has 2 h free and Thursday is open. I booked <b>Pitch deck</b>: 2 h on Tue and 6 h on Thu. No day goes over 8 h.</p>
            </div>
            <div class="cl-input"><span class="cl-text"></span><button class="cl-send">${icon.send}</button></div>
          </div>`;

        const [open, meter, red, drag, refill, stretch, notion, claude, ask, books, live, calm] = Array.from({ length: 12 }, (_, index) => s.cue(index));
        const spoken = (line) => s.cueEnd(line) - s.cue(line);
        const chip = (number, text, at) => s.swap(".topline", `<span class="step-chip"><b>${number}</b>${text}</span>`, at);
        const load = (day) => `.load[data-d="${day}"]`;
        const bump = (days, at) => days.forEach((day) => s.anim(`${load(day)} .pct`, [{ scale: "1" }, { scale: "1.28" }, { scale: "1" }], { at, dur: 0.45 }));

        // Puts the board in one of the four states: day meters, person meter and the stat tiles.
        const apply = (index) => {
          const days = STATES[index];
          let total = 0;
          const over = [];
          days.forEach((byProject, day) => {
            const cell = s.$(load(day));
            const hours = Object.values(byProject).reduce((sum, value) => sum + value, 0);
            total += hours;
            if (hours > DAY) over.push(DOW[day]);
            for (const seg of cell.querySelectorAll(".seg")) seg.style.height = `${(byProject[seg.dataset.p] || 0) * HOUR}px`;
            const label = cell.querySelector(".pct");
            label.textContent = pct((hours / DAY) * 100);
            label.className = `pct${hours > DAY ? " over" : hours === 0 ? " zero" : ""}`;
            cell.querySelector(".hrs").textContent = `${fmtH(hours)} / 8 h`;
            cell.querySelector(".bar").classList.toggle("over", hours > DAY);
            cell.querySelector(".free").classList.toggle("gone", hours > 0);
          });
          const share = pct((total / WEEK) * 100);
          s.$(".p-sum").textContent = `${fmtH(total)} of 40 h · ${share}`;
          s.$(".b-sum").textContent = `${fmtH(total)} of 40 h · ${share}`;
          s.$(".person .meter i").style.width = share;
          s.$(".s-total").textContent = fmtH(total);
          s.$(".s-sub").textContent = `of 40 h · ${share}`;
          s.$(".stat .ring").style.setProperty("--p", (total / WEEK) * 100);
          s.$(".s-work").textContent = fmtH(total);
          s.$(".s-worktag").textContent = share;
          s.$(".s-over").textContent = over.length;
          s.$(".s-oversub").textContent = over.length ? over.join(", ") : "On target";
          s.$(".s-oversub").classList.toggle("bad", over.length > 0);
          s.$(".s-free").textContent = fmtH(WEEK - total);
        };
        const sync = (state, text, at) =>
          s.at(at, () => {
            s.$(".sync").className = `sync ${state}`;
            s.$(".sync-tx").textContent = text;
          });
        const SYNCED = "Synced with Notion, both ways";

        // 1. The window arrives on "So I built Capacity"; the week loads on "One board for the week".
        const loaded = open + spoken(0) * 0.36;
        s.in(".topline", { at: 0.1, dur: 0.5 });
        s.in(".win", { at: 0.1, from: "zoom", dur: 0.8 }).sfx("whoosh", 0.1);
        s.at(loaded, () => apply(0));
        s.in(".item:not(.late)", { at: loaded, from: "pop", dur: 0.45, stagger: 0.08 });
        s.sfx("soft", loaded);

        // 2. Day meters: 8 h is 100 %, above that the day is red. One label per spoken line.
        chip(2, "Day meters", meter - 0.2);
        s.camera(load(2), { at: meter - 0.15, dur: 0.8, scale: 1.5, ax: 0.5, ay: 0.47 });
        s.ring(load(0), { at: meter + 0.7, dur: s.cueEnd(1) - meter - 0.75, pad: 2, radius: 12 });
        const eight = meter + spoken(1) * 0.48; // "Eight hours is a hundred percent."
        s.callout(`${load(0)} .full`, "8 h = 100%", { at: eight, dur: s.cueEnd(1) - eight, side: "left", gap: 16 });
        s.ring(load(1), { at: red + 0.05, dur: spoken(2) - 0.2, pad: 2, radius: 12 });
        s.callout(`${load(1)} .bar`, "10 h on an 8 h day", { at: red + 0.15, dur: spoken(2) - 0.3, side: "right", gap: 20 });

        // 3. Drag the task to another day: it lands as the line ends, and Tuesday drops
        // to 50 % while Friday fills to 100 % as "Both meters refill" is said.
        chip(3, "Drag to move", drag - 0.15);
        s.camera(".board", { at: drag - 0.05, dur: 0.7, scale: 1.3, ax: 0.5, ay: 0.5 });
        const grab = drag + 1.15;
        const drop = s.cueEnd(3) - 0.3;
        s.cursor('.item[data-k="proposal"]', { at: grab - 0.45, dur: 0.4, click: false });
        s.cls('.item[data-k="proposal"]', "dragging", grab, drop).sfx("tick", grab);
        s.cursor('.slot[data-slot="fri"]', { at: grab + 0.1, dur: drop - grab - 0.15, click: false });
        s.anim('.item[data-k="proposal"]', [{ translate: "0 0" }, { translate: `${COL * 3}px 0` }], { at: grab + 0.1, dur: drop - grab - 0.15, ease: EASE_IN_OUT });
        s.at(drop, () => apply(1)).sfx("pop", drop);
        bump([1, 4], drop);
        sync("wait", "1 change waiting for Notion", drop);
        sync("ok", SYNCED, drop + 1.3);
        s.ring(load(1), { at: refill + 0.1, dur: spoken(4) - 0.3, pad: 2, radius: 12 });
        s.ring(load(4), { at: refill + 0.1, dur: spoken(4) - 0.3, pad: 2, radius: 12 });

        // 4. Stretch the edge: the same hours on every day, so the total grows.
        chip(4, "Stretch over days", stretch - 0.2);
        const pull = stretch + spoken(5) * 0.2;
        const land = stretch + spoken(5) * 0.48;
        s.cursor('.item[data-k="report"]', { at: pull - 0.5, dur: 0.45, click: false, ax: 0.97 });
        s.cls('.item[data-k="report"]', "dragging", pull, land).sfx("tick", pull);
        s.cursor('.slot[data-slot="wed"]', { at: pull + 0.1, dur: land - pull - 0.15, click: false, ax: 0.97 });
        s.anim('.item[data-k="report"]', [{ marginRight: "4px" }, { marginRight: `${4 - COL * 2}px` }], { at: pull + 0.1, dur: land - pull - 0.15, ease: EASE_IN_OUT });
        s.at(land, () => {
          apply(2);
          s.$('.item[data-k="report"] .m').textContent = "6 h · 2 h/day · Reports";
        });
        s.sfx("pop", land);
        bump([1, 2], land);
        sync("wait", "1 change waiting for Notion", land);
        s.callout('.item[data-k="report"]', "2 h a day, 6 h in total", { at: land + 0.3, dur: s.cueEnd(5) - land - 0.45, side: "bottom", gap: 18 });
        s.cursorHide(land + 0.5);

        // 5. Notion: the change goes out, the sidebar says so.
        chip(5, "Notion sync", notion - 0.2);
        s.camera(null, { at: notion - 0.1, dur: 0.7 });
        s.in(".notion", { at: notion + 0.25, from: "left", dur: 0.5 }).sfx("whoosh", notion + 0.25);
        s.ring(".sync", { at: notion + 0.65, dur: spoken(6) * 0.62, pad: 8, radius: 10 });
        sync("busy", "Syncing with Notion…", notion + spoken(6) * 0.18);
        const synced = notion + spoken(6) * 0.5; // "within seconds"
        s.at(synced, () => {
          const row = s.$('.n-row[data-n="1"]');
          row.classList.add("fresh");
          row.querySelector(".n-date").textContent = "15 – 17 Mar";
          row.querySelector(".n-hours").textContent = "6";
        });
        sync("ok", SYNCED, synced);
        s.sfx("done", synced);

        // 6. Claude, through the MCP connector, plans the pitch deck into the free room.
        chip(6, "Claude plans", claude - 0.2);
        s.out(".notion", { at: claude - 0.3, to: "shrink", dur: 0.3 });
        s.in(".claude", { at: claude - 0.05, from: "right", dur: 0.5 }).sfx("whoosh", claude - 0.05);
        // The request is typed while it is spoken and sent before the line ends.
        const typed = s.type(".cl-text", "Find room for 8 h of pitch deck this week.", { at: ask - 0.1, cps: 21 });
        const sent = typed + 0.2;
        s.cursor(".cl-send", { at: sent - 0.45, dur: 0.45, then: () => s.$(".claude").classList.add("sent") });
        s.text(".cl-text", "", sent);
        s.sfx("pop", sent);
        s.cursorHide(sent + 0.4);
        const tool = (name, from, to) => {
          s.cls(`.cl-tool[data-tool="${name}"]`, "run", from).sfx("soft", from);
          s.cls(`.cl-tool[data-tool="${name}"]`, "ok", to);
        };
        // "It reads the week," then "and books the hours": the booking lands as the
        // next line starts, so the board updates while that is being said.
        const booked = live + 0.1;
        tool("get", books + 0.1, books + spoken(9) * 0.35);
        tool("add", books + spoken(9) * 0.41, booked);
        s.at(booked, () => apply(3)).sfx("done", booked);
        s.in(".item.late", { at: booked, from: "pop", dur: 0.45, stagger: 0.15 });
        bump([1, 3], booked);
        s.cls(".cl-reply", "on", booked + 0.1);
        s.ring(load(1), { at: booked + 0.65, dur: calm - booked - 1.3, pad: 2, radius: 12 });
        s.ring(load(3), { at: booked + 0.65, dur: calm - booked - 1.3, pad: 2, radius: 12 });

        // The last look: the whole week, nothing above the line.
        s.out(".claude", { at: calm - 0.45, to: "shrink", dur: 0.3 });
        s.camera(".board", { at: calm - 0.25, dur: 0.75, scale: 1.3, ax: 0.5, ay: 0.5 });
        s.ring(".loadspan", { at: calm + 0.55, dur: 2.6, pad: 0, radius: 14 });
      },
    },
    {
      id: "recap",
      dur: 0,
      tail: 1,
      say: ["See the load. Move the work. Let Claude help.", "A week I can actually do."],
      build(s) {
        s.root.innerHTML = `
          <div class="center recap">
            <div class="points">
              <span class="point"><i class="p-meter"><u></u></i>See the load</span>
              <span class="point"><i class="p-move"><u></u></i>Move the work</span>
              <span class="point"><i class="p-tile">C</i>Let Claude help</span>
            </div>
            <h2 class="headline">A week I can<br><em>actually do.</em></h2>
          </div>`;
        const points = s.$$(".point");
        // One point per spoken phrase.
        const spoken = s.cueEnd(0) - s.cue(0);
        [0.02, 0.35, 0.7].forEach((share, index) => {
          const at = s.cue(0) + spoken * share;
          s.in(points[index], { at, from: "pop", dur: 0.4 }).sfx("soft", at);
          s.cls(points[index], "on", at + 0.15);
        });
        s.in(splitWords(s.$(".headline")), { at: s.cue(1) - 0.1, stagger: 0.07, dur: 0.55 }).sfx("done", s.cue(1));
      },
    },
    {
      id: "end",
      dur: 0,
      tail: 2.6,
      say: ["Capacity is live. It's my own planner, so it needs a password."],
      build(s) {
        s.root.innerHTML = `
          <div class="center endcard">
            <p class="kicker">Time planning · live</p>
            <h2 class="headline"><span class="end-logo">${icon.logo}</span>Capacity</h2>
            <p class="end-url"><i></i>capacity.daviddemos.com</p>
            <p class="end-note">Password required</p>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(".headline", { at: 0.15, from: "zoom", dur: 0.7 });
        s.in(".end-url", { at: 0.7, from: "pop", dur: 0.45 }).sfx("pop", 0.7);
        s.in(".end-note", { at: 1.1, from: "fade", dur: 0.4 });
      },
    },
  ],
};
