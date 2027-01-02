import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
// Exercise the real API-mode build with all writes intercepted as fictional fixtures.
const server=await preview({configFile:false, root:process.cwd(), preview:{host:'127.0.0.1',port:0}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
let browser;
try {
  browser=await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: 'chrome' });
  for (const path of ['/activities','/teams']) {
    const context=await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const teams=[{_id:'a',name:'Octocats',members:['mona'],roster:[{_id:'mona',name:'Mona'}]}];
    const activities=[{_id:'1',team:'a',teamName:'Octocats',type:'run',minutes:15,points:15}];
    let posts=0, refreshFails=true;
    const problems=[];
    const page=await context.newPage();
    context.on('weberror', event=>problems.push(event.error().message));
    page.setDefaultTimeout(5000);
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if (url.origin!==origin) { problems.push('Unexpected external request: '+url.href); return route.abort(); }
      if(!url.pathname.startsWith('/api/')) return route.continue();
      if(route.request().method()==='POST'){
        posts++;
        if(path==='/activities') {
          activities.unshift({_id:'2',team:'a',teamName:'Octocats',type:'walk',minutes:17,points:17});
          return route.abort('connectionreset');
        }
        teams.push({_id:'b',name:'Skippers',members:[],roster:[]});
        return route.fulfill({status:503});
      }
      if(url.pathname==='/api/leaderboard') return route.fulfill({status:200,json:{leaderboard:[]}});
      if(posts&&refreshFails) return route.fulfill({status:503});
      return route.fulfill({status:200,json:url.pathname==='/api/teams'?{teams}:{activities}});
    });
    await page.goto(origin+path);
    await page.getByText(path==='/activities'?'run':'Octocats',{exact:true}).waitFor();
    const name=path==='/activities'?'Log activity':'Create team';
    await page.getByRole('button',{name}).tap();
    const dialog=page.getByRole('dialog');
    if(path==='/activities'){
      await dialog.getByRole('option',{name:'Mona · Octocats'}).waitFor({state:'attached'});
      await dialog.locator('select[name="type"]').selectOption('walk');
      await dialog.getByLabel('Minutes').fill('17');
    }else{
      await dialog.locator('input[name="members"][value="mona"]').waitFor();
      await dialog.getByLabel('Team name').fill('Skippers');
      await dialog.getByLabel('Mascot').fill('Skipper');
    }
    await dialog.getByRole('button',{name}).tap();
    await dialog.getByRole('alert').filter({hasText:/Unable to confirm the save/}).waitFor();
    assert.equal(await dialog.getByRole('button',{name}).isDisabled(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await dialog.getByRole('button',{name:'Close'}).tap();
    await page.getByRole('alert').filter({hasText:'Unable to load'}).waitFor();
    assert.equal(await page.getByRole('button',{name}).isDisabled(),true);
    await page.getByRole('link',{name:'Leaderboard'}).tap();
    await page.getByRole('heading',{name:'Leaderboard'}).waitFor();
    await page.getByRole('link',{name:path==='/activities'?'Activities':'Teams'}).tap();
    await page.getByRole('alert').filter({hasText:'Unable to load'}).waitFor();
    assert.equal(await page.getByRole('button',{name}).isDisabled(),true);
    refreshFails=false;
    await page.getByRole('button',{name:'Try again'}).tap();
    await page.getByText(path==='/activities'?'walk':'Skippers',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name}).isEnabled(),true);
    assert.equal(posts,1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(problems,[]);
    console.log(path+' touch browser: one committed save, unconfirmed response, failed refresh and route revisit block new entry, Retry displays confirmed row/team.');
    await context.close();
  }
} finally {if(browser)await browser.close(); await server.close();}
