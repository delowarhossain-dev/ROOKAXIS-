import { expect, test, type Page } from "@playwright/test";

test.use({ reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("rookaxis.desk.style",JSON.stringify({theme:"sage",show3d:false,coordinates:true}));
  });
});
const button = (page: Page, name: string) => page.getByRole("button", {name,exact:true});
const screen = (page: Page) => page.getByRole("dialog", {name:"Game film"});
const errorsFor = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  return errors;
};
async function fallback(page: Page) {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function(...args: unknown[]) {
        return args[0] === "webgl2" ? null : Reflect.apply(get, this, args);
      }
    });
  });
}

async function observeTitles(page: Page) {
  // Observe actual frames. GPU antialiasing can change pixels after a scroll.
  await page.addInitScript(() => {
    const text = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(...args) {
      if (this.canvas.matches(".screening canvas")) {
        const data = this.canvas.dataset;
        if (args[0] === "ROOKAXIS") data.caption = "";
        if (args[0] === "Mate in one") data.alpha = String(this.globalAlpha);
        data.caption += args[0] + " ";
      }
      return text.apply(this,args);
    };
  });
}

test("a film steps, pauses, changes crop and hands its exact position back to Analysis", async ({page,isMobile}) => {
  const errors = errorsFor(page);
  await page.goto("play/?mode=analysis&replay=queen");
  const dialog = screen(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".screen-subtitle")).toHaveText("Opening titles");
  await expect(dialog.getByRole("button",{name:"Play film",exact:true})).toBeEnabled({timeout:15000});
  const camera = dialog.getByRole("combobox",{name:"Camera"});
  if (await dialog.locator(".screening").getAttribute("data-stage") === "studio") await expect(camera).toHaveValue("fixed");
  await expect(button(page,isMobile?"4:5":"16:9")).toHaveAttribute("aria-pressed","true");
  await button(page,isMobile?"16:9":"4:5").click();
  await camera.selectOption("classic");
  await dialog.getByRole("combobox",{name:"Film speed"}).selectOption("2");
  await button(page,"Play film").click();
  await expect(dialog.locator(".screen-subtitle")).toContainText("1. e4");
  await button(page,"Pause film").click();
  await page.keyboard.press("End");
  await expect(dialog.locator(".screen-subtitle")).toContainText("1–0");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.locator(".screen-subtitle")).toContainText("7. Nd5#");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.locator(".screen-subtitle")).toContainText("6… Ke7");
  await button(page,"Last 8 plies").click();
  await expect(dialog.getByLabel("First move")).toHaveValue("6");
  await dialog.getByLabel("First move").selectOption("11");
  await dialog.getByRole("button",{name:"Next move",exact:true}).click();
  await expect(dialog.locator(".screen-subtitle")).toHaveText("6. Bxf7+ · Check");
  await dialog.getByRole("button",{name:/Study this position/}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).not.toHaveURL(/replay=/);
  await expect(page.locator('[data-square="f7"]')).toHaveAttribute("aria-label","White bishop f7");
  await expect(page.locator('[data-square="e8"]')).toHaveAttribute("aria-label","Black king e8");
  expect(errors).toEqual([]);
});

test("a film beginning with Black keeps the move numbers and en passant after a trim",async ({page})=>{
  const errors = errorsFor(page);
  await fallback(page);
  await page.goto("play/?mode=analysis&replay=passing");
  const dialog = screen(page);
  await expect(dialog).toContainText("3D unavailable",{timeout:15000});
  const next = dialog.getByRole("button",{name:"Next move",exact:true});
  await next.click();
  await expect(dialog.locator(".screen-subtitle")).toContainText("24… d5");
  await dialog.getByLabel("First move").selectOption("2");
  await next.click();
  await expect(dialog.locator(".screen-subtitle")).toContainText("25. exd6#");
  await dialog.getByRole("button",{name:/Study this position/}).click();
  await expect(page.locator('[data-square="d5"]')).toHaveAccessibleName("Empty d5");
  await expect(page.locator('[data-square="d6"]')).toHaveAccessibleName("White pawn d6");
  await expect(page.locator('[data-square="a5"]')).toHaveAccessibleName("White rook a5");
  expect(errors).toEqual([]);
});

test("resignation, including a zero-move game, keeps the result and a playable saved film",async ({page})=>{
  const errors = errorsFor(page);
  await fallback(page);
  await page.goto("play/?mode=computer");
  await page.getByRole("group",{name:"Opponent"}).getByRole("button",{name:"Two players"}).click();
  await button(page,"Start game").click();
  const result = page.getByRole("dialog",{name:"Game over"});
  const resign = async () => {
    await button(page,"Resign").click();
    await page.getByRole("dialog",{name:"Resign game?"}).getByRole("button",{name:"Resign",exact:true}).click();
    await expect(result).toContainText("Resignation");
  };
  await resign();
  await expect(result.getByText("Watch game film")).toHaveCount(0);
  await result.getByRole("button",{name:"Play again"}).click();
  for(const cell of ["e2","e4"]) await page.locator('[data-square="'+cell+'"]').press("Enter");
  await resign();
  await expect(result.getByText("Find the finish")).toHaveCount(0);
  await result.getByRole("button",{name:"Watch game film"}).click();
  await expect(screen(page)).toContainText("3D unavailable", {timeout:15000});
  await expect(screen(page).getByText("Find the finish")).toHaveCount(0);
  await expect(screen(page).getByLabel("Thinking time")).toHaveCount(0);
  await expect(screen(page).locator(".cut-explain")).toHaveCount(0);
  await page.keyboard.press("End");
  await expect(screen(page).locator(".screen-subtitle")).toContainText("White wins");
  await page.keyboard.press("Escape");
  await button(page,"Library").click();
  await page.locator(".archive-buttons").getByRole("button",{name:"Watch game film"}).click();
  await expect(screen(page)).toContainText("3D unavailable");
  await screen(page).getByRole("button",{name:"Next move",exact:true}).click();
  await expect(screen(page).locator(".screen-subtitle")).toHaveText("1. e4 · Pawn");
  expect(errors).toEqual([]);
});

test("a checkmated local game opens a Black-to-move puzzle and returns to the untouched archive", async ({page}) => {
  test.setTimeout(50000);
  const errors = errorsFor(page);
  await fallback(page);
  await page.goto("play/?mode=computer");
  await page.getByRole("group",{name:"Opponent",exact:true}).getByRole("button",{name:"Two players"}).click();
  await button(page,"Start game").click();
  for (const sq of ["f2","f3","e7","e5","g2","g4","d8","h4"]) {
    await page.locator('[data-square="'+sq+'"]').press("Enter");
  }
  const result = page.getByRole("dialog",{name:"Game over"});
  await expect(result).toContainText("Checkmate");
  const archive = () => page.evaluate(() => localStorage.getItem("rookaxis.desk.games"));
  await expect.poll(archive).toContain("d8h4");
  const original = await archive();
  await result.getByRole("button",{name:"Find the finish"}).click();
  const dialog = screen(page);
  const board = dialog.getByRole("group",{name:"Puzzle board"});
  await expect(dialog.locator(".finish-side")).toHaveText("Black to move · Move 2");
  await expect(dialog.getByRole("combobox",{name:"Last move"})).toHaveCount(0);
  await expect(dialog.getByRole("region",{name:"Film preview"})).toHaveCount(0);
  await expect(board.locator("[data-square]").first()).toHaveAttribute("data-square","h1");
  await expect(board.locator(".marked,.previous")).toHaveCount(0);
  await button(page,"Hint").click();
  await expect(board.locator(".marked")).toHaveAttribute("data-square","d8");
  await board.locator('[data-square="d8"]').press("Enter");
  await board.locator('[data-square="h4"]').press("Enter");
  await expect(dialog.locator(".finish-outcome")).toContainText("Solved with a hint");
  await expect(dialog.locator(".finish-outcome")).toContainText("2… Qh4#");
  await expect(board.locator('[data-square="h4"]')).toHaveAccessibleName("Black queen h4");
  await button(page,"Create puzzle clip").click();
  await expect(dialog.getByLabel("Thinking time")).toHaveValue("5");
  await expect(dialog.getByLabel("First move")).toHaveValue("4");
  await expect(dialog.getByLabel("Last move")).toHaveValue("4");
  await expect(button(page,"Flip film board")).toHaveAttribute("aria-pressed","true");
  const next = dialog.getByRole("button",{name:"Next move",exact:true});
  await expect(next).toBeEnabled({timeout:15000});
  await next.click();
  await expect(dialog.locator(".screen-subtitle")).toHaveText("Mate in one · 5s");
  await dialog.getByRole("button",{name:/Study this position/}).click();
  await expect(page.locator('[data-square="d8"]')).toHaveAccessibleName("Black queen d8");
  await expect(page.locator('[data-square="h4"]')).toHaveAccessibleName("Empty h4");
  expect(await archive()).toBe(original);
  expect(errors).toEqual([]);
});

test("castling puzzle shows a playable escape and the mate net without leaking the answer or losing edits", async ({page}) => {
  test.setTimeout(50000);
  const errors = errorsFor(page);
  await fallback(page);
  await page.goto("play/?mode=analysis&replay=castle");
  const dialog = screen(page);
  await expect(dialog).toContainText("3D unavailable",{timeout:15000});
  const speed = dialog.getByLabel("Film speed");
  const thinking = dialog.getByLabel("Thinking time");
  const subtitle = dialog.locator(".screen-subtitle");
  await thinking.selectOption("10");
  await speed.selectOption("2");
  await expect(subtitle).toHaveText("Mate in one · 10s");
  await dialog.getByRole("checkbox").check();
  await button(page,"4:5").click();
  const time = await dialog.getByLabel("Film timeline").inputValue();
  await button(page,"Find the finish").click();
  const board = dialog.getByRole("group",{name:"Puzzle board"});
  const sq = (square: string) => board.locator('[data-square="'+square+'"]');
  await expect(dialog.locator(".finish-outcome")).not.toContainText("O-O");
  await sq("e1").press("ArrowLeft");
  await expect(sq("d1")).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("k");
  await sq("h1").click();
  await sq("f1").click();
  await expect(dialog.locator(".finish-outcome")).toContainText("Check, but no mate");
  await button(page,"Play Kg2").click();
  await expect(sq("g2")).toHaveAccessibleName("Black king g2");
  await button(page,"Undo reply").click();
  await expect(sq("f3")).toHaveAccessibleName("Black king f3");
  await button(page,"Try again").click();
  await expect(dialog.locator(".finish-position")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(sq("e2")).toBeFocused();
  await sq("e1").press("Enter");
  await sq("e1").press("Escape");
  await expect(sq("e1")).toHaveAttribute("aria-pressed","false");
  await page.keyboard.press("Escape");
  await expect(button(page,"Find the finish")).toBeFocused();
  await expect(dialog.getByLabel("Film timeline")).toHaveValue(time);
  await button(page,"Find the finish").click();
  await sq("h1").click();
  await sq("f1").click();
  await button(page,"Try again").click();
  await sq("e1").click();
  await sq("g1").click();
  await expect(dialog.locator(".finish-outcome")).toContainText("Solved on retry");
  await expect(sq("f1")).toHaveAccessibleName("White rook f1");
  await dialog.locator(".finish-map").getByRole("button",{name:"g2"}).click();
  await expect(dialog.locator(".finish-flights p")).toContainText("g2 is guarded from g1");
  await expect(board.locator(".marked")).toHaveCount(2);
  await dialog.locator(".finish-map").getByRole("button",{name:"e4"}).click();
  await expect(dialog.locator(".finish-flights p")).toContainText("occupied");
  await button(page,"Back to film").click();
  await expect(button(page,"Find the finish")).toBeFocused();
  await expect(dialog.getByRole("checkbox")).toBeChecked();
  await expect(speed).toHaveValue("2");
  await expect(button(page,"4:5")).toHaveAttribute("aria-pressed","true");
  await expect(dialog.getByLabel("Film timeline")).toHaveValue(time);
  await expect(subtitle).toHaveText("Mate in one · 10s");
  await page.keyboard.press("ArrowRight");
  await expect(subtitle).toContainText("35. O-O#");
  await page.keyboard.press("ArrowLeft");
  await expect(subtitle).toHaveText("Mate in one · 10s");
  await page.keyboard.press("ArrowLeft");
  await expect(subtitle).toHaveText("Opening titles");
  expect(await dialog.evaluate(n => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});

test("Bengali underpromotion puzzle supports cancelled promotion, stalemate, retry and a guided solution", async ({page}) => {
  const errors = errorsFor(page);
  await fallback(page);
  await page.addInitScript(() => localStorage.setItem("rookaxis.lang","bn"));
  await page.goto("play/?mode=analysis&replay=fourth");
  const dialog = page.getByRole("dialog",{name:"খেলার ভিডিও"});
  await button(page,"শেষ চাল খুঁজুন").click();
  const board = dialog.locator(".finish-stage");
  const promote = async () => {
    for (const sq of ["f7","f8"]) await board.locator('[data-square="'+sq+'"]').press("Enter");
    await expect(page.getByRole("dialog",{name:"বোড়েকে কী বানাবেন?"})).toBeVisible();
  };
  await promote();
  await page.keyboard.press("Escape");
  await expect(dialog.locator(".finish-outcome")).toContainText("এক চালে মাত");
  await promote();
  await button(page,"মন্ত্রী").click();
  await expect(dialog.locator(".finish-outcome")).toContainText("স্টেলমেট");
  await button(page,"আবার চেষ্টা করুন").click();
  await button(page,"উত্তর দেখুন").click();
  await expect(dialog.locator(".finish-outcome")).toContainText("খেলায় দেওয়া চাল");
  await expect(board.locator('[data-square="f8"]')).toHaveAccessibleName("সাদা ঘোড়া f8");
  expect(await dialog.evaluate(n => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  await button(page,"ধাঁধার ভিডিও বানান").click();
  await expect(dialog.getByLabel("ভাবার সময়")).toHaveValue("5");
  await expect(dialog.locator(".screen-subtitle")).toHaveText("সূচনা");
  await dialog.getByRole("button",{name:/মাতের ব্যাখ্যা/}).click();
  await expect(dialog.locator(".screen-subtitle")).toHaveText("চেক · f8 → h7");
  await expect(dialog.getByLabel("ভিডিও টাইমলাইন")).toHaveAttribute("aria-valuetext", /ঘোড়া f8/);
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator(".screen-subtitle")).toHaveText("পথ বন্ধ · h7");
  expect(await dialog.evaluate(n => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});

test("a double check clip steps through both checks and every exit, at all speeds", async ({page}) => {
  test.setTimeout(50000);
  const errors = errorsFor(page);
  await fallback(page);
  await observeTitles(page);
  await page.goto("play/?mode=analysis&replay=duet");
  const dialog = screen(page), frame = dialog.locator("canvas");
  await expect(dialog).toContainText("3D unavailable",{timeout:15000});
  const explain = dialog.getByRole("button",{name:/Explain mate/});
  const timeline = dialog.getByLabel("Film timeline");
  const next = dialog.getByRole("button",{name:"Next move",exact:true});
  const prev = dialog.getByRole("button",{name:"Previous move",exact:true});
  const speed = dialog.getByLabel("Film speed");
  await expect(explain).toHaveAttribute("aria-pressed","false");
  const base = Number(await timeline.getAttribute("max"));
  await dialog.getByLabel("Thinking time").selectOption("10");
  await explain.click();
  await expect(explain).toHaveAttribute("aria-pressed","true");
  const checks = /^ROOKAXIS WHY MATE\? Double check (Knight b3 → a1 Rook h1|Rook h1 → a1 Knight b3) → a1 29… Nb3# $/;
  const exits = /^ROOKAXIS WHY MATE\? No escape Own pieces 2 Guarded 1 29… Nb3# $/;
  for (const rate of [2, .5, 1.5, 1]) {
    await speed.selectOption(String(rate));
    await expect(frame).toHaveAttribute("data-caption",checks);
    await expect(timeline).toHaveAttribute("aria-valuetext", /Knight b3/);
    expect(Number(await timeline.getAttribute("max"))).toBeCloseTo(base + 16 * rate);
    await next.click();
    await expect(frame).toHaveAttribute("data-caption",exits);
    await expect(timeline).toHaveAttribute("aria-valuetext", /Pawn a2 blocks the king.*Pawn b2 blocks the king.*b1 guarded by Rook h1/);
    await button(page,"Flip film board").click();
    await expect(dialog.locator(".screen-subtitle")).toHaveText("No escape · a1");
    await next.click();
    await expect(frame).toHaveAttribute("data-caption",/RESULT.*Black wins/);
    await speed.selectOption(rate === 2 ? "0.5" : "2");
    await expect(button(page,"Replay film")).toBeEnabled();
    await expect(next).toBeDisabled();
    await speed.selectOption(String(rate));
    await prev.click();
    await expect(frame).toHaveAttribute("data-caption",exits);
    await prev.click();
  }
  await prev.click();
  await expect(frame).toHaveAttribute("data-caption",/Nb3# Checkmate/);
  await prev.click();
  await expect(frame).toHaveAttribute("data-caption",/YOUR MOVE Black to move Mate in one 10/);
  await expect(frame).not.toHaveAttribute("data-caption",/Nb3|Double check|WHY MATE/);
  await next.click();
  await next.click();
  await expect(frame).toHaveAttribute("data-caption", checks);
  await explain.click();
  await expect(frame).toHaveAttribute("data-caption",/Nb3# Checkmate/);
  expect(Number(await timeline.getAttribute("max"))).toBeCloseTo(base + 10);
  await next.click();
  await expect(frame).toHaveAttribute("data-caption",/RESULT.*Black wins/);
  expect(errors).toEqual([]);
});

test("a puzzle clip conceals the answer, exports with a countdown and drops it after a trim", async ({page}) => {
  test.setTimeout(90000);
  const errors = errorsFor(page);
  await fallback(page);
  await observeTitles(page);
  await page.goto("play/?mode=analysis&replay=passing");
  const dialog = screen(page), frame = dialog.locator("canvas");
  await expect(dialog).toContainText("3D unavailable",{timeout:15000});
  const think = dialog.getByLabel("Thinking time");
  await dialog.getByLabel("First move").selectOption("2");
  await dialog.getByLabel("Film speed").selectOption("2");
  await think.selectOption("5");
  await expect(frame).toHaveAttribute("data-caption",/^ROOKAXIS YOUR MOVE White to move Mate in one 05 MOVE 25 $/);
  await expect(frame).toHaveAttribute("data-alpha","1");
  await dialog.getByRole("button",{name:"Next move",exact:true}).click();
  await expect(frame).toHaveAttribute("data-caption",/exd6# Checkmate/);
  const diagram = dialog.getByRole("button",{name:/Explain mate/});
  await diagram.click();
  await expect(frame).toHaveAttribute("data-caption",/WHY MATE\? Check Rook a5 → h5/);
  await button(page,"Export video").click();
  const render = dialog.locator(".film-render");
  await expect(render).toContainText(/Render (?:MP4|WEBM)|lacks a compatible encoder/,{timeout:20000});
  if (await render.locator("button.highlight").count()) {
    await render.locator("button.highlight").click();
    const link = render.locator("a[download]");
    await expect(link).toBeVisible({timeout:55000});
    const exported = await link.evaluate(async (anchor: HTMLAnchorElement) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      const loaded = new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(Error("The exported file could not be opened"));
      });
      video.src = anchor.href;
      await loaded;
      const info = { seconds: video.duration, width: video.videoWidth, height: video.videoHeight };
      video.removeAttribute("src");
      video.load();
      return info;
    });
    const duration = Number(await dialog.getByLabel("Film timeline").getAttribute("max")) / 2;
    // A 5 s countdown, one move at 2x, a 6 s explanation and the titles.
    expect(Math.abs(exported.seconds - duration)).toBeLessThan(.08);
    expect([exported.width,exported.height]).toEqual(await button(page,"4:5").getAttribute("aria-pressed") === "true" ? [960,1200] : [1280,720]);
    const pending = page.waitForEvent("download");
    await link.click();
    const file = await pending;
    expect(file.suggestedFilename()).toMatch(/^rookaxis-puzzle-5s-2-2\.(?:mp4|webm)$/);
    expect(await file.failure()).toBeNull();
    await think.selectOption("10");
    await expect(link).toHaveCount(0);
  } else await expect(render).toContainText("lacks a compatible encoder");
  await dialog.getByLabel("Last move").selectOption("1");
  await expect(think).toHaveCount(0);
  await expect(diagram).toHaveCount(0);
  await expect(dialog.getByLabel("Film timeline")).toHaveValue("0");
  await expect(frame).toHaveAttribute("data-caption",/ROOKAXIS REPLAY/);
  await button(page,"Whole game").click();
  await expect(think).toHaveValue("0");
  await expect(diagram).toHaveAttribute("aria-pressed","false");
  expect(errors).toEqual([]);
});

test("no WebGL or video encoder still allows private replay, sound controls, study and long clips",async ({page})=>{
  const errors = errorsFor(page);
  await fallback(page);
  await observeTitles(page);
  await page.addInitScript(()=>Object.defineProperty(window,"VideoEncoder",{value:undefined,configurable:true}));
  await page.goto("play/?mode=analysis");
  await button(page,"Import").click();
  const game = '[White "A long private name"]\n[Black "Secret opponent"]\n\n' +
    Array.from({length:16},(_,i) => (2*i+1)+". Nf3 Nf6 "+(2*i+2)+". Ng1 Ng8").join(" ");
  await page.locator("#notation").fill(game);
  await button(page,"Open position").click();
  await button(page,"Watch game film").click();
  const dialog = screen(page);
  await expect(dialog).toContainText("3D unavailable",{timeout:15000});
  await expect(dialog.getByRole("checkbox")).not.toBeChecked();
  const frame = dialog.locator("canvas");
  await expect(frame).toHaveAttribute("data-caption",/White versus Black/);
  await expect(frame).not.toHaveAttribute("data-caption",/Secret|private/);
  await dialog.getByRole("checkbox").check();
  // Portrait titles can end in an ellipsis at different glyphs on Linux and Windows.
  await expect(frame).toHaveAttribute("data-caption",/A long private(?: name|(?: n(?:am?)?)?…) versus Secret opponent/);
  await dialog.getByRole("checkbox").uncheck();
  await expect(frame).toHaveAttribute("data-caption",/White versus Black/);
  await expect(frame).not.toHaveAttribute("data-caption",/Secret|private/);
  await button(page,"Film sound").click();
  await expect(button(page,"Film sound")).toHaveAttribute("aria-pressed","true");
  await button(page,"Export video").click();
  await expect(dialog).toContainText("90 seconds");
  await button(page,"Last 8 plies").click();
  await expect(dialog).toContainText("lacks a compatible encoder");
  await expect(dialog.locator(".film-render a")).toHaveCount(0);
  await button(page,"Play film").click();
  await expect(button(page,"Pause film")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(screen(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Bengali film fits the viewport and one-move clips can be interrupted or downloaded", async ({page})=>{
  test.setTimeout(65000);
  const errors = errorsFor(page);
  await fallback(page);
  await page.addInitScript(()=>localStorage.setItem("rookaxis.lang","bn"));
  await page.goto("play/?mode=analysis&replay=square");
  const modal = page.getByRole("dialog",{name:"খেলার ভিডিও"});
  await expect(modal).toContainText("২ডি চালু আছে",{timeout:15000});
  await button(page,"ভিডিও তৈরি করুন").click();
  await expect(modal.locator(".film-render button.highlight,.film-render p[role=status]").first()).toBeVisible();
  await expect(modal.locator(".film-render")).not.toContainText("যাচাই হচ্ছে",{timeout:20000});
  if(await modal.locator(".film-render button.highlight").count()){
    const start = modal.locator(".film-render button.highlight");
    await start.click();
    await button(page,"বাতিল করুন").click();
    await expect(start).toBeVisible({timeout:10000});
    await expect(modal.locator("a[download]")).toHaveCount(0);
    await button(page,"একটি চাল").click();
    await modal.locator(".screen-switches select").selectOption("2");
    await start.click();
    const link = modal.locator("a[download]");
    await expect(link).toBeVisible({timeout:35000});
    const pending = page.waitForEvent("download");
    await link.click();
    const file = await pending;
    expect(file.suggestedFilename()).toMatch(/^rookaxis-1-1\.(?:mp4|webm)$/);
    expect(await file.failure()).toBeNull();
    await modal.getByRole("checkbox").check();
    await expect(link).toHaveCount(0);
  } else await expect(modal).toContainText("এনকোডার নেই");
  expect(await modal.evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  expect(errors).toEqual([]);
});
