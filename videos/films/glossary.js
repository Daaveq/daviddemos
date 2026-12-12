// AI Glossary: the explainer, paced to the voice.
// The interface is a recreation of the real glossary page and its handout studio.
// Term names are general AI vocabulary; every definition shown here was written
// for this film, and the pronunciations are plain-letter respellings.

import { browser, splitWords } from "../kit.js";

const icon = (paths, size = 18, width = 1.6) =>
  `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const IC = {
  search: `<circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4.2-4.2"/>`,
  printer: `<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7" rx="1"/>`,
  upRight: `<path d="M7 7h10v10"/><path d="M7 17 17 7"/>`,
  down: `<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>`,
  left: `<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>`,
  right: `<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>`,
  plus: `<path d="M5 12h14"/><path d="M12 5v14"/>`,
  minus: `<path d="M5 12h14"/>`,
  x: `<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`,
  check: `<path d="M20 6 9 17l-5-5"/>`,
  download: `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>`,
  chevron: `<path d="m6 9 6 6 6-6"/>`,
  sparkles: `<path d="M12 3l1.9 5.6 5.6 1.9-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9z"/>`,
  shapes: `<rect x="3" y="14" width="7" height="7" rx="1"/><circle cx="17.5" cy="17.5" r="3.5"/><path d="M8.3 10h7.4L12 3.5z"/>`,
  chat: `<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>`,
  pen: `<path d="m12 19 7-7 3 3-7 7z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18z"/>`,
  braces: `<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>`,
  workflow: `<rect x="3" y="3" width="8" height="8" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect x="13" y="13" width="8" height="8" rx="2"/>`,
  fileSearch: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h4"/><path d="M14 2v6h6"/><circle cx="16" cy="16" r="3"/><path d="m21 21-2.6-2.6"/>`,
  network: `<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>`,
  cpu: `<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>`,
  scan: `<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="2.6"/>`,
};

// English and Swedish copies of one label; the window class decides which shows.
const t = (en, sv) => `<span class="en">${en}</span><span class="sv">${sv}</span>`;

const AREAS = [
  ["pen", "Content Generation", "Innehållsgenerering"],
  ["braces", "AI Coding & App Building", "AI-programmering & apputveckling"],
  ["workflow", "AI Agents & Automation", "AI-agenter & automatisering"],
  ["fileSearch", "AI Research & Knowledge", "AI-research & kunskap"],
  ["network", "AI Data Analysis & Prediction", "AI-dataanalys & förutsägelser"],
  ["chat", "Conversational AI & Assistants", "Konversations-AI & assistenter"],
  ["cpu", "AI Model Development", "Utveckling av AI-modeller"],
  ["scan", "Physical AI & Robotics", "Fysisk AI & robotik"],
];

const bars = `<span class="bars"><i></i><i></i><i></i></span>`;
const card = ({ id, area, mark, en, sv, say, defEn, defSv }) => `
  <article class="term-card" data-card="${id}">
    <div class="card-top"><p>${area}</p>${icon(IC[mark], 19, 1.3)}</div>
    <h3>${t(en, sv)}</h3>
    <p class="say"><small>EN</small> /${say}/</p>
    <p class="tr"><small>${t("SV", "EN")}</small><span>${t(sv, en)}</span></p>
    <p class="def">${t(defEn, defSv)}</p>
    <div class="card-bottom"><span>${bars}${t("Start here", "Börja här")}<em>${icon(IC.sparkles, 12, 1.6)}${t("Essential", "Grundbegrepp")}</em></span>${icon(IC.upRight, 20, 1.2)}</div>
  </article>`;

const MODELS = t("Develop AI models", "Utveckla AI-modeller");
const ASSIST = t("Work with assistants", "Arbeta med assistenter");
const FIRST = [
  { id: "ai", area: MODELS, mark: "cpu", en: "AI (Artificial intelligence)", sv: "AI (Artificial intelligence)", say: "ay-EYE", defEn: "Software that handles tasks we used to need people for, like reading, writing and spotting patterns.", defSv: "" },
  { id: "ml", area: MODELS, mark: "cpu", en: "ML (Machine learning)", sv: "ML (Machine learning)", say: "em-EL", defEn: "Teaching software with examples instead of rules, so it finds the patterns on its own.", defSv: "" },
  { id: "nn", area: MODELS, mark: "cpu", en: "Neural network", sv: "Neuralt nätverk", say: "NOOR-ul NET-wurk", defEn: "Layers of simple connected units that learn together. The engine inside most modern AI.", defSv: "" },
];
FIRST[0].sv = "Artificiell intelligens";
FIRST[1].sv = "Maskininlärning";
const FOUND = [
  { id: "tokens", area: ASSIST, mark: "shapes", en: "Tokens", sv: "Token", say: "TOH-kenz", defEn: "The small pieces of text a model reads and writes. A word is often one or a few tokens.", defSv: "De små textbitar som en modell läser och skriver. Ett ord är ofta en eller några token." },
  { id: "window", area: ASSIST, mark: "chat", en: "Context window", sv: "Kontextfönster", say: "KON-tekst WIN-doh", defEn: "How many tokens a model can keep in view at once: your prompt, your files and its own answer.", defSv: "Hur många token en modell kan ha framför sig samtidigt: din prompt, dina filer och dess eget svar." },
  { id: "prompt", area: ASSIST, mark: "chat", en: "Prompt", sv: "Prompt", say: "prompt", defEn: "The instruction you give a model. It is split into tokens before the model reads it.", defSv: "Instruktionen du ger en modell. Den delas upp i token innan modellen läser den." },
];
// The first row keeps its English heading in this film: it is never shown in Swedish.
const firstCard = (item) => card({ ...item, sv: item.sv }).replace(`<h3>${t(item.en, item.sv)}</h3>`, `<h3>${item.en}</h3>`);

// Words offered in the handout picker, in A to Z order.
const WORDS = [
  { id: "agent", en: "AI agent", sv: "AI-agent", defEn: "A model that works towards a goal step by step and uses tools along the way.", defSv: "En modell som arbetar mot ett mål steg för steg och använder verktyg på vägen." },
  { id: "window", en: "Context window", sv: "Kontextfönster", defEn: "How much text a model can keep in view at once.", defSv: "Hur mycket text en modell kan ha framför sig samtidigt." },
  { id: "embed", en: "Embeddings", sv: "Inbäddningar" },
  { id: "halluc", en: "Hallucination", sv: "AI-hallucination", defEn: "A confident answer that is simply not true.", defSv: "Ett självsäkert svar som helt enkelt inte stämmer." },
  { id: "prompt", en: "Prompt", sv: "Prompt", defEn: "The instruction you give a model.", defSv: "Instruktionen du ger en modell." },
  { id: "tokens", en: "Tokens", sv: "Token", defEn: "The small pieces of text a model reads and writes.", defSv: "De små textbitar som en modell läser och skriver." },
  { id: "training", en: "Training", sv: "Modellträning" },
  { id: "vibe", en: "Vibe coding", sv: "Vibekodning" },
];
const PICKS = ["agent", "window", "halluc", "prompt", "tokens"];
const picked = WORDS.filter((word) => PICKS.includes(word.id));
const TOTAL_WORDS = 80; // concepts on the live site when this film was made

const paper = (cls) => `
  <div class="paper ${cls}">
    <div class="p-head"><b>Unlocking AI</b></div>
    <div class="p-sheet">
      ${picked.map((word) => `<div class="p-term" data-term="${word.id}"><b>${word.en}</b><em>${word.sv}</em><p><span class="d-en">${word.defEn}</span><span class="d-sv">${word.defSv}</span></p></div>`).join("")}
    </div>
    <div class="p-foot"></div>
    <i class="p-focus"></i>
  </div>`;

const toggle = (cls, label) => `<label class="check ${cls}"><i class="switch"><u></u></i><span>${label}</span></label>`;

const studio = `
  <div class="veil"></div>
  <div class="studio">
    <div class="st-top">
      <div><h3 class="st-title">Your A4 handout</h3><p class="st-desc">Up to 18 words per page, shaped around your workshop.</p></div>
      <span class="st-close">${icon(IC.x, 20, 1.4)}</span>
    </div>
    <div class="st-saved">${icon(IC.chevron, 18, 1.8)}<b>Saved templates</b></div>
    <div class="st-body">
      <aside class="st-controls">
        <div class="st-fields settings">
          <label class="st-label">Handout title<span class="st-input">Unlocking AI</span></label>
          <label class="st-label">Program name (optional)<span class="st-input ph">For example: Leadership programme</span></label>
          <span class="btn solid choose-btn">${icon(IC.plus, 18, 1.8)}Choose words</span>
          ${toggle("mix-toggle", "English headings · Swedish explanations")}
          ${toggle("", "Group by theme")}
          <p class="st-note">One alphabetical list · no theme headings</p>
          <label class="check"><i class="box"></i><span>Include real-world examples</span></label>
          <div class="st-selection">
            <p><span class="n-picked">0</span> selected words</p>
            ${picked.map((word) => `<span class="sel-row" data-sel="${word.id}">${word.en}${icon(IC.x, 14, 1.6)}</span>`).join("")}
          </div>
        </div>
        <div class="st-fields picker">
          <span class="btn line done-btn">${icon(IC.left, 16, 1.8)}<span>Done choosing (<span class="n-picked">0</span>)</span></span>
          <section class="pk-selected">
            <h4>Selected words (<span class="n-picked">0</span>)</h4>
            <div class="pk-chips">${picked.map((word) => `<span class="pk-chip" data-chip="${word.id}">${word.en}${icon(IC.x, 14, 1.6)}</span>`).join("")}</div>
            <p class="st-note pk-empty">No words selected yet. Choose words below.</p>
          </section>
          <section class="pk-available">
            <h4>Unselected words</h4>
            <div class="pk-search">${icon(IC.search, 18, 1.6)}<span>Search words…</span></div>
            <div class="pk-select"><span>All AI areas</span>${icon(IC.chevron, 16, 1.8)}</div>
            <p class="st-note"><span class="n-left">${TOTAL_WORDS}</span> words available · <span class="n-picked">0</span> selected</p>
            <div class="pk-words">${WORDS.map((word) => `<label class="pk-word" data-word="${word.id}"><i class="box"></i><span><strong>${word.en}</strong><small>${word.sv}</small></span></label>`).join("")}</div>
          </section>
        </div>
        <div class="st-export">
          <span class="btn solid pdf-btn off">${icon(IC.download, 18, 1.8)}Open / save PDF${icon(IC.upRight, 15, 1.8)}</span>
          <p>A4 · 1 page · Ready to print</p>
        </div>
      </aside>
      <section class="st-preview">
        <div class="pv-bar"><span>Page preview</span><div class="pv-zoom"><i>${icon(IC.minus, 16, 1.8)}</i><output>43%</output><i>${icon(IC.plus, 16, 1.8)}</i><b>Fit page</b></div></div>
        <div class="pv-pages">
          <p class="pv-cap">${icon(IC.check, 14, 2)}Maximum 18 words per A4 page</p>
          <p class="pv-cap"><span>Page 1 / 1 · <span class="n-picked">0</span> words</span></p>
          ${paper("st-paper")}
        </div>
      </section>
    </div>
  </div>
  <div class="pdf-view">
    <div class="pdf-bar"><span>PDF</span><b>1 / 1</b><span class="pdf-tools">A4${icon(IC.download, 18, 1.6)}${icon(IC.printer, 18, 1.6)}</span></div>
    <div class="pdf-stage">${paper("pdf-paper")}</div>
  </div>`;

const page = `
  <header class="mast">
    <b class="wordmark">ai<br>explained<i>.</i></b>
    <nav>
      <div class="lang"><span class="l-en">EN</span><i class="switch lang-switch"><u></u></i><span class="l-sv">SV</span></div>
      <span class="mast-link">${t("Explore the glossary", "Utforska ordlistan")}${icon(IC.down, 16, 1.6)}</span>
    </nav>
  </header>
  <div class="scroll"><div class="page">
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow"><i></i>${t("A SHARED LANGUAGE FOR AI", "ETT GEMENSAMT SPRÅK FÖR AI")}</p>
        <h1>${t("Understanding starts<br>with a word", "Förståelse börjar<br>med ett ord")}<i>.</i></h1>
        <p>${t("Explore the concepts shaping AI. Clear explanations, in your language.", "Utforska begreppen som formar AI. Tydliga förklaringar på ditt språk.")}</p>
      </div>
      <div class="hero-index">
        <p class="index-top">${t("A FEW WORDS TO START WITH", "NÅGRA ORD ATT BÖRJA MED")}</p>
        <div class="index-words"><span>Agentic${icon(IC.upRight, 18, 1.5)}</span><span>RAG${icon(IC.upRight, 18, 1.5)}</span><span>Tokens${icon(IC.upRight, 18, 1.5)}</span></div>
        <p class="index-hint">${t("A new idea is only a word away.", "En ny idé är bara ett ord bort.")}</p>
        <div class="index-bottom"><span><b>${TOTAL_WORDS}</b> ${t("concepts", "begrepp")}</span><span>8 ${t("perspectives", "perspektiv")}</span><span>EN + SV</span></div>
      </div>
    </section>
    <section class="lib">
      <div class="workbench">
        ${toggle("", t("English headings · Swedish explanations", "Engelska rubriker · svenska förklaringar"))}
        <span class="wb-hint">${t("Create a handout for your workshop or lecture.", "Skapa ett underlag för din workshop eller föreläsning.")}</span>
        <span class="btn line a4-btn">${icon(IC.printer, 17, 1.6)}<span>${t("A4 handout", "A4-underlag")} (<span class="n-picked">0</span>)</span></span>
      </div>
      <div class="search-row">
        <div class="searchbox">${icon(IC.search, 22, 1.5)}<span class="q-ph">${t("Search a concept in English or Swedish", "Sök ett begrepp på svenska eller engelska")}</span><span class="q-in"></span><em>${t("English · Svenska", "Svenska · English")}</em></div>
        <div class="level">${t("Every learning level", "Alla kunskapsnivåer")}${icon(IC.chevron, 16, 1.6)}</div>
      </div>
      <div class="browse">
        <aside class="cats">
          <p class="eyebrow">${t("FIND YOUR CORNER OF AI", "HITTA DITT AI-OMRÅDE")}</p>
          <div class="cat-list">
            <span class="cat cat-all">${icon(IC.shapes, 16, 1.3)}<span>${t("All concepts", "Alla begrepp")}</span></span>
            <span class="cat cat-ess">${icon(IC.sparkles, 16, 1.3)}<span>${t("AI Essentials", "Grunderna i AI")}</span></span>
            <i class="cat-rule"></i>
            ${AREAS.map(([mark, en, sv]) => `<span class="cat">${icon(IC[mark], 16, 1.3)}<span>${t(en, sv)}</span></span>`).join("")}
          </div>
        </aside>
        <div class="results">
          <div class="results-head">
            <div><p class="eyebrow res-eyebrow">${t("THE WHOLE COLLECTION", "HELA SAMLINGEN")}</p><h2><span class="res-name">${t("Explore the concepts", "Utforska begreppen")}</span><small class="res-count">${TOTAL_WORDS}</small></h2></div>
            <span class="sort">${t("Learning path", "Lärandeordning")}${icon(IC.chevron, 16, 1.6)}</span>
          </div>
          <div class="filters"><span>${t("Results for “token”", "Resultat för “token”")}</span><u>${t("Clear all filters", "Rensa alla filter")}${icon(IC.x, 14, 1.6)}</u></div>
          <div class="grid grid-first">${FIRST.map(firstCard).join("")}</div>
          <div class="grid grid-found">${FOUND.map(card).join("")}</div>
        </div>
      </div>
    </section>
  </div></div>
  ${studio}`;

export default {
  id: "glossary",
  name: "AI Glossary",
  number: "05 / 07",
  accent: "#d68a56",
  accent2: "#8f7be6",
  bg: ["#1d1814", "#050505"],
  ink: "#f6efe9",
  dark: true,
  score: { bpm: 92, transpose: -3 },
  // Paced to the voice: every action hangs off a narration cue and there is no fill
  // scene, so the film is as long as the narration needs (about 74 s), not a fixed 90.
  scenes: [
    {
      id: "intro",
      dur: 0,
      music: 0,
      say: ["Every AI workshop hits the same wall. The words.", "Token. Agent. Context window. Half the room nods, and half is lost."],
      build(s) {
        const words = ["Token", "Agent", "Context window", "RAG", "Hallucination", "Embeddings", "Inference", "Fine-tuning", "Guardrails"];
        s.root.innerHTML = `
          <div class="center gl-intro">
            <p class="kicker">Workshop tool</p>
            <h1 class="headline md">Every AI workshop hits<br><em>the same wall.</em></h1>
            <div class="wall">${words.map((word) => `<span class="brick"><b>${word}</b><i>?</i></span>`).join("")}</div>
          </div>`;
        const bricks = s.$$(".brick");
        const length = s.cueEnd(1) - s.cue(1);
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(splitWords(s.$(".headline")), { at: 0.2, stagger: 0.09, dur: 0.6 });
        // "The words." closes the first line: the wall of jargon arrives with it.
        const wall = Math.max(2, s.cueEnd(0) - 1.1);
        s.in(bricks, { at: wall, from: "pop", stagger: 0.07, dur: 0.45 });
        bricks.forEach((_, index) => index % 2 === 0 && s.sfx("soft", wall + index * 0.07));
        // Token. Agent. Context window.
        [0, 0.16, 0.32].forEach((part, index) => {
          const at = s.cue(1) + part * length;
          s.cls(bricks[index], "hot", at).sfx("pop", at);
        });
        // "...and half is lost."
        const lost = s.cue(1) + 0.78 * length;
        [1, 3, 5, 6, 8].forEach((index, order) => s.cls(bricks[index], "lost", lost + order * 0.1));
        s.sfx("tick", lost);
      },
    },
    {
      id: "language",
      dur: 0,
      tail: 0.5,
      say: ["And in a Swedish room, English alone doesn't always land."],
      build(s) {
        const pairs = [
          ["Machine learning", "Maskininlärning"],
          ["Context window", "Kontextfönster"],
          ["Fine-tuning", "Finjustering"],
        ];
        s.root.innerHTML = `
          <h2 class="topline">And then there is <em>the language.</em></h2>
          <div class="pairs">${pairs.map(([en, sv]) => `<p class="pair"><span class="p-en"><small>EN</small>${en}</span><i>${icon(IC.right, 44, 1.6)}</i><span class="p-sv"><small>SV</small>${sv}</span></p>`).join("")}</div>`;
        s.in(".topline", { at: 0.05, dur: 0.5 });
        // The three pairs arrive across the first half of the line and are all up before it ends.
        const start = s.cue(0) + 0.1;
        const gap = ((s.cueEnd(0) - s.cue(0)) * 0.38) / (pairs.length - 1);
        s.$$(".pair").forEach((pair, index) => {
          const at = start + index * gap;
          s.in(pair.querySelector(".p-en"), { at, from: "right", dur: 0.45 });
          s.in(pair.querySelector("i"), { at: at + 0.2, from: "fade", dur: 0.3 });
          s.in(pair.querySelector(".p-sv"), { at: at + 0.35, from: "right", dur: 0.45 }).sfx("soft", at + 0.35);
        });
      },
    },
    {
      id: "app",
      dur: 0,
      // The last clip already ends on half a second of quiet, so the scene adds little more.
      tail: 0.3,
      music: 2,
      say: [
        "So I built the AI Glossary. More than seventy AI terms, each explained in plain language.",
        "Browse by area, or start with the essentials.",
        "Or just search, in English or Swedish.",
        "Every card gives you the word, how to pronounce it, the translation, and a short definition.",
        "One switch turns the whole glossary Swedish.",
        "Then comes the workshop part: the A4 handout.",
        "Open it, and choose the words your room needs.",
        "The page builds itself as you pick, up to eighteen words a page.",
        "You can keep the headings in English and the explanations in Swedish.",
        "Then open the PDF. It's made right in your browser, ready to print.",
      ],
      build(s) {
        s.root.innerHTML = `
          <h2 class="topline"><span class="step-chip"><b>1</b>Browse the glossary</span></h2>
          <div class="cam">${browser("glossary.daviddemos.com", page, "gl-win")}</div>`;

        const [built, browse, search, anatomy, swedish, workshop, open, build, mixed, print] = Array.from({ length: 10 }, (_, index) => s.cue(index));
        const length = (line) => s.cueEnd(line) - s.cue(line);
        const win = s.$(".win");
        const chip = (number, text, at) => s.swap(".topline", `<span class="step-chip"><b>${number}</b>${text}</span>`, at);
        const flash = (target, at) => s.anim(target, [{ opacity: 0.25 }, { opacity: 1 }], { at, dur: 0.4, fill: "none" });

        // 1. The front page. The count is ringed on "more than seventy AI terms", and the
        //    page scrolls down to the library on "each explained in plain language".
        s.in(".topline", { at: 0.1, dur: 0.5 });
        s.in(".win", { at: 0.1, from: "zoom", dur: 0.8 }).sfx("whoosh", 0.1);
        s.ring(".index-bottom span:first-child", { at: built + length(0) * 0.36, dur: length(0) * 0.28, pad: 9, radius: 6 });
        s.anim(".page", [{ transform: "translateY(0)" }, { transform: "translateY(-420px)" }], { at: built + length(0) * 0.7, dur: 0.85, ease: "cubic-bezier(.65, 0, .35, 1)" });
        s.camera(".scroll", { at: browse - 1.35, dur: 0.85, scale: 1.28, ax: 0.5, ay: 0.5 });

        // 2. Browse: the areas on "by area", the click on "the essentials".
        s.ring(".cat-list", { at: browse + 0.05, dur: length(1) * 0.36, pad: 6, radius: 6 });
        s.cursor(".cat-ess", {
          at: browse + length(1) * 0.4,
          dur: 0.5,
          ax: 0.4,
          then: () => {
            win.classList.add("ess");
            s.$(".res-eyebrow").innerHTML = t("A GOOD PLACE TO BEGIN", "EN BRA BÖRJAN");
            s.$(".res-name").innerHTML = t("AI Essentials", "Grunderna i AI");
            s.$(".res-count").textContent = "24";
          },
        });
        flash(".results", browse + length(1) * 0.4 + 0.5);

        // 3. Search: typed while "Or just search" is said, results in before "in English or Swedish".
        chip(2, "Search in either language", search - 0.3);
        s.cursor(".searchbox", { at: search - 0.4, dur: 0.45, ax: 0.22, press: false, then: () => win.classList.add("typing-q") });
        const typed = s.type(".q-in", "token", { at: search + 0.15, cps: 11 });
        s.at(typed + 0.12, () => {
          win.classList.add("q");
          s.$(".res-count").textContent = "3";
        });
        s.in(".grid-found .term-card", { at: typed + 0.12, stagger: 0.08, dur: 0.5 });
        s.sfx("pop", typed + 0.12);
        s.cursorHide(typed + 0.4);

        // 4. What a card holds: each label is up for as long as its part of the line.
        s.camera(".grid-found .term-card", { at: anatomy - 0.75, dur: 0.9, scale: 1.7, ax: 0.4, ay: 0.6 });
        const parts = [
          ["h3", "The word", 0.15, "right"],
          [".say", "How to say it", 0.3, "right"],
          [".tr", "The translation", 0.5, "right"],
          [".def", "A short definition", 0.69, "bottom"],
        ];
        parts.forEach(([part, label, share, side], index) => {
          const target = s.$(`.grid-found .term-card ${part}`);
          const at = anatomy + share * length(3);
          const dur = ((parts[index + 1]?.[2] ?? 0.9) - share) * length(3) - 0.12;
          s.ring(target, { at, dur, pad: 7, radius: 6 });
          s.callout(target, label, { at, dur, side, gap: side === "right" ? 40 : 18 });
        });

        // 5. One switch for the language: flipped on "one switch", the Swedish library
        //    held for the rest of the line, and flipped back under "then comes the workshop part".
        chip(3, "English and Swedish", swedish - 0.3);
        s.camera(null, { at: s.cueEnd(3) - 0.3, dur: 0.7 });
        s.cursor(".lang-switch", { at: swedish + 0.2, dur: 0.5, press: false, then: () => win.classList.add("sv-on") });
        s.sfx("pop", swedish + 0.7);
        flash(".lib", swedish + 0.7);
        s.cursorHide(swedish + 0.95);
        s.camera(".scroll", { at: swedish + 1.05, dur: 0.8, scale: 1.28, ax: 0.5, ay: 0.5 });
        s.camera(null, { at: workshop - 0.1, dur: 0.7 });
        s.cursor(".lang-switch", { at: workshop + 0.62, dur: 0.45, press: false, then: () => win.classList.remove("sv-on") });
        flash(".lib", workshop + 1.07);

        // 6. The handout studio: the button is ringed on "the A4 handout" and clicked on "Open it".
        chip(4, "Build a handout", workshop - 0.15);
        const ringed = workshop + length(5) * 0.52;
        s.ring(".a4-btn", { at: ringed, dur: open - 0.6 - ringed, pad: 8, radius: 4 });
        s.cursor(".a4-btn", { at: open - 0.5, dur: 0.45, then: () => win.classList.add("studio-on") });
        s.in(".studio", { at: open, from: "pop", dur: 0.45 }).sfx("whoosh", open);
        s.cursor(".choose-btn", {
          at: open + 0.6,
          dur: 0.5,
          then: () => {
            s.$(".studio").classList.add("picking");
            s.$(".st-title").textContent = "Choose words";
            s.$(".st-desc").textContent = "Select words to add them to your page.";
          },
        });
        s.camera(".st-body", { at: open + 1.3, dur: 0.8, scale: 1.3, ax: 0.6, ay: 0.53 });

        const pick = (id) => {
          const count = s.$$(".pk-chip.on").length + 1;
          s.$(`[data-word="${id}"]`).classList.add("gone");
          s.$(`[data-chip="${id}"]`).classList.add("on");
          s.$(`[data-sel="${id}"]`).classList.add("on");
          s.$$(`[data-term="${id}"]`).forEach((term) => term.classList.add("on"));
          s.$$(".n-picked").forEach((el) => (el.textContent = String(count)));
          s.$(".n-left").textContent = String(TOTAL_WORDS - count);
          s.$(".pk-empty").classList.add("gone");
          s.$(".pdf-btn").classList.remove("off");
        };
        // 7. The five picks are spread over the line, so the page fills while it is described.
        const firstPick = build + 0.2;
        const pickGap = (length(7) * 0.7 - 0.2) / (PICKS.length - 1);
        PICKS.forEach((id, index) => {
          const lands = firstPick + index * pickGap;
          s.cursor(`[data-word="${id}"]`, { at: lands - 0.4, dur: 0.4, ax: 0.3, press: false, then: () => pick(id) });
          s.sfx("pop", lands);
        });
        const done = firstPick + (PICKS.length - 1) * pickGap + 0.2;
        s.cursor(".done-btn", {
          at: done,
          dur: 0.45,
          then: () => {
            s.$(".studio").classList.remove("picking");
            s.$(".st-title").textContent = "Your A4 handout";
            s.$(".st-desc").textContent = "Up to 18 words per page, shaped around your workshop.";
          },
        });

        // 8. English headings, Swedish explanations: one label per half of the line.
        s.cursor(".mix-toggle .switch", { at: mixed - 0.3, dur: 0.5, press: false, then: () => win.classList.add("mix") });
        s.sfx("pop", mixed + 0.2);
        s.cursorHide(mixed + 0.35);
        s.camera(".st-paper .p-focus", { at: mixed + 0.4, dur: 0.8, scale: 2.5, ax: 0.5, ay: 0.56 });
        const labelsOff = s.cueEnd(8) - 0.4;
        s.callout(".st-paper .p-term b", "English heading", { at: mixed + 1.25, dur: labelsOff - mixed - 1.25, side: "right", gap: 30 });
        const explained = Math.max(mixed + 1.7, mixed + length(8) * 0.62);
        s.callout(".st-paper .p-term:nth-child(2) p", "Swedish explanation", { at: explained, dur: labelsOff - explained, side: "right", gap: 30 });

        // 9. The PDF, opened on "Then open the PDF".
        chip(5, "Print it", print - 0.3);
        s.camera(null, { at: s.cueEnd(8) - 0.08, dur: 0.7 });
        s.cursor(".pdf-btn", {
          at: print + 0.36,
          dur: 0.45,
          then: () => {
            win.classList.add("pdf");
            s.$(".win-url").textContent = "blob:https://glossary.daviddemos.com/7c1e04a5-2b9d";
          },
        });
        s.sfx("done", print + 0.81);
        s.cursorHide(print + 1.1);
        s.camera(".pdf-paper .p-focus", { at: print + 1.5, dur: 0.9, scale: 1.45, ax: 0.5, ay: 0.58 });
      },
    },
    {
      id: "recap",
      dur: 0,
      tail: 0.9,
      say: ["Search. Choose. Print.", "One page, and the whole room is using the same words."],
      build(s) {
        const steps = [
          ["search", "Search"],
          ["check", "Choose"],
          ["printer", "Print"],
        ];
        s.root.innerHTML = `
          <div class="center gl-recap">
            <div class="steps">${steps.map(([mark, label]) => `<p class="step"><i>${icon(IC[mark], 44, 1.7)}</i><b>${label}<u>.</u></b></p>`).join("")}</div>
            <h2 class="headline md">One page. <em>The same words.</em></h2>
          </div>`;
        const length = s.cueEnd(0) - s.cue(0);
        // Search. Choose. Print: one chip per spoken word.
        s.$$(".step").forEach((step, index) => {
          const at = s.cue(0) + [0, 0.38, 0.76][index] * length;
          s.in(step, { at, from: "pop", dur: 0.45 }).sfx("tick", at);
        });
        s.in(splitWords(s.$(".headline")), { at: s.cue(1), stagger: 0.09, dur: 0.55 });
        s.sfx("done", s.cue(1));
      },
    },
    {
      id: "end",
      dur: 0,
      tail: 2.6,
      say: ["The AI Glossary is live, in English and Swedish."],
      build(s) {
        s.root.innerHTML = `
          <div class="center endcard">
            <p class="kicker">Workshop tool · live</p>
            <h2 class="headline">AI Glossary<em>.</em></h2>
            <p class="end-url"><i></i>glossary.daviddemos.com</p>
            <p class="end-note">Live · English and Swedish</p>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(".headline", { at: 0.15, from: "zoom", dur: 0.7 });
        s.in(".end-url", { at: 0.7, from: "pop", dur: 0.45 }).sfx("pop", 0.7);
        s.in(".end-note", { at: 1.1, from: "fade", dur: 0.4 });
      },
    },
  ],
};
