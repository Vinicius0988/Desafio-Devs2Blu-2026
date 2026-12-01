const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createApiClient, SESSION_KEY} = require('../js/api.js');
function storage() {
  const data = new Map();
  return {getItem:k=>data.get(k) ?? null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
function response(status, body) { return {status,ok:status>=200 && status<300,text:async()=> typeof body==='string' ? body : JSON.stringify(body)}; }
function setup(responses = []) {
  const sessionStorage=storage(), localStorage=storage(), calls=[];
  let clock=1000, expired=0;
  const api=createApiClient({config:{apiBaseUrl:'http://localhost:8080/api',requestTimeoutMs:30},
    sessionStorage,localStorage,now:()=>clock,onUnauthorized:()=>expired++,
    fetch:async(url,opts)=>{calls.push({url,...opts});const next=responses.shift();if(next instanceof Error)throw next;return next;}});
  const save=()=>sessionStorage.setItem(SESSION_KEY,JSON.stringify({token:'test-token',expiresAt:99999}));
  return {api,sessionStorage,localStorage,calls,save,advance:()=>clock=100000,expired:()=>expired};
}
const loginOk=()=>response(200,{token:'test-token',expiraEmSegundos:480,usuario:{}});
const meOk=()=>response(200,{nome:'Fazendeiro',perfil:'ADMINISTRADOR',ativo:true});

test('login consulta conta e salva somente token/validade na sessão',async()=>{
 const s=setup([loginOk(),meOk()]); await s.api.login(' email@teste.com ','senha');
 assert.equal(s.calls[0].url,'http://localhost:8080/api/auth/login');
 assert.equal(s.calls[0].headers.Authorization,undefined);
 assert.deepEqual(JSON.parse(s.calls[0].body),{email:'email@teste.com',senha:'senha'});
 assert.equal(s.calls[1].headers.Authorization,'Bearer test-token');
 assert.equal(s.localStorage.getItem(SESSION_KEY),null);
 assert.deepEqual(Object.keys(JSON.parse(s.sessionStorage.getItem(SESSION_KEY))).sort(),['expiresAt','token']);
 assert.equal(s.calls[0].credentials,'omit'); assert.equal(s.calls[0].redirect,'error');
});
test('manter conectado usa localStorage e logout preserva cadastros locais',async()=>{
 const s=setup([loginOk(),meOk()]);s.localStorage.setItem('agroboi_animais','preservar');
 await s.api.login('e@t.com','senha',true);assert(s.localStorage.getItem(SESSION_KEY));
 assert.equal(s.sessionStorage.getItem(SESSION_KEY),null);s.api.logout();
 assert.equal(s.localStorage.getItem(SESSION_KEY),null);assert.equal(s.localStorage.getItem('agroboi_animais'),'preservar');
});
test('senha incorreta não salva token',async()=>{
 const s=setup([response(401,'')]);await assert.rejects(s.api.login('e@t.com','errada'),e=>e.status===401 && e.message==='E-mail ou senha inválidos.');
 assert.equal(s.api.getSession(),null);
});
test('conta comum não obtém sessão do frontend',async()=>{
 const s=setup([loginOk(),response(200,{perfil:'USUARIO_COMUM',ativo:true})]);
 await assert.rejects(s.api.login('e@t.com','senha'),e=>e.status===403);assert.equal(s.api.getSession(),null);
});
test('request envia token e JSON automaticamente',async()=>{
 const s=setup([response(201,{id:2})]);s.save();
 assert.deepEqual(await s.api.request('/racas',{method:'POST',body:{nome:'Nelore'}}),{id:2});
 assert.equal(s.calls[0].headers.Authorization,'Bearer test-token');assert.equal(s.calls[0].headers['Content-Type'],'application/json');
});
test('sem sessão não faz chamada protegida',async()=>{
 const s=setup();await assert.rejects(s.api.request('/animais'),e=>e.status===401);assert.equal(s.calls.length,0);
});
test('expiração local remove sessão antes da requisição',async()=>{
 const s=setup();s.save();s.advance();await assert.rejects(s.api.request('/animais'),e=>e.status===401);
 assert.equal(s.expired(),1);assert.equal(s.calls.length,0);
});
test('401 vazio invalida sessão e notifica a página',async()=>{
 const s=setup([response(401,'')]);s.save();await assert.rejects(s.api.me(),e=>e.status===401);
 assert.equal(s.expired(),1);assert.equal(s.api.getSession(),null);
});
test('403 vazio é tratado sem assumir JSON de erro',async()=>{
 const s=setup([response(403,'')]);s.save();await assert.rejects(s.api.request('/animais'),e=>e.status===403 && e.message.includes('permissão'));
});
test('erro de validação conserva mensagem do backend',async()=>{
 const s=setup([response(400,{mensagem:'Peso deve ser positivo.'})]);s.save();
 await assert.rejects(s.api.request('/pesagens'),e=>e.message==='Peso deve ser positivo.');
});
test('falha de rede preserva sessão para tentar novamente',async()=>{
 const s=setup([new TypeError('fetch failed')]);s.save();await assert.rejects(s.api.me(),e=>e.code==='NETWORK');assert(s.api.getSession());
});
test('resposta 204 retorna null e erro 500 não expõe detalhes internos',async()=>{
 const s=setup([response(204,''),response(500,{mensagem:'detalhe interno'})]);s.save();
 assert.equal(await s.api.request('/racas/1',{method:'DELETE'}),null);
 await assert.rejects(s.api.request('/animais'),e=>e.status===500 && !e.message.includes('detalhe interno'));
});
test('resposta inválida e sessão corrompida são tratadas',async()=>{
 const s=setup([response(200,'<html>')]);s.save();await assert.rejects(s.api.me(),e=>e.code==='RESPONSE');
 s.sessionStorage.setItem(SESSION_KEY,'{');assert.equal(s.api.getSession(),null);
});
test('não permite enviar credenciais para URL externa ou fora da API',async()=>{
 const s=setup();s.save();for(const path of ['https://outro.com','//outro.com','/../fora']) await assert.rejects(s.api.request(path),e=>e.code==='CONFIG');
 assert.equal(s.calls.length,0);
});
test('timeout aborta a chamada e devolve erro compreensível',async()=>{
 const ss=storage();ss.setItem(SESSION_KEY,JSON.stringify({token:'token',expiresAt:Date.now()+60000}));
 const api=createApiClient({config:{apiBaseUrl:'http://localhost:8080/api',requestTimeoutMs:5},sessionStorage:ss,localStorage:storage(),
 fetch:(_url,opts)=>new Promise((_resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(new Error('aborted'))))});
 await assert.rejects(api.me(),e=>e.code==='TIMEOUT');
});
test('401 atrasado não apaga sessão mais nova',async()=>{
 const ss=storage();ss.setItem(SESSION_KEY,JSON.stringify({token:'antigo',expiresAt:Date.now()+60000}));let respond;
 const api=createApiClient({config:{apiBaseUrl:'http://localhost:8080/api'},sessionStorage:ss,localStorage:storage(),fetch:()=>new Promise(r=>respond=r)});
 const pending=api.me();ss.setItem(SESSION_KEY,JSON.stringify({token:'novo',expiresAt:Date.now()+60000}));respond(response(401,''));
 await assert.rejects(pending);assert.equal(api.getSession().token,'novo');
});
