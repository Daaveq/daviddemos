// Stay a little: the 90-second explainer.
// The interface is a recreation of the real pixel calendar page with invented
// dates and an invented guest. Nothing here is real availability.

import { browser, splitWords } from "../kit.js";

const WEEK = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
// March 2027 starts on a Monday, so the grid needs no offset.
const month = (marks) =>
  Array.from({ length: 31 }, (_, index) => {
    const day = index + 1;
    const kind = marks[day] || "available";
    return `<i class="day ${kind}" data-day="${day}"><span>${day}</span></i>`;
  }).join("");
const spread = (kinds) => {
  const marks = {};
  for (const [kind, days] of Object.entries(kinds)) for (const day of days) marks[day] = kind;
  return marks;
};
const STOCKHOLM = spread({ home: [1, 2, 22, 23], booked: [5, 6, 7, 27, 28], hosted: [8, 9, 15], together: [12, 13, 14], event: [20, 21] });
const AMSTERDAM = spread({ home: [3, 4, 5, 17, 18], booked: [10, 11, 12, 13], hosted: [1, 2, 24, 25], together: [26, 27, 28], event: [6] });

const card = (id, owner, player, line, marks) => `
  <article class="cal ${id}">
    <div class="cal-bar"><span><i></i><i></i><i></i></span><b>${owner}.HOME</b></div>
    <div class="cal-host"><i class="sprite ${id}"></i><div><small>PLAYER ${player}</small><h3>${owner}</h3><p>${line}</p></div></div>
    <div class="cal-week">${WEEK.map((day) => `<span>${day}</span>`).join("")}</div>
    <div class="cal-days">${month(marks)}</div>
    <div class="cal-pick"><span class="pick-text">Pick a check-in day.</span><button class="px-btn pick-btn off">REQUEST STAY</button></div>
  </article>`;

const check = `<svg viewBox="0 0 16 16"><path d="M2 8.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"/></svg>`;

export default {
  id: "stay",
  name: "Stay a little",
  number: "01 / 07",
  accent: "#5f8a4e",
  accent2: "#e6b8a8",
  bg: ["#f7f2e1", "#e3dcc2"],
  ink: "#2c352e",
  score: { bpm: 100, transpose: 0 },
  // Paced to the voice: every action hangs off a narration cue and there is no fill
  // scene, so the film is as long as the narration needs (about 65 s), not a fixed 90.
  scenes: [
    {
      id: "intro",
      dur: 0,
      music: 0,
      say: ["Sophie and I have two apartments. One in Stockholm, and one in Amsterdam.", "And a group of friends who love to visit."],
      build(s) {
        s.root.innerHTML = `
          <div class="center">
            <p class="kicker">Apartment sharing</p>
            <h1 class="headline px-head">Two homes.<br><em>One friend group.</em></h1>
            <div class="homes">
              <div class="home-chip stockholm"><i class="sprite stockholm"></i><div><b>DAVID.HOME</b><span>Stockholm</span></div></div>
              <div class="home-chip amsterdam"><i class="sprite amsterdam"></i><div><b>SOPHIE.HOME</b><span>Amsterdam</span></div></div>
            </div>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(splitWords(s.$(".headline")), { at: 0.2, stagger: 0.09, dur: 0.6 });
        s.in(".home-chip.stockholm", { at: s.cue(0) + 2, from: "pop", dur: 0.45 }).sfx("pop", s.cue(0) + 2);
        s.in(".home-chip.amsterdam", { at: s.cue(0) + 3.2, from: "pop", dur: 0.45 }).sfx("pop", s.cue(0) + 3.2);
        s.anim(".homes", [{ translate: "0 0" }, { translate: "0 -8px" }, { translate: "0 0" }], { at: s.cue(1), dur: 1.2, ease: "ease-in-out" });
      },
    },
    {
      id: "chat",
      dur: 0,
      say: ["Which used to mean a lot of messages.", "Are you home that week? Is the place free? Can we stay?"],
      build(s) {
        const bubbles = [
          ["l", "Are you home that week?"],
          ["r", "Which week?"],
          ["l", "Is the Amsterdam place free in March?"],
          ["l", "Can we stay Friday to Monday?"],
          ["r", "Let me check with Sophie"],
          ["l", "Any news?"],
          ["l", "Who has the spare keys?"],
        ];
        s.root.innerHTML = `
          <h2 class="topline">It used to be <em>a group chat.</em></h2>
          <div class="chat">${bubbles.map(([side, text]) => `<p class="bub ${side}">${text}</p>`).join("")}</div>`;
        s.in(".topline", { at: 0.05, dur: 0.5 });
        // The pile grows through both lines and is complete just before the scene ends.
        const start = s.cue(0) + 0.25;
        const gap = (s.cueEnd(1) - 0.5 - start) / (bubbles.length - 1);
        s.$$(".bub").forEach((bubble, index) => {
          const at = start + index * gap;
          s.cls(bubble, "on", at).sfx(index % 2 ? "soft" : "pop", at);
        });
      },
    },
    {
      id: "app",
      dur: 0,
      tail: 0.7,
      music: 2,
      say: [
        "So I built Stay a little. One page, two calendars, synced with our own Google calendars.",
        "Friends get in with a code.",
        "Each home has its own calendar.",
        "Green nights are free.",
        "Grey means the host is home, but you can still stay.",
        "And blue means we're both in town, so come hang out.",
        "To book, pick a check-in and a check-out.",
        "Add your name and how many are coming, and send the request.",
        "The nights turn yellow while they wait.",
        "Then Sophie and I both get asked. The stay is only confirmed when we've both said yes.",
        "After that, you get a welcome note with what you need for the stay.",
      ],
      build(s) {
        s.root.innerHTML = `
          <h2 class="topline"><span class="step-chip"><b>1</b>Friends only</span></h2>
          <div class="cam">
            ${browser(
              "stayalittle.daviddemos.com",
              `
              <header class="px-top"><b>stay a little</b><span>DAVID + SOPHIE'S LITTLE CORNER OF THE WORLD</span></header>
              <section class="gate">
                <small>TWO HOMES. ONE FRIEND GROUP.</small>
                <h2>STAY A LITTLE</h2>
                <p>Enter the friends code to see available dates.</p>
                <div class="gate-form"><label>Friends code</label><div class="field code"><span></span></div><button class="px-btn gate-btn">OPEN CALENDARS</button></div>
              </section>
              <section class="cals">
                <div class="cal-tools"><small>CHOOSE YOUR NEXT SIDE QUEST</small><b>MARCH 2027</b><span></span></div>
                <div class="cal-row">
                  ${card("stockholm", "DAVID", "01", "A spare key to Stockholm.", STOCKHOLM)}
                  ${card("amsterdam", "SOPHIE", "02", "Your little Amsterdam base.", AMSTERDAM)}
                </div>
              </section>
              <div class="veil"></div>
              <div class="dlg request">
                <div class="dlg-bar"><b>NEW SIDE QUEST</b></div>
                <div class="dlg-in">
                  <h3>DAVID.HOME</h3>
                  <p class="dates">16 to 19 March · 3 nights</p>
                  <label>Your name</label><div class="field name"><span></span></div>
                  <label>Guests</label><div class="field guests"><span></span></div>
                  <button class="px-btn send-btn">SEND REQUEST</button>
                </div>
              </div>
              <div class="dlg hosts">
                <div class="dlg-bar"><b>PLANS IN PROGRESS</b></div>
                <div class="dlg-in">
                  <p class="dates">16 to 19 March · Alex + 1</p>
                  <div class="host-row david"><i class="sprite stockholm"></i><b>DAVID</b><em>WAITING</em></div>
                  <div class="host-row sophie"><i class="sprite amsterdam"></i><b>SOPHIE</b><em>WAITING</em></div>
                  <div class="both">${check}<b>BOTH HOSTS ACCEPTED</b></div>
                </div>
              </div>
              <div class="dlg note">
                <div class="dlg-bar"><b>WELCOME NOTE</b></div>
                <div class="dlg-in">
                  <h3>SEE YOU IN STOCKHOLM</h3>
                  <ul><li><b>GETTING IN</b><u></u><u class="short"></u></li><li><b>THE NEIGHBOURHOOD</b><u></u><u class="short"></u></li><li><b>HOUSE NOTES</b><u></u></li></ul>
                </div>
              </div>
              <div class="toast"></div>`,
              "px-win",
            )}
          </div>`;

        const [, people, calendar, green, grey, blue, pick, form, pending, approve, note] = Array.from({ length: 11 }, (_, index) => s.cue(index));
        const day = (number, home = "stockholm") => s.$(`.cal.${home} [data-day="${number}"]`);
        const chip = (number, text, at) => s.swap(".topline", `<span class="step-chip"><b>${number}</b>${text}</span>`, at);
        // A label stays up for as long as its line is spoken.
        const point = (number, text, line) => {
          const dur = s.cueEnd(line) - s.cue(line) - 0.05;
          s.callout(day(number), text, { at: s.cue(line) + 0.05, dur, side: "right" });
          s.ring(day(number), { at: s.cue(line) + 0.05, dur, pad: 6, radius: 4 });
        };

        // 1. The gate: typed and opened while "Friends get in with a code" is said.
        s.in(".topline", { at: 0.1, dur: 0.5 });
        s.in(".win", { at: 0.1, from: "zoom", dur: 0.8 }).sfx("whoosh", 0.1);
        s.cursor(".field.code", { at: people - 0.7, dur: 0.55, ax: 0.2 });
        s.cls(".field.code", "focus", people - 0.15);
        s.type(".field.code span", "••••••••", { at: people - 0.1, cps: 16 });
        s.cursor(".gate-btn", { at: people + 0.45, dur: 0.4 });
        s.at(people + 0.85, () => s.$(".win").classList.add("open"));
        s.sfx("done", people + 0.85);
        s.in(".cal", { at: people + 0.9, stagger: 0.1, dur: 0.6 });
        s.cursorHide(people + 1);

        // 2. Reading the calendar: one colour per line.
        chip(2, "Read the calendar", calendar - 0.2);
        s.camera(".cal.stockholm .cal-days", { at: calendar + 0.3, dur: 1, scale: 1.55, ax: 0.42, ay: 0.52 });
        point(10, "Free night", 3);
        point(9, "Host is home. Still bookable.", 4);
        point(14, "Both hosts in town", 5);

        // 3. Picking nights, on "check-in" and "check-out".
        chip(3, "Request your nights", pick - 0.1);
        s.camera(".cal.stockholm", { at: pick + 0.15, dur: 0.8, scale: 1.3, ax: 0.5, ay: 0.5 });
        s.cursor(day(16), { at: pick + 1, dur: 0.45, then: (el) => el.classList.add("selected") });
        s.text(".cal.stockholm .pick-text", "Check-in 16 March. Now pick a check-out.", pick + 1.45);
        s.cursor(day(19), {
          at: pick + 1.6,
          dur: 0.45,
          then: () => {
            [16, 17, 18].forEach((number) => day(number).classList.add("selected"));
            day(19).classList.add("checkout");
            s.$(".cal.stockholm .pick-text").textContent = "16 to 19 March · 3 nights";
            s.$(".cal.stockholm .pick-btn").classList.remove("off");
          },
        });
        s.sfx("pop", pick + 2.05);
        s.cursor(".cal.stockholm .pick-btn", { at: form - 0.6, dur: 0.45 });
        s.cursorHide(form - 0.1);
        s.camera(null, { at: form - 0.1, dur: 0.7 });
        s.cls(".win", "ask", form - 0.05);
        s.in(".dlg.request", { at: form, from: "pop", dur: 0.4 });
        s.cls(".field.name", "focus", form + 0.4, form + 1.15);
        s.type(".field.name span", "Alex", { at: form + 0.5, cps: 10 });
        s.cls(".field.guests", "focus", form + 1.15, form + 1.9);
        s.type(".field.guests span", "2", { at: form + 1.4, cps: 6 });
        s.cursor(".send-btn", { at: form + 1.9, dur: 0.5 });

        // 4. Pending, then both hosts.
        chip(4, "Both hosts approve", pending - 0.3);
        s.out(".dlg.request", { at: pending - 0.3, to: "shrink", dur: 0.3 });
        s.uncls(".win", "ask", pending - 0.25);
        s.cursorHide(pending - 0.25);
        s.at(pending, () => {
          [16, 17, 18].forEach((number) => (day(number).className = "day pending"));
          day(19).classList.remove("checkout");
          s.$(".toast").textContent = "Request sent. Waiting for David and Sophie.";
          s.$(".toast").classList.add("show");
        });
        s.sfx("pop", pending);
        s.camera(".cal.stockholm .cal-days", { at: pending + 0.05, dur: 0.75, scale: 1.4, ax: 0.5, ay: 0.5 });
        s.ring([day(16)], { at: pending + 0.85, dur: 0.95, pad: 6, radius: 4 });
        s.camera(null, { at: approve - 0.35, dur: 0.7 });
        s.uncls(".toast", "show", approve - 0.3);
        s.cls(".win", "ask", approve + 0.1);
        s.in(".dlg.hosts", { at: approve + 0.15, from: "pop", dur: 0.4 });
        const accept = (who, at) => {
          s.at(at, () => {
            const row = s.$(`.host-row.${who}`);
            row.classList.add("yes");
            row.querySelector("em").innerHTML = `${check} ACCEPTED`;
          });
          s.sfx("pop", at);
        };
        const spoken = s.cueEnd(9) - approve;
        accept("david", approve + spoken * 0.48);
        accept("sophie", approve + spoken * 0.68);
        s.cls(".both", "show", approve + spoken * 0.88).sfx("done", approve + spoken * 0.88);
        s.at(approve + spoken * 0.88, () => [16, 17, 18].forEach((number) => (day(number).className = "day booked mine")));

        // 5. The welcome note.
        chip(5, "Welcome", note - 0.25);
        s.out(".dlg.hosts", { at: note - 0.3, to: "shrink", dur: 0.3 });
        s.in(".dlg.note", { at: note, from: "pop", dur: 0.4 }).sfx("pop", note);
        s.in(".dlg.note li", { at: note + 0.35, stagger: 0.22, from: "right", dur: 0.5 });
      },
    },
    {
      id: "recap",
      dur: 0,
      tail: 1,
      say: ["No spreadsheet. No group chat. No fees.", "Just friends."],
      build(s) {
        s.root.innerHTML = `
          <div class="center recap">
            <p class="strike"><span>Spreadsheet</span><span>Group chat</span><span>Fees</span></p>
            <h2 class="headline px-head"><em>Just friends.</em></h2>
          </div>`;
        const words = s.$$(".strike span");
        const spoken = s.cueEnd(0) - s.cue(0);
        s.in(words, { at: 0.05, stagger: 0.08, dur: 0.45 });
        [0.2, 0.52, 0.84].forEach((share, index) => s.cls(words[index], "gone", s.cue(0) + spoken * share).sfx("tick", s.cue(0) + spoken * share));
        s.in(".headline", { at: s.cue(1) - 0.1, from: "pop", dur: 0.5 }).sfx("done", s.cue(1));
      },
    },
    {
      id: "end",
      dur: 0,
      tail: 2.6,
      say: ["Stay a little is live, for friends who have the code."],
      build(s) {
        s.root.innerHTML = `
          <div class="center endcard">
            <p class="kicker">Apartment sharing · live</p>
            <h2 class="headline px-head">Stay a little</h2>
            <p class="end-url"><i></i>stayalittle.daviddemos.com</p>
            <p class="end-note">Friends code required</p>
          </div>`;
        s.in(".kicker", { at: 0.1, from: "fade", dur: 0.4 });
        s.in(".headline", { at: 0.15, from: "zoom", dur: 0.7 });
        s.in(".end-url", { at: 0.7, from: "pop", dur: 0.45 }).sfx("pop", 0.7);
        s.in(".end-note", { at: 1.1, from: "fade", dur: 0.4 });
      },
    },
  ],
};
