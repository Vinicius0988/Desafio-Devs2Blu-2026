const STORAGE_KEY = "agroboi_reproducao";
const $ = (id) => document.getElementById(id);
let records = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

const form = $("recordForm");
const modal = $("recordModal");

function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); render(); }
function dateBR(value){ if(!value) return "—"; const [y,m,d]=value.split("-"); return `${d}/${m}/${y}`; }
function statusClass(status){
  if(status === "Gestação confirmada" || status === "Parto realizado") return "";
  if(status === "Não gestante") return "danger";
  return "warn";
}
function render(){
  const q=$("search").value.trim().toLowerCase();
  const sf=$("statusFilter").value, tf=$("typeFilter").value;
  const filtered=records.filter(r=>(!sf||r.status===sf)&&(!tf||r.type===tf)&&
    [r.matrix,r.bull,r.type,r.notes].join(" ").toLowerCase().includes(q));
  $("recordsTable").innerHTML=filtered.map(r=>`
    <tr>
      <td>${escapeHTML(r.matrix)}</td><td>${escapeHTML(r.bull || "—")}</td>
      <td>${escapeHTML(r.type)}</td><td>${dateBR(r.eventDate)}</td><td>${dateBR(r.dueDate)}</td>
      <td><span class="pill ${statusClass(r.status)}">${escapeHTML(r.status)}</span></td>
      <td><div class="actions"><button data-edit="${r.id}">Editar</button><button data-delete="${r.id}">Excluir</button></div></td>
    </tr>`).join("");
  $("emptyState").style.display=filtered.length?"none":"block";
  $("totalRecords").textContent=records.length;
  $("inProgress").textContent=records.filter(r=>r.status==="Em acompanhamento").length;
  $("confirmed").textContent=records.filter(r=>r.status==="Gestação confirmada").length;
  $("births").textContent=records.filter(r=>r.type==="Nascimento"||r.status==="Parto realizado").length;
}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function openModal(record){
  form.reset(); $("recordId").value="";
  $("modalTitle").textContent=record?"Editar registro":"Cadastrar registro";
  if(record){
    $("recordId").value=record.id; $("matrix").value=record.matrix; $("bull").value=record.bull||"";
    $("type").value=record.type; $("eventDate").value=record.eventDate; $("dueDate").value=record.dueDate||"";
    $("status").value=record.status; $("notes").value=record.notes||"";
  }else{
    $("eventDate").value=new Date().toISOString().slice(0,10);
  }
  modal.classList.add("show"); modal.setAttribute("aria-hidden","false");
}
function closeModal(){modal.classList.remove("show");modal.setAttribute("aria-hidden","true");}
$("openForm").addEventListener("click",()=>openModal());
$("closeForm").addEventListener("click",closeModal);
$("cancelForm").addEventListener("click",closeModal);
modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
form.addEventListener("submit",e=>{
  e.preventDefault();
  const id=$("recordId").value || (crypto.randomUUID?crypto.randomUUID():String(Date.now()));
  const item={id,matrix:$("matrix").value.trim(),bull:$("bull").value.trim(),type:$("type").value,
    eventDate:$("eventDate").value,dueDate:$("dueDate").value,status:$("status").value,notes:$("notes").value.trim()};
  const index=records.findIndex(r=>r.id===id);
  if(index>=0) records[index]=item; else records.unshift(item);
  save();closeModal();
});
$("recordsTable").addEventListener("click",e=>{
  const edit=e.target.dataset.edit, del=e.target.dataset.delete;
  if(edit){const record=records.find(r=>r.id===edit);if(record)openModal(record);}
  if(del && confirm("Deseja excluir este registro reprodutivo?")){records=records.filter(r=>r.id!==del);save();}
});
["search","statusFilter","typeFilter"].forEach(id=>$(id).addEventListener(id==="search"?"input":"change",render));
render();