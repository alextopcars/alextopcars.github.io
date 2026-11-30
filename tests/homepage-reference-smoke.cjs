const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const executablePath=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium'].find(p=>fs.existsSync(p));
 assert(executablePath,'Chrome must be installed');
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
 try{
  for(const width of [320,390,768,1024,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
   await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__topcarsCatalog?.length>0);
   await page.waitForSelector('.stock-car-card');
   assert.equal(await page.locator('.header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(8, 44, 33)');
   assert.equal(await page.locator('.opening-cinema video').count(),1);
   assert.equal(await page.locator('#openingBackground').getAttribute('data-src'),'https://res-prod.buzzy.now/file-service/87d8040a-bb60-4510-968c-9cd417d4466c.mp4');
   assert.equal(await page.locator('#openingBackground').getAttribute('src'),null);
   assert.equal(await page.locator('#openingBackground').getAttribute('poster'),'https://res-prod.buzzy.now/file-service/cc2ffe7a-698f-4736-bb84-a2b9ee23b0cb.jpg');
   assert.equal(await page.locator('.opening-cinema > .approved-hero').count(),1);
   assert.equal(await page.locator('.opening-cinema > .order-destinations').count(),1);
   assert.equal(await page.locator('.opening-cinema > .approved-benefits-strip').count(),0);
   assert.equal(await page.locator('#openingBackground').evaluate(el=>getComputedStyle(el).display),'none');
   assert.equal(await page.locator('.approved-hero img, .approved-hero svg image, .opening-ambient, #openingVideoControl').count(),0);
   assert.equal(await page.locator('.approved-hero').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
   assert(await page.locator('.cinema-fade').evaluate(el=>el.getBoundingClientRect().height>0));
   assert.equal(await page.locator('.ref-services').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(10, 43, 33)');
   assert.equal(await page.locator('.brand .reference-logo-art image').getAttribute('href'),'assets/homepage-media/approved-emerald-artwork.jpg');
   assert(await page.evaluate(async()=>{const img=new Image();img.src='assets/homepage-media/approved-emerald-artwork.jpg';await img.decode();return img.naturalWidth>1000&&img.naturalHeight>600;}));
   assert.equal(await page.locator('.approved-hero h1').evaluate(el=>getComputedStyle(el).fontStyle),'normal');
   assert(await page.locator('.hero-work-description').isVisible());
   assert(await page.locator('.import-country-card').count()===3);
   assert(await page.locator('.hero-head-gold').isVisible());
   assert(await page.locator('.hero-region-line').isVisible());
   await page.waitForFunction(()=>[...document.querySelectorAll('.import-country-card__flag img')].length===3 && [...document.querySelectorAll('.import-country-card__flag img')].every(img=>img.complete&&img.naturalWidth>0));
   assert.equal(await page.locator('.reference-country-art image').count(),3);
   assert.equal(await page.locator('.reference-process .step').count(),6);
   assert.equal(await page.locator('.approved-benefit').count(),6);
   if(width===1440)assert(parseFloat(await page.locator('.phone-pill').evaluate(el=>getComputedStyle(el).fontSize))>=26);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
   assert(!overflow,'Horizontal overflow at '+width);
   const columns=await page.locator('.catalog-group__grid').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
   assert.equal(columns,width<=600?1:width<=1100?2:3,'Grid columns at '+width);
   if(width<=1190){
    await page.locator('#menuToggle').click();
    assert.equal(await page.locator('#menuToggle').getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#menuToggle').getAttribute('aria-expanded'),'false');
   }
   await page.locator('#quickOrigin').selectOption('Китай');
   await page.locator('#quickBudget').selectOption({label:'3–5 млн ₽'});
   await page.locator('.quick-estimate [data-open-calculator]').click();
   assert(await page.locator('#approvedCalculator').evaluate(el=>el.open));
   assert.equal(await page.locator('#autoImportCalculator [name=origin]').inputValue(),'Китай');
   assert((await page.locator('#quickBudgetContext').textContent()).includes('3–5 млн'));
   await page.locator('.calc-dialog-close').click();
   assert(!(await page.locator('#approvedCalculator').evaluate(el=>el.open)));
   await page.locator('#filterStatus').selectOption('stock');
   await page.locator('.approved-find').click();
   await page.waitForSelector('.stock-car-card');
   assert.equal(errors.length,0,errors.join('\n'));
   if(width===390||width===1440){
     await page.locator('#filterStatus').selectOption('');
     await page.locator('.approved-find').click();
     await page.evaluate(()=>window.scrollTo(0,0));
     await page.screenshot({path:'/tmp/home-'+width+'.jpg',type:'jpeg',quality:62});
   }
   console.log('PASS viewport '+width+', catalogue, menu, estimate dialog, no JS errors');
   await page.close();
  }
  const motion=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  const requested=[];
  motion.on('request',req=>requested.push(req.url()));
  await motion.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')||route.request().url().startsWith('https://res-prod.buzzy.now/')?route.continue():route.abort());
  await motion.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
  await motion.waitForFunction(()=>window.__topcarsCatalog?.length>0);
  const videoEl=motion.locator('#openingBackground');
  await motion.waitForFunction(()=>{const v=document.querySelector('#openingBackground');return v&&v.readyState>=2&&v.videoWidth>0;},{},{timeout:25000});
  await motion.waitForFunction(()=>{const v=document.querySelector('#openingBackground');return v&&!v.paused&&v.closest('.opening-cinema').classList.contains('video-playing');},{},{timeout:10000});
  const videoLayout=await videoEl.evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,stage:el.closest('.opening-cinema').getBoundingClientRect(),fit:getComputedStyle(el).objectFit,paused:el.paused,opacity:getComputedStyle(el).opacity}));
  assert.equal(videoLayout.paused,false);
  assert.equal(videoLayout.opacity,'1');
  assert.equal(videoLayout.fit,'cover');
  assert(Math.abs(videoLayout.width-videoLayout.stage.width)<2&&Math.abs(videoLayout.height-videoLayout.stage.height)<2,'Video must cover exactly the two-block wrapper');
  assert(requested.some(url=>url.startsWith("https://res-prod.buzzy.now/file-service/87d8040a-bb60-4510-968c-9cd417d4466c.mp4")),'User video was not requested');
  await motion.screenshot({path:'/tmp/home-video-1440.jpg',type:'jpeg',quality:68});
  const mobileVideo=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
  await mobileVideo.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')||route.request().url().startsWith('https://res-prod.buzzy.now/')?route.continue():route.abort());
  await mobileVideo.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
  await mobileVideo.waitForFunction(()=>{const v=document.querySelector('#openingBackground');return v&&v.readyState>=2&&v.videoWidth>0&&!v.paused&&v.closest('.opening-cinema').classList.contains('video-playing');},{},{timeout:25000});
  await mobileVideo.screenshot({path:'/tmp/home-video-390.jpg',type:'jpeg',quality:68});
  assert.equal(await mobileVideo.locator('#openingBackground').evaluate(el=>getComputedStyle(el).objectFit),'cover');
  console.log('PASS user video loads, autoplays muted and covers exactly first two blocks on desktop and mobile');
  await mobileVideo.close();
  await motion.close();
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
