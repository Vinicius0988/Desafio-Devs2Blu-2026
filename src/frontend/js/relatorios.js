const $=id=>document.getElementById(id);
const read=(key)=>{try{const value=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(value)?value:[]}catch{return []}};
const money=n=>Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const dateBR=v=>{if(!v)return "—";const [y,m,d]=v.split("-");return `${d}/${m}/${y}`};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function inPeriod(date,period){
 if(!date)return false;
 const d=new Date(`${date}T12:00:00`),now=new Date();
 if(Number.isNaN(d.getTime()))return false;
 if(period==="month")return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();
 if(period==="year")return d.getFullYear()===now.getFullYear();
 return true;
}
function refresh(){
 const animals=read("agroboi_animais");
 const reproduction=read("agroboi_reproducao");
 const finance=read("agroboi_financeiro");
 const period=$("period").value;
 const filtered=finance.filter(e=>inPeriod(e.date,period));
 const income=filtered.filter(e=>e.kind==="Receita").reduce((s,e)=>s+Number(e.amount||0),0);
 const expense=filtered.filter(e=>e.kind==="Despesa").reduce((s,e)=>s+Number(e.amount||0),0);
 const active=animals.filter(a=>String(a.status||"").toLowerCase()==="ativo").length;
 const monitor=animals.filter(a=>String(a.status||"").toLowerCase().includes("acompanhamento")).length;
 $("animalsTotal").textContent=animals.length;$("herdNumber").textContent=animals.length;
 $("animalsHint").textContent=animals.length?"Registros no rebanho":"Nenhum cadastro localizado";
 $("activeAnimals").textContent=active;$("monitorAnimals").textContent=monitor;
 $("otherAnimals").textContent=Math.max(0,animals.length-active-monitor);
 $("reproductionTotal").textContent=reproduction.length;
 $("incomeTotal").textContent=money(income);$("expenseTotal").textContent=money(expense);
 $("balance").textContent=money(income-expense);$("balance").style.color=income-expense<0?"#a44e43":"#174b37";
 $("incomeLabel").textContent=money(income);$("expenseLabel").textContent=money(expense);
 const max=Math.max(income,expense,1);
 $("incomeBar").style.width=`${income/max*100}%`;$("expenseBar").style.width=`${expense/max*100}%`;
 $("financialCount").textContent=`${filtered.length} lançamento(s)`;
 const recent=[...filtered].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,8);
 $("recentEntries").innerHTML=recent.map(e=>`<tr><td>${esc(e.description)}</td><td><span class="kind ${e.kind==="Receita"?"income":"expense"}">${esc(e.kind)}</span></td><td>${esc(e.category)}</td><td>${dateBR(e.date)}</td><td>${money(e.amount)}</td></tr>`).join("");
 $("emptyFinance").style.display=recent.length?"none":"block";
 $("updatedAt").textContent=`Atualizado em ${new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`;
}
$("period").addEventListener("change",refresh);
$("refresh").addEventListener("click",refresh);
$("printReport").addEventListener("click",()=>window.print());
refresh();