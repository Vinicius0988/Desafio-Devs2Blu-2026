// Teste opcional: requer Playwright e Microsoft Edge instalado.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const server = http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[path.extname(file)]||'text/plain');
 res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try {
  browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext();
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let role='ADMINISTRADOR', mode='ok',meCalls=0;
  await context.route('https://fonts.googleapis.com/**',route=>route.abort());
  await context.route('https://fonts.gstatic.com/**',route=>route.abort());
  await context.route('http://localhost:8080/api/**',async route=>{
   const req=route.request();
   if(mode==='network'){await route.abort('failed');return;}
   const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   if(req.url().endsWith('/auth/login')){
    const data=req.postDataJSON();assert.equal(data.email,'dono@teste.com');
    await route.fulfill({status:data.senha==='errada'?401:200,headers,contentType:'application/json',body:JSON.stringify(data.senha==='errada'?{mensagem:'E-mail ou senha inválidos.'}:{token:'token-de-teste',tipo:'Bearer',expiraEmSegundos:480})});
   } else {
    assert.equal(req.headers().authorization,'Bearer token-de-teste');meCalls++;
    const status=mode==='unauthorized'?401:mode==='server'?503:200;
    await route.fulfill({status,headers,contentType:'application/json',body:status===200?JSON.stringify(req.url().endsWith('/auth/me')?{nome:'Fazendeiro de teste',perfil:role,ativo:true}:req.url().endsWith('/fazenda')?null:req.url().includes('/relatorios/')?{total:0,porSituacao:{},receitas:0,despesas:0,saldo:0}:req.url().endsWith('/dashboard')?{totalBovinos:0,vacinacoesPendentes:0,vacinacoesAtrasadas:0,pesagensNoMes:0,nascimentosNoMes:0}:[]):''});
   }
  });
  async function login(password='correta',remember=false){
   await page.locator('#email').fill('dono@teste.com');await page.locator('#password').fill(password);
   await page.locator('#remember').setChecked(remember);await page.locator('#loginSubmit').click();
  }
  await page.goto(origin+'/html/dashboard.html');await page.waitForURL('**/login.html?motivo=sessao');
  await login('errada');await page.getByText('E-mail ou senha inválidos.',{exact:true}).waitFor();
  await login('correta',true);await page.waitForURL('**/dashboard.html');
  await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');
  assert(meCalls>=2);
  assert(await page.evaluate(()=>!!localStorage.getItem('agroboi_auth_v1')));
  async function sidebarAppearance(){return page.evaluate(()=>{
    const sidebar=document.getElementById('sidebar');
    const selectors=['#sidebar','#sidebar .brand','#sidebar .brand-mark','#sidebar .brand-title','#sidebar .brand-subtitle','#sidebar .sidebar-label','#sidebar nav','#sidebar .nav-link.active','#sidebar .sidebar-bottom','#sidebar .farm-card','#sidebar .farm-card strong','#sidebar .farm-card small','#sidebar .logout-link'];
    const keys=['backgroundColor','color','width','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginRight','marginBottom','marginLeft','fontFamily','fontSize','fontWeight','lineHeight','borderRadius','gap','display'];
    return {styles:Object.fromEntries(selectors.map(selector=>{const css=getComputedStyle(document.querySelector(selector));return [selector,Object.fromEntries(keys.map(key=>[key,css[key]]))];})),links:[...sidebar.querySelectorAll('nav a')].map(a=>{const r=a.getBoundingClientRect();return {href:a.getAttribute('href'),text:a.textContent,top:r.top,left:r.left,width:r.width,height:r.height};})};
  });}
  const sharedSidebar=await sidebarAppearance();
  let rebanhoStyle, sharedPageStyle;
  const allPages=['dashboard','animais','saude','alimentacao','pesagem','reproducao','financeiro','cadastro','fazenda','racas','movimentacoes','relatorios'];
  async function componentStyles(commonOnly=false){await page.mouse.move(0,0);return page.evaluate(commonOnly=>{
    let selectors=['.sidebar','.brand','.nav-link.active','.topbar','.breadcrumb','.today','.user-info strong','.page-content','.page-heading h1','.page-heading p','.summary-grid','.summary-card','.summary-card strong','.page-heading .primary-button','.list-panel','.list-heading h2','.list-tools input','.table-scroll','th'];
    if(commonOnly)selectors=selectors.filter(s=>!['.list-panel','.list-heading h2','.list-tools input'].includes(s));
    const properties=['fontFamily','fontSize','fontWeight','color','backgroundColor','paddingTop','paddingRight','paddingBottom','paddingLeft','borderRadius','borderColor','gap'];
    return Object.fromEntries(selectors.map(selector=>{const node=document.querySelector(selector);if(!node)throw new Error('Componente ausente: '+selector);const style=getComputedStyle(node);return [selector,Object.fromEntries(properties.map(key=>[key,style[key]]))];}));
  },commonOnly);}
  for(const name of allPages){
   await page.goto(origin+'/html/'+name+'.html');await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');
   assert(await page.locator('.session-bar').isVisible());
   assert.deepEqual(await sidebarAppearance(),sharedSidebar,name+': menu diferente do Dashboard');
   assert.equal(await page.locator('#sidebar nav [aria-current="page"]').getAttribute('href'),(name==='cadastro'?'animais':name)+'.html');
   for(const width of [1280,1000]){
    await page.setViewportSize({width,height:720});
    const geometry=await page.evaluate(()=>({sidebar:document.getElementById('sidebar').getBoundingClientRect().width,content:document.querySelector('main').getBoundingClientRect().left}));
    assert.deepEqual(geometry,{sidebar:252,content:252},name+': largura ou recuo inconsistente');
   }
   await page.setViewportSize({width:1280,height:720});
   const appearance=await componentStyles(true);
   if(!sharedPageStyle)sharedPageStyle=appearance;
   assert.deepEqual(appearance,sharedPageStyle,name+': componentes fora do padrão compartilhado');
   assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('link[href^="../css/"]')].map(n=>n.getAttribute('href'))),['../css/app.css','../css/session.css','../css/integracao.css','../css/brand.css','../css/navigation.css']);
   const layout=await page.evaluate(()=>{const main=document.querySelector('main'),bar=main.querySelector('.session-bar'),top=main.querySelector('.topbar');return {mainLeft:main.getBoundingClientRect().left,barLeft:bar.getBoundingClientRect().left,topLeft:top.getBoundingClientRect().left,barWidth:bar.offsetWidth,mainWidth:main.offsetWidth,headerHeight:top.offsetHeight,titleInContent:!!main.querySelector('.page-content > .page-heading h1')};});
   assert.equal(layout.mainLeft,layout.barLeft,name+': barra de sessão recuada');assert.equal(layout.mainLeft,layout.topLeft);assert.equal(layout.barWidth,layout.mainWidth);assert.equal(layout.headerHeight,72);assert(layout.titleInContent);
   if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-sidebar-desktop.png'),fullPage:true});
   await page.setViewportSize({width:390,height:844});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+': tela ultrapassa largura do celular');
   await page.waitForFunction(()=>document.getElementById('sidebar').getBoundingClientRect().right<=1);
   for(const field of await page.locator('.list-tools input,.list-tools select').all())assert(await field.evaluate(n=>n.getBoundingClientRect().height)>=39,name+': filtro comprimido no celular');
   if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-content-mobile.png'),fullPage:true});
   await page.locator('#menuToggle').click();
   await page.waitForFunction(()=>Math.abs(document.getElementById('sidebar').getBoundingClientRect().left)<1);
   assert.equal(await page.locator('#sidebar').evaluate(n=>n.getBoundingClientRect().width),252);
   assert(await page.locator('#menuClose').isVisible());
   if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-sidebar-mobile.png'),fullPage:true});
   await page.keyboard.press('Escape');
   await page.waitForFunction(()=>document.getElementById('sidebar').getBoundingClientRect().right<=1);
   assert.equal(await page.locator('#menuToggle').getAttribute('aria-expanded'),'false');
   assert.equal(await page.locator('main').evaluate(n=>n.inert),false);
   await page.setViewportSize({width:1280,height:720});

   if(!['dashboard','relatorios','animais','saude','alimentacao','pesagem'].includes(name)){
    for(const width of [1280,390]){
     await page.setViewportSize({width,height:844});
     if(width===390)await page.waitForFunction(()=>document.getElementById('sidebar').getBoundingClientRect().right<=1);
     await page.locator(name==='cadastro'?'#newAnimalBtn':'#openForm').click();
     const modal=page.locator('.app-modal-backdrop');await modal.waitFor({state:'visible'});
     assert(await modal.locator('[role="dialog"]').isVisible());
     await modal.locator('button[type="submit"]').scrollIntoViewIfNeeded();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-form-'+width+'.png'),fullPage:true});
     await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
    }
    await page.setViewportSize({width:1280,height:720});
   }
   if(name==='animais')rebanhoStyle=await componentStyles();
   if(!['dashboard','relatorios','animais'].includes(name))assert.deepEqual(await componentStyles(),rebanhoStyle,name+': lista fora do padrão Rebanho');
   if(['saude','alimentacao','pesagem'].includes(name)){
    assert.deepEqual(await componentStyles(),rebanhoStyle,name+': estilos diferentes de Rebanho');
    assert.equal(await page.locator('#menuClose').isVisible(),false,name+': fechar menu apareceu no desktop');
    await page.locator('#openForm').click();
    const modal=page.locator('.manejo-modal-backdrop');await modal.waitFor({state:'visible'});
    assert(await modal.locator('form [name="animalId"]').isVisible());
    assert(await modal.locator('button[type="submit"]').isVisible());
    if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-form.png'),fullPage:true});
    await modal.locator('[data-cancel]').click();await modal.waitFor({state:'hidden'});

    // Regression: menu links must occupy separate rows, rather than flow as inline text.
    const boxes=await page.locator('.sidebar nav a').evaluateAll(links=>links.map(link=>{const b=link.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,height:b.height};}));
    assert.equal(boxes.length,11);
    boxes.forEach((box,index)=>{
      assert(box.height>=40,name+': item do menu sem altura de botão');
      if(index){assert(box.top>=boxes[index-1].bottom,name+': itens do menu se sobrepõem');assert(Math.abs(box.left-boxes[0].left)<1,name+': itens desalinhados');}
    });
    assert.equal(await page.locator('.sidebar nav [aria-current="page"]').getAttribute('href'),name+'.html');
    if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-desktop.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
    await page.locator('#menuToggle').click();
    await page.waitForFunction(()=>Math.abs(document.querySelector('.sidebar').getBoundingClientRect().left)<1);
    assert.equal(await page.locator('#menuToggle').getAttribute('aria-expanded'),'true');
    if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-mobile.png'),fullPage:true});
    assert(await page.locator('#menuClose').isVisible());
    await page.locator('#menuClose').click();
    await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
    assert.equal(await page.locator('#menuToggle').getAttribute('aria-expanded'),'false');
    await page.locator('#menuToggle').click();
    await Promise.all([page.waitForEvent('load'),page.locator('.sidebar nav [aria-current="page"]').click()]);
    await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');
    await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
    await page.locator('#openForm').click();
    await modal.waitFor({state:'visible'});
    await modal.locator('button[type="submit"]').scrollIntoViewIfNeeded();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+': rolagem horizontal no celular');
    if(process.env.FRONTEND_MENU_SCREENSHOTS)await page.screenshot({path:path.join(process.env.FRONTEND_MENU_SCREENSHOTS,name+'-form-mobile.png'),fullPage:true});
    await modal.locator('[data-cancel]').click();
    await page.setViewportSize({width:1280,height:720});
   }

  }
  await page.locator('.session-bar button').click();await page.waitForURL('**/login.html');
  assert.equal(await page.evaluate(()=>localStorage.getItem('agroboi_auth_v1')),null);
  role='USUARIO_COMUM';await login();await page.getByText('Esta conta não tem acesso à gestão da fazenda.',{exact:true}).waitFor();
  role='ADMINISTRADOR';mode='network';await login();await page.getByText('Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.',{exact:true}).waitFor();
  mode='ok';await login();await page.waitForURL('**/dashboard.html');await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');
  mode='server';await page.reload();await page.getByRole('button',{name:'Tentar novamente',exact:true}).waitFor();
  assert.equal(await page.locator('.app-shell').isVisible(),false);
  mode='ok';await page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');
  mode='unauthorized';await page.evaluate(()=>window.AgroBoiApi.request('/animais').catch(()=>{}));await page.waitForURL('**/login.html?motivo=sessao');
  await page.evaluate(()=>sessionStorage.setItem('agroboi_auth_v1',JSON.stringify({token:'vencido',expiresAt:1})));
  mode='ok';await page.goto(origin+'/html/animais.html');await page.waitForURL('**/login.html?motivo=sessao');
  if(process.env.FRONTEND_SCREENSHOT) await page.screenshot({path:process.env.FRONTEND_SCREENSHOT,fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('OK navegador: login, token automático, páginas protegidas, lembrar sessão, logout, 401, perfil comum, expiração e recuperação de falha. API simulada.');
 } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
