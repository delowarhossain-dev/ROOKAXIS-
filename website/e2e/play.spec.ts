import {test,expect,type Page} from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('rookaxis.desk.style',JSON.stringify({theme:'sage',show3d:false,coordinates:true}));
  });
});

async function square(page:Page,name:string){
  const tile=page.locator(`[data-square="${name}"]`);
  await tile.focus();
  await tile.press('Enter');
}

test('legal moves persist and illegal moves leave the board unchanged',async({page})=>{
  await page.goto('play/?mode=computer');
  await page.getByRole('group',{name:'Opponent',exact:true}).getByRole('button',{name:'Two players',exact:true}).click();
  await page.getByRole('button',{name:'Start game',exact:true}).click();
  await expect(page.getByRole('heading',{name:'White to play',exact:true})).toBeVisible();
  await square(page,'e2');await square(page,'e5');
  await expect(page.locator('[data-square="e2"]')).toHaveAttribute('aria-label','White pawn e2');
  await expect(page.getByRole('heading',{name:'White to play',exact:true})).toBeVisible();
  await square(page,'e2');await square(page,'e4');
  await expect(page.locator('[data-square="e4"]')).toHaveAttribute('aria-label','White pawn e4');
  await square(page,'e7');await square(page,'e5');
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('rookaxis.desk.match')||'{}').moves)).toEqual(['e2e4','e7e5']);
  await page.reload();
  await expect(page.locator('[data-square="e4"]')).toHaveAttribute('aria-label','White pawn e4');
  await expect(page.locator('[data-square="e5"]')).toHaveAttribute('aria-label','Black pawn e5');
  await expect(page.getByRole('heading',{name:'White to play',exact:true})).toBeVisible();
});

test('unavailable account service offers working local routes',async({page})=>{
  await page.goto('play/?mode=online');
  await expect(page.getByRole('heading',{name:'Keep playing while online play is unavailable.'})).toBeVisible();
  await expect(page.locator('body')).not.toContainText('npm run');
  await page.getByRole('button',{name:'Retry connection',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Keep playing while online play is unavailable.'})).toBeVisible();
  await page.getByRole('button',{name:'Play on this device',exact:true}).click();
  await expect(page.getByRole('group',{name:'Opponent',exact:true})).toBeVisible();
  await expect(page).toHaveURL(/mode=computer/);
});

test('checkmate result survives reload and reopens without duplicating the archive',async({page})=>{
  await page.goto('play/?mode=computer');
  await page.getByRole('group',{name:'Opponent',exact:true}).getByRole('button',{name:'Two players',exact:true}).click();
  await page.getByRole('button',{name:'Start game',exact:true}).click();
  for(const [from,to] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']]){
    await square(page,from);await square(page,to);
  }
  const result=page.getByRole('dialog',{name:'Game over',exact:true});
  await expect(result).toBeVisible();
  await expect(result).toContainText('Checkmate');
  await expect(result).toContainText('0–1');
  await result.getByRole('button',{name:'Keep viewing the board',exact:true}).click();
  await expect(result).toHaveCount(0);
  await expect(page.locator('[data-square="h4"]')).toHaveAttribute('aria-label','Black queen h4');
  await page.reload();
  await expect(result).toBeVisible();
  await expect(result).toContainText('Checkmate');
  await result.getByRole('button',{name:'Keep viewing the board',exact:true}).click();
  await page.getByRole('button',{name:'View result',exact:true}).click();
  await expect(result).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('rookaxis.desk.games')||'[]').length)).toBe(1);
  const download=page.waitForEvent('download');
  await result.getByRole('button',{name:'PGN',exact:true}).click();
  expect((await download).suggestedFilename()).toMatch(/^rookaxis-.*\.pgn$/);
});

test('Bengali preferences survive reload and fit the viewport',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('rookaxis.lang','bn'));
  await page.goto('play/?mode=online');
  await expect(page.locator('html')).toHaveAttribute('lang','bn');
  await expect(page.getByRole('heading',{name:'অনলাইন খেলা বন্ধ থাকলেও খেলে যান।'})).toBeVisible();
  await page.getByRole('button',{name:'Puzzle সমাধান করুন',exact:true}).click();
  await expect(page).toHaveURL(/mode=puzzles/);
  await expect(page.locator('.chess-board[role="group"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang','bn');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});

test('archive API fixture preserves rows on failure and retries older games without duplicates',async({page})=>{
  const session={user:{id:'browser-player',name:'Browser player',email:'player@example.invalid',emailVerified:true},profile:{bio:'',country:'',locale:'en',role:'player'},ratings:[],activeGameId:null,matchmaking:null,consent:{training:false}};
  const item=(id:string)=>({id,control:'3+2',rated:false,status:'finished',whiteName:'Player '+id,blackName:'Opponent',createdAt:'2026-12-30T12:00:00Z',result:{winner:'w',reason:'checkmate'}});
  let olderAttempts=0;
  await page.route('**/api/v1/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname.endsWith('/health'))return route.fulfill({json:{ok:true}});
    if(url.pathname.endsWith('/me'))return route.fulfill({json:session});
    if(url.pathname.endsWith('/games')){
      if(!url.searchParams.has('cursor'))return route.fulfill({json:{items:[item('1'),item('2')],nextCursor:'older-page'}});
      expect(url.searchParams.get('cursor')).toBe('older-page');
      if(++olderAttempts===1)return route.fulfill({status:503,json:{error:'History temporarily unavailable.'}});
      return route.fulfill({json:{items:[item('2'),item('3')],nextCursor:null}});
    }
    return route.fulfill({status:404,json:{error:'Unexpected fixture request.'}});
  });
  await page.goto('play/?mode=online');
  const archive=page.locator('.platform-archive');
  const rows=archive.locator('.platform-archive-row');
  await expect(rows).toHaveCount(2);
  await page.getByRole('button',{name:'Load older games',exact:true}).click();
  await expect(archive.getByRole('alert')).toHaveText('History temporarily unavailable.');
  await expect(rows).toHaveCount(2);
  await page.getByRole('button',{name:'Retry older games',exact:true}).click();
  await expect(rows).toHaveCount(3);
  await expect(archive.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Load older games',exact:true})).toHaveCount(0);
  expect(olderAttempts).toBe(2);
});
