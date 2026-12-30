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
  await result.getByRole("button",{name:"Watch game film"}).click();
  await expect(screen(page)).toContainText("3D unavailable", {timeout:15000});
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

test("no WebGL or video encoder still allows private replay, sound controls, study and long clips",async ({page})=>{
  const errors = errorsFor(page);
  await fallback(page);
  await page.addInitScript(()=>{
    Object.defineProperty(window,"VideoEncoder",{value:undefined,configurable:true});
    // Observe the strings painted into the current frame. GPU antialiasing
    // need not yield byte-identical screenshots after a scroll on mobile.
    const text = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(...args) {
      if (this.canvas.matches(".screening canvas")) {
        const data = this.canvas.dataset;
        if (args[0] === "ROOKAXIS") data.caption = "";
        data.caption += args[0] + " ";
      }
      return text.apply(this,args);
    };
  });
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
  await expect(modal.locator(".film-render")).not.toContainText("যাচাই হচ্ছে");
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
