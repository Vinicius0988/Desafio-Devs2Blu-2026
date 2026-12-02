(() => {
  const U=window.AgroBoiUI;
  U.start(()=>{
    const {box,status}=U.statusArea();const refresh=U.button('Atualizar indicadores',load);box.append(refresh);let busy=false;
    async function load(){
      if(busy)return;busy=true;refresh.disabled=true;U.message(status,'Carregando indicadores…');
      try{
        await U.lookups();const [data,weights]=await Promise.all([U.api.request('/dashboard'),U.api.request('/pesagens')]);
        for(const key of ['totalBovinos','vacinacoesPendentes','pesagensNoMes','nascimentosNoMes'])U.set(key,U.format(data[key]));
        const distribution=U.$('herdDistribution');distribution.replaceChildren();
        for(const state of ['NA_FAZENDA','VENDIDO','MORTO','SAIDA_OUTRA']){
          const n=U.cache.animais.filter(a=>a.situacao===state).length,wrap=U.element('div'),label=U.element('label',U.format(state));label.append(U.element('strong',n));wrap.append(label,U.element('meter',null,{min:0,max:Math.max(U.cache.animais.length,1),value:n,'aria-label':U.format(state)+': '+n}));distribution.append(wrap);
        }
        U.set('alertCount',data.vacinacoesPendentes+data.vacinacoesAtrasadas);
        const alerts=U.$('healthAlerts');alerts.replaceChildren();
        for(const [name,count] of [['Aplicações próximas',data.vacinacoesPendentes],['Aplicações atrasadas',data.vacinacoesAtrasadas]]){const item=U.element('div',null,{class:'alert-item'}),text=U.element('div');text.append(U.element('strong',name),U.element('p',`${count} registro(s) sanitário(s)`));item.append(text);alerts.append(item);}
        const latest={};for(const w of weights)if(!latest[w.animalId]||w.dataHora>latest[w.animalId].dataHora||w.dataHora===latest[w.animalId].dataHora&&w.id>latest[w.animalId].id)latest[w.animalId]=w;
        U.cells(U.$('recentAnimals'),[...U.cache.animais].sort((a,b)=>b.id-a.id).slice(0,5),[
          {key:'identificacao',label:'Identificação'},{key:'nome',label:'Nome'},{label:'Raça',value:a=>U.raceName(a.racaId)},{key:'sexo',label:'Sexo'},{label:'Último peso',value:a=>latest[a.id]?U.format(latest[a.id].pesoKg)+' kg':'—'},{key:'situacao',label:'Situação'}
        ]);
        U.message(status,'Indicadores atualizados.');
      }catch(e){U.message(status,e.message,true);}finally{busy=false;refresh.disabled=false;}
    }
    load();
  });
})();
