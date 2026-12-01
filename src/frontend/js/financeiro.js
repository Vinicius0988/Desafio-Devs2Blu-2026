const KEY="agroboi_financeiro";
const $=id=>document.getElementById(id);
let entries=JSON.parse(localStorage.getItem(KEY)||"[]");
const modal=$("entryModal"), form=$("entryForm");
const money=value=>Number(value||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const dateBR=value=>{if(!value)return "—";const [y,m,d]=value.split("-");return `${d}/${m}/${y}`};
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function save(){localStorage.setItem(KEY,JSON.stringify(entries));render()}
function render(){
 const q=$("search").value.toLowerCase().trim(),kind=$("kindFilter").value,cat=$("categoryFilter").value;
 const visible=entries.filter(e=>(!kind||e.kind===kind)&&(!cat||e.category===cat)&&[e.description,e.category,e.notes].join(" ").toLowerCase().includes(q));
 $("entriesTable").innerHTML=visible.map(e=>`<tr><td>${safe(e.description)}</td><td><span class="kind ${e.kind==="Receita"?"income":"expense"}">${e.kind}</span></td><td>${safe(e.category)}</td><td>${dateBR(e.date)}</td><td>${money(e.amount)}</td><td><div class="actions"><button data-edit="${e.id}">Editar</button><button data-delete="${e.id}">Excluir</button></div></td></tr>`).join("");
 $("emptyState").style.display=visible.length?"none":"block";
 const income=entries.filter(e=>e.kind==="Receita").reduce((s,e)=>s+Number(e.amount),0);
 const expense=entries.filter(e=>e.kind==="Despesa").reduce((s,e)=>s+Number(e.amount),0);
 $("incomeTotal").textContent=money(income);$("expenseTotal").textContent=money(expense);
 $("balanceTotal").textContent=money(income-expense);$("balanceTotal").style.color=income-expense<0?"#a44e43":"#174b37";
 $("entryCount").textContent=entries.length;
}
function openModal(entry){
 form.reset();$("entryId").value="";$("modalTitle").textContent=entry?"Editar lançamento":"Novo lançamento";
 if(entry){$("entryId").value=entry.id;$("description").value=entry.description;$("kind").value=entry.kind;$("category").value=entry.category;$("date").value=entry.date;$("amount").value=entry.amount;$("notes").value=entry.notes||""}
 else $("date").value=new Date().toISOString().slice(0,10);
 modal.classList.add("show");modal.setAttribute("aria-hidden","false");
}
function closeModal(){modal.classList.remove("show");modal.setAttribute("aria-hidden","true")}
$("openForm").addEventListener("click",()=>openModal());
$("closeForm").addEventListener("click",closeModal);$("cancelForm").addEventListener("click",closeModal);
modal.addEventListener("click",e=>{if(e.target===modal)closeModal()});
form.addEventListener("submit",e=>{
 e.preventDefault();const id=$("entryId").value||(crypto.randomUUID?crypto.randomUUID():String(Date.now()));
 const item={id,description:$("description").value.trim(),kind:$("kind").value,category:$("category").value,date:$("date").value,amount:Number($("amount").value),notes:$("notes").value.trim()};
 const i=entries.findIndex(x=>x.id===id);if(i>=0)entries[i]=item;else entries.unshift(item);save();closeModal();
});
$("entriesTable").addEventListener("click",e=>{
 const edit=e.target.dataset.edit,del=e.target.dataset.delete;
 if(edit){const item=entries.find(x=>x.id===edit);if(item)openModal(item)}
 if(del&&confirm("Deseja excluir este lançamento?")){entries=entries.filter(x=>x.id!==del);save()}
});
["search","kindFilter","categoryFilter"].forEach(id=>$(id).addEventListener(id==="search"?"input":"change",render));
render();