// Run against the website dev stack on 127.0.0.1:3000. The disposable context
// deliberately has no user cookies, external games, account or personal history.
const { chromium } = require("@playwright/test");

async function capture(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1180 }, deviceScaleFactor: 2,
    reducedMotion: "reduce", locale: "en-US"
  });
  const page = await context.newPage();
  const button = name => page.getByRole("button", { name, exact: true }).first();
  const loc = selector => page.locator(selector).first();
  page.setDefaultTimeout(11000);
  const report = {};
  const shot = async (name, selector) => {
    const node = typeof selector === "string" ? loc(selector) : selector;
    await node.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(380);
    await node.screenshot({path:"output/cinema/captures/"+name+".png",animations:"disabled"});
    report[name] = (await node.innerText()).slice(0, 66);
  };
  const visit = async (mode, fn) => {
    try {
      await page.goto("http://127.0.0.1:3000/play/?mode="+mode,{waitUntil:"domcontentloaded"});
      await page.locator(".mode-nav [aria-current]").waitFor();
      await page.addStyleTag({content:"nextjs-portal{display:none!important} html,body{scroll-behavior:auto!important}"});
      await fn();
    } catch(error) {report[mode+"Error"]=String(error).slice(0,220);}
  };
  try {
    await visit("computer", async()=>{
      await button("Two players").click();
      await loc(".time-grid button").locator("..").getByRole("button",{name:/3\s*\+/}).first().click();
      await shot("clocks",".time-grid");
      await button("Start game").click();
      for (const square of ["e2","e4","e7","e5"]) await loc('[data-square="'+square+'"]').press("Enter");
      await loc(".board-shell.in-3d").waitFor({timeout:20000});
      await shot("opening",".board-shell");
      await shot("running",".board-player.turn");
      await shot("play",".desk-panel");
    });
    await visit("analysis", async()=>{
      for(const name of ["Import","Use example","Open position","Review game"]) await button(name).click();
      await loc(".save-retries .highlight").waitFor({timeout:70000});
      await loc(".save-retries select").selectOption("b");
      await shot("report",".review");
      await shot("graph",".graph");
      await loc(".save-retries .highlight").click();
      await shot("retry",".lesson-panel");
      await button("Show move").click();
      await loc(".recall-result").waitFor();
      await shot("answer",".lesson-panel");
    });
    await visit("variants",async()=>{await shot("variants",".variant-panel");});
    await visit("puzzles",async()=>{await shot("tactics",".desk-panel");});
    await visit("studies",async()=>{
      await page.waitForTimeout(900);
      await loc(".study-panel").waitFor();
      for (const square of ["e2","e4","e7","e5","g1","f3"]) await loc('[data-square="'+square+'"]').press("Enter");
      await shot("notes",".study-panel");
    });
    await visit("tournaments",async()=>{
      await loc(".platform-actionbar button.highlight").click();
      await shot("club",".desk-dialog");
    });
    await visit("coach",async()=>{
      await loc(".mind-online").waitFor({timeout:15000});
      await loc("#mind-import").fill("rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6");
      await button("Load position").click();
      await button("Explain position").click();
      await loc(".mind-prose").waitFor({timeout:35000});
      await shot("mind",".mind-answer");
      await button("Our model").click();
      await shot("model",".mind-model");
      await button("Study room").click();
      await loc(".language").click();
      await page.waitForTimeout(500);
      await loc(".mind-task .highlight").click();
      await page.waitForFunction(()=>/[\u0980-\u09ff]/.test(document.querySelector(".mind-prose")?.textContent||""),null,{timeout:35000});
      await shot("bangla",".mind-answer");
      await loc(".language").click();
    });
    await visit("training&n=3&board=studio",async()=>{
      await loc(".board-shell.in-3d").waitFor({timeout:20000});
      await shot("study",".lesson-panel");
      await shot("real-board",".board-shell");
    });
  } finally { await context.close(); }
  return report;
}

async function main() {
  const browser = await chromium.launch({channel:"chrome", headless:true, args:["--enable-unsafe-swiftshader"]});
  try {
    const report = await capture(browser);
    console.log(report);
    if (Object.keys(report).some(key => key.endsWith("Error"))) process.exitCode = 1;
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
