// Dora the GEO Explorer: the explainer, paced to the voice.
// The interface is a recreation of the real dark dashboard. Every brand, question,
// answer, website and number below is invented for the film.

import { browser, splitWords, EASE_IN_OUT } from "../kit.js";

const check = `<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const cross = `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`;
const arrow = `<svg class="arr" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const chevron = `<svg class="chev" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const lens = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="12" cy="12" r="2.6" fill="#fff"/></svg>`;
const glass = `<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

const ME = "Pedalund";
const QUESTION = "Which electric cargo bike is best for two kids?";

const TOPICS = ["Family cargo bikes", "Range and winter riding", "Service and warranty", "Replacing a second car", "Cargo bike prices", "Child seats and safety", "Leasing through work", "Storage and theft"];

// Brand lens table: [name, avatar colour, visibility %, placement, sentiment, share of voice %].
const BRANDS = [
  ["Lastvik", "#9333ea", 100, "1.4", 85, 31],
  [ME, "#2563eb", 60, "2.3", 77, 19],
  ["Hjulbo", "#ea580c", 60, "2.7", 68, 19],
  ["Norrtramp", "#0d9488", 40, "3.5", 60, 13],
];
const tone = (score) => (score >= 75 ? "good" : score >= 55 ? "mid" : "bad");

const SOURCES = [
  ["cykelguiden.example", "Lastvik, Pedalund, Hjulbo", 4],
  ["lastvik.example", "Lastvik", 3],
  ["familjehjul.example", "Lastvik, Hjulbo, Norrtramp", 2],
  ["pedalund.example", "Pedalund", 2],
  ["vinterpendlaren.example", "Lastvik, Norrtramp", 1],
];

const RESPONSES = [
  [QUESTION, 3, 3],
  ["Can a cargo bike really replace a second car?", 4, 2],
  ["Which cargo bikes cope with a Nordic winter?", 2, 3],
  ["How far does an electric cargo bike go on one charge?", 3, 2],
  ["Which cargo bike brands have good service in Sweden?", 2, 2],
];

const TASKS = [
  ["Publish a winter riding guide with real range figures", "Pedalund is missing from the winter answer. Lastvik and Norrtramp are both named.", "High"],
  ["Add a service and warranty page for each city", "The service answer names two competitors and not you.", "High"],
  ["Get into independent cargo bike comparisons", "The most cited website mentions you only once.", "Med"],
  ["Show the two-child setup on the product page", "Answers describe you as light, not as a family bike.", "Med"],
  ["Add clear answers to common buyer questions", "Short, direct answers are easier for an assistant to quote.", "Low"],
];

const appHead = `<header class="do-top"><span class="do-logo">${lens}</span><b>Dora the GEO Explorer</b><em>Reports</em></header>`;
const avatar = (name, colour) => `<i class="av" style="background:${colour}">${name[0]}</i>`;

export default {
  id: "dora",
  name: "Dora the GEO Explorer",
  number: "04 / 07",
  accent: "#3b82f6",
  accent2: "#22c55e",
  bg: ["#15161a", "#060607"],
  ink: "#f4f4f5",
  dark: true,
  score: { bpm: 92, transpose: -3 },
  // Paced to the voice: every action hangs off a narration cue and there is no fill
  // scene, so the film is as long as the narration needs (about 74 s), not a fixed 90.
  scenes: [
    {
      id: "intro",
      dur: 0,
      music: 0,
      say: ["People used to search for a product. Now they just ask an AI assistant.", "So is your brand in the answer?"],
      build(s) {
        s.root.innerHTML = `
          <div class="center intro">
            <p class="kicker">AI search visibility</p>
            <h1 class="headline">People stopped searching.<br><em>They ask.</em></h1>
            <div class="asks">
              <p class="ask-pill old">${glass}<span>cargo bike test</span></p>
              <p class="ask-pill new"><i></i><span>Which cargo bike should I buy?</span></p>
            </div>
            <p class="subhead">Is your brand <em>in the answer?</em></p>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(splitWords(s.$(".headline")), { at: 0.2, stagger: 0.09, dur: 0.6 });
        // The search pill on "search for a product"; struck out and replaced on "Now they just ask".
        s.in(".ask-pill.old", { at: s.cue(0) + 0.7, from: "pop", dur: 0.45 }).sfx("pop", s.cue(0) + 0.7);
        s.cls(".ask-pill.old", "gone", s.cue(0) + 2).sfx("tick", s.cue(0) + 2);
        s.in(".ask-pill.new", { at: s.cue(0) + 2.3, from: "pop", dur: 0.45 }).sfx("pop", s.cue(0) + 2.3);
        s.in(splitWords(s.$(".subhead")), { at: s.cue(1), stagger: 0.08, dur: 0.55 });
      },
    },
    {
      id: "answer",
      dur: 0,
      say: ["The answer names three or four companies.", "If yours isn't one of them, you'd never know."],
      build(s) {
        const picks = [
          ["Lastvik", "The most stable frame, with room for two child seats."],
          ["Hjulbo", "A solid budget pick for short city trips."],
          ["Norrtramp", "Built for long range and rough weather."],
        ];
        s.root.innerHTML = `
          <h2 class="topline">One question. <em>One short list.</em></h2>
          <div class="talk">
            <p class="talk-q">${QUESTION}</p>
            <div class="talk-a">
              <small><i></i>AI assistant</small>
              ${picks.map(([name, text], index) => `<p class="pick"><b>${index + 1}</b><strong>${name}</strong><span>${text}</span></p>`).join("")}
              <p class="pick ghost"><b>?</b><strong>Your brand</strong><span>Not mentioned</span></p>
            </div>
          </div>`;
        s.in(".topline", { at: 0.05, dur: 0.5 });
        s.in(".talk-q", { at: 0.1, from: "pop", dur: 0.45 }).sfx("pop", 0.1);
        s.in(".talk-a", { at: s.cue(0) + 0.05, from: "up", dur: 0.5 });
        // The three names land across the first line; the missing one opens the second.
        const spoken = s.cueEnd(0) - s.cue(0);
        s.$$(".pick:not(.ghost)").forEach((pick, index) => {
          const at = s.cue(0) + spoken * (0.2 + index * 0.22);
          s.in(pick, { at, from: "right", dur: 0.45 }).sfx("soft", at);
        });
        s.in(".pick.ghost", { at: s.cue(1) + 0.15, from: "pop", dur: 0.45 }).sfx("tick", s.cue(1) + 0.15);
      },
    },
    {
      id: "app",
      dur: 0,
      tail: 0.7,
      music: 2,
      say: [
        "So I built Dora the GEO Explorer. It checks how a brand shows up in AI answers.",
        "You give it a website.",
        "It reads the site, then suggests topics and the questions people might ask.",
        "Up to five go into one report.",
        "Each question goes to an AI assistant that has no idea which brand I'm tracking.",
        "A second pass reads every answer and notes each brand, its position and its tone.",
        "The report ranks you against your competitors.",
        "Visibility is how often you're mentioned. Placement is how early.",
        "Sentiment is the tone, and share of voice is your slice of all the mentions.",
        "You can also see which websites the answers point to,",
        "and read every answer in full.",
        "Then it writes a short list of things to fix.",
      ],
      build(s) {
        s.root.innerHTML = `
          <h2 class="topline"><span class="step-chip"><b>1</b>Add your brand</span></h2>
          <div class="cam">
            ${browser(
              "geo.daviddemos.com",
              `
              ${appHead}
              <div class="do-main">
                <section class="pg pg-analyze">
                  <h2>New report</h2>
                  <p class="lede">Measure your brand's visibility in LLM-generated responses.</p>
                  <div class="card form">
                    <small>Step 1 / 4</small>
                    <h3>Add your brand</h3>
                    <label>Brand URL</label>
                    <div class="field f-url"><i>https://</i><span class="val"></span></div>
                    <label>Brand name</label>
                    <div class="field f-name"><span class="val"></span></div>
                    <div class="pair">
                      <div><label>Location</label><div class="field sel">Sweden${chevron}</div></div>
                      <div><label>Language</label><div class="field sel">English${chevron}</div></div>
                    </div>
                    <button class="btn analyze-btn"><span>Analyze brand</span>${arrow}</button>
                  </div>
                </section>

                <section class="pg pg-topics"><div class="pg-in">
                  <small>Step 3 / 4</small>
                  <h2>Review Topics</h2>
                  <p class="lede">We suggested 8 topics, ranked by impact. The top 3 are pre-selected. Swap any you don't want.</p>
                  <div class="row-head"><span>Select topics</span><b><em>3</em> / 3 max</b></div>
                  <div class="topics">${TOPICS.map((topic, index) => `<p class="topic ${index < 3 ? "on" : ""}"><i>${index < 3 ? check : ""}</i>${topic}</p>`).join("")}</div>
                  <div class="btns"><button class="btn line">Back</button><button class="btn gen-btn"><span>Generate prompts</span>${arrow}</button></div>
                </div></section>

                <section class="pg pg-prompts"><div class="pg-in">
                  <small>Step 4 / 4</small>
                  <h2>Review Prompts</h2>
                  <p class="lede">Up to 5 prompts per report, spread across your topics. Each one is answered and scored blind, so a run takes a few minutes.</p>
                  <div class="row-head"><span>Select prompts</span><b class="pr-count">5<u>/5</u></b></div>
                  <div class="pr-topic open">
                    <div class="pr-head"><b>${TOPICS[0]}</b><em>2</em>${chevron}</div>
                    <div class="pr-list">
                      <small>Prompts</small>
                      <p class="pr"><i>${check}</i>${RESPONSES[0][0]}</p>
                      <p class="pr"><i>${check}</i>${RESPONSES[1][0]}</p>
                    </div>
                  </div>
                  <div class="pr-topic"><div class="pr-head"><b>${TOPICS[1]}</b><em>2</em>${chevron}</div></div>
                  <div class="pr-topic"><div class="pr-head"><b>${TOPICS[2]}</b><em>1</em>${chevron}</div></div>
                  <div class="btns"><button class="btn line">Back</button><button class="btn start-btn"><span>Start tracking</span>${arrow}</button></div>
                </div></section>

                <section class="pg pg-run"><div class="pg-in">
                  <div class="rule"><i></i><span>Previous runs</span><i></i></div>
                  <div class="card run">
                    <div class="run-top">
                      ${avatar(ME, "#2563eb")}
                      <div><b>${ME}</b><span>Dec 11, 2026, 14:02</span></div>
                      <em class="run-stage"><i></i><span>Queued</span></em>
                      <u>Cancel</u>
                    </div>
                    <div class="bar"><i></i></div>
                    <div class="run-foot"><span>Usually a few minutes</span><span class="pct">3%</span></div>
                  </div>
                </div></section>

                <section class="pg pg-dash"><div class="pg-in">
                  <h2>Here's who's showing up across AI search</h2>
                  <p class="lede">Blind analysis. 5 prompts, 5 AI responses.</p>
                  <div class="tabs"><span class="tab tab-overview">Overview</span><span class="tab tab-sources">Sources</span><span class="tab tab-responses">Responses</span></div>

                  <div class="pane pane-overview">
                    <div class="lens"><span>4 of your tracked brands found</span><p>Blind data<i></i><b>Brand lens</b></p></div>
                    <div class="btable">
                      <div class="brow head"><span>#</span><span>Brand</span><span>Visibility</span><span>Placement</span><span>Sentiment</span><span>SoV</span></div>
                      ${BRANDS.map(
                        ([name, colour, vis, place, sentiment, sov], index) => `
                        <div class="brow ${name === ME ? "you" : ""}">
                          <span>${index + 1}</span>
                          <span class="c-brand">${avatar(name, colour)}<b>${name}</b>${name === ME ? "<em>you</em>" : ""}</span>
                          <span class="c-vis">${vis}%</span>
                          <span class="c-pla">${place}</span>
                          <span class="c-sen"><i class="${tone(sentiment)}"></i>${sentiment}</span>
                          <span class="c-sov">${sov}%</span>
                        </div>`,
                      ).join("")}
                    </div>
                    <div class="stats">
                      <div><small>Visibility</small><b class="n-vis">0%</b><span>of prompts mention you</span></div>
                      <div><small>Share of Voice</small><b class="n-sov">0%</b><span>of all brand mentions</span></div>
                      <div><small>Sentiment</small><b class="n-sen">0</b><span>out of 100</span></div>
                      <div><small>Avg Position</small><b class="n-pla">0.0</b><span>in AI responses</span></div>
                    </div>
                  </div>

                  <div class="pane pane-sources">
                    <p class="note">All websites the assistant cited across your 5 prompts. Click to see which queries referenced each.</p>
                    ${SOURCES.map(([domain, brands, count]) => `<div class="src"><i>${domain[0].toUpperCase()}</i><div><b>${domain}</b><span>Associated with: ${brands}</span></div><strong data-n="${count}">0</strong><em>citations</em>${chevron}</div>`).join("")}
                  </div>

                  <div class="pane pane-responses">
                    <p class="note">Full responses. Expand to see the response, brand mentions, and sources.</p>
                    ${RESPONSES.map(
                      ([query, brands, sources], index) => `
                      <div class="resp">
                        <div class="resp-head"><b>${query}</b><em>${brands} brands</em><em>${sources} sources</em>${chevron}</div>
                        ${
                          index === 0
                            ? `<div class="resp-body">
                                <small>Response</small>
                                <p>For two kids, Lastvik is the safest choice: a stable frame with room for two child seats. Pedalund is lighter and easier to park, which suits city families. Hjulbo costs less, but the range is shorter.</p>
                                <small>Brands mentioned</small>
                                <p class="chips"><span class="pos">#1 Lastvik</span><span class="pos">#2 Pedalund</span><span>#3 Hjulbo</span></p>
                                <small>Sources cited</small>
                                <p class="chips"><span>cykelguiden.example</span><span>lastvik.example</span><span>pedalund.example</span></p>
                              </div>`
                            : ""
                        }
                      </div>`,
                    ).join("")}
                  </div>

                  <div class="insights">
                    <small class="over">Insights</small>
                    <div class="card tasks">
                      <div class="tasks-top"><div><h3>Task suggestions</h3><p>Data-driven gaps + GEO best practices for ${ME}.</p></div><em>5 tasks</em></div>
                      ${TASKS.map(([task, reason, priority]) => `<div class="task"><i></i><div><b>${task}</b><span>${reason}</span></div><em class="${priority.toLowerCase()}">${priority}</em></div>`).join("")}
                    </div>
                  </div>
                </div></section>
              </div>`,
              "do-win",
            )}
          </div>
          <div class="lab">
            <div class="lab-col lab-ask">
              <small><b>1</b>What the assistant gets</small>
              <p class="lab-q"><span></span></p>
              <p class="lab-flags"><span class="yes">${check}Question</span><span class="yes">${check}Language</span><span class="no">${cross}Brand name</span></p>
              <p class="lab-a">For two kids, <b>Lastvik</b> is the safest choice. <b>Pedalund</b> is lighter and easier to park. <b>Hjulbo</b> costs less, but the range is shorter.</p>
            </div>
            <div class="lab-col lab-score">
              <small><b>2</b>What the second pass notes</small>
              <p class="lab-row"><i>#1</i><b>Lastvik</b><em class="pos">positive</em></p>
              <p class="lab-row"><i>#2</i><b>Pedalund</b><em class="pos">positive</em></p>
              <p class="lab-row"><i>#3</i><b>Hjulbo</b><em>neutral</em></p>
              <p class="lab-foot">It is not told which brand is tracked either.</p>
            </div>
          </div>`;

        const [, give, reads, five, blind, judge, ranks, vis, sent, sites, full, fix] = Array.from({ length: 12 }, (_, index) => s.cue(index));
        const win = s.$(".win");
        win.dataset.page = "analyze";
        win.dataset.tab = "overview";
        const page = (name, at) => s.at(at, () => (win.dataset.page = name));
        const chip = (number, text, at) => s.swap(".topline", `<span class="step-chip"><b>${number}</b>${text}</span>`, at);

        // 1. Add the brand: the address is typed and sent while "You give it a website" is said.
        s.in(".topline", { at: 0.1, dur: 0.5 });
        s.in(".win", { at: 0.1, from: "zoom", dur: 0.8 }).sfx("whoosh", 0.1);
        const closer = (at, dur) => s.camera(".do-main", { at, dur, scale: 1.3, ax: 0.5, ay: 0.49 });
        closer(s.cue(0) + 2.4, 0.9);
        s.cursor(".f-url", { at: give - 0.65, dur: 0.5, ax: 0.4, press: false });
        s.cls(".f-url", "focus", give - 0.15, give + 0.75);
        s.type(".f-url .val", "pedalund.example", { at: give - 0.1, cps: 22 });
        s.type(".f-name .val", "pedalund", { at: give - 0.1, cps: 22, sound: false });
        s.cursor(".analyze-btn", { at: give + 0.7, dur: 0.4, then: (el) => ((el.querySelector("span").textContent = "Analyzing brand..."), el.classList.add("busy")) });
        s.cursorHide(reads + 0.4);

        // 2. Topics on "then suggests topics", the questions on "and the questions".
        chip(2, "Topics and questions", reads + 0.8);
        page("topics", reads + 1);
        s.in(".topic", { at: reads + 1.1, stagger: 0.05, dur: 0.4 });
        s.anim(".pg-topics .pg-in", [{ translate: "0 0" }, { translate: "0 -150px" }], { at: reads + 1.9, dur: 0.45, ease: EASE_IN_OUT });
        s.cursor(".gen-btn", { at: reads + 2.38, dur: 0.4 });
        page("prompts", reads + 2.85);
        s.cursorHide(reads + 2.95);
        s.in(".pr-topic", { at: reads + 2.95, stagger: 0.08, dur: 0.4 });
        s.in(".pr", { at: reads + 3.1, stagger: 0.1, dur: 0.4, from: "right" });
        s.ring(".pr-count", { at: five + 0.05, dur: 1.45, pad: 9, radius: 12 });
        s.callout(".pr-count", "Up to 5 prompts per report", { at: five + 0.05, dur: 1.45, side: "left", gap: 30 });
        s.cursor(".start-btn", { at: five + 1.55, dur: 0.45, then: (el) => (el.querySelector("span").textContent = "Starting...") });
        s.cursorHide(five + 2.2);

        // 3. Asked blind.
        chip(3, "Asked blind", blind - 0.3);
        s.camera(null, { at: blind - 0.55, dur: 0.6 });
        page("run", blind - 0.3);
        const progress = (from, to, at, dur) =>
          s.tween(
            at,
            dur,
            (p) => {
              const value = from + (to - from) * p;
              s.$(".bar i").style.width = `${value}%`;
              s.$(".pct").textContent = `${Math.round(value)}%`;
            },
            "linear",
          );
        s.text(".run-stage span", "Asking the AI", blind + 0.1);
        s.in(".lab", { at: blind, from: "up", dur: 0.5 }).sfx("whoosh", blind);
        s.type(".lab-q span", QUESTION, { at: blind + 0.35, cps: 42 });
        s.in(".lab-flags span", { at: blind + 1.9, stagger: 0.45, from: "pop", dur: 0.4 });
        s.sfx("tick", blind + 2.8);
        s.in(".lab-a", { at: blind + 3.5, from: "fade", dur: 0.5 });
        progress(3, 42, blind + 0.3, s.cueEnd(4) - blind - 0.3);

        // 4. Scored by a second pass: one row per brand, spread across the line.
        chip(4, "Then scored", judge - 0.2);
        s.text(".run-stage span", "Scoring answers", judge);
        s.in(".lab-score > small", { at: judge, from: "fade", dur: 0.4 });
        s.$$(".lab-row").forEach((row, index) => {
          const at = judge + 1.6 + index * 0.9;
          s.cls(s.$$(".lab-a b")[index], "hit", at);
          s.in(row, { at, from: "right", dur: 0.45 }).sfx("pop", at);
        });
        s.in(".lab-foot", { at: judge + 4.2, from: "fade", dur: 0.4 });
        progress(42, 83, judge + 0.1, 4.1);
        s.text(".run-stage span", "Writing insights", judge + 4.3);
        progress(83, 100, judge + 4.3, 0.7);

        // 5. The report.
        chip(5, "Read the report", ranks - 0.25);
        s.out(".lab", { at: ranks - 0.35, to: "down", dur: 0.3 });
        page("dash", ranks - 0.15);
        s.sfx("done", ranks - 0.1);
        s.in(".brow", { at: ranks + 0.05, stagger: 0.08, dur: 0.45 });
        s.in(".stats > div", { at: ranks + 0.4, stagger: 0.07, dur: 0.45 });
        s.count(".n-vis", 0, 60, { at: ranks + 0.5, dur: 0.8, format: (v) => `${Math.round(v)}%` });
        s.count(".n-sov", 0, 19, { at: ranks + 0.57, dur: 0.8, format: (v) => `${Math.round(v)}%` });
        s.count(".n-sen", 0, 77, { at: ranks + 0.64, dur: 0.8 });
        s.count(".n-pla", 0, 2.3, { at: ranks + 0.71, dur: 0.8, format: (v) => v.toFixed(1) });
        s.camera(".btable", { at: ranks + 1.6, dur: 0.8, scale: 1.3, ax: 0.5, ay: 0.545 });
        // Each label is up for as long as its measure is being described.
        const point = (cell, text, at, until) => {
          s.ring(`.you ${cell}`, { at, dur: until - at, pad: 4, radius: 12 });
          s.callout(`.you ${cell}`, text, { at, dur: until - at, side: "bottom", gap: 22 });
        };
        point(".c-vis", "Named in 3 of 5 answers", vis + 0.05, vis + 2.55);
        point(".c-pla", "Average position when named", vis + 2.9, s.cueEnd(7) - 0.15);
        point(".c-sen", "Tone, scored 0 to 100", sent + 0.05, sent + 1.7);
        point(".c-sov", "Your share of all brand mentions", sent + 2.05, s.cueEnd(8) - 0.15);

        // 6. Sources and full answers.
        chip(6, "Sources and answers", sites - 0.2);
        closer(sites - 0.1, 0.6);
        s.cursor(".tab-sources", { at: sites + 0.52, dur: 0.4, then: () => (win.dataset.tab = "sources") });
        s.in(".src", { at: sites + 0.97, stagger: 0.07, dur: 0.4 });
        s.$$(".src strong").forEach((el, index) => s.count(el, 0, Number(el.dataset.n), { at: sites + 1.05 + index * 0.07, dur: 0.6 }));
        s.cursor(".tab-responses", { at: full - 0.85, dur: 0.4, then: () => (win.dataset.tab = "responses") });
        s.in(".resp", { at: full - 0.4, stagger: 0.05, dur: 0.4 });
        s.cursor(".resp .resp-head", { at: full + 0.1, dur: 0.4, ax: 0.3, press: false, then: (el) => el.parentNode.classList.add("open") });
        s.sfx("pop", full + 0.5);
        s.in(".resp-body > *", { at: full + 0.55, stagger: 0.06, dur: 0.4, from: "fade" });

        // 7. What to fix.
        chip(7, "What to fix", fix - 0.2);
        s.cursorHide(fix - 0.3);
        s.at(fix, () => {
          const y = s.$(".insights").offsetTop - 26;
          s.anim(".pg-dash .pg-in", [{ translate: "0 0" }, { translate: `0 ${-y}px` }], { at: fix, dur: 0.7, ease: EASE_IN_OUT });
        });
        s.sfx("whoosh", fix);
        s.in(".task", { at: fix + 0.45, stagger: 0.18, dur: 0.5, from: "right" });
        [0, 1, 2].forEach((index) => s.sfx("soft", fix + 0.45 + index * 0.18));
      },
    },
    {
      id: "recap",
      dur: 0,
      // The last clip ends on half a second of quiet, so the scene needs little more.
      tail: 0.2,
      say: ["Ask, score, compare.", "That's how AI sees your brand."],
      build(s) {
        s.root.innerHTML = `
          <div class="center recap">
            <p class="trio"><span><b>1</b>Ask</span><span><b>2</b>Score</span><span><b>3</b>Compare</span></p>
            <h2 class="headline md">How AI sees <em>your brand.</em></h2>
          </div>`;
        // One chip per spoken word.
        const spoken = s.cueEnd(0) - s.cue(0);
        s.$$(".trio span").forEach((word, index) => {
          const at = s.cue(0) + spoken * [0, 0.31, 0.71][index] - 0.05;
          s.in(word, { at, from: "pop", dur: 0.45 }).sfx("tick", at);
        });
        s.in(splitWords(s.$(".headline")), { at: s.cue(1) - 0.1, stagger: 0.08, dur: 0.55 });
        s.sfx("done", s.cue(1));
      },
    },
    {
      id: "end",
      dur: 0,
      tail: 2.6,
      say: ["Dora is live, with an open demo to explore."],
      build(s) {
        s.root.innerHTML = `
          <div class="center endcard">
            <p class="kicker">AI search visibility · live</p>
            <h2 class="headline">Dora the GEO Explorer</h2>
            <p class="end-url"><i></i>geo.daviddemos.com</p>
            <p class="end-note">Live · open demo</p>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(".headline", { at: 0.15, from: "zoom", dur: 0.7 });
        s.in(".end-url", { at: 0.7, from: "pop", dur: 0.45 }).sfx("pop", 0.7);
        s.in(".end-note", { at: 1.1, from: "fade", dur: 0.4 });
      },
    },
  ],
};
