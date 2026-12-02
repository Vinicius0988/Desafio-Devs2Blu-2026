// Teste com gravações: use somente banco descartável.
if(process.env.FRONTEND_TEST_DISPOSABLE !== 'true') throw new Error('Defina FRONTEND_TEST_DISPOSABLE=true somente para um banco descartável.');
// Verificação de formulários reais, layout responsivo e persistência pela API.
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
  browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://fonts.googleapis.com/**',route=>route.abort());await page.route('https://fonts.gstatic.com/**',route=>route.abort());
  const origin='http://127.0.0.1:'+port,suffix=Date.now(),race='Raça UI '+suffix;
  const today=new Date(),iso=d=>new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10),date=iso(today),yesterday=iso(new Date(today-86400000));
  const tomorrow=iso(new Date(+today+86400000));
  async function go(name){await page.goto(origin+'/html/'+name+'.html');await page.waitForFunction(()=>document.documentElement.dataset.session==='ready');await page.locator('.api-status .api-feedback').filter({hasText:/carregado|atualizado/i}).waitFor();}
  async function fill(values,form=page.locator('form').first()){
   for(const [key,value] of Object.entries(values)){const c=form.locator('[name="'+key+'"]');if(await c.evaluate(e=>e.tagName)==='SELECT')await c.selectOption(String(value));else await c.fill(String(value));}
  }
  async function save(){const response=page.waitForResponse(r=>r.url().startsWith(api+'/')&&['POST','PUT'].includes(r.request().method()));await page.locator('form:visible button[type="submit"]').click();const result=await response;assert(result.ok(),await result.text());await page.waitForFunction(()=>!document.querySelector('.api-status button').disabled);await page.locator('.api-status .api-feedback').filter({hasText:'Registro salvo com sucesso.'}).waitFor();}
  async function request(path){return page.evaluate(path=>window.AgroBoiApi.request(path),path);}
  await page.goto(origin+'/html/login.html');await page.locator('#email').fill(email);await page.locator('#password').fill(password);await page.locator('#loginSubmit').click();await page.waitForURL('**/dashboard.html');
  await page.evaluate(()=>localStorage.setItem('agroboi_animais','[{"id":"legacy-test"}]'));
  await go('fazenda');await page.locator('#openForm').click();await fill({nome:'Fazenda UI',nomeResponsavel:'Administrador Teste',municipio:'Blumenau',uf:'sc',endereco:'Endereço fictício 100'});await save();await page.reload();await page.getByRole('cell',{name:'Fazenda UI',exact:true}).waitFor();
  await go('racas');await page.locator('#openForm').click();await fill({nome:race});await save();
  await page.locator('#openForm').click();await fill({nome:race.toLowerCase()});await page.locator('form button[type="submit"]').click();await page.locator('.api-form-feedback[data-error="true"]').waitFor();assert.equal(await page.locator('[name="nome"]').inputValue(),race.toLowerCase());await page.locator('[data-cancel]').click();
  const raceId=(await request('/racas')).find(r=>r.nome===race).id;
  const tags={mother:'UI-MAE-'+suffix,father:'UI-PAI-'+suffix,child:'UI-FILHA-'+suffix,movement:'UI-MOV-'+suffix};
  async function createAnimal(tag,name,sex,birth,parents={}){await page.locator('#newAnimalButton').click();await fill({identificacao:tag,nome:name,sexo:sex,dataNascimento:birth,racaId:raceId,...parents});await save();return (await request('/animais')).find(a=>a.identificacao===tag).id;}
  await go('animais');const mother=await createAnimal(tags.mother,'Estrela UI','FEMEA','2020-01-01');const father=await createAnimal(tags.father,'Trovão UI','MACHO','2019-01-01');const child=await createAnimal(tags.child,'Aurora UI','FEMEA','2025-01-01',{maeId:mother,paiId:father});
  const childRow=page.locator('tbody tr').filter({hasText:tags.child});await childRow.getByRole('button',{name:'Editar',exact:true}).click();assert(await page.locator('[name="sexo"]').isDisabled());assert(await page.locator('[name="dataNascimento"]').isDisabled());await fill({nome:'Aurora UI editada'});await save();const edited=(await request('/animais')).find(a=>a.id===child);assert.equal(edited.nome,'Aurora UI editada');assert.equal(edited.identificacao,tags.child);assert.equal(await page.getByRole('button',{name:'Excluir',exact:true}).count(),0);
  // The new Cadastro page retains its own modal and shares real records with Rebanho.
  await go('cadastro');await page.locator('#newAnimalBtn').click();await fill({identificacao:tags.movement,nome:'Valente UI',sexo:'MACHO',dataNascimento:'2024-01-01',racaId:raceId});await save();const movement=(await request('/animais')).find(a=>a.identificacao===tags.movement).id;
  await go('pesagem');await page.locator('#openForm').click();await fill({animalId:child,dataHora:yesterday+'T08:00',pesoKg:200,observacoes:'Pesagem UI'});await save();await page.locator('#openForm').click();await fill({animalId:child,dataHora:date+'T00:00',pesoKg:205});await save();
  await go('saude');await page.locator('#openForm').click();await fill({animalId:child,tipo:'VACINA',descricao:'Vacina fictícia UI',dataAplicacao:date,dose:1,unidadeDose:'mL',proximaAplicacao:tomorrow});await save();
  await go('alimentacao');await page.locator('#openForm').click();await fill({animalId:child,data:date,descricao:'Ração UI '+suffix,quantidade:5,unidade:'kg'});await save();const feedRow=page.locator('tbody tr').filter({hasText:'Ração UI '+suffix});await feedRow.getByRole('button',{name:'Editar'}).click();await fill({quantidade:6});await save();
  page.once('dialog',dialog=>dialog.accept());await feedRow.getByRole('button',{name:'Excluir'}).click();await page.locator('.api-feedback').filter({hasText:'Registro excluído.'}).waitFor();
  await go('reproducao');await page.locator('#openForm').click();await fill({matrizId:mother,reprodutorId:father,tipo:'MONTA_NATURAL',dataEvento:date,resultado:'GESTANTE',observacoes:'Reprodução UI '+suffix});await save();
  await page.locator('tbody tr').filter({hasText:tags.mother}).getByRole('button',{name:'Editar'}).click();await fill({referenciaReprodutorExterno:'Externo incompatível'});await page.locator('form button[type="submit"]').click();await page.locator('.api-form-feedback[data-error="true"]').waitFor();await page.locator('[data-cancel]').click();
  await go('financeiro');await page.locator('#openForm').click();await fill({categoria:'ALIMENTACAO',descricao:'Despesa UI '+suffix,data:date,valor:100});await save();
  await page.locator('#openForm').click();await page.locator('#entryKind').selectOption('vendas');await fill({data:date,comprador:'Comprador UI '+suffix});
  await fill({animalId:child,valor:2000},page.locator('.api-sale-row').first());await page.getByRole('button',{name:'Adicionar animal',exact:true}).click();await fill({animalId:child,valor:3000},page.locator('.api-sale-row').nth(1));
  await page.locator('form button[type="submit"]').click();await page.locator('.api-form-feedback[data-error="true"]').waitFor();await fill({animalId:father},page.locator('.api-sale-row').nth(1));await save();
  const saleRow=page.locator('tbody tr').filter({hasText:'Comprador UI '+suffix});assert.equal(await saleRow.getByRole('button').count(),0);
  const sold=await request('/animais');assert.equal(sold.find(a=>a.id===child).situacao,'VENDIDO');assert.equal(sold.find(a=>a.id===father).situacao,'VENDIDO');
  await page.locator('#openForm').click();await page.locator('#entryKind').selectOption('vendas');assert.equal(await page.locator('.api-sale-row select option[value="'+child+'"]').count(),0);await page.locator('[data-cancel]').click();
  await go('movimentacoes');await page.locator('#openForm').click();await fill({animalId:movement,tipo:'SAIDA',motivo:'OUTRO',data:date,origemDestino:'Destino UI',observacoes:'Saída UI'});await save();assert.equal((await request('/animais')).find(a=>a.id===movement).situacao,'SAIDA_OUTRA');
  await page.locator('#openForm').click();await fill({animalId:movement,tipo:'ENTRADA',motivo:'OUTRO',data:date,observacoes:'Retorno UI'});await save();
  await go('dashboard');const dash=await request('/dashboard');assert.equal(await page.locator('#totalBovinos').textContent(),dash.totalBovinos.toLocaleString('pt-BR'));assert.equal(await page.locator('.sidebar').count(),1);assert.equal(await page.locator('#herdDistribution meter').count(),4);
  if(process.env.FRONTEND_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.FRONTEND_SCREENSHOT_DIR,'dashboard-desktop.png'),fullPage:true});
  await go('relatorios');for(const type of ['rebanho','vacinacao','pesagens','reproducao','financeiro']){
    await page.locator('#reportType').selectOption(type);const response=page.waitForResponse(r=>r.url().includes('/relatorios/'+type)&&r.request().method()==='GET');await page.locator('#reportForm button').click();assert.equal((await response).status(),200);await page.locator('#reportFeedback').filter({hasText:'Relatório atualizado.'}).waitFor();assert((await page.locator('#reportDetails').textContent()).length>0);
  }
  await page.locator('#reportStart').fill(tomorrow);await page.locator('#reportEnd').fill(date);await page.locator('#reportForm button').click();await page.getByText('O fim deve ser igual ou posterior ao início.',{exact:true}).waitFor();
  await page.setViewportSize({width:390,height:844});
  for(const name of ['dashboard','animais','cadastro','alimentacao','saude','pesagem','reproducao','financeiro','relatorios','fazenda','racas','movimentacoes']){await go(name);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' ultrapassa a largura do celular');}
  await go('reproducao');await page.locator('#openForm').click();assert(await page.locator('#recordModal').isVisible());
  if(process.env.FRONTEND_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.FRONTEND_SCREENSHOT_DIR,'reproducao-mobile.png'),fullPage:true});
  await page.keyboard.press('Escape');assert(!await page.locator('#recordModal').isVisible());
  await page.setViewportSize({width:1440,height:1000});await go('financeiro');await page.locator('#openForm').click();await page.locator('#entryKind').selectOption('vendas');
  if(process.env.FRONTEND_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.FRONTEND_SCREENSHOT_DIR,'venda-desktop.png'),fullPage:true});
  await page.locator('[data-cancel]').click();
  await go('alimentacao');await page.route('**/api/alimentacoes',r=>r.abort(),{times:1});await page.getByRole('button',{name:'Atualizar dados',exact:true}).click();await page.locator('.api-status [data-error="true"]').waitFor();await page.getByRole('button',{name:'Atualizar dados',exact:true}).click();await page.locator('.api-status .api-feedback').filter({hasText:'carregado'}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('agroboi_animais')),'[{"id":"legacy-test"}]');
  await page.locator('.session-bar button').click();await page.waitForURL('**/login.html');await page.goto(origin+'/html/financeiro.html');await page.waitForURL('**/login.html?motivo=sessao');assert.deepEqual(errors,[]);
  console.log('OK: Spring real, todas as telas, modais, parentesco, validações, edição/exclusão permitidas, venda múltipla, movimentações, dashboard, cinco relatórios, recuperação de rede e logout.');
 } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
