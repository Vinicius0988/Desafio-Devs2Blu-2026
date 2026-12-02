(() => {
  "use strict";
  const api = window.AgroBoiApi;
  const $ = id => document.getElementById(id);
  const labels = {NA_FAZENDA:"Na fazenda",VENDIDO:"Vendido",MORTO:"Morto",SAIDA_OUTRA:"Outra saída",MACHO:"Macho",FEMEA:"Fêmea",VACINA:"Vacina",MEDICAMENTO:"Medicamento",PROCEDIMENTO:"Procedimento",MONTA_NATURAL:"Monta natural",INSEMINACAO:"Inseminação",PENDENTE:"Pendente",GESTANTE:"Gestante",NAO_GESTANTE:"Não gestante",PARTO:"Parto",PERDA_GESTACIONAL:"Perda gestacional",ENTRADA:"Entrada",SAIDA:"Saída",COMPRA:"Compra",NASCIMENTO:"Nascimento",MORTE:"Morte",OUTRO:"Outro",VENDA:"Venda de animais",ALIMENTACAO:"Alimentação",SAUDE:"Saúde",COMPRA_ANIMAL:"Compra de animal",MANUTENCAO:"Manutenção",OUTRA:"Outra"};
  const cache = {animais:[],racas:[]};
  const today = () => {const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
  const money = value => Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  function element(tag,text,attrs={}) {const n=document.createElement(tag);if(text!=null)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
  function button(text,action) {const b=element('button',text,{type:'button',class:'api-button'});b.addEventListener('click',action);return b;}
  function message(node,text,error=false) {node.textContent=text;node.dataset.error=String(error);}
  function set(id,value) {if($(id))$(id).textContent=value;}
  function format(value) {
    if(value==null||value==='')return '—';
    if(typeof value==='number')return value.toLocaleString('pt-BR',{maximumFractionDigits:3});
    if(/^\d{4}-\d{2}-\d{2}(T|$)/.test(String(value))) {const [y,m,d]=value.slice(0,10).split('-');return `${d}/${m}/${y}${value.includes('T')?' '+value.slice(11,16):''}`;}
    return labels[value]||String(value);
  }
  const animalName = id => {const a=cache.animais.find(a=>a.id===Number(id));return a?`${a.identificacao}${a.nome?' — '+a.nome:''}`:format(id);};
  const raceName = id => cache.racas.find(r=>r.id===Number(id))?.nome||format(id);
  async function lookups() {const [a,r]=await Promise.all([api.request('/animais'),api.request('/racas')]);cache.animais=a;cache.racas=r;}
  function fieldControl(field,value,exclude) {
    const wrap=element('label',field.label,{class:'api-field'});
    const input=element(field.type==='textarea'?'textarea':field.options||field.ref?'select':'input',null,{name:field.key});
    if(input.tagName==='INPUT')input.type=field.type||'text';
    if(input.tagName==='SELECT') {
      input.append(element('option',field.required?'Selecione':'Não informado',{value:''}));
      const options=field.options?.map(v=>[v,format(v)])||cache[field.ref].filter(x=>x.id===Number(value)||x.id!==exclude&&(!field.sex||x.sexo===field.sex)&&(!field.available||x.situacao==='NA_FAZENDA')).map(x=>[x.id,field.ref==='animais'?animalName(x.id):x.nome]);
      for(const [v,t] of options)input.append(element('option',t,{value:v}));
    }
    input.required=!!field.required;
    if(field.max)input.maxLength=field.max;
    if(field.type==='number'){input.min=field.step||'0.01';input.step=field.step||'any';}
    if(field.type==='datetime-local')input.step='1';
    if(value!=null)input.value=value;
    wrap.append(input);return {wrap,input};
  }
  function cells(tbody,rows,columns,actions) {
    tbody.replaceChildren();
    const header=tbody.closest('table').querySelector('thead');header.replaceChildren();const tr=element('tr');
    for(const c of columns)tr.append(element('th',c.label));if(actions)tr.append(element('th','Ações'));header.append(tr);
    for(const row of rows){const line=element('tr');for(const c of columns)line.append(element('td',c.value?c.value(row):format(row[c.key])));if(actions){const td=element('td',null,{class:'api-actions'});actions(td,row);line.append(td);}tbody.append(line);}
  }
  function start(fn) {
    let initialized=false;
    const run=()=>{if(initialized)return;initialized=true;Promise.resolve().then(fn).catch(e=>{const n=element('p',e.message,{role:'alert',class:'api-feedback'});document.querySelector('main').prepend(n);});};
    window.addEventListener('agroboi:authenticated',run);
    if(document.documentElement.dataset.session==='ready')run();
  }
  function statusArea() {
    const host=document.querySelector('main'), box=element('div',null,{class:'api-status'}), status=element('p','',{class:'api-feedback',role:'status','aria-live':'polite'});
    box.append(status);const header=host.querySelector('header');if(header)header.after(box);else host.prepend(box);return {box,status};
  }
  function mount(config,schemas) {
    const form=$(config.form), modal=$(config.modal), tbody=$(config.table), fields=form.querySelector('.api-fields'), feedback=form.querySelector('.api-form-feedback');
    const {box,status}=statusArea();let rows=[],editing=null,busy=false,loaded=false,activeSchema=schemas[config.schema],opener=null;
    const kind=$('entryKind'), saleHost=form.querySelector('.api-sale-items');
    const controls={};
    function show(open) {
      if(!open&&busy)return;
      if(config.mode==='class')modal.classList.toggle(config.openClass,open);else modal.hidden=!open;
      modal.setAttribute('aria-hidden',String(!open));
      if(open){opener=document.activeElement;form.querySelector('input:not([type="hidden"]):not(:disabled),select:not(:disabled),textarea')?.focus();}
      else {editing=null;opener?.focus();}
    }
    function saleItem(value={}) {
      const row=element('div',null,{class:'api-sale-row'});
      const a=fieldControl({key:'animalId',label:'Animal',ref:'animais',required:true,available:true},value.animalId);
      const v=fieldControl({key:'valor',label:'Valor (R$)',type:'number',step:'0.01',required:true},value.valor);
      row.append(a.wrap,v.wrap,button('Remover animal',()=>{if(!busy)row.remove();}));saleHost.querySelector('.api-items').append(row);
    }
    function build(row) {
      fields.replaceChildren();Object.keys(controls).forEach(k=>delete controls[k]);
      for(const field of activeSchema.fields){const value=row?.[field.key]??(field.type==='date'&&field.required?today():field.key==='resultado'?'PENDENTE':null);const {wrap,input}=fieldControl(field,value,row?.id);fields.append(wrap);controls[field.key]=input;
        if(config.schema==='animais'&&row&&['sexo','dataNascimento'].includes(field.key))input.disabled=true;
      }
      saleHost.replaceChildren();saleHost.hidden=activeSchema!==schemas.vendas;
      if(!saleHost.hidden){saleHost.append(element('h3','Animais da venda'),element('div',null,{class:'api-items'}),button('Adicionar animal',()=>{if(!busy)saleItem();}));saleItem();}
      let hint=form.querySelector('.api-hint');if(!hint){hint=element('p',null,{class:'api-hint'});fields.before(hint);}hint.textContent=activeSchema.note||'';
    }
    function open(row=null) {
      if(busy||!loaded)return;
      editing=row;activeSchema=schemas[row?._kind||kind?.value||config.schema];
      if(kind){kind.value=row?._kind||kind.value;kind.disabled=!!row;}
      build(row);message(feedback,'');set('modalTitle',row?'Editar registro':'Novo registro');set('formTitle',row?'Editar animal':'Cadastrar animal');show(true);
    }
    kind?.addEventListener('change',()=>{if(!busy){activeSchema=schemas[kind.value];build(null);message(feedback,'');}});
    const createIds=config.create||['openForm'];
    createIds.forEach(id=>$(id)?.addEventListener('click',()=>open(config.singleton?rows[0]:null)));
    (config.close||['closeForm']).forEach(id=>$(id)?.addEventListener('click',()=>show(false)));
    form.querySelector('[data-cancel]').addEventListener('click',()=>show(false));
    modal.addEventListener('click',e=>{if(e.target===modal&&!config.inline)show(false);});
    document.addEventListener('keydown',e=>{
      const visible=config.mode==='class'?modal.classList.contains(config.openClass):!modal.hidden;
      if(!visible)return;if(e.key==='Escape'){e.preventDefault();show(false);}
      if(e.key==='Tab'&&!config.inline){
        const focusable=[...modal.querySelectorAll('button,input,select,textarea,a[href]')].filter(n=>!n.disabled&&n.getClientRects().length);
        const first=focusable[0],last=focusable.at(-1);
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
      }
    });
    function draw(){
      let filtered=rows;
      const query=$(config.search)?.value.trim().toLocaleLowerCase('pt-BR')||'';
      if(query)filtered=filtered.filter(r=>config.columns.some(c=>String(c.value?c.value(r):format(r[c.key])).toLocaleLowerCase('pt-BR').includes(query)));
      if(config.filter)filtered=filtered.filter(r=>config.filter(r));
      cells(tbody,filtered,config.columns,(td,row)=>{
        const schema=schemas[row._kind||config.schema];
        if(!schema.immutable)td.append(button('Editar',()=>open(row)));
        if(!schema.noDelete&&!schema.immutable&&!config.singleton)td.append(button('Excluir',async()=>{
          if(busy||!confirm('Excluir este registro?'))return;
          busy=true;td.querySelectorAll('button').forEach(b=>b.disabled=true);
          try{await api.request('/'+schema.endpoint+'/'+row.id,{method:'DELETE'});busy=false;await load('Registro excluído.');}
          catch(e){message(status,e.message,true);}finally{busy=false;td.querySelectorAll('button').forEach(b=>b.disabled=false);}
        }));
        if(schema.immutable)td.append(element('span','Histórico preservado'));
      });
      if($('emptyState')){$('emptyState').hidden=!!filtered.length;$('emptyState').classList.toggle('visible',!filtered.length);}
      config.summary?.(rows);set('recordCount',`${filtered.length} registro(s)`);
    }
    const refresh=button('Atualizar dados',()=>load());box.append(refresh);
    async function load(success='') {
      if(busy)return;busy=true;refresh.disabled=true;createIds.forEach(id=>{if($(id))$(id).disabled=true;});message(status,success||'Carregando…');
      try{
        await lookups();
        if(config.schema==='financeiro'){
          const [expenses,sales]=await Promise.all([api.request('/despesas'),api.request('/vendas')]);
          rows=[...expenses.map(r=>({...r,_kind:'despesas'})),...sales.map(r=>({...r,_kind:'vendas',categoria:'VENDA',descricao:r.comprador,valor:r.itens.reduce((n,i)=>n+Number(i.valor),0)}))];
        }else{
          let data;try{data=await api.request('/'+schemas[config.schema].endpoint);}catch(e){if(config.singleton&&e.status===404)data=null;else throw e;}
          rows=config.singleton?(data?[data]:[]):data;
        }
        loaded=true;draw();message(status,success||`${rows.length} registro(s) carregado(s).`);
      }catch(e){message(status,(success?success+' Não foi possível atualizar a lista: ':'')+e.message,true);}
      finally{busy=false;refresh.disabled=false;createIds.forEach(id=>{if($(id))$(id).disabled=!loaded;});}
    }
    (config.filters||[]).concat(config.search?[config.search]:[]).forEach(id=>$(id)?.addEventListener($(id).type==='search'?'input':'change',draw));
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(busy||!form.reportValidity())return;
      const body={};for(const f of activeSchema.fields){const v=controls[f.key].value.trim();body[f.key]=v===''?null:f.ref||f.type==='number'?Number(v):v;}
      if(config.schema==='animais')body.situacao=editing?.situacao||'NA_FAZENDA';
      if(activeSchema===schemas.vendas){
        body.itens=[...saleHost.querySelectorAll('.api-sale-row')].map(r=>({animalId:Number(r.querySelector('[name="animalId"]').value),valor:Number(r.querySelector('[name="valor"]').value)}));
        if(!body.itens.length||new Set(body.itens.map(i=>i.animalId)).size!==body.itens.length){message(feedback,'Adicione pelo menos um animal, sem repetições.',true);return;}
      }
      const state=[...form.elements].map(n=>[n,n.disabled]);busy=true;state.forEach(([n])=>n.disabled=true);message(feedback,'Salvando…');
      let saved=false;
      try{await api.request('/'+activeSchema.endpoint+(editing&&!config.singleton?'/'+editing.id:''),{method:editing||config.singleton?'PUT':'POST',body});saved=true;}
      catch(error){message(feedback,error.message,true);}
      finally{busy=false;state.forEach(([n,disabled])=>n.disabled=disabled);}
      if(saved){show(false);await load('Registro salvo com sucesso.');}
    });
    // The in-page animal form opens with its original CSS class; other forms are modal windows.
    show(false);load();
  }
  const sessionBar=document.querySelector('.session-bar');
  if(sessionBar)document.querySelector('main')?.prepend(sessionBar);
  window.AgroBoiUI={$,api,labels,cache,today,money,element,button,message,set,format,animalName,raceName,lookups,cells,start,statusArea,mount};
  window.addEventListener('agroboi:authenticated',e=>document.querySelectorAll('.user-info strong,.user-chip b').forEach(n=>n.textContent=e.detail?.nome||'Administrador'));
  set('currentYear',new Date().getFullYear());set('todayDate',new Date().toLocaleDateString('pt-BR'));
  const toggle=$('menuToggle'),sidebar=document.querySelector('.sidebar');
  if(toggle)toggle.addEventListener('click',()=>{const open=sidebar.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));});
  $('menuClose')?.addEventListener('click',()=>{sidebar.classList.remove('open');toggle?.setAttribute('aria-expanded','false');toggle?.focus();});
})();
