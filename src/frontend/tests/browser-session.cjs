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
  for(const name of ['animais','saude','alimentacao','pesagem','reproducao','financeiro','cadastro','fazenda','racas','movimentacoes','relatorios']){
   await page.goto(origin+'/html/'+name+'.html');await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');
   assert(await page.locator('.session-bar').isVisible());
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
