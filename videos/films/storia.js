// Storia (Writer MVP): the 90-second explainer.
// The interface is a recreation of the real dark workspace. The article topic,
// outline, draft text, book scene and project names are invented for the film,
// and the two article voices carry neutral labels instead of the real ones.

import { browser, splitWords } from "../kit.js";

const icon = (path, extra = "") => `<svg viewBox="0 0 16 16" ${extra}><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ARROW = icon("M3 8h10M9 4l4 4-4 4", 'class="arr"');
const UP = icon("M8 13V3M4 7l4-4 4 4");
const DOWN = icon("M8 3v10M4 9l4 4 4-4");
const CROSS = icon("M4 4l8 8M12 4l-8 8");
const CHECK = icon("M3 8.5l3.2 3.2L13 4.5", 'class="chk"');
const CHEVRON = icon("M4 6l4 4 4-4");
const PLUS = icon("M8 3v10M3 8h10");
const PEN = icon("M3 13l1-3.5L10.5 3 13 5.5 6.5 12z");
const EYE = icon("M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 6.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z");

const words = (text) => text.trim().split(/\s+/).filter(Boolean).length;

const TITLE = "Thinking on foot";
const TARGET = 400;
const IDEA = "Good ideas need slack. A short walk with no headphones gives a problem room to rearrange itself. For anyone who thinks for a living.";
const CHAT_ME = "My best ideas never show up at my desk. They show up on walks.";
const CHAT_REPLY = "So what does a walk give a problem that a desk takes away?";

// Final order is a, b, c. The outline first arrives as a, c, b so one can be moved.
const SECTIONS = {
  a: {
    heading: "The answer at the crosswalk",
    notes: "Three days stuck on one problem, then it solves itself on the way to the bakery. Start in the scene.",
    budget: 110,
    draft:
      "I was stuck on the same problem for three days. I had a whiteboard, two notebooks and a lot of coffee, and none of it really helped at all. Then on Thursday I walked to the bakery, and somewhere around the crosswalk the answer just showed up, like it had been waiting outside the whole time.",
  },
  b: {
    heading: "What a desk does to a thought",
    notes: "A screen wants an answer now. A half-formed thought needs slack, not attention.",
    budget: 140,
    draft: "A desk is built for finishing things. Everything on it points at the screen, and the screen wants an answer now. A thought that is still half-formed does not survive that kind of attention for long.",
  },
  c: {
    heading: "Twenty minutes, no headphones",
    notes: "The rule I use now, why the phone stays in the pocket, and how to try it on a Monday.",
    budget: 150,
    draft: "So now I have a rule. When a problem stops moving, I stop too, and I take it outside for twenty minutes with nothing in my ears.",
  },
};
const MINE = " I have trusted my feet ever since.";
const REFINED =
  "For three days I was stuck on one problem. A whiteboard, two notebooks and too much coffee, and none of it helped. Then on Thursday I walked to the bakery, and somewhere around the crosswalk the answer showed up, like it had been waiting outside the whole time. I have trusted my feet ever since.";

const outlineCard = (key, number) => `
  <article class="sec-card card-${key}">
    <div class="sec-row">
      <span class="sec-num">${number}</span>
      <b class="sec-head">${SECTIONS[key].heading}</b>
      <span class="sec-words"><i>${SECTIONS[key].budget}</i>words</span>
      <span class="sec-tools"><button class="up">${UP}</button><button class="down">${DOWN}</button><button class="del">${CROSS}</button></span>
    </div>
    <p class="sec-notes">${SECTIONS[key].notes}</p>
  </article>`;

const draftSection = (key) => `
  <section class="dsec dsec-${key}">
    <div class="dsec-row">
      <h3>${SECTIONS[key].heading}</h3>
      <span class="dsec-count"><i>0</i> / ${SECTIONS[key].budget} words</span>
      <button class="mini undo">Undo AI</button>
      <button class="mini violet refine">Refine</button>
      <button class="mini violet redraft">Draft with AI</button>
    </div>
    <p class="dsec-body empty" data-notes="${SECTIONS[key].notes}"><span class="txt"></span><span class="tail"></span></p>
  </section>`;

const sideSection = (key, number) => `<p class="side-sec ss-${key}"><i>${number}</i><span>${SECTIONS[key].heading}</span><em></em></p>`;

const check = (label, cls = "") => `<button class="pick ${cls}">${CHECK}${label}</button>`;

const HOME = `
  <div class="view v-home">
    <h2>STORIA</h2>
    <p class="home-tag">The AI Writing tool that does everything except write.</p>
    <div class="home-grid">
      <div class="proj new">
        <button class="plus">+</button>
        <div class="kinds">
          <small>New project</small>
          <button class="kind kind-book"><b>Book</b><span>Acts, chapters and scenes on a corkboard</span></button>
          <button class="kind kind-article"><b>Article</b><span>Brainstorm, outline, then a first draft</span></button>
          <em>Cancel</em>
        </div>
      </div>
      <div class="proj"><b>The Lighthouse Ledger</b><p>A keeper, a late ferry and a logbook that disagrees with the sea.</p><span class="tag book">Book</span></div>
      <div class="proj"><b>Notes on slow software</b><p>Why the tools I keep are the ones that wait for me.</p><span class="tag article">Article</span></div>
      <div class="proj"><b>Sourdough, week nine</b><p>What a jar of flour and water taught me about patience.</p><span class="tag article">Article</span></div>
    </div>
  </div>`;

const ARTICLE = `
  <div class="view v-art" data-step="brainstorm">
    <aside class="panel side">
      <div class="side-head">
        <div class="side-title"><button class="back">&lt;</button><div><b>${TITLE}</b><small>Article · <i class="total-words">0</i> words · Saved</small></div></div>
        <div class="voices"><span>Voice</span><button class="voice voice-a on">Explainer</button><button class="voice voice-mine">My own voice</button></div>
      </div>
      <div class="side-body">
        <small class="cap">Steps</small>
        <ol class="steps">
          <li class="step s-brainstorm"><i><u>1</u>${CHECK}</i><span><b>Brainstorm</b><small>Find the idea</small></span></li>
          <li class="step s-outline"><i><u>2</u>${CHECK}</i><span><b>Outline</b><small>Shape the sections</small></span></li>
          <li class="step s-draft"><i><u>3</u>${CHECK}</i><span><b>First draft</b><small>Write and play around</small></span></li>
        </ol>
        <div class="side-secs">
          <small class="cap">Sections</small>
          ${sideSection("a", 1)}${sideSection("c", 2)}${sideSection("b", 3)}
        </div>
      </div>
    </aside>

    <section class="panel main">
      <header class="main-head">
        <div><small class="step-label">Step 1 · Brainstorm</small><h1>${TITLE}</h1></div>
        <div class="acts only-b"><button class="btn pink build-btn off">Idea's ready ${ARROW} Build outline</button><button class="btn zinc">I have an outline ${ARROW}</button></div>
        <div class="acts only-o"><button class="btn zinc rebuild-btn">Rebuild from idea</button><button class="btn violet">Refine outline</button><button class="btn pink write-btn">Outline's ready ${ARROW} Write first draft</button></div>
        <div class="acts only-d"><span class="progress">0 / ${TARGET} words</span><button class="btn violet refine-all">Refine all</button><button class="btn zinc">Copy article</button></div>
      </header>

      <div class="b-body only-b">
        <p class="hint">The idea: what is this article about, what's the angle, and who is it for? Brainstorm in the chat, then write it here or pull it from the chat.</p>
        <div class="idea"><span class="idea-text"></span></div>
        <p class="length">Article length <i>${TARGET}</i> words</p>
      </div>

      <div class="o-body only-o">
        <p class="length">Article length <i>${TARGET}</i> words</p>
        <p class="o-idea"><b>Idea</b>${IDEA}</p>
        <p class="o-busy">Building an outline from your idea...</p>
        <div class="o-cards">${outlineCard("a", 1)}${outlineCard("c", 2)}${outlineCard("b", 3)}</div>
        <p class="add-sec">+ Add section</p>
      </div>

      <div class="d-body only-d"><div class="doc">${draftSection("a")}${draftSection("b")}${draftSection("c")}</div></div>
    </section>

    <aside class="panel chat">
      <div class="chat-head">
        <p class="chat-title">Assistant · <span>Brainstorm</span></p>
        <small>Each step keeps its own conversation.</small>
        <button class="btn indigo wide pull-btn only-b off">Pull the idea from this chat</button>
        <button class="btn indigo wide only-o off">Update outline from chat</button>
      </div>
      <div class="msgs">
        <div class="msg only-b"><small>Assistant</small><p>What do you want to write about? Throw half-formed thoughts at me and we'll find the angle.</p></div>
        <div class="msg me m-me only-b"><small>You</small><p>${CHAT_ME}</p></div>
        <div class="msg think m-think only-b"><p>Thinking...</p></div>
        <div class="msg m-reply only-b"><small>Assistant</small><p>${CHAT_REPLY}</p></div>
        <div class="msg only-o"><small>Assistant</small><p>Tell me what to add, cut, or reorder, then press "Update outline from chat" to apply it.</p></div>
        <div class="msg only-d"><small>Assistant</small><p>Ask about any section: the opening, the flow, a line that isn't landing.</p></div>
      </div>
      <div class="chat-in"><div class="chat-box"><span class="chat-type"></span></div><button class="btn indigo send off">Send</button></div>
    </aside>
  </div>`;

const BOOK = `
  <div class="view v-book">
    <aside class="panel side binder">
      <div class="side-head"><div class="side-title"><button class="back">&lt;</button><div><b>The Lighthouse Ledger</b><small>3 scenes · Saved</small></div></div></div>
      <div class="side-body">
        <small class="cap">Manuscript</small>
        <p class="bind d0"><u>v</u><i class="act">ACT</i><span>Act I</span></p>
        <p class="bind d1"><u>v</u><i class="cpt">CPT</i><span>The keeper</span></p>
        <p class="bind d2 on"><u>doc</u><i class="scn">SCN</i><span>The late ferry</span></p>
        <p class="bind d2"><u>doc</u><i class="scn">SCN</i><span>Two logbooks</span></p>
        <p class="bind d1"><u>v</u><i class="cpt">CPT</i><span>Low water</span></p>
        <p class="bind d2"><u>doc</u><i class="scn">SCN</i><span>What the tide left</span></p>
        <p class="bind d0"><u>&gt;</u><i class="act">ACT</i><span>Act II</span></p>
      </div>
    </aside>

    <section class="panel main">
      <header class="main-head"><div><small class="step-label">Scene</small><h1>The late ferry</h1></div><span class="progress scene-count">48 words</span></header>
      <div class="editor">
        <p class="ed-plain">The harbour was quiet when Ines unlocked the boat shed. <span class="p1">She felt very nervous about</span> the crossing. The tide table said six, <span class="p2">but actually</span> the water said otherwise. She checked the ropes twice, then a third time, and told herself that counting was not the same as waiting.</p>
        <span class="working">Working...</span>
        <div class="ed-red">
          <div class="rl-bar"><small>Redlines</small><button class="mini green apply">Apply accepted</button><button class="mini">Discard</button><span class="rl-cats"><i class="style">Style</i><i class="clarity">Clarity</i></span></div>
          <p class="rl-text">The harbour was quiet when Ines unlocked the boat shed. <span class="rl rl-1"><s class="style">She felt very nervous about</s><ins>Her hands would not settle before</ins></span> the crossing. The tide table said six, <span class="rl rl-2"><s class="clarity">but actually</s><ins>and</ins></span> the water said otherwise. She checked the ropes twice, then a third time, and told herself that counting was not the same as waiting.</p>
          <div class="rl-card">
            <div class="rl-card-top"><i class="style">Style</i><code>She felt very nervous about ${ARROW} Her hands would not settle before</code></div>
            <p>Show the nerves in what she does instead of naming them.</p>
            <div class="rl-card-acts"><button class="mini green accept">${CHECK}Accept</button><button class="mini reject">${CROSS}Reject</button></div>
          </div>
        </div>
      </div>
    </section>

    <aside class="panel insp">
      <label>Writing Voice</label>
      <div class="select"><span>My Custom Voice</span>${CHEVRON}</div>
      <p class="profile">Uses your saved examples as the reference point.</p>
      <div class="tabs"><b class="on">Editor</b><b>Chat</b><b>Generator</b></div>
      <p class="group">Writing suggestions</p>
      <div class="picks">${check("Tone", "pick-tone")}${check("Spelling")}${check("Grammar")}${check("Flow", "pick-flow")}${check("Clarity")}</div>
      <p class="group">Story suggestions</p>
      <div class="picks">${check("Worldbuilding")}${check("Character")}${check("Outline")}${check("Theme")}</div>
      <button class="btn pink wide run">Run</button>
      <div class="status"><p>Voice agent: My Custom Voice</p><p>Selected skills: <span class="skill-n">0</span></p><p class="skill-list"></p><p class="skill-status"></p></div>
    </aside>
  </div>`;

export default {
  id: "storia",
  name: "Storia",
  number: "03 / 07",
  accent: "#ec4899",
  accent2: "#8b5cf6",
  bg: ["#1d1d22", "#09090b"],
  ink: "#f4f4f5",
  dark: true,
  score: { bpm: 88, transpose: -3 },
  scenes: [
    {
      id: "intro",
      dur: 7.4,
      music: 0,
      say: ["Writing something long usually starts the same way.", "A blank page, and a blinking cursor."],
      build(s) {
        const attempt = "The thing about walking is";
        s.root.innerHTML = `
          <div class="center">
            <p class="kicker">Writing workspace</p>
            <h1 class="headline md opener">It always starts the same.</h1>
            <div class="page">
              <div class="page-bar"><b>Untitled</b><span><i class="page-words">0</i> words</span></div>
              <p class="page-line"><span class="page-text"></span><i class="page-caret"></i></p>
            </div>
          </div>`;
        s.in(".kicker", { at: 0.2, from: "fade" });
        s.in(splitWords(s.$(".opener")), { at: 0.4, stagger: 0.1, dur: 0.8 });
        s.in(".page", { at: 0.7, from: "zoom", dur: 0.9 }).sfx("whoosh", 0.7);

        // One attempt, typed and taken back.
        const text = s.$(".page-text");
        const count = s.$(".page-words");
        const show = (length) => {
          const value = attempt.slice(0, length);
          text.textContent = value;
          count.textContent = String(value.trim() ? words(value) : 0);
        };
        const start = s.cue(0) + 1.2;
        s.tween(start, 1.3, (p) => show(Math.round(p * attempt.length)), "linear");
        for (let index = 0; index < attempt.length; index += 3) s.sfx("key", start + (index / attempt.length) * 1.3);
        const back = s.cue(1) - 0.9;
        s.tween(back, 0.7, (p) => show(Math.round((1 - p) * attempt.length)), "linear");
        for (let index = 0; index < 6; index += 1) s.sfx("key", back + index * 0.11);

        s.swap(".opener", "A blank page.<br><em>A blinking cursor.</em>", s.cue(1) - 0.25);
        s.sfx("soft", s.cue(1));
        s.cls(".page", "stare", s.cue(1) + 0.2);
      },
    },
    {
      id: "generic",
      dur: 6,
      say: ["And if I let an AI just write it, it doesn't sound like me."],
      build(s) {
        s.root.innerHTML = `
          <h2 class="topline">One prompt later: <em>a wall of text.</em></h2>
          <div class="wall">
            <p class="wall-ask"><i></i>Write an article about walking</p>
            <p class="wall-text">In <mark>today's fast-paced world</mark>, walking is <mark>more than just</mark> exercise. It is <mark>a journey of discovery</mark> that <mark>unlocks a rich tapestry</mark> of ideas. So lace up, and <mark>embrace the power</mark> of every single step.</p>
            <p class="stamp">Doesn't sound like me</p>
          </div>`;
        s.in(".topline", { at: 0.1 });
        s.in(".wall", { at: 0.2, from: "zoom", dur: 0.8 });
        const start = s.cue(0) + 0.3;
        const all = splitWords(s.$(".wall-text"));
        s.in(all, { at: start, from: "fade", stagger: 0.062, dur: 0.25 });
        for (let index = 0; index < all.length; index += 2) s.sfx("key", start + index * 0.062);
        const marks = s.$$(".wall-text mark");
        const flag = start + all.length * 0.062 + 0.25;
        marks.forEach((mark, index) => s.cls(mark, "on", flag + index * 0.13).sfx("tick", flag + index * 0.13));
        s.in(".stamp", { at: flag + 0.8, from: "pop", dur: 0.5 }).sfx("pop", flag + 0.8);
      },
    },
    {
      id: "app",
      dur: 58,
      music: 2,
      tail: 1.3,
      say: [
        "So I built Storia. A writing workspace that takes it one step at a time.",
        { text: "An article starts as a brainstorm. I throw half-formed thoughts at the assistant.", after: 5.9 },
        { text: "When the angle is clear, it pulls the idea out of the chat.", after: 6.5 },
        { text: "Step two is the outline. Sections, notes, and a word budget for each.", after: 5.7 },
        { text: "Every section is mine to edit, move or cut.", after: 5.4 },
        { text: "Then I pick a voice, and it writes the first draft, section by section.", after: 3.5 },
        { text: "I rewrite it by hand, then Refine polishes a section and keeps my best lines.", after: 8.1 },
        { text: "And one click puts my old text back.", after: 6.8 },
        { text: "In a book project, a scene can go to a review agent.", after: 3.6 },
        { text: "I pick what it checks, like tone and flow,", after: 4.1 },
        { text: "and the edits come back as redlines that I accept or reject.", after: 4.8 },
      ],
      build(s) {
        const chipHtml = (mark, text) => `<span class="step-chip"><b>${mark}</b>${text}</span>`;
        s.root.innerHTML = `
          <h2 class="topline">${chipHtml(PLUS, "New project")}</h2>
          <div class="cam">${browser("writer.daviddemos.com", HOME + ARTICLE + BOOK, "st-win")}</div>`;

        const [home, brain, pull, outline, edit, draft, refine, undo, book, picks, redlines] = Array.from({ length: 11 }, (_, index) => s.cue(index));
        const chip = (mark, text, at) => s.swap(".topline", chipHtml(mark, text), at);
        const win = s.$(".win");
        const art = s.$(".v-art");
        win.dataset.view = "home";
        const $ = (selector) => s.$(selector);
        const setStep = (step, number, label) => {
          art.dataset.step = step;
          $(".v-art .step-label").textContent = `Step ${number} · ${label}`;
          $(".chat-title span").textContent = label;
        };
        const total = () => s.$$(".dsec .dsec-body").reduce((sum, body) => sum + (body.textContent.trim() ? words(body.textContent) : 0), 0);
        const recount = (key) => {
          const body = $(`.dsec-${key} .dsec-body`);
          const count = body.textContent.trim() ? words(body.textContent) : 0;
          $(`.dsec-${key} .dsec-count i`).textContent = count;
          $(`.ss-${key} em`).textContent = `${count}/${SECTIONS[key].budget}`;
          $(".total-words").textContent = total();
        };

        /* 0. Home: start an article. */
        s.in(".topline", { at: 0.2 });
        s.in(".win", { at: 0.15, from: "zoom", dur: 1 }).sfx("whoosh", 0.15);
        s.cursor(".plus", { at: home + 2.1, dur: 0.8, then: () => $(".proj.new").classList.add("choosing") });
        s.cursor(".kind-article", { at: home + 3.4, dur: 0.7 });
        s.at(home + 4.3, () => (win.dataset.view = "art"));
        s.sfx("done", home + 4.3);
        s.cursorHide(home + 4.6);

        /* 1. Brainstorm in the chat. */
        chip(1, "Brainstorm", brain - 0.5);
        s.cls(".step.s-brainstorm", "now", 0);
        s.camera(".chat", { at: brain - 0.3, dur: 1.1, scale: 1.2, ax: 0.68, ay: 0.52 });
        s.cls(".chat-box", "focus", brain + 0.9);
        const typed = s.type(".chat-type", CHAT_ME, { at: brain + 1, cps: 27 });
        s.uncls(".send", "off", brain + 1.1);
        s.cursor(".send", {
          at: typed + 0.1,
          dur: 0.6,
          then: () => {
            $(".chat-type").textContent = "";
            $(".chat-box").classList.remove("focus");
            $(".send").classList.add("off");
            $(".m-me").classList.add("on");
            $(".pull-btn").classList.remove("off");
          },
        });
        s.sfx("pop", typed + 0.7);
        s.cls(".m-think", "on", typed + 0.95, typed + 2);
        s.cls(".m-reply", "on", typed + 2).sfx("soft", typed + 2);

        /* 2. Pull the idea out of the chat. */
        s.cursor(".pull-btn", { at: pull + 0.4, dur: 0.7, then: (el) => (el.textContent = "Summarizing...") });
        s.cursorHide(pull + 1.4);
        s.camera(".idea", { at: pull + 1.5, dur: 1, scale: 1.3, ax: 0.5, ay: 0.56 });
        s.text(".pull-btn", "Pull the idea from this chat", pull + 2.5);
        const ideaEnd = s.type(".idea-text", IDEA, { at: pull + 2.5, cps: 62 });
        s.at(ideaEnd, () => {
          $(".step.s-brainstorm").classList.add("done");
          $(".build-btn").classList.remove("off");
        });
        s.sfx("done", ideaEnd);

        /* 3. The outline. */
        s.cursor(".build-btn", {
          at: outline - 1.05,
          dur: 0.7,
          then: () => {
            setStep("outline", 2, "Outline");
            $(".step.s-brainstorm").classList.remove("now");
            $(".step.s-outline").classList.add("now");
            $(".rebuild-btn").textContent = "Building outline...";
          },
        });
        chip(2, "Outline", outline - 0.4);
        s.cursorHide(outline - 0.25);
        s.camera(".main", { at: outline - 0.15, dur: 1, scale: 1.25, ax: 0.5, ay: 0.5 });
        s.at(outline + 1, () => {
          $(".o-busy").classList.add("gone");
          $(".rebuild-btn").textContent = "Rebuild from idea";
          $(".step.s-outline").classList.add("done");
          $(".side-secs").classList.add("on");
        });
        s.in(".sec-card", { at: outline + 1, stagger: 0.2, dur: 0.7 }).sfx("pop", outline + 1).sfx("pop", outline + 1.2).sfx("pop", outline + 1.4);
        s.in(".add-sec", { at: outline + 1.7, from: "fade" });
        s.ring(".card-a .sec-words", { at: outline + 3, dur: 2, pad: 6, radius: 8 });
        s.callout(".card-a .sec-words", "Word budget per section", { at: outline + 3, dur: 2, side: "top", gap: 20 });

        /* 4. Sections are mine to move. */
        s.cursor(".card-b .up", {
          at: edit + 0.3,
          dur: 0.7,
          then: () => {
            const b = $(".card-b");
            const c = $(".card-c");
            const shift = b.offsetTop - c.offsetTop;
            b.style.transform = `translateY(${-shift}px)`;
            c.style.transform = `translateY(${shift}px)`;
            $(".card-b .sec-num").textContent = "2";
            $(".card-c .sec-num").textContent = "3";
            $(".ss-c span").textContent = SECTIONS.b.heading;
            $(".ss-b span").textContent = SECTIONS.c.heading;
            // The sidebar rows keep their place; swap which section each one stands for.
            $(".ss-c").classList.replace("ss-c", "ss-x");
            $(".ss-b").classList.replace("ss-b", "ss-c");
            $(".ss-x").classList.replace("ss-x", "ss-b");
          },
        });
        s.sfx("pop", edit + 1);
        s.cursorHide(edit + 2.2);

        /* 5. Voice, then the first draft. */
        s.camera(null, { at: draft - 1, dur: 0.95 });
        s.cursor(".voice-mine", {
          at: draft + 0.2,
          dur: 0.7,
          then: (el) => {
            $(".voice-a").classList.remove("on");
            el.classList.add("on");
          },
        });
        s.ring(".voices", { at: draft + 1, dur: 1.2, pad: 6, radius: 10 });
        s.cursor(".write-btn", {
          at: draft + 2,
          dur: 0.8,
          then: () => {
            setStep("draft", 3, "First draft");
            $(".step.s-outline").classList.remove("now");
            $(".step.s-draft").classList.add("now");
            $(".progress").textContent = "Drafting section 1 of 3...";
            $(".dsec-a").classList.add("busy");
            ["a", "b", "c"].forEach(recount);
          },
        });
        chip(3, "First draft", draft + 2.5);
        s.cursorHide(draft + 3);
        s.camera(".d-body", { at: draft + 3.05, dur: 1, scale: 1.25, ax: 0.5, ay: 0.565 });
        let clock = draft + 3.4;
        ["a", "b", "c"].forEach((key, index) => {
          const from = clock;
          const end = s.type(`.dsec-${key} .txt`, SECTIONS[key].draft, { at: from, cps: 125, sound: false });
          for (let t = from; t < end; t += 0.09) s.sfx("key", t);
          s.at(from, () => {
            $(`.dsec-${key}`).classList.remove("busy");
            $(`.dsec-${key} .dsec-body`).classList.remove("empty");
          });
          s.tween(from, end - from, () => recount(key), "linear");
          s.at(end + 0.05, () => {
            recount(key);
            $(`.dsec-${key}`).classList.add("has");
            $(".step.s-draft").classList.add("done");
            $(".v-art").classList.add("drafted");
            const next = ["a", "b", "c"][index + 1];
            if (next) {
              $(".progress").textContent = `Drafting section ${index + 2} of 3...`;
              $(`.dsec-${next}`).classList.add("busy");
            } else $(".progress").textContent = `${total()} / ${TARGET} words`;
          });
          s.sfx("soft", end);
          clock = end + 0.55;
        });

        /* 6. Rewrite by hand, then Refine. */
        chip(PEN, "Refine", refine - 0.4);
        const mineEnd = s.type(".dsec-a .tail", MINE, { at: refine + 0.3, cps: 20 });
        s.at(mineEnd, () => {
          recount("a");
          $(".progress").textContent = `${total()} / ${TARGET} words`;
        });
        s.cursor(".dsec-a .refine", {
          at: mineEnd + 0.5,
          dur: 0.7,
          then: (el) => {
            el.textContent = "Refining...";
            $(".dsec-a").classList.add("busy");
            $(".progress").textContent = "Refining...";
          },
        });
        const refined = mineEnd + 2.4;
        s.at(refined, () => {
          $(".dsec-a .txt").textContent = REFINED;
          $(".dsec-a .tail").textContent = "";
          $(".dsec-a").classList.remove("busy");
          $(".dsec-a").classList.add("fresh", "undoable");
          $(".dsec-a .refine").textContent = "Refine";
          recount("a");
          $(".progress").textContent = `${total()} / ${TARGET} words`;
        });
        s.sfx("done", refined);
        s.in(".dsec-a .undo", { at: refined, from: "pop", dur: 0.4 });
        s.callout(".dsec-a .dsec-body", "Same points. Best lines kept.", { at: refined + 0.5, dur: 2, side: "right", gap: 22 });

        /* 7. Undo AI. */
        s.cursor(".dsec-a .undo", { at: undo + 0.2, dur: 0.7, click: false });
        s.ring(".dsec-a .undo", { at: undo + 0.9, dur: 1.5, pad: 6, radius: 10 });

        /* 8. A book scene goes to a review agent. */
        s.cursorHide(book - 1.15);
        s.camera(null, { at: book - 1.05, dur: 0.9 });
        chip(EYE, "Review", book - 0.4);
        s.at(book - 0.15, () => (win.dataset.view = "book"));
        s.sfx("soft", book - 0.15);
        s.ring(".insp", { at: book + 1.6, dur: 1.5, pad: 4, radius: 14 });

        /* 9. Pick what it checks. */
        s.camera(".insp", { at: picks - 0.75, dur: 1, scale: 1.15, ax: 0.62, ay: 0.53 });
        const pick = (selector, at, dur) =>
          s.cursor(selector, {
            at,
            dur,
            then: (el) => {
              el.classList.add("on");
              const chosen = s.$$(".pick.on").map((item) => item.textContent);
              $(".skill-n").textContent = chosen.length;
              $(".skill-list").textContent = chosen.join(", ");
            },
          });
        pick(".pick-tone", picks + 0.5, 0.7);
        pick(".pick-flow", picks + 1.6, 0.5);
        s.cursor(".run", {
          at: picks + 2.6,
          dur: 0.6,
          then: (el) => {
            el.textContent = "Running...";
            el.classList.add("off");
            $(".skill-status").textContent = "Status: Running voice agent...";
            $(".editor").classList.add("busy");
          },
        });
        s.cursorHide(picks + 3.45);
        s.camera(".editor", { at: picks + 3.55, dur: 1, scale: 1.3, ax: 0.5, ay: 0.545 });

        /* 10. Redlines: accept or reject, then apply. */
        s.at(redlines + 0.1, () => {
          $(".editor").classList.remove("busy");
          $(".editor").classList.add("red");
          $(".run").textContent = "Run";
          $(".run").classList.remove("off");
          $(".skill-status").textContent = "";
        });
        s.sfx("done", redlines + 0.1);
        s.in(".rl", { at: redlines + 0.25, from: "fade", stagger: 0.25, dur: 0.4 });
        s.cursor(".rl-1 ins", { at: redlines + 1.1, dur: 0.7, press: false, then: () => $(".rl-1").classList.add("open") });
        s.in(".rl-card", { at: redlines + 1.8, from: "pop", dur: 0.4 }).sfx("pop", redlines + 1.8);
        s.cursor(".accept", { at: redlines + 2.7, dur: 0.6, then: () => $(".rl-1").classList.remove("open") });
        s.out(".rl-card", { at: redlines + 3.35, to: "shrink", dur: 0.3 });
        s.cursor(".apply", {
          at: redlines + 3.8,
          dur: 0.6,
          then: () => {
            $(".ed-plain .p1").textContent = "Her hands would not settle before";
            $(".ed-plain .p2").textContent = "and";
            $(".ed-plain").classList.add("applied");
            $(".editor").classList.remove("red");
            $(".scene-count").textContent = `${words($(".ed-plain").textContent)} words`;
          },
        });
        s.sfx("done", redlines + 4.4);
        s.cursorHide(redlines + 4.65);
      },
    },
    {
      id: "recap",
      dur: 6.8,
      say: ["Idea, outline, draft, review.", "One step at a time, and I stay the writer."],
      build(s) {
        const steps = ["Idea", "Outline", "Draft", "Review"];
        s.root.innerHTML = `
          <div class="center recap">
            <div class="path">${steps.map((step, index) => `<p class="stop"><i><u>${index + 1}</u>${CHECK}</i><b>${step}</b></p>`).join('<span class="rail"><i></i></span>')}</div>
            <h2 class="headline md">One step at a time.<br><em>I stay the writer.</em></h2>
          </div>`;
        const stops = s.$$(".stop");
        const rails = s.$$(".rail");
        s.in(stops, { at: 0.1, stagger: 0.08 });
        s.in(rails, { at: 0.2, from: "fade", stagger: 0.08 });
        [0.15, 0.75, 1.3, 1.85].forEach((offset, index) => {
          const at = s.cue(0) + offset;
          s.cls(stops[index], "done", at).sfx("tick", at);
          if (rails[index]) s.cls(rails[index], "done", at + 0.1);
        });
        s.in(splitWords(s.$(".headline")), { at: s.cue(1) - 0.1, stagger: 0.09, dur: 0.7 });
        s.sfx("done", s.cue(1));
      },
    },
    {
      id: "end",
      dur: "fill",
      min: 6,
      say: ["Storia is live, behind an access code."],
      build(s) {
        s.root.innerHTML = `
          <div class="center endcard">
            <p class="kicker">Writing workspace · live</p>
            <h2 class="headline wordmark">STORIA</h2>
            <p class="end-url"><i></i>writer.daviddemos.com</p>
            <p class="end-note">Access code required</p>
          </div>`;
        s.in(".kicker", { at: 0.2, from: "fade" });
        s.in(".headline", { at: 0.3, from: "zoom", dur: 0.9 });
        s.in(".end-url", { at: 1, from: "pop" }).sfx("pop", 1);
        s.in(".end-note", { at: 1.5, from: "fade" });
      },
    },
  ],
};
