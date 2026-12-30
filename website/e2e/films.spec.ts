import {expect, test, type Page} from "@playwright/test";
import {filmOrder, films, filmFiles, filmStudy} from "../lib/films";

test.use({reducedMotion:"reduce"});

async function canPlay(page: Page) {
  return page.evaluate(() => !!document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"'));
}

test("films are opt-in, addressable and linked to each of the three playable boards", async ({page, isMobile, request}) => {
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
  await expect(page.locator(".lesson-panel h2")).toContainText(films.square.title[0]);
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
  await page.addInitScript(() => localStorage.setItem("rookaxis.lang","bn"));
  await page.goto("?film=fourth");
  const preview = page.locator(".hero-film-preview");
  await expect(preview).toContainText(films.fourth.title[1]);
  await preview.click();
  const player = page.locator("dialog .film-player");
  await expect(player).toHaveAttribute("data-playback","playing");
  const video = player.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => Array.from(v.textTracks)
    .filter(track => track.mode === "showing" && track.cues?.length).map(track => track.language))).toEqual(["bn"]);
  await expect(player.locator(".film-window-actions")).toContainText("BN");
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
});
