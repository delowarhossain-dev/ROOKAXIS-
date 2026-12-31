import { expect, test, type Page } from "@playwright/test";
import { importGame, replay } from "../lib/chess";

test.use({ reducedMotion: "reduce" });
const loss = { ...importGame("1. f3 e5 2. g4 Qh4#"), white: "Aster", black: "Onyx", id: "lost", kind: "bot", date: 1715100000000, side: "w" };
const win = { ...importGame("1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#"), white: "Aster", black: "May", id: "won", kind: "online", date: 1715200000000, side: "w" };
const route = "play/?mode=training&n=90";
const archive = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("rookaxis.desk.games") ?? "[]"));
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const play = async (page: Page, from: string, to: string) => {
  const board = page.locator(".finish-position");
  for (const square of [from, to]) await board.locator('[data-square="' + square + '"]').press("Enter");
};

async function library(page: Page) {
  await page.goto("play/?mode=library");
  await page.evaluate(items => {
    localStorage.setItem("rookaxis.desk.games", JSON.stringify(items));
    localStorage.setItem("rookaxis.desk.style", JSON.stringify({theme:"sage",show3d:false,coordinates:true}));
  }, [loss, win, { ...loss, kind: "local", id: "duplicate" }, { ...win, moves: ["a2a5"], id: "broken" }]);
  await page.reload();
}

test("practice replays both sides, groups duplicate finishes and schedules the first attempt only", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await library(page);
  await expect(button(page, "Find the finish")).toHaveCount(3);
  await button(page, "My finishes").click();
  await expect(page).toHaveURL(/mode=training&n=90/);
  await expect(page.locator(".finish-index li")).toHaveCount(2);
  await button(page, "My losses").click();
  await expect(page.locator(".finish-index li")).toHaveText(/Aster — Onyx/);
  await button(page, "My wins").click();
  await expect(page.locator(".finish-index li")).toHaveText(/Aster — May/);
  await button(page, "All games").click();
  await page.getByRole("button", {name:/Start practice/}).click();
  await expect(page.locator(".finish-side")).toHaveText("Black to move · Move 2");
  await expect(page.locator(".finish-position [data-square]").first()).toHaveAttribute("data-square","h1");
  await play(page, "d8", "e7");
  await expect(page.locator(".finish-round")).toContainText("In 10 min");
  await button(page, "Try again").click();
  await button(page, "Hint").click();
  await play(page, "d8", "h4");
  await expect(page.locator(".finish-outcome")).toContainText("Qh4#");
  await button(page, "Next position").click();
  await expect(page.locator(".finish-side")).toHaveText("White to move · Move 4");
  await play(page, "h5", "f7");
  await expect(page.locator(".finish-outcome")).toContainText("Solved");
  await button(page, "See results").click();
  await expect(page.locator(".run-scoreboard strong")).toHaveText(["1","1","0"]);
  const saved = await archive(page);
  expect(saved[0].finishRecall).toMatchObject({stage:0, attempts:1, clean:0});
  expect(saved[1].finishRecall).toMatchObject({stage:1, attempts:1, clean:1});
  expect(saved[2].finishRecall).toEqual(saved[0].finishRecall);
  expect(saved[3].finishRecall).toBeUndefined();
  await page.getByRole("button",{name:/Try remaining positions/}).click();
  await play(page,"d8","h4");
  await button(page,"See results").click();
  expect((await archive(page))[0].finishRecall).toMatchObject({due:saved[0].finishRecall.due,stage:0,attempts:2});
  await page.reload();
  await expect(page.locator(".run-scoreboard strong")).toHaveText(["0","0","2"]);
  await page.getByRole("button",{name:/Extra practice/}).click();
  await button(page,"Skip position").click();
  await button(page,"Skip position").click();
  await expect(page.locator(".run-scoreboard strong")).toHaveText(["0","0","2"]);
  expect((await archive(page))[1].finishRecall).toEqual(saved[1].finishRecall);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
});

test("no games, private storage failure and removal in a second tab leave a usable trainer", async ({page, context}) => {
  await page.goto(route);
  await expect(page.getByRole("heading", {name:"No saved checkmates yet"})).toBeVisible();
  await expect(button(page,"Play a game")).toBeVisible();
  await library(page);
  await page.goto(route);
  await page.locator(".finish-index li").first().getByRole("button").click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key: string, value: string) {
      if (key === "rookaxis.desk.games") throw new DOMException("Full", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await button(page,"Show answer").click();
  await expect(page.locator(".finish-warning")).toBeVisible();
  await expect(page.locator(".finish-outcome")).toContainText("Game solution");
  expect((await archive(page))[0].finishRecall).toBeUndefined();
  const other = await context.newPage();
  await other.goto("play/?mode=library");
  await other.evaluate(() => localStorage.removeItem("rookaxis.desk.games"));
  await expect(page.getByRole("heading", {name:"No saved checkmates yet"})).toBeVisible();
  await expect(page.locator(".finish-position")).toHaveCount(0);
  await other.close();
});

test("account checkmates are opt-in and a mismatched final board cannot enter practice", async ({page}) => {
  const session = {user:{id:"a",name:"Aster",email:"a@example.invalid",emailVerified:true},
    profile:{bio:"",country:"",locale:"en",role:"player"},ratings:[],activeGameId:null,matchmaking:null,consent:{training:false}};
  const result = {winner:"b", reason:"checkmate"};
  const item = {id:"checked",control:"3+2",rated:false,status:"finished",whiteName:"Aster",blackName:"Onyx",createdAt:"2026-12-30T12:00:00Z",result};
  const finished = replay(loss.start, loss.moves);
  let requests = 0;
  await page.route("**/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/health")) return route.fulfill({json:{ok:true}});
    if (path.endsWith("/me")) return route.fulfill({json:session});
    if (path.endsWith("/games")) return route.fulfill({json:{items:[item],nextCursor:null}});
    if (path.endsWith("/games/checked")) return route.fulfill({json:{state:{
      fen: ++requests === 1 ? loss.start : finished.fen(),whiteId:"a",blackId:"b",result,
      moves:finished.history({verbose:true}).map(m=>({uci:m.lan,san:m.san}))
    }}});
    return route.fulfill({status:404,json:{error:"Unexpected request."}});
  });
  await page.goto("play/?mode=online");
  const save = page.getByRole("button",{name:/Save for practice on this device/});
  await expect(save).toBeVisible();
  expect(requests).toBe(0);
  await save.click();
  await expect(page.getByText("Could not verify this checkmate.")).toBeVisible();
  expect(await archive(page)).toHaveLength(0);
  await save.click();
  await expect(page.locator(".finish-index li")).toHaveCount(1);
  await button(page,"My losses").click();
  await expect(page.locator(".finish-index li")).toContainText("Aster — Onyx");
  expect((await archive(page))[0]).toMatchObject({kind:"online",side:"w",moves:loss.moves,ended:loss.ended});
});
