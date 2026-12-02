(() => {
  const U=window.AgroBoiUI,{$,set,money,format}=U;
  const names={geradoEm:'Gerado em',total:'Total',porSituacao:'Por situação',naFazendaPorSexo:'Na fazenda por sexo',naFazendaPorRaca:'Na fazenda por raça',atrasadas:'Atrasadas',proximas30Dias:'Próximos 30 dias',registros:'Registros',inicio:'Início',fim:'Fim',totalPesagens:'Total de pesagens',animais:'Animais',animalId:'Animal',identificacao:'Identificação',pesagens:'Pesagens',primeiraData:'Primeira pesagem',primeiroPesoKg:'Peso inicial (kg)',ultimaData:'Última pesagem',ultimoPesoKg:'Peso final (kg)',ganhoKg:'Ganho (kg)',ganhoMedioDiarioKg:'Ganho diário (kg)',porResultado:'Por resultado',eventos:'Eventos',receitas:'Receitas (R$)',despesas:'Despesas (R$)',saldo:'Saldo (R$)',animaisVendidos:'Animais vendidos',despesasPorCategoria:'Despesas por categoria',id:'ID',matrizId:'Matriz',reprodutorId:'Reprodutor',referenciaReprodutorExterno:'Reprodutor externo',tipo:'Tipo',dataEvento:'Evento',resultado:'Resultado',dataPrevistaParto:'Previsão de parto',dataDesfecho:'Desfecho',observacoes:'Observações',descricao:'Descrição',dataAplicacao:'Aplicação',proximaAplicacao:'Próxima aplicação',dose:'Dose',unidadeDose:'Unidade da dose'};
  function details(host,data){
    const metrics=U.element('div',null,{class:'api-metrics'});host.append(metrics);
    for(const [key,value] of Object.entries(data)){
      if(value&&typeof value==='object'){
        const section=U.element('section');section.append(U.element('h3',names[key]||format(key)));host.append(section);
        if(Array.isArray(value)){
          if(!value.length){section.append(U.element('p','Nenhum registro no período.'));continue;}
          const wrap=U.element('div',null,{class:'table-scroll'}),table=U.element('table'),body=U.element('tbody');table.append(U.element('thead'),body);wrap.append(table);section.append(wrap);
          U.cells(body,value,[...new Set(value.flatMap(r=>Object.keys(r)))].map(k=>({key:k,label:names[k]||format(k),...(['animalId','matrizId','reprodutorId'].includes(k)?{value:r=>U.animalName(r[k])}:{})})));
        }else details(section,value);
      }else{const card=U.element('article',null,{class:'api-metric'});card.append(U.element('span',names[key]||format(key)),U.element('strong',format(value)));metrics.append(card);}
    }
  }
  U.start(()=>{
    const {status}=U.statusArea();let busy=false,reportBusy=false;
    function period(){const today=U.today(),kind=$('period').value;return kind==='all'?{}:{inicio:kind==='month'?today.slice(0,7)+'-01':today.slice(0,4)+'-01-01',fim:today};}
    const query=p=>{const q=new URLSearchParams(p);return q.size?'?'+q:'';};
    async function refresh(){
      if(busy)return;busy=true;$('refresh').disabled=true;$('period').disabled=true;U.message(status,'Carregando relatórios…');
      try{
        await U.lookups();const dates=period(),q=query(dates);
        const [herd,reproduction,finance,sales,expenses]=await Promise.all([U.api.request('/relatorios/rebanho'),U.api.request('/relatorios/reproducao'+q),U.api.request('/relatorios/financeiro'+q),U.api.request('/vendas'),U.api.request('/despesas')]);
        set('animalsTotal',herd.total);set('herdNumber',herd.total);set('animalsHint','Registros no banco da fazenda');set('reproductionTotal',reproduction.total);
        set('activeAnimals',herd.porSituacao.NA_FAZENDA||0);set('monitorAnimals',herd.porSituacao.VENDIDO||0);set('otherAnimals',(herd.porSituacao.MORTO||0)+(herd.porSituacao.SAIDA_OUTRA||0));
        set('incomeTotal',money(finance.receitas));set('expenseTotal',money(finance.despesas));set('balance',money(finance.saldo));set('incomeLabel',money(finance.receitas));set('expenseLabel',money(finance.despesas));
        const max=Math.max(finance.receitas,finance.despesas,1);$('incomeBar').style.width=finance.receitas/max*100+'%';$('expenseBar').style.width=finance.despesas/max*100+'%';
        const entries=[...expenses.map(r=>({...r,kind:'Despesa'})),...sales.map(r=>({...r,descricao:r.comprador,kind:'Venda',categoria:'VENDA',valor:r.itens.reduce((n,i)=>n+Number(i.valor),0)}))].filter(r=>!dates.inicio||r.data>=dates.inicio&&r.data<=dates.fim).sort((a,b)=>b.data.localeCompare(a.data)||b.id-a.id);
        U.cells($('recentEntries'),entries.slice(0,8),[{key:'descricao',label:'Descrição / comprador'},{key:'kind',label:'Tipo'},{key:'categoria',label:'Categoria'},{key:'data',label:'Data'},{label:'Valor',value:r=>money(r.valor)}]);$('emptyFinance').hidden=!!entries.length;set('financialCount',entries.length+' lançamento(s)');set('updatedAt','Atualizado em '+new Date().toLocaleTimeString('pt-BR'));U.message(status,'Dados atualizados.');
      }catch(e){U.message(status,e.message,true);}finally{busy=false;$('refresh').disabled=false;$('period').disabled=false;}
    }
    async function report(e){
      e?.preventDefault();if(reportBusy)return;
      const type=$('reportType').value,start=$('reportStart').value,end=$('reportEnd').value;
      if(type!=='rebanho'&&start&&end&&start>end){U.message($('reportFeedback'),'O fim deve ser igual ou posterior ao início.',true);return;}
      reportBusy=true;const controls=[...$('reportForm').elements].map(n=>[n,n.disabled]);controls.forEach(([n])=>n.disabled=true);U.message($('reportFeedback'),'Carregando…');
      try{await U.lookups();const q=type==='rebanho'?'':query({...start?{inicio:start}:{},...end?{fim:end}:{}});const data=await U.api.request('/relatorios/'+type+q);$('reportDetails').replaceChildren();details($('reportDetails'),data);U.message($('reportFeedback'),'Relatório atualizado.');}
      catch(e){U.message($('reportFeedback'),e.message,true);}finally{reportBusy=false;controls.forEach(([n,disabled])=>n.disabled=disabled);}
    }
    $('reportType').addEventListener('change',()=>{$('reportStart').disabled=$('reportEnd').disabled=$('reportType').value==='rebanho';});$('reportStart').disabled=$('reportEnd').disabled=true;
    $('reportForm').addEventListener('submit',report);$('period').addEventListener('change',refresh);$('refresh').addEventListener('click',refresh);$('printReport').addEventListener('click',()=>window.print());refresh();report();
  });
})();
