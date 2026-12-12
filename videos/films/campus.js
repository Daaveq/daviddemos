// AI Agent Campus: the explainer film.
// The interface is a recreation of the real concept page (dark shell, a daylight
// campus model, a collaboration panel) drawn as an isometric SVG map. Every
// building, person, agent and conversation here is invented for the film.

import { browser, splitWords } from "../kit.js";

/* ---------- Small drawings (no icon or emoji fonts on the render host) ---------- */
const bot = (cls = "") =>
  `<svg class="boticon ${cls}" viewBox="0 0 40 36"><path d="M20 3v6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="3.4" r="2.8" fill="currentColor"/><rect x="4" y="9" width="32" height="25" rx="8" fill="currentColor"/><rect class="eye" x="12.4" y="17" width="4.6" height="9" rx="2.3"/><rect class="eye" x="23" y="17" width="4.6" height="9" rx="2.3"/></svg>`;
const person = `<svg class="personicon" viewBox="0 0 40 40"><circle cx="20" cy="14" r="7.5" fill="currentColor"/><path d="M5 37c1.2-9 7-13 15-13s13.8 4 15 13z" fill="currentColor"/></svg>`;
const check = `<svg class="check" viewBox="0 0 16 16"><path d="M2.5 8.600l3.6 3.6 7.4-8.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const arrow = `<svg class="ar" viewBox="0 0 18 12"><path d="M1 6h15M11 1.500L16 6l-5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const both = `<svg class="ar wide" viewBox="0 0 24 12"><path d="M2 6h20M6.5 1.500L2 6l4.5 4.500M17.5 1.500L22 6l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const out = `<svg class="ar ne" viewBox="0 0 12 12"><path d="M2.5 9.500l7-7M4 2.500h5.500V8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const cross = `<svg class="x" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const spark = `<svg viewBox="0 0 24 24"><path d="M12 2l2.6 7.400L22 12l-7.4 2.600L12 22l-2.6-7.400L2 12l7.4-2.600z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
const home = `<svg viewBox="0 0 16 16"><path d="M2.5 8L8 3l5.5 5M4 7v6h8V7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const pause = `<svg viewBox="0 0 16 16"><path d="M5.5 3.500v9M10.5 3.500v9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

/* ---------- The campus: an isometric model built as SVG ---------- */
const K = 0.8;
const OX = 440;
const OY = 250;
const pr = (x, y, z = 0) => [OX + (x * 0.94 - y * 0.77) * K, OY + (x * 0.33 + y * 0.49 - z) * K];
const pts = (list) => list.map((p) => pr(...p).map((n) => n.toFixed(1)).join(",")).join(" ");
const poly = (list, fill, seam = true) => `<polygon points="${pts(list)}" fill="${fill}"${seam ? ` stroke="${fill}" stroke-width=".7"` : ""}/>`;
// The two faces towards the viewer (y + d and x + w) and the roof.
const box = (x, y, z, w, d, h, [front, side, top]) =>
  poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], front) +
  poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], side) +
  poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top);

// An invented campus: ten buildings around two paths.
const TEAL = { c: ["#73938b", "#4e7770", "#8fa59c"], win: ["#b0ccc0", "#7fa39b"], roof: ["#72968a", "#5d8176", "#a4baae"] };
const BRICK = { c: ["#9b7667", "#84604f", "#8b9291"], win: ["#7b9690", "#5d7a76"], roof: ["#727b73", "#636c64", "#a5b1a5"] };
const HALL = { c: ["#8caaa8", "#668c95", "#b4c7c1"], win: ["#d8dfd5", "#a9c1c0"], roof: ["#899f9c", "#74908f", "#cbd8d2"] };
const CLAY = { c: ["#b27665", "#96604f", "#96a19a"], win: ["#7b9690", "#62807a"], roof: ["#71817d", "#62726e", "#aab5ae"] };
const SAND = { c: ["#b0ad9f", "#96937f", "#c9c7ba"], win: ["#7b9690", "#667f7a"], roof: ["#a8a999", "#919283", "#d6d5cc"] };
const BUILDINGS = [
  { x: -215, y: -150, w: 150, d: 110, h: 84, ...TEAL },
  { x: -70, y: -150, w: 90, d: 96, h: 66, ...BRICK },
  { x: 165, y: -150, w: 150, d: 100, h: 58, ...HALL },
  { x: 255, y: 60, w: 110, d: 70, h: 32, ...CLAY },
  { x: 160, y: 175, w: 150, d: 80, h: 42, ...CLAY },
  { x: -250, y: 70, w: 110, d: 80, h: 46, ...SAND },
  { x: -105, y: 60, w: 90, d: 70, h: 58, ...TEAL },
  { x: -230, y: 200, w: 130, d: 50, h: 32, ...BRICK },
  { x: -70, y: 190, w: 100, d: 70, h: 46, ...HALL },
  { x: 300, y: -170, w: 50, d: 110, h: 76, ...SAND },
];
const drawBuilding = (b) => {
  const x = b.x - b.w / 2;
  const y = b.y - b.d / 2;
  let svg = poly([[x + 8, y + 8, 0.6], [x + b.w + 22, y + 8, 0.6], [x + b.w + 22, y + b.d + 22, 0.6], [x + 8, y + b.d + 22, 0.6]], "rgba(40,60,36,.16)", false);
  svg += box(x - 4, y - 4, 0, b.w + 8, b.d + 8, 3, ["#b8c1b2", "#a9b3a3", "#e1e5d8"]);
  svg += box(x, y, 3, b.w, b.d, b.h, b.c);
  for (let z = 12; z < b.h - 5; z += 13) {
    for (let k = 6; k < b.w - 8; k += 12) svg += poly([[x + k, y + b.d + 0.3, z], [x + k + 6, y + b.d + 0.3, z], [x + k + 6, y + b.d + 0.3, z + 7], [x + k, y + b.d + 0.3, z + 7]], b.win[0], false);
    for (let k = 6; k < b.d - 8; k += 12) svg += poly([[x + b.w + 0.3, y + k, z], [x + b.w + 0.3, y + k + 6, z], [x + b.w + 0.3, y + k + 6, z + 7], [x + b.w + 0.3, y + k, z + 7]], b.win[1], false);
  }
  svg += box(x + 9, y + 9, b.h + 3, b.w - 18, b.d - 18, 4, b.roof);
  return svg;
};
const drawTree = (x, y, size = 1) => {
  const [ax, ay] = pr(x, y, 0);
  const [bx, by] = pr(x, y, 27 * size);
  return `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${(by + 6).toFixed(1)}" stroke="#857b59" stroke-width="2.4"/><ellipse cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" rx="${(9 * size).toFixed(1)}" ry="${(13 * size).toFixed(1)}" fill="#526e43"/><ellipse cx="${(bx - 2.5).toFixed(1)}" cy="${(by - 2.5).toFixed(1)}" rx="${(6.6 * size).toFixed(1)}" ry="${(10 * size).toFixed(1)}" fill="#75935b"/>`;
};
const TREES = [];
for (let i = 0; i < 16; i += 1) TREES.push([-322 + i * 42, 252 - (i % 3) * 5, 0.8 + (i % 3) * 0.1]);
for (let i = 0; i < 6; i += 1) TREES.push([-325, -40 + i * 46, 0.85]);
for (const [x, y] of [[-150, -62], [-20, -60], [-10, 30], [-180, 132], [-30, 122], [10, 205], [100, 62], [140, 92], [112, -62], [250, -62], [290, 150], [305, 215], [75, 250], [-312, -110], [-312, -210], [5, -205], [5, -110]]) TREES.push([x, y, 0.82]);

const CAMPUS_SVG = (() => {
  let svg = box(-340, -290, -12, 680, 560, 12, ["#96a983", "#a1b08e", "#d0dfc1"]);
  // A street along the back, two cream paths and a quiet lane.
  svg += poly([[-340, -286, 0.3], [340, -286, 0.3], [340, -258, 0.3], [-340, -258, 0.3]], "#bcc6bd", false);
  svg += `<polyline points="${pts([[-335, -272, 0.5], [335, -272, 0.5]])}" fill="none" stroke="#eef0df" stroke-width="1.2" stroke-dasharray="9 8"/>`;
  svg += poly([[-340, -34, 0.3], [340, -34, 0.3], [340, -12, 0.3], [-340, -12, 0.3]], "#eeeede", false);
  svg += poly([[40, -258, 0.3], [62, -258, 0.3], [62, 236, 0.3], [40, 236, 0.3]], "#eeeede", false);
  svg += poly([[-340, 236, 0.3], [340, 236, 0.3], [340, 258, 0.3], [-340, 258, 0.3]], "#c4cdbd", false);
  const things = [
    ...TREES.map((tree) => ({ depth: tree[0] + tree[1], svg: drawTree(...tree) })),
    ...BUILDINGS.map((b) => ({ depth: b.x + b.y + b.d * 0.4, svg: drawBuilding(b) })),
  ];
  things.sort((a, b) => a.depth - b.depth);
  return svg + things.map((thing) => thing.svg).join("");
})();

// Four agents per building, each sitting on a facade.
const SLOTS = [[0.2, 1, 0.74], [0.72, 1, 0.4], [1, 0.26, 0.7], [1, 0.74, 0.36]];
const PINS = BUILDINGS.flatMap((b, index) =>
  SLOTS.map(([u, v, level], slot) => {
    const x = b.x - b.w / 2;
    const y = b.y - b.d / 2;
    const [px, py] = v === 1 ? pr(x + b.w * u, y + b.d, b.h * level + 4) : pr(x + b.w, y + b.d * v, b.h * level + 4);
    return { i: index * 4 + slot, x: px, y: py };
  }),
);
const pinId = (building, slot) => building * 4 + slot;

// The invented collaborations. MAIN is the one the film reads; TOUR are the tour's first stops.
const MAIN = {
  a: pinId(0, 0),
  b: pinId(4, 2),
  an: "Kvist",
  bn: "Mossa",
  ao: "Tove",
  bo: "Henrik",
  ar: "Forskare",
  br: "Labbkoordinator",
  title: "Labbtid för en ny mätserie",
  text: "Tove och Henrik planerar en ny mätserie. Kvist samlar behoven, Mossa stämmer av labbets schema.",
  talk: [
    "Vi behöver labbtid för sex prover nästa vecka. Vad är ledigt?",
    "Tisdag och torsdag förmiddag är lediga. Jag förbereder en preliminär bokning.",
    "Bra. Jag sammanfattar förslaget åt Tove, med tider och underlag.",
    "Jag skickar inget vidare förrän Tove och Henrik har godkänt förslaget.",
  ],
};
const TOUR = [
  {
    a: pinId(1, 1),
    b: pinId(8, 2),
    an: "Brisa",
    bn: "Tolv",
    ao: "Ylva",
    bo: "Rasmus",
    ar: "Studievägledare",
    br: "Schemaläggare",
    title: "Ett schema utan krockar",
    text: "Ylva och Rasmus går igenom höstens kurser. Brisa samlar studenternas val, Tolv letar krockar i schemat.",
    talk: ["Tre kurser ligger samma förmiddag. Går någon att flytta?", "En av dem kan flyttas till onsdag. Rasmus granskar förslaget."],
  },
  {
    a: pinId(5, 2),
    b: pinId(2, 1),
    an: "Runa",
    bn: "Sten",
    ao: "Ebba",
    bo: "Viktor",
    ar: "Bibliotekarie",
    br: "Kursansvarig",
    title: "Kurslitteratur i tid",
    text: "Ebba och Viktor förbereder en ny kurs. Runa kontrollerar vad som finns, Sten delar kursens läslista.",
    talk: ["Här är läslistan. Vilka titlar saknas hos er?", "Två böcker saknas. Jag har förberett en beställning åt Ebba."],
  },
  {
    a: pinId(6, 0),
    b: pinId(3, 0),
    an: "Ask",
    bn: "Dimma",
    ao: "Petra",
    bo: "Jonas",
    ar: "Ekonom",
    br: "Projektledare",
    title: "En budget alla förstår",
    text: "Petra och Jonas stämmer av en projektbudget. Ask jämför utfallet, Dimma förklarar projektets planer.",
    talk: ["Resekostnaderna ligger över plan. Vet du varför?", "Två resor flyttades hit. Jonas kan bekräfta det."],
  },
];
const NAMES = {};
for (const pair of [MAIN, ...TOUR]) {
  NAMES[pair.a] = pair.an;
  NAMES[pair.b] = pair.bn;
}

const focusPanel = (pair, shown) => `
  <div class="p-kicker"><span>Samarbete i fokus</span>${cross}</div>
  <div class="p-top">
    <div class="p-head">
      <h2 class="pair-title"><span>${bot("mini")}${pair.an}</span>${both}<span>${bot("mini")}${pair.bn}</span></h2>
      <small>Två agenter. En gemensam uppgift.</small>
    </div>
    <div class="owners">
      <div class="own-a"><b>${pair.an}</b><span>Agent åt ${pair.ao}</span><small>${pair.ar}</small></div>
      <div class="own-b"><b>${pair.bn}</b><span>Agent åt ${pair.bo}</span><small>${pair.br}</small></div>
    </div>
    <div class="task">
      <h3>${pair.title}</h3>
      <p class="description"><i>Kort sammanfattning</i>${pair.text}</p>
    </div>
  </div>
  <div class="p-bottom">
    <div class="conversation">
      <div class="conversation-title">Deras samtal</div>
      <div class="conv-view"><div class="msgs">${pair.talk
        .map((text, index) => `<div class="message ${index % 2 ? "reply" : ""} ${shown ? "on still" : ""}" data-m="${index}"><b>${index % 2 ? pair.bn : pair.an} ${arrow} ${index % 2 ? pair.an : pair.bn}</b>${text}</div>`)
        .join("")}</div></div>
    </div>
    <div class="handoff"><span><i class="pulse"></i>Människorna godkänner nästa steg</span><em>Besök ${pair.bn} ${arrow}</em></div>
  </div>`;

const overviewPanel = `
  <div class="p-kicker"><span>Agenter som samarbetar</span><span>Utforska</span></div>
  <div class="p-head welcome">
    <span class="avatar">${spark}</span>
    <div><h2>Möt dina nya kollegor.</h2><small>Olika människor. Gemensamma möjligheter.</small></div>
  </div>
  <p class="description">Små ljuspunkter, stora möjligheter. Upptäck människorna bakom agenterna och följ deras samarbete.</p>
  <div class="welcome-step"><b>01</b>Välj en agent på campus.</div>
  <div class="welcome-step"><b>02</b>Följ ljuset till samarbetspartnern.</div>
  <div class="welcome-step"><b>03</b>Upptäck deras gemensamma uppgift.</div>
  <p class="fiction-note">Personer, agenter och samtal är fiktiva. Campusmodellen är en förenklad tolkning.</p>`;

const curve = (p, q, lift = 70) => ({ p, q, c: { x: (p.x + q.x) / 2, y: Math.min(p.y, q.y) - lift } });
const along = ({ p, c, q }, t) => {
  const u = 1 - t;
  return [u * u * p.x + 2 * u * t * c.x + t * t * q.x, u * u * p.y + 2 * u * t * c.y + t * t * q.y];
};
const pathOf = ({ p, c, q }) => `M${p.x.toFixed(1)} ${p.y.toFixed(1)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;

// The opening: agents scattered round the question, then linked two by two.
const FIELD = [[150, 215], [300, 335], [120, 475], [250, 620], [160, 790], [410, 850], [430, 175], [700, 140], [1000, 122], [1280, 160], [1560, 220], [1770, 340], [1650, 480], [1800, 640], [1690, 800], [1480, 862], [700, 872], [1000, 888], [1240, 862]];
const FIELD_LINKS = [[0, 6], [1, 2], [3, 4], [7, 8], [9, 10], [11, 12], [13, 14], [5, 16], [17, 18]];

export default {
  id: "campus",
  name: "AI Agent Campus",
  number: "06 / 07",
  accent: "#a78aff",
  accent2: "#f17522",
  bg: ["#1d1530", "#08070d"],
  ink: "#f5f4fa",
  dark: true,
  score: { bpm: 88, transpose: 3 },
  // Paced to the voice: every action hangs off a narration cue and there is no fill
  // scene, so the film is as long as the narration needs (about 70 s), not a fixed 90.
  scenes: [
    {
      id: "intro",
      dur: 0,
      tail: 0.5,
      music: 0,
      say: ["What if everyone on a university campus had a personal AI agent?", "And what if those agents could talk to each other?"],
      build(s) {
        const links = FIELD_LINKS.map(([a, b]) => curve({ x: FIELD[a][0], y: FIELD[a][1] }, { x: FIELD[b][0], y: FIELD[b][1] }, 46));
        s.root.innerHTML = `
          <svg class="field-links" viewBox="0 0 1920 1080">${links.map((link) => `<path d="${pathOf(link)}" pathLength="1"/>`).join("")}</svg>
          <div class="field">${FIELD.map(([x, y], index) => `<b class="fpin" data-f="${index}" style="left:${x}px;top:${y}px">${bot()}</b>`).join("")}</div>
          <div class="center">
            <p class="kicker">Interactive concept</p>
            <h1 class="headline md">What if everyone on campus<br>had <em>a personal AI agent?</em></h1>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(splitWords(s.$(".headline")), { at: 0.2, stagger: 0.08, dur: 0.6 });
        // Light the agents up in a fixed scattered order, all of them inside the first line.
        const order = [7, 2, 12, 16, 0, 10, 4, 14, 8, 5, 11, 1, 18, 6, 13, 3, 9, 15, 17];
        const first = s.cue(0) + 0.6;
        const step = (s.cueEnd(0) - 0.5 - first) / (order.length - 1);
        order.forEach((index, count) => {
          const at = first + count * step;
          s.in(`.fpin[data-f="${index}"]`, { at, from: "pop", dur: 0.45 });
          if (count % 3 === 0) s.sfx("soft", at);
        });
        // The links are drawn through the second line and are all there as it ends.
        const talk = s.cue(1) + 0.15;
        const gap = (s.cueEnd(1) - 0.7 - talk) / (FIELD_LINKS.length - 1);
        s.$$(".field-links path").forEach((path, index) => {
          const at = talk + index * gap;
          s.cls(path, "draw", at);
          FIELD_LINKS[index].forEach((pin) => s.cls(`.fpin[data-f="${pin}"]`, "linked", at + 0.2));
          if (index % 2 === 0) s.sfx("pop", at + 0.2);
        });
      },
    },
    {
      id: "idea",
      dur: 0,
      tail: 0.6,
      say: ["I built this to make that idea something you can see.", "It's a concept: the people, the agents and their conversations are all invented."],
      build(s) {
        const link = curve({ x: 14, y: 120 }, { x: 326, y: 120 }, 96);
        s.root.innerHTML = `
          <h2 class="topline">A concept you can <em>click through.</em></h2>
          <div class="pairing">
            <div class="who left">${person}<div><b>Tove</b><span>Researcher</span></div></div>
            <i class="tie left"></i>
            <div class="agent left">${bot()}<b>Kvist</b><span>Tove's agent</span></div>
            <svg class="arc" viewBox="0 0 340 170"><path class="halo" d="${pathOf(link)}" pathLength="1"/><path class="line" d="${pathOf(link)}" pathLength="1"/><circle r="5"/><circle r="5"/><circle r="5"/></svg>
            <div class="agent right">${bot()}<b>Mossa</b><span>Henrik's agent</span></div>
            <i class="tie right"></i>
            <div class="who right">${person}<div><b>Henrik</b><span>Lab coordinator</span></div></div>
          </div>
          <div class="tags"><span>Invented people</span><span>Invented agents</span><span>Invented conversations</span></div>`;
        // People, their agents and the link between them all arrive inside the first line.
        const built = s.cue(0);
        const flow = built + 1.75;
        s.in(".topline", { at: 0.05, dur: 0.5 });
        s.in(".who", { at: built - 0.1, stagger: 0.12, from: "pop", dur: 0.45 }).sfx("pop", built - 0.1);
        s.cls(".tie", "on", built + 0.35);
        s.in(".agent", { at: built + 0.5, stagger: 0.12, from: "pop", dur: 0.45 }).sfx("pop", built + 0.5);
        s.cls(".arc", "on", built + 1.05).sfx("soft", built + 1.05);
        const dots = s.$$(".arc circle");
        s.tween(
          flow,
          s.dur - flow,
          (p) => {
            const time = p * (s.dur - flow);
            dots.forEach((dot, index) => {
              const [x, y] = along(link, (time / 2.6 + index / 3) % 1);
              dot.setAttribute("cx", x.toFixed(1));
              dot.setAttribute("cy", y.toFixed(1));
              dot.style.opacity = "1";
            });
          },
          "linear",
        );
        // One tag as each is named: the people, the agents, their conversations.
        const spoken = s.cueEnd(1) - s.cue(1);
        s.$$(".tags span").forEach((tag, index) => {
          const at = s.cue(1) + spoken * [0.26, 0.42, 0.57][index];
          s.in(tag, { at, from: "pop", dur: 0.45 }).sfx("tick", at);
        });
      },
    },
    {
      id: "app",
      dur: 0,
      tail: 0.8,
      music: 2,
      say: [
        "It opens on a campus in 3D. Every small light in a window is one person's agent.",
        "There are forty of them, spread across the buildings.",
        "Click one.",
        "A line of light runs to the agent it's working with, and the rest fade back.",
        "The panel shows who each agent works for, and the task they share.",
        "Here, a researcher needs lab time, and a lab coordinator has the schedule.",
        "Below that, you can read their conversation.",
        "One asks. The other checks, and prepares a draft.",
        "And then it stops. Nothing gets sent until both people have approved it.",
        "Or press Meet the agents, and a tour walks you through every collaboration.",
      ],
      build(s) {
        s.root.innerHTML = `
          <h2 class="topline"><span class="step-chip"><b>1</b>A campus in 3D</span></h2>
          <div class="cam">
            ${browser(
              "campus.daviddemos.com",
              `
              <header class="c-top"><div class="c-brand">${bot()}<b>AGENTCAMPUS</b></div><div class="c-right"><span>Framtidens samarbete börjar här</span><span class="demo-tag">Interaktiv demo ${out}</span></div></header>
              <section class="c-stage">
                <div class="c-intro">
                  <div class="eyebrow">Människor. Agenter. Nya möjligheter.</div>
                  <h1>Ett campus.<br><em>Oändliga möjligheter.</em></h1>
                  <div class="intro-actions"><button class="primary tour-btn"><span>Möt agenterna</span> ${out}</button><button class="secondary">Utforska fritt</button></div>
                  <div class="tour-state"></div>
                </div>
                <div class="cmap">
                  <svg class="c-ground" viewBox="0 0 900 480">${CAMPUS_SVG}</svg>
                  <i class="glow ga"></i><i class="glow gb"></i>
                  <svg class="c-links" viewBox="0 0 900 480"><g class="link-g"></g><circle r="3.6"/><circle r="3.6"/><circle r="3.6"/></svg>
                  ${PINS.map((pin) => `<b class="pin" data-i="${pin.i}" style="left:${pin.x.toFixed(1)}px;top:${pin.y.toFixed(1)}px;--d:${-((pin.i * 0.37) % 3.2).toFixed(2)}s"><i class="bot"><u></u><u></u></i>${NAMES[pin.i] ? `<span class="pin-name">${NAMES[pin.i]}</span>` : ""}</b>`).join("")}
                  <i class="anchor"></i>
                </div>
                <div class="map-label"><b>CAMPUS</b>EN TOLKNING I 3D</div>
                <div class="scene-controls"><label>Zoom</label><span class="slider"><i></i></span><output>100%</output><span class="square">${home}</span><span class="square">${pause}</span></div>
                <aside class="panel"><div class="p-overview">${overviewPanel}</div><div class="p-focus">${focusPanel(MAIN, false)}</div></aside>
              </section>`,
              "c-win",
            )}
          </div>`;

        const [open, forty, click, light, panel, task, talk, asks, stops, tour] = Array.from({ length: 10 }, (_, index) => s.cue(index));
        const chip = (number, text, at) => s.swap(".topline", `<span class="step-chip"><b>${number}</b>${text}</span>`, at);
        const pin = (index) => s.$(`.pin[data-i="${index}"]`);
        const pins = s.$$(".pin");
        const map = s.$(".cmap");
        const stage = s.$(".c-stage");
        const linkGroup = s.$(".link-g");
        const dots = s.$$(".c-links circle");
        const glows = [s.$(".ga"), s.$(".gb")];
        let link = null;

        // What the page does when an agent is chosen: light it and its partner, dim the rest.
        const select = (pair, at) => {
          map.classList.add("focused");
          stage.classList.add("focused");
          pins.forEach((el) => {
            el.classList.remove("active", "partner", "named");
            el.classList.add("dimmed");
          });
          pin(pair.a).classList.remove("dimmed");
          pin(pair.a).classList.add("active", "named");
          pin(pair.b).classList.remove("dimmed");
          pin(pair.b).classList.add("partner");
          link = { ...curve(PINS[pair.a], PINS[pair.b]), at };
          linkGroup.innerHTML = `<path class="halo" d="${pathOf(link)}" pathLength="1"/><path class="line" d="${pathOf(link)}" pathLength="1"/>`;
          [link.p, link.q].forEach((point, index) => {
            glows[index].style.left = `${point.x}px`;
            glows[index].style.top = `${point.y}px`;
          });
        };
        // Three points of light travel along the link once it is drawn.
        const from = click;
        s.tween(
          from,
          s.dur - from,
          (p) => {
            const time = from + p * (s.dur - from);
            const drawn = link && time - link.at > 0.75;
            dots.forEach((dot, index) => {
              dot.style.opacity = drawn ? "1" : "0";
              if (!drawn) return;
              const [x, y] = along(link, ((time - link.at) / 3.4 + index / 3) % 1);
              dot.setAttribute("cx", x.toFixed(1));
              dot.setAttribute("cy", y.toFixed(1));
            });
          },
          "linear",
        );

        // Where a line has two halves, `part` finds the moment the second one starts.
        const part = (line, share) => s.cue(line) + (s.cueEnd(line) - s.cue(line)) * share;
        // A label (and a frame, if asked for) that is up from `at` and gone again by `until`.
        const note = (target, text, at, until, options, frame) => {
          s.callout(target, text, { at, dur: until - at - 0.3, ...options });
          if (frame) s.ring(frame.on || target, { at, dur: until - at - 0.3, ...frame });
        };

        // 1. The campus: push in on the first sentence, point at one light on the second.
        s.in(".topline", { at: 0.1, dur: 0.5 });
        s.in(".win", { at: 0.1, from: "zoom", dur: 0.8 }).sfx("whoosh", 0.1);
        s.camera(".cmap", { at: open + 0.7, dur: 1.1, scale: 1.34, ax: 0.47, ay: 0.52 });
        note(pin(pinId(6, 1)), "One person's agent", part(0, 0.46), s.cueEnd(0) + 0.25, { side: "right", gap: 12 }, { pad: 3, radius: 12 });
        s.anim(pins, [{ scale: "1" }, { scale: "1.7" }, { scale: "1" }], { at: forty + 0.05, dur: 0.5, stagger: 0.04, fill: "none" });
        for (let index = 0; index < 8; index += 1) s.sfx("soft", forty + 0.05 + index * 0.2);
        note(".anchor", "40 agents, all fictional", forty + 0.3, s.cueEnd(1) + 0.25, { side: "bottom", gap: 6 });

        // 2. Choosing an agent: the click lands on "Click one", the line draws as it is described.
        chip(2, "Pick an agent", click - 0.25);
        s.cursor(pin(MAIN.a), { at: click - 0.1, dur: 0.55, then: () => select(MAIN, click + 0.45) });
        s.cls(pin(MAIN.a), "named", click + 0.3);
        s.sfx("pop", click + 0.45).sfx("soft", click + 1.2);
        s.cursorHide(light + 0.3);
        note(pin(MAIN.b), "The agent it works with", light + 0.9, part(3, 0.72), { side: "bottom", gap: 16 });

        // 3. The panel: who, then what, then the two roles.
        chip(3, "Who works for whom", panel - 0.25);
        s.camera(".p-focus .p-top", { at: s.cueEnd(3) - 0.1, dur: 0.9, scale: 1.62, ax: 0.78, ay: 0.41 });
        const lead = { side: "left", gap: 30 };
        note(".p-focus .owners", "Each agent works for one person", s.cueEnd(3) + 0.85, part(4, 0.67), lead, { pad: 10, radius: 12 });
        note(".p-focus .task", "Their shared task: booking lab time", part(4, 0.67), task + 0.5, lead, { pad: 10, radius: 12 });
        note(".p-focus .owners", "Kvist: a researcher's agent", task + 0.5, part(5, 0.56), lead, { on: ".p-focus .own-a", pad: 8, radius: 10 });
        note(".p-focus .owners", "Mossa: a lab coordinator's agent", part(5, 0.56), s.cueEnd(5), lead, { on: ".p-focus .own-b", pad: 8, radius: 10 });

        // 4. Their conversation, one message at a time.
        chip(4, "Agents talk", talk - 0.25);
        s.camera(".p-focus .p-bottom", { at: s.cueEnd(5) + 0.02, dur: 0.9, scale: 1.72, ax: 0.79, ay: 0.5 });
        const say = (index, at) => {
          s.at(at, () => {
            const view = s.$(".p-focus .conv-view");
            const list = s.$(".p-focus .msgs");
            s.$(`.p-focus .message[data-m="${index}"]`).classList.add("on");
            list.style.transform = `translateY(${-Math.max(0, list.offsetHeight - view.clientHeight)}px)`;
          });
          s.sfx(index % 2 ? "soft" : "pop", at);
        };
        const message = (index) => `.p-focus .message[data-m="${index}"]`;
        const talkNote = { side: "left", gap: 34 };
        // The first message is there to read when the conversation is mentioned.
        say(0, part(6, 0.42));
        note(message(0), "Asks for lab time next week", asks + 0.05, part(7, 0.38), talkNote);
        say(1, part(7, 0.38));
        note(message(1), "Finds two free mornings, drafts a booking", part(7, 0.38) + 0.55, s.cueEnd(7) + 0.2, talkNote);
        say(2, s.cueEnd(7) + 0.2);
        say(3, part(8, 0.26));
        chip(5, "People decide", part(8, 0.26) - 0.2);
        note(message(3), "Waits for both people to approve", part(8, 0.26) + 0.55, s.cueEnd(8), talkNote);
        s.cls(".p-focus .handoff", "lit", part(8, 0.66)).sfx("done", part(8, 0.66));
        s.ring(".p-focus .handoff span", { at: part(8, 0.66) + 0.05, dur: s.cueEnd(8) - part(8, 0.66) - 0.35, pad: 9, radius: 10 });

        // 5. The guided tour: pressed on "Meet the agents", then one stop after another.
        chip(6, "Or take the tour", tour - 0.2);
        s.camera(null, { at: s.cueEnd(8) + 0.02, dur: 0.8 });
        const stop = (index, at) => {
          s.at(at, () => {
            select(TOUR[index], at);
            s.$(".p-focus").innerHTML = focusPanel(TOUR[index], true);
            s.$(".tour-state").textContent = `Samarbete ${index + 1} av 20 · ${TOUR[index].title}`;
            s.$(".tour-btn span").textContent = "Avsluta turen";
          });
          s.anim(".p-focus", [{ opacity: 0.2, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], { at, dur: 0.4, fill: "none" });
          s.sfx("pop", at);
        };
        s.cursor(".tour-btn", { at: tour + 0.6, dur: 0.55 });
        stop(0, tour + 1.15);
        s.cursorHide(tour + 1.6);
        s.callout(".tour-state", "A tour of all 20 collaborations", { at: tour + 1.55, dur: s.dur - (tour + 1.55), side: "bottom", gap: 18 });
        stop(1, part(9, 0.53));
        stop(2, part(9, 0.8));
      },
    },
    {
      id: "recap",
      dur: 0,
      tail: 1,
      say: ["Agents do the legwork between roles.", "People make the decision."],
      build(s) {
        const link = curve({ x: 10, y: 74 }, { x: 250, y: 74 }, 62);
        s.root.innerHTML = `
          <div class="center recap">
            <div class="duo">
              <b class="tile">${bot()}</b>
              <svg class="arc small on" viewBox="0 0 260 96"><path class="halo" d="${pathOf(link)}" pathLength="1"/><path class="line" d="${pathOf(link)}" pathLength="1"/></svg>
              <b class="tile">${bot()}</b>
            </div>
            <h2 class="headline"><span class="l1">Agents prepare.</span><br><em class="l2">People decide.</em></h2>
            <div class="approvals">
              <p class="ok">${person}<b>Tove</b><i>${check}</i></p>
              <p class="ok">${person}<b>Henrik</b><i>${check}</i></p>
            </div>
          </div>`;
        s.in(".tile", { at: 0.1, stagger: 0.1, from: "pop", dur: 0.45 });
        s.in(".arc", { at: 0.25, from: "fade", dur: 0.4 });
        s.in(".l1", { at: s.cue(0) + 0.05, dur: 0.6 });
        s.in(".l2", { at: s.cue(1) - 0.1, from: "pop", dur: 0.5 }).sfx("done", s.cue(1));
        // Both people say yes while "People make the decision" is spoken.
        const spoken = s.cueEnd(1) - s.cue(1);
        s.$$(".ok").forEach((row, index) => {
          const at = s.cue(1) + spoken * [0.2, 0.45][index];
          s.in(row, { at, from: "up", dur: 0.4 });
          s.cls(row, "yes", at + 0.3).sfx("tick", at + 0.3);
        });
      },
    },
    {
      id: "end",
      dur: 0,
      tail: 2.6,
      say: ["AI Agent Campus is live as a concept, in Swedish."],
      build(s) {
        s.root.innerHTML = `
          <div class="center endcard">
            <p class="kicker">Interactive concept · live</p>
            <h2 class="headline">AI Agent Campus</h2>
            <p class="end-url"><i></i>campus.daviddemos.com</p>
            <p class="end-note">Concept · in Swedish</p>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(".headline", { at: 0.15, from: "zoom", dur: 0.7 });
        s.in(".end-url", { at: 0.7, from: "pop", dur: 0.45 }).sfx("pop", 0.7);
        s.in(".end-note", { at: 1.1, from: "fade", dur: 0.4 });
      },
    },
  ],
};
