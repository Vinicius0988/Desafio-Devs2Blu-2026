(() => {
  "use strict";
  const api = window.AgroBoiApi;
  const root = document.getElementById("screen");
  const page = document.body.dataset.page;
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
  const labels = {rebanho:"Rebanho",vacinacao:"Vacinação",pesagens:"Pesagens",reproducao:"Reprodução",financeiro:"Financeiro",NA_FAZENDA:"Na fazenda",VENDIDO:"Vendido",MORTO:"Morto",SAIDA_OUTRA:"Outra saída",MACHO:"Macho",FEMEA:"Fêmea",VACINA:"Vacina",MEDICAMENTO:"Medicamento",PROCEDIMENTO:"Procedimento",MONTA_NATURAL:"Monta natural",INSEMINACAO:"Inseminação",PENDENTE:"Pendente",GESTANTE:"Gestante",NAO_GESTANTE:"Não gestante",PARTO:"Parto",PERDA_GESTACIONAL:"Perda gestacional",ENTRADA:"Entrada",SAIDA:"Saída",COMPRA:"Compra",NASCIMENTO:"Nascimento",MORTE:"Morte",OUTRO:"Outro",VENDA:"Venda",ALIMENTACAO:"Alimentação",SAUDE:"Saúde",COMPRA_ANIMAL:"Compra de animal",MANUTENCAO:"Manutenção",OUTRA:"Outra"};
  const f = (key,label,type="text",required=false,extra={}) => ({key,label,type,required,...extra});
  const obs = () => f("observacoes","Observações","textarea");
  const animal = (key="animalId",label="Animal",required=true,sex=null) => f(key,label,"ref",required,{source:"animais",sex});
  const choice = (key,label,values,required=true) => f(key,label,"select",required,{values});
  const date = (key="data",label="Data",required=true) => f(key,label,"date",required);
  const schemas = {
    fazenda:{title:"Fazenda",endpoint:"fazenda",singleton:true,fields:[f("nome","Nome da fazenda","text",true,{max:150}),f("nomeResponsavel","Responsável","text",true,{max:150}),f("municipio","Município","text",false,{max:100}),f("uf","UF","text",false,{max:2}),f("endereco","Endereço","text",false,{max:255})]},
    racas:{title:"Raças",endpoint:"racas",fields:[f("nome","Nome","text",true,{max:100})]},
    animais:{title:"Animais",endpoint:"animais",noDelete:true,note:"Sexo e nascimento não podem ser alterados após o cadastro. Registre saídas em Movimentações e vendas no Financeiro.",fields:[f("identificacao","Identificação / brinco","text",true,{max:50}),f("nome","Nome","text",false,{max:100}),choice("sexo","Sexo",["MACHO","FEMEA"]),date("dataNascimento","Nascimento",false),f("racaId","Raça","ref",false,{source:"racas"}),animal("maeId","Mãe",false,"FEMEA"),animal("paiId","Pai",false,"MACHO"),obs()]},
    alimentacao:{title:"Alimentação",endpoint:"alimentacoes",fields:[animal("animalId","Animal (vazio para rebanho)",false),date(),f("descricao","Descrição","text",true,{max:255}),f("quantidade","Quantidade","number",false,{step:"0.001"}),f("unidade","Unidade","text",false,{max:20}),obs()]},
    saude:{title:"Saúde e vacinação",endpoint:"registros-sanitarios",fields:[animal(),choice("tipo","Tipo",["VACINA","MEDICAMENTO","PROCEDIMENTO"]),date("dataAplicacao","Aplicação"),f("descricao","Descrição","text",true,{max:255}),f("dose","Dose","number",false,{step:"0.001"}),f("unidadeDose","Unidade da dose","text",false,{max:20}),date("proximaAplicacao","Próxima aplicação",false),obs()]},
    pesagem:{title:"Pesagens",endpoint:"pesagens",fields:[animal(),f("dataHora","Data e hora","datetime-local",true),f("pesoKg","Peso (kg)","number",true,{step:"0.001"}),obs()]},
    reproducao:{title:"Reprodução",endpoint:"reproducoes",fields:[animal("matrizId","Matriz",true,"FEMEA"),animal("reprodutorId","Reprodutor",false,"MACHO"),f("referenciaReprodutorExterno","Reprodutor externo","text",false,{max:150}),choice("tipo","Método",["MONTA_NATURAL","INSEMINACAO"]),date("dataEvento","Data do evento"),choice("resultado","Resultado",["PENDENTE","GESTANTE","NAO_GESTANTE","PARTO","PERDA_GESTACIONAL"]),date("dataPrevistaParto","Previsão de parto",false),date("dataDesfecho","Data do parto ou perda",false),obs()]},
    despesas:{title:"Despesas",endpoint:"despesas",fields:[animal("animalId","Animal (vazio para despesa geral)",false),choice("categoria","Categoria",["ALIMENTACAO","SAUDE","COMPRA_ANIMAL","MANUTENCAO","OUTRA"]),f("descricao","Descrição","text",true,{max:255}),date(),f("valor","Valor (R$)","number",true,{step:"0.01"}),obs()]},
    vendas:{title:"Vendas",endpoint:"vendas",immutable:true,note:"Vendas confirmadas preservam o histórico e não podem ser editadas ou excluídas.",fields:[date(),f("comprador","Comprador","text",true,{max:150}),obs()]},
    movimentacoes:{title:"Movimentações",endpoint:"movimentacoes",immutable:true,note:"Para venda, use o Financeiro. Movimentações confirmadas não podem ser alteradas ou excluídas.",fields:[animal(),choice("tipo","Tipo",["ENTRADA","SAIDA"]),choice("motivo","Motivo",["COMPRA","NASCIMENTO","MORTE","OUTRO"]),date(),f("origemDestino","Origem / destino","text",false,{max:255}),obs()]}
  };
  const cache = {animais:[],racas:[]};
  function el(tag,text,attrs={}) { const n=document.createElement(tag); if(text!=null)n.textContent=text; for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v); return n; }
  function button(text,fn) {const b=el("button",text,{type:"button"});b.addEventListener("click",fn);return b;}
  function feedback(node,text,error=false) {node.textContent=text;node.dataset.error=String(error);}
  function describe(a) {return a.identificacao ? `${a.identificacao}${a.nome?" — "+a.nome:""}` : a.nome;}
  function format(value) {
    if(value==null||value==="")return "—";
    if(typeof value==="number")return value.toLocaleString("pt-BR",{maximumFractionDigits:3});
    if(/^\d{4}-\d{2}-\d{2}(T|$)/.test(String(value))){const [y,m,d]=value.slice(0,10).split("-");return `${d}/${m}/${y}${value.includes("T")?" "+value.slice(11,16):""}`;}
    return labels[value]||String(value);
  }
  function display(field,value) { if(field?.type==="ref")return describe(cache[field.source].find(x=>x.id===value)||{})||format(value);return format(value); }
  function referenceOptions(field,selected,exclude) {
    return cache[field.source].filter(x=>x.id===Number(selected)||((!field.sex||x.sexo===field.sex)&&x.id!==exclude&&(!field.available||x.situacao==="NA_FAZENDA")));
  }
  function input(field,value=null,exclude=null) {
    const wrap=el("label",field.label);
    const control=el(field.type==="textarea"?"textarea":["ref","select"].includes(field.type)?"select":"input",null,{name:field.key});
    if(control.tagName==="INPUT")control.type=field.type;
    if(control.tagName==="SELECT") {
      control.append(el("option",field.required?"Selecione":"Não informado",{value:""}));
      const options=field.type==="ref"?referenceOptions(field,value,exclude).map(x=>[x.id,describe(x)]):field.values.map(v=>[v,format(v)]);
      for(const [v,text] of options)control.append(el("option",text,{value:v}));
    }
    control.required=field.required;
    if(field.max)control.maxLength=field.max;
    if(field.type==="number"){control.min=field.step||"0.01";control.step=field.step||"any";}
    if(value!=null)control.value=value;
    wrap.append(control);return {wrap,control};
  }
  async function lookups() {const [animals,races]=await Promise.all([api.request('/animais'),api.request('/racas')]);cache.animais=animals;cache.racas=races;}
  function renderTable(host,rows,fields,actions) {
    host.replaceChildren();if(!rows.length){host.append(el("p","Nenhum registro encontrado."));return;}
    const table=el("table"),head=el("tr");
    for(const field of fields)head.append(el("th",field.label));if(actions)head.append(el("th","Ações"));
    const thead=el("thead");thead.append(head);table.append(thead);const body=el("tbody");
    for(const row of rows){const tr=el("tr");for(const field of fields)tr.append(el("td",display(field,row[field.key])));if(actions){const td=el("td");actions(td,row);tr.append(td);}body.append(tr);}
    table.append(body);host.append(table);
  }
  async function mountResource(key) {
    const schema=schemas[key],section=el("section",null,{class:"panel","data-resource":key});root.append(section);
    section.append(el("h2",schema.title));if(schema.note)section.append(el("p",schema.note,{class:"hint"}));
    const status=el("p","",{role:"status",class:"feedback"});section.append(status);
    const form=el("form",null,{class:"record-form"});form.hidden=!schema.singleton;
    const fields=el("div",null,{class:"fields"}),controls={};let editing=null,rows=[],busy=false;
    form.append(fields);
    const items=el("fieldset");const itemRows=el("div");
    function saleItem(existing={}) {
      const line=el("div",null,{class:"sale-item"});
      const a=input({...animal(),available:true},existing.animalId),v=input(f("valor","Valor (R$)","number",true,{step:"0.01"}),existing.valor);
      line.append(a.wrap,v.wrap,button("Remover animal",()=>line.remove()));itemRows.append(line);
    }
    if(key==="vendas"){items.append(el("legend","Animais da venda"),itemRows,button("Adicionar animal",()=>saleItem()));form.append(items);}
    const save=el("button","Salvar",{type:"submit"}),cancel=button("Cancelar",()=>{form.hidden=true;editing=null;});
    form.append(save);if(!schema.singleton)form.append(cancel);section.append(form);
    function edit(row=null) {
      editing=row;fields.replaceChildren();
      for(const field of schema.fields){
        const value=row?.[field.key] ?? (field.type==="date"&&field.required?today():field.key==="resultado"?"PENDENTE":null);
        const {wrap,control}=input(field,value,row?.id);fields.append(wrap);controls[field.key]=control;
        if(key==="animais"&&row&&["sexo","dataNascimento"].includes(field.key))control.disabled=true;
      }
      if(key==="vendas"){itemRows.replaceChildren();saleItem();}
      form.hidden=false;feedback(status,"");fields.querySelector("input,select,textarea")?.focus();
    }
    const reload=button("Atualizar",()=>load());section.append(reload);
    const create=button("Novo registro",()=>{if(!busy)edit();});if(!schema.singleton)section.append(create);
    const search=el("input",null,{type:"search",placeholder:"Pesquisar registros","aria-label":"Pesquisar "+schema.title});
    if(!schema.singleton)section.append(search);
    const listing=el("div",null,{class:"table-wrap"});section.append(listing);
    function draw(){
      const term=search.value?.toLocaleLowerCase("pt-BR")||"";
      const columns=[f("id","ID"),...schema.fields.filter(x=>x.type!=="textarea")];
      if(key==="animais")columns.push(f("situacao","Situação"));
      if(key==="vendas")columns.push(f("resumoItens","Animais / valores"),f("total","Total (R$)"));
      const filtered=rows.filter(row=>columns.some(field=>display(field,row[field.key]).toLocaleLowerCase("pt-BR").includes(term)));
      renderTable(listing,filtered,columns,schema.singleton?null:(td,row)=>{
        if(!schema.immutable)td.append(button("Editar",()=>{if(!busy)edit(row);}));
        if(!schema.noDelete&&!schema.immutable)td.append(button("Excluir",async()=>{
          if(busy||!confirm("Excluir este registro?"))return;
          busy=true;td.querySelectorAll("button").forEach(b=>b.disabled=true);
          try{await api.request('/'+schema.endpoint+'/'+row.id,{method:'DELETE'});await load("Registro excluído.");}
          catch(e){feedback(status,e.message,true);td.querySelectorAll("button").forEach(b=>b.disabled=false);}
          finally{busy=false;}
        }));
      });
    }
    search.addEventListener("input",draw);
    async function load(success="") {
      reload.disabled=true;create.disabled=true;feedback(status,success||"Carregando…");
      try {
        await lookups();
        let data;try{data=await api.request('/'+schema.endpoint);}catch(e){if(schema.singleton&&e.status===404)data=null;else throw e;}
        rows=schema.singleton?(data?[data]:[]):data;
        if(key==="vendas")rows=rows.map(v=>({...v,total:v.itens.reduce((n,i)=>n+Number(i.valor),0).toFixed(2),resumoItens:v.itens.map(i=>`${display(animal(),i.animalId)}: R$ ${Number(i.valor).toFixed(2)}`).join('; ')}));
        if(schema.singleton)edit(data);else if(!busy)form.hidden=true;
        draw();feedback(status,success||`${rows.length} registro(s) carregado(s).`);create.disabled=false;
      } catch(e){feedback(status,(success?success+" Não foi possível atualizar a lista: ":"")+e.message,true);}
      finally{reload.disabled=false;}
    }
    form.addEventListener("submit",async event=>{
      event.preventDefault();if(busy||!form.reportValidity())return;
      const body={};for(const field of schema.fields){const value=controls[field.key].value;body[field.key]=value===""?null:["ref","number"].includes(field.type)?Number(value):value;}
      if(key==="animais")body.situacao=editing?.situacao||"NA_FAZENDA";
      if(key==="vendas"){
        body.itens=[...itemRows.children].map(row=>({animalId:Number(row.querySelector('[name="animalId"]').value),valor:Number(row.querySelector('[name="valor"]').value)}));
        if(!body.itens.length){feedback(status,"Adicione pelo menos um animal.",true);return;}
        if(new Set(body.itens.map(x=>x.animalId)).size!==body.itens.length){feedback(status,"Não repita animais na mesma venda.",true);return;}
      }
      busy=true;form.querySelectorAll("button").forEach(b=>b.disabled=true);feedback(status,"Salvando…");
      try{
        await api.request('/'+schema.endpoint+(editing&&!schema.singleton?'/'+editing.id:''),{method:editing||schema.singleton?'PUT':'POST',body});
        form.hidden=!schema.singleton;editing=null;await load("Registro salvo com sucesso.");
      }catch(e){feedback(status,e.message,true);}
      finally{busy=false;form.querySelectorAll("button").forEach(b=>b.disabled=false);}
    });
    await load();
  }
  const names={totalBovinos:"Animais na fazenda",machos:"Machos",femeas:"Fêmeas",vendidos:"Vendidos",mortos:"Mortos",vacinacoesPendentes:"Aplicações nos próximos 30 dias",vacinacoesAtrasadas:"Aplicações atrasadas",pesagensNoMes:"Pesagens no mês",nascimentosNoMes:"Nascimentos no mês",receitasNoMes:"Receitas no mês (R$)",despesasNoMes:"Despesas no mês (R$)",saldoNoMes:"Saldo no mês (R$)",movimentacoesRecentes:"Últimas movimentações",geradoEm:"Gerado em",total:"Total",porSituacao:"Por situação",naFazendaPorSexo:"Na fazenda por sexo",naFazendaPorRaca:"Na fazenda por raça",atrasadas:"Atrasadas",proximas30Dias:"Próximos 30 dias",registros:"Registros",inicio:"Início",fim:"Fim",totalPesagens:"Total de pesagens",animais:"Animais",animalId:"Animal",identificacao:"Identificação",pesagens:"Pesagens",primeiraData:"Primeira pesagem",primeiroPesoKg:"Peso inicial (kg)",ultimaData:"Última pesagem",ultimoPesoKg:"Peso final (kg)",ganhoKg:"Ganho (kg)",ganhoMedioDiarioKg:"Ganho diário (kg)",porResultado:"Por resultado",eventos:"Eventos",receitas:"Receitas (R$)",despesas:"Despesas (R$)",saldo:"Saldo (R$)",animaisVendidos:"Animais vendidos",despesasPorCategoria:"Despesas por categoria",itemVendaId:"Item de venda"};
  for(const schema of Object.values(schemas))for(const field of schema.fields)names[field.key] ||= field.label;
  function report(host,data) {
    for(const [key,value] of Object.entries(data)) {
      if(value&&typeof value==="object"){
        const part=el("section",null,{class:"report-part"});part.append(el("h3",names[key]||format(key)));host.append(part);
        if(Array.isArray(value)){
          const cols=[...new Set(value.flatMap(x=>Object.keys(x)))].map(k=>({...f(k,names[k]||format(k)),...(["animalId","matrizId","reprodutorId"].includes(k)?{type:"ref",source:"animais"}:{})}));
          const wrap=el("div",null,{class:"table-wrap"});part.append(wrap);renderTable(wrap,value,cols);
        }else report(part,value);
      }else{const card=el("article",null,{class:"metric"});card.append(el("span",names[key]||format(key)),el("strong",format(value)));host.append(card);}
    }
  }
  async function mountReports(dashboard=false){
    const section=el("section",null,{class:"panel"});root.append(section);const status=el("p","",{role:"status",class:"feedback"});
    const form=el("form",null,{class:"report-filter"});const type=input(choice("relatorio","Relatório",["rebanho","vacinacao","pesagens","reproducao","financeiro"]),"rebanho");
    const start=input(date("inicio","De",false)),end=input(date("fim","Até",false));
    if(!dashboard){form.append(type.wrap,start.wrap,end.wrap);const updatePeriod=()=>{start.control.disabled=end.control.disabled=type.control.value==="rebanho";};type.control.addEventListener("change",updatePeriod);updatePeriod();}
    const submit=el("button",dashboard?"Atualizar indicadores":"Consultar",{type:"submit"});form.append(submit);section.append(form,status);
    const output=el("div",null,{class:"report"});section.append(output);
    let busy=false;
    async function load(){
      if(busy)return;if(!dashboard&&type.control.value!=="rebanho"&&start.control.value&&end.control.value&&start.control.value>end.control.value){feedback(status,"O fim deve ser igual ou posterior ao início.",true);return;}
      busy=true;submit.disabled=true;feedback(status,"Carregando…");
      try {await lookups();const query=new URLSearchParams();if(!dashboard&&type.control.value!=="rebanho"){if(start.control.value)query.set("inicio",start.control.value);if(end.control.value)query.set("fim",end.control.value);}
        const data=await api.request(dashboard?'/dashboard':'/relatorios/'+type.control.value+(query.size?'?'+query:''));output.replaceChildren();report(output,data);feedback(status,"Dados atualizados.");
      }catch(e){feedback(status,e.message,true);}finally{busy=false;submit.disabled=false;}
    }
    form.addEventListener("submit",event=>{event.preventDefault();load();});await load();
  }
  let started=false;
  async function start(){if(started)return;started=true;
    try{if(page==="dashboard"||page==="relatorios")await mountReports(page==="dashboard");else for(const key of page==="financeiro"?["despesas","vendas"]:[page])await mountResource(key);}
    catch(e){root.append(el("p",e.message,{role:"alert"}));}
  }
  window.addEventListener("agroboi:authenticated",start);
  if(document.documentElement.dataset.session==="ready")start();
})();
