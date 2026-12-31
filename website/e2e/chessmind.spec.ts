import { test, expect, type Page } from "@playwright/test";
import { filmLessons, lessonStart } from "../lib/film-lessons";

test.use({reducedMotion:"reduce"});

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem("rookaxis.desk.style",JSON.stringify({theme:"sage",show3d:false,coordinates:true}));
  });
});

// Serve exactly the static export on a Pages origin. No test-only flags enter the app.
async function publicStudy(page: Page, baseURL: string) {
  const published = new URL(baseURL);
  const local = published.origin;
  published.protocol = "https:";
  published.host = "rookaxis-test.github.io";
  published.port = "";
  const apiCalls:string[] = [];
  const errors:string[] = [];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route(published.origin+"/**",async route=>{
    const url = new URL(route.request().url());
    if (url.pathname.includes("/api/")) {
      apiCalls.push(url.pathname);
      return route.fulfill({status:404,body:"No service"});
    }
    const response = await route.fetch({url:local+url.pathname+url.search});
    await route.fulfill({response});
  });
  return {play:published.href+"play/",apiCalls,errors};
}

test("a film leads to real on-device Stockfish and a reversible, playable line", async ({page,baseURL}) => {
  const {play,apiCalls,errors} = await publicStudy(page,baseURL!);
  await page.goto(play+"?mode=training&n=3");
  await page.getByRole("button",{name:"Explore this position in ChessMind"}).click();
  await expect(page.locator(".mind-online")).toContainText("On this device");
  await expect(page.locator('[data-square="d1"]')).toHaveAttribute("aria-label","Black bishop d1");
  const explain = page.getByRole("button",{name:"Explain position"});
  await explain.click();
  const first = page.locator(".mind-lines button").first();
  await expect(first).toContainText("Bxf7+",{timeout:20000});
  await expect(first).toContainText("M2");
  await expect(page.locator(".mind-prose")).toContainText("forces Ke7");
  await expect(page.locator(".mind-prose")).toContainText("the knight on d5 checks the king on e7");
  await expect(page.locator(".mind-prose")).not.toContainText("develop minor pieces");
  await first.click();
  await expect(page.locator(".mind-steps")).toBeFocused();
  await expect(page.locator('[data-square="f7"]')).toHaveAttribute("aria-label","White bishop f7");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-square="e7"]')).toHaveAttribute("aria-label","Black king e7");
  await page.getByRole("button",{name:"Next move",exact:true}).click();
  await expect(page.locator(".mind-steps")).toContainText("checkmate");
  await page.getByRole("button",{name:"Back to position"}).click();
  await expect(page.locator('[data-square="c4"]')).toHaveAttribute("aria-label","White bishop c4");
  await expect(first).toBeFocused();
  await first.click();
  await page.getByRole("button",{name:"Keep moves"}).click();
  await expect(page.locator(".mind-answer")).toHaveCount(0);
  await expect(page.locator('[data-square="f7"]')).toHaveAttribute("aria-label","White bishop f7");
  await page.getByRole("button",{name:"Undo move"}).click();
  await page.getByRole("button",{name:"Make a plan"}).click();
  await expect(page.locator(".mind-answer h3")).toContainText("A plan",{timeout:15000});
  await page.getByRole("button",{name:/Analyse this position/}).click();
  await expect(page.locator(".fen-row code")).toHaveText(lessonStart(filmLessons[0]));
  await page.getByRole("button",{name:/Ask ChessMind/}).click();
  await expect(page.locator('[data-square="d1"]')).toHaveAttribute("aria-label","Black bishop d1");
  expect(apiCalls).toEqual([]);
  expect(errors).toEqual([]);
});

test("the castle study compares the rook check and castle in the on-device engine and plays the mate", async ({page,baseURL}) => {
  const {play,apiCalls,errors} = await publicStudy(page,baseURL!);
  await page.goto(play+"?mode=coach&n=7");
  const tile = (square:string) => page.locator('[data-square="'+square+'"]');
  await expect(tile("e1")).toHaveAccessibleName("White king e1");
  await page.getByRole("button",{name:"Explain position"}).click();
  const line = page.locator(".mind-lines button").first();
  await expect(line).toContainText("O-O#",{timeout:20000});
  await expect(page.locator(".mind-prose")).toContainText("After Rf1+, Black can play Kg2");
  await line.click();
  await expect(tile("g1")).toHaveAccessibleName("White king g1");
  await expect(tile("f1")).toHaveAccessibleName("White rook f1");
  await expect(page.locator(".mind-steps")).toContainText("Checkmate.");
  expect(apiCalls).toEqual([]);
  expect(errors).toEqual([]);
});

test("Counterpoint keeps Black at the bottom in Studio, analysis, replay and on-device coaching",async ({page,baseURL})=>{
  test.setTimeout(65000);
  const {play,apiCalls,errors} = await publicStudy(page,baseURL!);
  const duet = filmLessons.find(lesson => lesson.slug === "duet")!;
  const orientation = () => expect(page.locator(".chess-board [data-square]").first()).toHaveAttribute("data-square","h1");
  const square = (name:string) => page.locator('[data-square="'+name+'"]');
  await page.goto(play+"?mode=training&n=8&board=studio");
  await expect(page.locator(".lesson-panel h2")).toContainText(duet.title[0]);
  await expect(page.locator(".ready-hint")).toHaveText("Black to move");
  await orientation();
  await square("c1").press("Enter");
  await square("d3").press("Enter");
  await expect(page.locator(".lesson-panel h2")).toContainText("White blocks");
  await page.getByRole("button",{name:"Analyse this attempt"}).click();
  await expect(square("f1")).toHaveAccessibleName("White rook f1");
  await orientation();
  await page.goto(play+"?mode=training&n=8");
  await square("c1").click();
  await square("b3").click();
  await page.getByRole("button",{name:"Analyse the full line"}).click();
  await expect(page.locator(".fen-row code")).toHaveText(lessonStart(duet));
  await orientation();
  await page.goto(play+"?mode=analysis&replay=duet");
  await expect(page.locator(".fen-row code")).toHaveText(lessonStart(duet));
  await orientation();
  await page.goto(play+"?mode=coach&n=8");
  await expect(page.locator(".mind-online")).toContainText("On this device");
  await orientation();
  await page.getByRole("button",{name:"Explain position"}).click();
  const first = page.locator(".mind-lines button").first();
  await expect(first).toContainText("Nb3#",{timeout:20000});
  await expect(page.locator(".mind-prose")).toContainText("gives double check");
  await expect(page.locator(".mind-prose")).toContainText("knight on b3");
  await expect(page.locator(".mind-prose")).toContainText("rook on h1");
  await first.click();
  await expect(page.locator(".mind-steps")).toContainText("Checkmate.");
  await expect(square("b3")).toHaveAccessibleName("Black knight b3");
  expect(apiCalls).toEqual([]);
  expect(errors).toEqual([]);
});

test("the en passant film preserves the one-turn capture through training, analysis and ChessMind", async ({page,baseURL}) => {
  const {play,apiCalls,errors} = await publicStudy(page,baseURL!);
  const passing = filmLessons.find(lesson => lesson.slug === "passing")!;
  await page.goto(play+"?mode=training&n=6");
  await expect(page.locator(".lesson-panel h2")).toContainText(passing.title[0]);
  const tile = (square:string) => page.locator('[data-square="'+square+'"]');
  await expect(tile("d5")).toHaveAccessibleName("Black pawn d5");
  await tile("e5").click();
  await expect(tile("d6")).toHaveAccessibleName("Empty d6, legal move");
  await tile("d6").click();
  await expect(page.locator(".lesson-line")).toHaveText("exd6#");
  await expect(tile("d5")).toHaveAccessibleName("Empty d5");
  await expect(tile("d6")).toHaveAccessibleName("White pawn d6");
  await page.getByRole("button",{name:"Analyse the full line"}).click();
  await expect(page.locator(".fen-row code")).toHaveText(lessonStart(passing));
  await page.getByRole("button",{name:/Ask ChessMind/}).click();
  await page.getByRole("button",{name:"Explain position"}).click();
  const line = page.locator(".mind-lines button").first();
  await expect(line).toContainText("exd6#",{timeout:20000});
  await expect(page.locator(".mind-prose")).toContainText("takes the pawn on d5 en passant");
  await expect(page.locator(".mind-prose")).toContainText("the rook on a5 checks the king on h5");
  await line.click();
  await expect(tile("d5")).toHaveAccessibleName("Empty d5");
  await expect(page.locator(".mind-steps")).toContainText("Checkmate.");
  expect(apiCalls).toEqual([]);
  expect(errors).toEqual([]);
});

test("the same film can be restored after a reset or import, without an old answer",async({page,baseURL})=>{
  const {play,errors} = await publicStudy(page,baseURL!);
  await page.goto(play+"?mode=coach&n=3");
  const select = page.locator(".mind-library select").first();
  const d1 = page.locator('[data-square="d1"]');
  await expect(d1).toHaveAttribute("aria-label","Black bishop d1");
  await page.getByRole("button",{name:"New board"}).click();
  await expect(d1).toHaveAttribute("aria-label","White queen d1");
  await expect(select).toHaveValue("");
  await select.selectOption("3");
  await expect(d1).toHaveAttribute("aria-label","Black bishop d1");
  await page.locator("#mind-import").fill("7k/6Q1/5K2/8/8/8/8/8 b - - 0 1");
  await page.getByRole("button",{name:"Load position"}).click();
  await page.getByRole("button",{name:"Explain position"}).click();
  await expect(page.locator(".mind-prose")).toContainText("Checkmate");
  await select.selectOption("3");
  await expect(d1).toHaveAttribute("aria-label","Black bishop d1");
  await expect(page.locator(".mind-answer")).toHaveCount(0);
  await expect(page.locator(".mind-steps")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Bengali underpromotion, draw history and unavailable contributions on Pages", async ({page,baseURL}) => {
  const {play,apiCalls,errors} = await publicStudy(page,baseURL!);
  await page.addInitScript(()=>localStorage.setItem("rookaxis.lang","bn"));
  await page.goto(play+"?mode=coach&n=4");
  const ask = page.locator(".mind-task .highlight");
  await expect(page.locator(".mind-online")).toContainText("এই ডিভাইসে");
  await ask.click();
  const first = page.locator(".mind-lines button").first();
  await expect(first).toContainText("f8=N#",{timeout:20000});
  await expect(page.locator(".mind-prose")).toContainText("স্টেলমেট");
  await first.click();
  await expect(page.locator(".mind-steps")).toContainText("কিস্তিমাত");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.locator(".mind-steps .highlight").click();
  await ask.click();
  await expect(page.locator(".mind-prose")).toContainText("কিস্তিমাত");
  await expect(page.locator(".mind-lines")).toHaveCount(0);
  await page.locator("#mind-import").fill("1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 *");
  await page.locator(".mind-position button").first().click();
  await ask.click();
  await expect(page.locator(".mind-prose")).toContainText("একই অবস্থান তিনবার");
  await page.locator(".mind-navigation button").nth(2).click();
  await expect(page.locator(".mind-device-data")).toContainText("স্টাডি সার্ভার");
  await expect(page.locator(".mind-consent")).toHaveCount(0);
  expect(apiCalls).toEqual([]);
  expect(errors).toEqual([]);
});

test("cancel during engine startup and change position without a stale result", async ({page,baseURL})=>{
  const {play,errors} = await publicStudy(page,baseURL!);
  let resume!:()=>void;
  const wait = new Promise<void>(resolve=>{resume=resolve;});
  await page.route("**/engine/*.wasm",async route=>{await wait;await route.fallback();});
  await page.goto(play+"?mode=coach");
  const explain = page.getByRole("button",{name:"Explain position"});
  const loading = page.waitForRequest("**/engine/*.wasm");
  await explain.click();
  await loading;
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(explain).toBeEnabled();
  await page.locator(".mind-library select").first().selectOption("4");
  resume();
  await expect(page.locator(".mind-answer")).toHaveCount(0);
  await explain.click();
  await expect(page.locator(".mind-lines button").first()).toContainText("f8=N#",{timeout:20000});
  expect(errors).toEqual([]);
});

test("a server fair-play refusal cannot activate the client engine",async ({page})=>{
  const engines:string[] = [];
  page.on("request",req=>{if(req.url().includes("/engine/"))engines.push(req.url());});
  await page.route("**/api/v1/me",route=>route.fulfill({json:null}));
  await page.route("**/api/chessmind/**",route=>{
    const path = new URL(route.request().url()).pathname;
    if(path.endsWith("/analyze"))return route.fulfill({status:403,json:{error:"Finish your live game first."}});
    if(path.endsWith("/session"))return route.fulfill({json:{consent:false}});
    return route.fulfill({json:path.endsWith("/status")?{engine:{name:"Stockfish",available:true},policy:null}:{items:[]}});
  });
  await page.goto("play/?mode=coach&n=3");
  await expect(page.locator(".mind-online")).toContainText("Study service connected");
  await page.getByRole("button",{name:"Explain position"}).click();
  await expect(page.locator(".mind-error")).toContainText("Finish your live game first.");
  await expect(page.locator(".mind-answer")).toHaveCount(0);
  expect(engines).toEqual([]);
});
