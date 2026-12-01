// Verificação opcional com backend em execução: somente login e leitura.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const api=process.env.FRONTEND_TEST_API || 'http://localhost:18080/api';
const email=process.env.FRONTEND_TEST_EMAIL, password=process.env.FRONTEND_TEST_PASSWORD;
if(!email||!password)throw new Error('Defina FRONTEND_TEST_EMAIL e FRONTEND_TEST_PASSWORD.');
const port=Number(process.env.FRONTEND_TEST_PORT || 15500);
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(pathname==='/js/config.js'){
  res.setHeader('Content-Type','text/javascript');res.end('window.AGROBOI_CONFIG='+JSON.stringify({apiBaseUrl:api,requestTimeoutMs:10000})+';');return;
 }
 const file=path.resolve(root,'.'+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[path.extname(file)]||'text/plain');
 res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));let browser;
 try {
  browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://fonts.googleapis.com/**',route=>route.abort());
  await page.route('https://fonts.gstatic.com/**',route=>route.abort());
  await page.goto('http://127.0.0.1:'+port+'/html/login.html');
  await page.locator('#email').fill(email);await page.locator('#password').fill(password);
  await page.locator('#loginSubmit').click();await page.waitForURL('**/dashboard.html');
  await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');
  const result=await page.evaluate(async()=>{
   const user=await window.AgroBoiApi.me();const animais=await window.AgroBoiApi.request('/animais');
   return {perfil:user.perfil,lista:Array.isArray(animais)};
  });
  assert.deepEqual(result,{perfil:'ADMINISTRADOR',lista:true});
  await page.locator('.session-bar button').click();await page.waitForURL('**/login.html');
  await page.goto('http://127.0.0.1:'+port+'/html/animais.html');await page.waitForURL('**/login.html?motivo=sessao');
  if(process.env.FRONTEND_SCREENSHOT)await page.screenshot({path:process.env.FRONTEND_SCREENSHOT,fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('OK: navegador + backend real, login, /auth/me, /animais, CORS, token e logout.');
 } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
