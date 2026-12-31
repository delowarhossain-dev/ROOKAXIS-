import {expect, test, type Locator, type Page} from "@playwright/test";
import {filmOrder, films, filmFiles, filmStudy} from "../lib/films";

test.use({reducedMotion:"reduce"});

async function canPlay(page: Page) {
  return page.evaluate(() => !!document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"'));
}

test("a cold deep link cannot start the default chapter before the film menu is ready", async ({page, isMobile}) => {
  let resume!: () => void;
  const gate = new Promise<void>(done => { resume = done; });
  await page.route(/\/_next\/static\/.*\.js(?:\?|$)/, async route => {
    await gate;
    await route.continue();
  });
  const strip = page.locator("#film");
  const cue = strip.locator(".film-chapters button").filter({hasText:"Your move"});
  try {
    await page.goto("?film=castle&solve=1#film", {waitUntil:"commit"});
    await expect(strip).toHaveAttribute("aria-busy","true");
    await expect(page.locator(".hero-film-preview")).toBeDisabled();
    await expect(strip.locator(".film-cover")).toBeDisabled();
    await expect(cue).toBeDisabled();
    await expect(strip.locator(".film-play-board a").first()).not.toHaveAttribute("href",/.+/);
  } finally {
    resume();
  }
  await (isMobile ? cue.tap() : cue.click());
  const player = page.locator(".film-player");
  await expect(player.getByRole("switch")).toBeChecked();
  await expect(player.locator("video")).toHaveAttribute("src", new RegExp(filmFiles("castle", !!isMobile).movie + "$"));
  if (await canPlay(page)) {
    await expect(player.locator(".film-puzzle")).toBeVisible({timeout:15000});
    expect(await player.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(films.castle.decision, 1);
  }
});

test("films are opt-in, addressable and linked to each playable board", async ({page, isMobile, request}) => {
  const movies: string[] = [];
  page.on("request", req => { if (req.url().endsWith(".mp4")) movies.push(req.url()); });
  await page.goto("?film=fourth#film");
  const options = page.locator(".film-programme button");
  await expect(options.nth(1)).toHaveAttribute("aria-pressed","true");
  for (const [i, id] of filmOrder.entries()) {
    await options.nth(i).click();
    const files = filmFiles(id, !!isMobile);
    await expect(options.nth(i)).toHaveAttribute("aria-pressed","true");
    await expect(page.locator(".film-cover")).toHaveAccessibleName(new RegExp(films[id].title[0]));
    await expect.poll(() => page.locator(".film-cover img").evaluate((img: HTMLImageElement) => img.currentSrc)).toContain(files.poster);
    await expect(page.locator(".film-play-board a").first()).toHaveAttribute("href", new RegExp("/play/\\?" + filmStudy(id).slice(1) + "$"));
    const response = await request.get(files.movie.slice(1), {headers:{Range:"bytes=0-31"}});
    expect(response.status()).toBe(206);
    expect(response.headers()["content-range"]).toMatch(/^bytes 0-31\/[0-9]+$/);
    expect((await response.body()).toString("ascii", 4, 8)).toBe("ftyp");
    const captions = await request.get(files.captions.slice(1) + "-bn.vtt");
    expect(captions.headers()["content-type"]).toContain("text/vtt");
    expect(await captions.text()).toMatch(/[\u0980-\u09ff]/);
  }
  expect(movies).toEqual([]);
  await page.locator(".film-play-board a").first().click();
  await expect(page.locator(".lesson-panel h2")).toContainText(films[filmOrder.at(-1)!].title[0]);
  await page.locator(".lesson-panel a").click();
  await expect(page.locator(".film-programme button").last()).toHaveAttribute("aria-pressed","true");
});

test("a failed film stays recoverable with a direct URL and a playable study", async ({page, isMobile}) => {
  const url = filmFiles("fourth", !!isMobile).movie;
  await page.route("**/*.mp4", route => route.abort());
  await page.goto("?film=fourth#film");
  await expect(page.locator(".film-programme button").nth(1)).toHaveAttribute("aria-pressed","true");
  await page.locator(".film-cover").click();
  await expect(page.locator(".film-player")).toHaveAttribute("data-playback","error");
  await expect(page.locator(".film-status a")).toHaveAttribute("href", new RegExp(url + "$"));
  await expect(page.getByRole("button",{name:"Retry video"})).toBeVisible();
  await expect(page.locator(".film-play-board a").first()).toBeVisible();
  await page.unroute("**/*.mp4");
  if (await canPlay(page)) {
    await page.getByRole("button",{name:"Retry video"}).click();
    await expect(page.locator(".film-player")).toHaveAttribute("data-playback","playing");
  }
});

test("native video, chapter seeking, audio, captions, cinema and the final handoff", async ({page, isMobile}) => {
  test.skip(!await canPlay(page), "This Chromium build has no H.264/AAC decoder. Run with PLAYWRIGHT_CHANNEL=chrome.");
  await page.goto("?film=fourth#film");
  await expect(page.locator(".film-programme button").nth(1)).toHaveAttribute("aria-pressed","true");
  await page.locator(".film-programme button").first().click();
  await page.locator(".film-cover").click();
  const player = page.locator(".film-player");
  const video = player.locator("video");
  await expect(player).toHaveAttribute("data-playback","playing");
  await expect(video).toHaveAttribute("src", new RegExp(filmFiles("queen", !!isMobile).movie + "$"));
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await expect(video).toHaveJSProperty("muted",true);
  await player.getByRole("button", {name:"Turn sound on"}).click();
  await expect(video).toHaveJSProperty("muted",false);
  for (const [lang, label] of [["en","Show English captions"], ["bn","Show Bengali captions"]]) {
    await player.getByRole("button",{name:label}).click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement, code) => Array.from(v.textTracks).some(track =>
      track.language === code && track.mode === "showing" && !!track.cues?.length), lang)).toBe(true);
  }
  await player.locator(".film-chapters button").filter({hasText:"ChessMind"}).click();
  await expect(player.locator(".film-status a")).toHaveAttribute("href", /mode=coach/);
  await player.locator(".film-play-toggle").click();
  await expect(player).toHaveAttribute("data-playback","paused");
  const when = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  expect(when).toBeGreaterThanOrEqual(65.39);
  await player.getByRole("button",{name:"Open cinema view"}).click();
  await expect(page.locator("dialog video")).toBeVisible();
  await expect(player).toHaveAttribute("data-playback","paused");
  await expect(video).toHaveJSProperty("muted",false);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(when, 1);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.textTracks[1].mode)).toBe("showing");
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.25; });
  await player.locator(".film-play-toggle").click();
  await expect(player).toHaveAttribute("data-playback","ended");
  await expect(player.locator(".film-end")).toBeVisible();
  await player.locator(".film-end").click();
  await expect(page.locator(".lesson-panel h2")).toContainText(films.queen.title[0]);
});

test("the Bengali hero plays just one caption track and returns focus on Escape", async ({page}) => {
  test.skip(!await canPlay(page), "Requires H.264/AAC playback.");
  test.setTimeout(45000);
  await page.addInitScript(() => localStorage.setItem("rookaxis.lang","bn"));
  await page.goto("?film=fourth");
  const preview = page.locator(".hero-film-preview");
  await expect(preview).toContainText(films.fourth.title[1]);
  await preview.click();
  const player = page.locator("dialog .film-player");
  await expect(player).toHaveAttribute("data-playback","playing",{timeout:12000});
  const video = player.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => Array.from(v.textTracks)
    .filter(track => track.mode === "showing" && track.cues?.length).map(track => track.language))).toEqual(["bn"]);
  await expect(player.locator(".film-window-actions")).toContainText("BN");
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
});

async function move(board: Locator, from: string, to: string) {
  await board.locator('[data-square="'+from+'"]').click();
  await board.locator('[data-square="'+to+'"]').click();
}

const savedLessons = (page: Page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem("rookaxis.desk.filmLessons") ?? "[]"));

test("pause and solve keeps the same film, captions, sound and progress through the en passant mate", async ({page}) => {
  test.skip(!await canPlay(page), "Requires H.264/AAC playback.");
  test.setTimeout(50000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  // Hold the very first bytes to check caption selection during buffering.
  let release!: () => void;
  const start = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/*.mp4", async route => { await start; await route.continue(); });
  await page.goto("?film=passing&solve=1#film");
  await expect(page.locator("#film").getByRole("switch")).toBeChecked();
  await page.locator("#film .film-chapters button").filter({hasText:"Your move"}).click();
  const player = page.locator(".film-player");
  const video = player.locator("video");
  const puzzle = player.locator(".film-puzzle");
  await player.getByRole("button",{name:"Show English captions"}).click();
  await player.getByRole("button",{name:"Show Bengali captions"}).click();
  // The controls disappear at the decision frame. Make these selections
  // while buffering, without racing the two seconds of actual playback.
  await player.getByRole("button", {name:"Turn sound on"}).click();
  await expect(video).toHaveJSProperty("muted",false);
  const original = await video.elementHandle();
  release();
  await expect(puzzle).toBeVisible({timeout:15000});
  await expect(player).toHaveAttribute("data-playback","paused");
  await expect(video).toHaveJSProperty("paused",true);
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(films.passing.decision,2);
  await expect(puzzle).toBeFocused();
  await expect(puzzle.locator(".film-played")).not.toContainText("exd6");
  await move(puzzle, "e5","d6");
  await expect(puzzle.locator(".film-played")).toHaveText("exd6#");
  await expect(puzzle.locator('[data-square="d5"]')).toHaveAccessibleName("Empty d5");
  await expect(puzzle.locator('[data-square="d6"]')).toHaveAccessibleName("White pawn d6");
  await expect(puzzle.getByRole("link")).toHaveAttribute("href",/mode=coach&n=6&board=studio$/);
  await expect.poll(() => savedLessons(page)).toEqual(["passing"]);
  const resume = puzzle.getByRole("button",{name:"Continue film"});
  await expect(resume).toBeFocused();
  await resume.click();
  await expect(player).toHaveAttribute("data-playback","playing");
  expect(await video.evaluate((v, prior) => v === prior,original)).toBe(true);
  await expect(video).toHaveJSProperty("muted",false);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.textTracks[1].mode)).toBe("showing");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(films.passing.reveal);
  await expect(puzzle).toHaveCount(0);
  await player.getByRole("button",{name:"Open cinema view"}).click();
  await expect(page.locator("dialog video")).toBeVisible();
  await expect(player).toHaveAttribute("data-playback","playing");
  await player.locator(".try-position").click();
  await expect(puzzle).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".film-play-board a").first().click();
  await expect(page.locator(".lesson-picker button").filter({hasText:films.passing.title[0]}).locator('[aria-label="Solved"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("the castle screening shows the escape, retries, awards the clean mate and syncs the programme", async ({page,isMobile}) => {
  test.skip(!await canPlay(page), "Requires H.264/AAC playback.");
  test.setTimeout(50000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("?film=castle&solve=1#film");
  const gallery = page.locator(".film-programme");
  const current = gallery.getByRole("button",{name:/The last exit/});
  await expect(current).toHaveAttribute("aria-pressed","true");
  await page.locator("#film .film-chapters button").filter({hasText:"Your move"}).click();
  const puzzle = page.locator(".film-puzzle");
  const video = page.locator(".film-player video");
  await expect(puzzle).toBeVisible({timeout:12000});
  await expect(video).toHaveAttribute("src", new RegExp(filmFiles("castle", !!isMobile).movie + "$"));
  expect(await video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeCloseTo(films.castle.decision,1);
  await move(puzzle,"h1","f1");
  await expect(puzzle.locator(".film-played span")).toHaveText(["Rf1+","Kg2"]);
  await expect(puzzle.locator('[data-square="g2"]')).toHaveAccessibleName("Black king g2");
  await expect(puzzle.getByRole("status")).toContainText("king is still on e1");
  await expect(puzzle.locator(".chess-board.interactive")).toHaveCount(0);
  expect(await savedLessons(page)).toEqual([]);
  const again = puzzle.getByRole("button",{name:"Try again"});
  await expect(again).toBeFocused();
  await again.click();
  await expect(puzzle.locator('[data-square="h1"]')).toHaveAccessibleName("White rook h1");
  await move(puzzle,"e1","g1");
  await expect(puzzle.locator(".film-played span")).toHaveText(["O-O#"]);
  await expect(puzzle.locator('[data-square="f1"]')).toHaveAccessibleName("White rook f1");
  await expect(puzzle.locator('[data-square="g1"]')).toHaveAccessibleName("White king g1");
  await expect(puzzle.locator(".castle-king,.castle-rook")).toHaveCount(2);
  await expect(puzzle.getByRole("link")).toHaveAttribute("href",/mode=coach&n=7&board=studio$/);
  await expect.poll(() => savedLessons(page)).toEqual(["castle"]);
  await expect(current).toHaveAccessibleName(/Solved without help/);
  await puzzle.getByRole("button",{name:"Continue film"}).click();
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(films.castle.reveal);
  await page.getByRole("button",{name:"Next unsolved film"}).click();
  await expect(gallery.getByRole("button",{name:/Counterpoint/})).toBeFocused();
  await expect(video).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Counterpoint pauses for Black, shows White's block and resumes with a clean double-check mate", async ({page,isMobile}) => {
  test.skip(!await canPlay(page), "Requires H.264/AAC playback.");
  test.setTimeout(50000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("?film=duet&solve=1#film");
  const gallery = page.locator(".film-programme");
  const current = gallery.getByRole("button",{name:/Counterpoint/});
  await expect(current).toHaveAttribute("aria-pressed","true");
  await page.locator("#film .film-chapters button").filter({hasText:"Your move"}).click();
  const puzzle = page.locator(".film-puzzle");
  const video = page.locator(".film-player video");
  await expect(puzzle).toBeVisible({timeout:12000});
  await expect(video).toHaveAttribute("src", new RegExp(filmFiles("duet", !!isMobile).movie + "$"));
  expect(await video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeCloseTo(26.2,1);
  await expect(puzzle.locator("h3")).toHaveText("Black to move.");
  await expect(puzzle.locator("[data-square]").first()).toHaveAttribute("data-square","h1");
  await move(puzzle,"c1","d3");
  await expect(puzzle.locator(".film-played span")).toHaveText(["Nd3+","Rf1"]);
  await expect(puzzle.locator("h3")).toHaveText("White blocks.");
  await expect(puzzle.locator('[data-square="f1"]')).toHaveAccessibleName("White rook f1");
  await expect(puzzle.getByRole("status")).toContainText("takes two moves");
  expect(await savedLessons(page)).toEqual([]);
  await puzzle.getByRole("button",{name:"Try again"}).click();
  await move(puzzle,"c1","b3");
  await expect(puzzle.locator(".film-played span")).toHaveText(["Nb3#"]);
  await expect(puzzle.getByRole("status")).toContainText("Double check");
  await expect(puzzle.getByRole("link")).toHaveAttribute("href",/mode=coach&n=8&board=studio$/);
  await expect.poll(() => savedLessons(page)).toEqual(["duet"]);
  await expect(current).toHaveAccessibleName(/Solved without help/);
  await puzzle.getByRole("button",{name:"Continue film"}).click();
  await expect(video).toHaveJSProperty("paused", false);
  // The question holds the picture for 2.8 seconds before the answer.
  // Keep enough time for playback and a fresh H.264 seek on slower decoders.
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime), {timeout:12000}).toBeGreaterThan(films.duet.reveal);
  await page.getByRole("button",{name:"Next unsolved film"}).click();
  await expect(gallery.getByRole("button",{name:/The price of a queen/})).toBeFocused();
  await expect(video).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the lobby continues the first unsolved film and offers a replay after the last mate", async ({page}) => {
  // Three full navigations and two training boards, including a cold load.
  test.setTimeout(60000);
  await page.goto("play/");
  const card = page.locator(".lobby-tool-grid button").filter({hasText:"Film studies"});
  await expect(card).toContainText(`${filmOrder.length} short chess films`);
  const previous = filmOrder.filter(id => id !== "castle");
  await page.evaluate(ids => localStorage.setItem("rookaxis.desk.filmLessons", JSON.stringify(ids)), previous);
  await page.reload();
  await expect(card).toContainText(`${previous.length} of ${filmOrder.length} solved. Next up, ${films.castle.title[0]}`);
  await card.click();
  await expect(page.locator(".lesson-panel h2")).toContainText(films.castle.title[0]);
  await move(page.locator(".training-stage"),"e1","g1");
  await expect.poll(() => savedLessons(page)).toEqual([...previous,"castle"]);
  await page.goto("play/");
  await expect(card).toContainText("You solved every film");
  await card.click();
  await expect(page.locator(".lesson-panel h2")).toContainText(films[filmOrder[0]].title[0]);
});

test("Training cancels a pending defence, keeps failed and guided lines unsolved, and opens ChessMind", async ({page}) => {
  test.setTimeout(50000);
  const now = Date.now();
  await page.clock.install({time: now});
  await page.goto("play/?mode=training&n=7");
  const panel = page.locator(".lesson-panel");
  const board = page.locator(".training-stage");
  await expect(panel.locator("h2")).toContainText("The last exit");
  // The defence is deliberately quick. Even software WebGL must reach the
  // pending state before we test both cancellation paths, without racing it.
  await page.clock.pauseAt(now + 60000);
  const check = async () => {
    for (const sq of ["h1","f1"]) await board.locator('[data-square="'+sq+'"]').press("Enter");
    await expect(panel.locator(".lesson-line span")).toHaveText(["Rf1+","· · ·"]);
  };
  await check();
  await panel.getByRole("button",{name:"Start over"}).press("Enter");
  await page.clock.fastForward(1200);
  await expect(panel.locator(".lesson-line span")).toHaveText(["· · ·"]);
  await check();
  await panel.locator(".lesson-picker button").filter({hasText:films.passing.title[0]}).press("Enter");
  await expect(panel.locator("h2")).toContainText(films.passing.title[0]);
  await page.clock.fastForward(1200);
  await expect(panel.locator(".lesson-line span")).toHaveText(["· · ·"]);
  await page.clock.resume();
  await move(board,"e5","d6");
  await expect.poll(() => savedLessons(page)).toEqual(["passing"]);
  await panel.locator(".lesson-picker button").filter({hasText:films.castle.title[0]}).click();
  await move(board,"h1","f1");
  await expect(panel.locator(".lesson-line span")).toHaveText(["Rf1+","Kg2"]);
  await expect(panel.getByRole("button",{name:"Analyse this attempt"})).toBeVisible();
  await panel.getByRole("button",{name:"Try again"}).click();
  await panel.getByRole("button",{name:"Show move"}).click();
  await expect(panel.locator(".lesson-line span")).toHaveText(["O-O#"]);
  expect(await savedLessons(page)).toEqual(["passing"]);
  await panel.getByRole("button",{name:"Start over"}).click();
  await move(board,"e1","g1");
  await expect.poll(() => savedLessons(page)).toEqual(["passing","castle"]);
  await panel.getByRole("button",{name:/Explore this position/}).click();
  await expect(page).toHaveURL(/mode=coach&n=7/);
  const coach = page.getByRole("group",{name:"ChessMind study board"});
  await expect(coach.locator('[data-square="f3"]')).toHaveAccessibleName("Black king f3");
  await coach.locator('[data-square="e1"]').click();
  await expect(coach.locator('[data-square="g1"]')).toHaveAccessibleName("Empty g1, legal move");
});

test("a Bengali cinema promotion can be cancelled, retried after stalemate and solved without help", async ({page}) => {
  test.skip(!await canPlay(page), "Requires H.264/AAC playback.");
  await page.addInitScript(() => localStorage.setItem("rookaxis.lang","bn"));
  await page.goto("?film=fourth&solve=1");
  const hero = page.locator(".hero-film-preview");
  await expect(hero).toContainText(films.fourth.title[1]);
  await hero.click();
  const player = page.locator(".film-modal .film-player");
  await expect(player.getByRole("switch")).toBeChecked();
  await player.locator(".film-chapters button").nth(1).click();
  const puzzle = player.locator(".film-puzzle");
  await expect(puzzle).toBeVisible({timeout:10000});
  await move(puzzle,"f7","f8");
  const promotion = puzzle.getByRole("dialog");
  await expect(promotion).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(promotion).toHaveCount(0);
  await expect(puzzle).toBeVisible();
  await move(puzzle,"f7","f8");
  await promotion.getByRole("button",{name:"মন্ত্রী"}).click();
  await expect(puzzle.getByRole("status")).toContainText("স্টেলমেট");
  await move(puzzle,"f7","f8");
  await promotion.getByRole("button",{name:"ঘোড়া"}).click();
  await expect(puzzle.locator(".film-played")).toHaveText("f8=N#");
  expect(await savedLessons(page)).toEqual([]);
  await puzzle.getByRole("button",{name:"আবার শুরু"}).click();
  await move(puzzle,"f7","f8");
  await promotion.getByRole("button",{name:"ঘোড়া"}).click();
  await expect.poll(() => savedLessons(page)).toEqual(["fourth"]);
  await puzzle.getByRole("button",{name:"ভিডিও চালান"}).click();
  await expect(player).toHaveAttribute("data-playback","playing");
  await page.keyboard.press("Escape");
  await expect(hero).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
});

test("chapter skips, replay and the two forced replies respect pause and solve", async ({page}) => {
  test.skip(!await canPlay(page), "Requires H.264/AAC playback.");
  test.setTimeout(55000);
  await page.goto("?film=queen#film");
  const toggle = page.locator("#film").getByRole("switch");
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(page).toHaveURL(/solve=1#film$/);
  const chapters = page.locator("#film .film-chapters button");
  await chapters.filter({hasText:"Review"}).click();
  const player = page.locator(".film-player");
  const puzzle = player.locator(".film-puzzle");
  await expect(player).toHaveAttribute("data-playback","playing");
  await expect(player.locator(".try-position")).toBeVisible();
  await expect(puzzle).toHaveCount(0);
  await chapters.filter({hasText:"Your move"}).click();
  await expect(puzzle).toBeVisible({timeout:10000});
  await move(puzzle,"c4","f7");
  await expect(puzzle.locator(".film-played span").nth(1)).toHaveText("Ke7");
  await move(puzzle,"c3","d5");
  await expect(puzzle.locator(".film-played span")).toHaveText(["Bxf7+","Ke7","Nd5#"]);
  await expect.poll(() => savedLessons(page)).toEqual(["queen"]);
  await puzzle.getByRole("button",{name:"Continue film"}).click();
  await chapters.filter({hasText:"Your move"}).click();
  await expect(puzzle).toBeVisible({timeout:10000});
  await expect(puzzle.locator(".film-played")).not.toContainText("Bxf7");
  await page.locator(".film-programme button").nth(2).click();
  await expect(toggle).toBeChecked();
  await page.locator(".film-cover").click();
  await expect(puzzle).toBeVisible({timeout:10000});
  await puzzle.getByRole("button",{name:"Hint",exact:true}).click();
  await expect(puzzle.locator(".marked")).toHaveCount(2);
  await move(puzzle,"b3","g8");
  await expect(puzzle.locator(".film-played span").nth(1)).toHaveText("Rxg8");
  await move(puzzle,"h6","f7");
  await expect(puzzle.locator(".film-played span")).toHaveText(["Qg8+","Rxg8","Nf7#"]);
  await puzzle.getByRole("button",{name:"Continue film"}).click();
  expect(await savedLessons(page)).toEqual(["queen"]);
  await toggle.click();
  await expect(page).not.toHaveURL(/solve=1/);
  await chapters.first().click();
  await expect.poll(() => player.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(films.square.reveal);
  await expect(puzzle).toHaveCount(0);
});

test("a failed optional puzzle download still lets the viewer continue the original movie", async ({page}) => {
  test.skip(!await canPlay(page), "Requires H.264/AAC playback.");
  await page.goto("?film=passing&solve=1#film");
  await expect(page.locator("#film").getByRole("switch")).toBeChecked();
  // Block late scripts only. Do not rely on a particular bundler's chunk names.
  await page.route("**/_next/static/chunks/**", route =>
    route.request().resourceType() === "script" ? route.abort() : route.continue());
  await page.locator("#film .film-chapters button").filter({hasText:"Your move"}).click();
  const player = page.locator(".film-player");
  await expect(player.getByRole("status")).toContainText("The board could not load.",{timeout:12000});
  await expect(player.getByRole("button",{name:"Retry board"})).toBeVisible();
  await player.getByRole("button",{name:"Continue film"}).click();
  await expect(player).toHaveAttribute("data-playback","playing");
  await expect.poll(() => player.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(films.passing.reveal);
});
