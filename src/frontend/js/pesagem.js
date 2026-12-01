(() => {
  const STORAGE_KEY="agroboi_pesagens";
  const $=id=>document.getElementById(id);
  const today=new Date();today.setHours(0,0,0,0);
  const dateISO=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const formatDate=value=>{if(!value)return "—";const [y,m,d]=value.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString("pt-BR");};
  const escapeHTML=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const demo=[
    {id:"w1",animalId:"025",date:"2026-09-10",weight:455,notes:"Exemplo demonstrativo"},
    {id:"w2",animalId:"025",date:"2026-11-20",weight:480,notes:"Exemplo demonstrativo"},
    {id:"w3",animalId:"026",date:"2026-10-05",weight:382,notes:"Exemplo demonstrativo"},
    {id:"w4",animalId:"026",date:"2026-11-21",weight:390,notes:"Exemplo demonstrativo"},
    {id:"w5",animalId:"027",date:"2026-11-19",weight:520,notes:"Exemplo demonstrativo"}
  ];
  let weights=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null")||demo;
  const save=()=>localStorage.setItem(STORAGE_KEY,JSON.stringify(weights));
  const byAnimal=()=>{
    const groups={};
    weights.forEach(w=>(groups[w.animalId]??=[]).push(w));
    Object.values(groups).forEach(list=>list.sort((a,b)=>a.date.localeCompare(b.date)));
    return groups;
  };
  function render(){
    const groups=byAnimal();
    const latest=Object.values(groups).map(list=>list[list.length-1]);
    const avg=latest.length?latest.reduce((s,w)=>s+Number(w.weight),0)/latest.length:0;
    const gains=Object.values(groups).filter(list=>list.length>1).map(list=>Number(list[list.length-1].weight)-Number(list[list.length-2].weight));
    const avgGain=gains.length?gains.reduce((s,n)=>s+n,0)/gains.length:0;
    $("totalWeights").textContent=weights.length;
    $("averageWeight").textContent=avg.toLocaleString("pt-BR",{maximumFractionDigits:1})+" kg";
    $("averageGain").textContent=(avgGain>0?"+":"")+avgGain.toLocaleString("pt-BR",{maximumFractionDigits:1})+" kg";
    const currentFilter=$("animalFilter").value;
    const animalIds=Object.keys(groups).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    $("animalFilter").innerHTML='<option value="">Todos os animais</option>'+animalIds.map(id=>`<option value="${escapeHTML(id)}">#${escapeHTML(id)}</option>`).join("");
    $("animalFilter").value=animalIds.includes(currentFilter)?currentFilter:"";
    const query=$("searchWeight").value.trim().toLowerCase(), filter=$("animalFilter").value;
    const rows=weights.slice().sort((a,b)=>b.date.localeCompare(a.date)).filter(w=>(!filter||w.animalId===filter)&&w.animalId.toLowerCase().includes(query));
    $("weightTableBody").innerHTML=rows.map(w=>{
      const list=groups[w.animalId],index=list.findIndex(item=>item.id===w.id),previous=index>0?list[index-1]:null;
      const diff=previous?Number(w.weight)-Number(previous.weight):null;
      const cls=diff===null?"neutral":diff>0?"positive":diff<0?"negative":"neutral";
      const change=diff===null?"—":`${diff>0?"+":""}${diff.toLocaleString("pt-BR",{maximumFractionDigits:1})} kg`;
      return `<tr><td class="weight-animal"><strong>#${escapeHTML(w.animalId)}</strong><small>Identificação do animal</small></td><td>${formatDate(w.date)}</td><td><strong>${Number(w.weight).toLocaleString("pt-BR")} kg</strong></td><td>${previous?Number(previous.weight).toLocaleString("pt-BR")+" kg":"—"}</td><td class="weight-change ${cls}">${change}</td><td><button class="weight-action" data-edit="${escapeHTML(w.id)}">Editar</button><button class="weight-action delete" data-delete="${escapeHTML(w.id)}">Excluir</button></td></tr>`;
    }).join("");
    $("emptyState").hidden=rows.length!==0;
  }
  function openModal(record){
    $("weightForm").reset();$("weightId").value=record?.id||"";
    $("modalTitle").textContent=record?"Editar pesagem":"Nova pesagem";
    if(record){$("animalId").value=record.animalId;$("weightDate").value=record.date;$("weightValue").value=record.weight;$("weightNotes").value=record.notes||"";}
    else{$("weightDate").value=dateISO(today);}
    $("formFeedback").textContent="";$("weightModal").hidden=false;$("animalId").focus();
  }
  function closeModal(){$("weightModal").hidden=true;}
  $("openForm").addEventListener("click",()=>openModal());
  $("closeForm").addEventListener("click",closeModal);$("cancelForm").addEventListener("click",closeModal);
  $("weightModal").addEventListener("click",e=>{if(e.target===$("weightModal"))closeModal();});
  $("searchWeight").addEventListener("input",render);$("animalFilter").addEventListener("change",render);
  $("weightForm").addEventListener("submit",e=>{
    e.preventDefault();
    const date=$("weightDate").value,weight=Number($("weightValue").value),animalId=$("animalId").value.trim().replace(/^#/,"");
    if(!date||!(weight>0)||!animalId){$("formFeedback").textContent="Informe o animal, a data e um peso maior que zero.";return;}
    const id=$("weightId").value||`w${Date.now()}`;
    const record={id,animalId,date,weight,notes:$("weightNotes").value.trim()};
    const duplicate=weights.find(w=>w.id!==id&&w.animalId===animalId&&w.date===date);
    if(duplicate){$("formFeedback").textContent="Já existe uma pesagem deste animal nessa data.";return;}
    const index=weights.findIndex(w=>w.id===id);
    if(index>=0)weights[index]=record;else weights.unshift(record);
    save();render();closeModal();
  });
  $("weightTableBody").addEventListener("click",e=>{
    const edit=e.target.dataset.edit,del=e.target.dataset.delete;
    if(edit){const record=weights.find(w=>w.id===edit);if(record)openModal(record);}
    if(del&&confirm("Deseja excluir esta pesagem?")){weights=weights.filter(w=>w.id!==del);save();render();}
  });
  $("todayDate").textContent=today.toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long",year:"numeric"});
  $("menuToggle")?.addEventListener("click",()=>$("sidebar")?.classList.toggle("open"));
  save();render();
})();
