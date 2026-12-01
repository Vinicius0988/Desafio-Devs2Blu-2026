// Teste com gravacoes: somente em backend/banco descartavel.
if(process.env.FRONTEND_TEST_DISPOSABLE !== 'true') throw new Error('Defina FRONTEND_TEST_DISPOSABLE=true somente para banco descartavel.');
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
  const base='http://127.0.0.1:'+port;
  const today=new Date().toISOString().slice(0,10);
  const suffix=Date.now().toString();
  async function open(name){await page.goto(base+'/html/'+name+'.html');await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');await page.getByText(/registro\(s\) carregado|Dados atualizados/).first().waitFor();}
  function section(key){return page.locator('[data-resource="'+key+'"]');}
  async function form(key,data,create=true){
   const s=section(key);if(create)await s.getByRole('button',{name:'Novo registro',exact:true}).click();
   for(const [key,value] of Object.entries(data)){
    const c=s.locator('form .fields [name="'+key+'"]');
    if(await c.evaluate(n=>n.tagName)==='SELECT')await c.selectOption(String(value));else await c.fill(String(value));
   }
   await s.getByRole('button',{name:'Salvar',exact:true}).click();
   await s.getByText('Registro salvo com sucesso.',{exact:true}).waitFor();
  }
  async function data(path){return page.evaluate(path=>window.AgroBoiApi.request(path),path);}
  await open('fazenda');await form('fazenda',{nome:'Fazenda browser',nomeResponsavel:'Responsavel',uf:'SC'},false);
  await page.reload();await page.locator('[name="nome"]').waitFor();assert.equal(await page.locator('[name="nome"]').inputValue(),'Fazenda browser');
  await open('racas');await form('racas',{nome:'Raca '+suffix});
  const raca=(await data('/racas')).find(x=>x.nome==='Raca '+suffix);
  await section('racas').getByRole('button',{name:'Novo registro',exact:true}).click();
  await section('racas').locator('[name="nome"]').fill('Raca '+suffix);
  await section('racas').getByRole('button',{name:'Salvar',exact:true}).click();
  await section('racas').getByText('Raça já cadastrada.',{exact:true}).waitFor();
  assert.equal(await section('racas').locator('[name="nome"]').inputValue(),'Raca '+suffix);
  assert.equal(await section('racas').getByRole('button',{name:'Salvar',exact:true}).isDisabled(),false);
  await open('animais');
  await form('animais',{identificacao:'MAE-'+suffix,sexo:'FEMEA',dataNascimento:'2020-01-01',racaId:raca.id});
  await form('animais',{identificacao:'PAI-'+suffix,sexo:'MACHO',dataNascimento:'2020-01-01',racaId:raca.id});
  const animais=await data('/animais');const mae=animais.find(x=>x.identificacao==='MAE-'+suffix),pai=animais.find(x=>x.identificacao==='PAI-'+suffix);
  await form('animais',{identificacao:'FILHA-'+suffix,nome:'Filha',sexo:'FEMEA',dataNascimento:'2024-01-01',racaId:raca.id,maeId:mae.id,paiId:pai.id});
  const filha=(await data('/animais')).find(x=>x.identificacao==='FILHA-'+suffix);
  const row=section('animais').locator('tr').filter({hasText:'FILHA-'+suffix});await row.getByRole('button',{name:'Editar',exact:true}).click();
  assert(await page.locator('[name="sexo"]').isDisabled());await form('animais',{nome:'Filha editada'},false);
  assert.equal(section('animais').getByRole('button',{name:'Excluir',exact:true})?await section('animais').getByRole('button',{name:'Excluir',exact:true}).count():0,0);
  await open('pesagem');await form('pesagem',{animalId:filha.id,dataHora:today+'T08:00',pesoKg:'350'});
  await open('saude');await form('saude',{animalId:filha.id,tipo:'VACINA',dataAplicacao:today,descricao:'Vacina teste',dose:'2',unidadeDose:'mL'});
  await open('alimentacao');await form('alimentacao',{animalId:filha.id,data:today,descricao:'Racao teste',quantidade:'5',unidade:'kg'});
  page.once('dialog',dialog=>dialog.accept());await section('alimentacao').getByRole('button',{name:'Excluir',exact:true}).first().click();
  await section('alimentacao').getByText('Registro excluído.',{exact:true}).waitFor();assert.equal((await data('/alimentacoes')).filter(x=>x.animalId===filha.id).length,0);
  await open('reproducao');await form('reproducao',{matrizId:mae.id,reprodutorId:pai.id,tipo:'MONTA_NATURAL',dataEvento:today,resultado:'GESTANTE'});
  await open('financeiro');await form('despesas',{animalId:filha.id,categoria:'ALIMENTACAO',descricao:'Racao',data:today,valor:'100'});
  const sales=section('vendas');await sales.getByRole('button',{name:'Novo registro',exact:true}).click();
  await sales.locator('[name="comprador"]').fill('Comprador browser');
  await sales.locator('.sale-item [name="animalId"]').selectOption(String(filha.id));await sales.locator('.sale-item [name="valor"]').fill('4500');
  await sales.getByRole('button',{name:'Adicionar animal',exact:true}).click();
  await sales.locator('.sale-item [name="animalId"]').nth(1).selectOption(String(pai.id));await sales.locator('.sale-item [name="valor"]').nth(1).fill('3000');
  await sales.getByRole('button',{name:'Salvar',exact:true}).click();await sales.getByText('Registro salvo com sucesso.',{exact:true}).waitFor();
  assert.equal((await data('/animais/'+filha.id)).situacao,'VENDIDO');assert.equal((await data('/vendas')).find(v=>v.itens.some(i=>i.animalId===filha.id)).itens.length,2);
  await open('movimentacoes');await form('movimentacoes',{animalId:mae.id,tipo:'SAIDA',motivo:'OUTRO',data:today,observacoes:'Transferencia'});
  await open('dashboard');assert((await data('/dashboard')).vendidos>=2);
  await open('relatorios');
  for(const report of ['vacinacao','pesagens','reproducao','financeiro']){await page.locator('[name="relatorio"]').selectOption(report);await page.getByRole('button',{name:'Consultar',exact:true}).click();await page.getByText('Dados atualizados.',{exact:true}).waitFor();}
  await page.getByRole('heading',{name:'Despesas por categoria',exact:true}).waitFor();
  if(process.env.SCREENS_SCREENSHOT)await page.screenshot({path:process.env.SCREENS_SCREENSHOT,fullPage:true});
  await page.route('**/api/alimentacoes',route=>route.request().method()==='GET'?route.abort():route.continue(),{times:1});
  await page.goto(base+'/html/alimentacao.html');
  await section('alimentacao').getByText('Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.',{exact:true}).waitFor();
  await section('alimentacao').getByRole('button',{name:'Atualizar',exact:true}).click();
  await section('alimentacao').getByText(/registro\(s\) carregado/).waitFor();
  await page.locator('.session-bar button').click();await page.waitForURL('**/login.html');
  await page.goto('http://127.0.0.1:'+port+'/html/animais.html');await page.waitForURL('**/login.html?motivo=sessao');
  if(process.env.FRONTEND_SCREENSHOT)await page.screenshot({path:process.env.FRONTEND_SCREENSHOT,fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('OK: telas completas com Spring real: fazenda, racas, parentesco, edicao, manejo, exclusao permitida, reproducao, despesas, venda com 2 animais, movimentacao, dashboard e relatorios.');
 } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
