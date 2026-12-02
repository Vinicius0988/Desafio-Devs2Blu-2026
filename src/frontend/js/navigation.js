(() => {
  "use strict";
  const sidebar=document.getElementById('sidebar');
  if(!sidebar)return;
  const page=document.body.dataset.page;
  const active=page==='cadastro'?'animais':page;
  const entries=[['dashboard','▦','Dashboard'],['animais','♧','Rebanho'],['saude','✚','Saúde e vacinação'],['alimentacao','⌁','Alimentação'],['pesagem','⚖','Pesagem'],['reproducao','♡','Reprodução'],['financeiro','＄','Financeiro'],['relatorios','▤','Relatórios'],['fazenda','⌂','Minha fazenda'],['racas','♧','Raças'],['movimentacoes','⇄','Movimentações']];
  // Static application markup; no API or user-supplied content is interpolated.
  sidebar.innerHTML=`
    <button class="menu-close" id="menuClose" type="button" aria-label="Fechar menu">×</button>
    <a class="brand" href="dashboard.html"><span class="brand-mark" aria-hidden="true">A</span><span class="brand-text"><span class="brand-title">AgroBoi</span><small class="brand-subtitle">Gestão rural</small></span></a>
    <div class="sidebar-label">MENU PRINCIPAL</div>
    <nav class="navigation" aria-label="Menu principal">${entries.map(([key,icon,label])=>`<a class="nav-link${key===active?' active':''}" href="${key}.html"${key===active?' aria-current="page"':''}><span class="nav-icon" aria-hidden="true">${icon}</span><span class="nav-text">${label}</span></a>`).join('')}</nav>
    <div class="sidebar-bottom"><div class="farm-card"><span class="farm-icon" aria-hidden="true">⌂</span><div><strong>Minha propriedade</strong><small>Gestão da fazenda</small></div></div><a class="logout-link" href="login.html"><span aria-hidden="true">↪</span> Sair da conta</a></div>`;
  const toggle=document.getElementById('menuToggle'),close=document.getElementById('menuClose'),main=document.querySelector('main');
  const mobile=matchMedia('(max-width: 760px)');
  const backdrop=document.createElement('button');backdrop.id='navigationBackdrop';backdrop.type='button';backdrop.setAttribute('aria-label','Fechar menu');backdrop.tabIndex=-1;backdrop.hidden=true;sidebar.after(backdrop);
  toggle.setAttribute('aria-controls','sidebar');
  function setOpen(open,restoreFocus=false){
    const visible=mobile.matches&&open;
    sidebar.classList.toggle('open',visible);sidebar.inert=mobile.matches&&!visible;main.inert=visible;
    sidebar.setAttribute('aria-hidden',String(mobile.matches&&!visible));toggle.setAttribute('aria-expanded',String(visible));backdrop.hidden=!visible;
    if(visible)close.focus();else if(restoreFocus)toggle.focus();
  }
  toggle.addEventListener('click',()=>setOpen(!sidebar.classList.contains('open')));
  close.addEventListener('click',()=>setOpen(false,true));backdrop.addEventListener('click',()=>setOpen(false,true));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sidebar.classList.contains('open'))setOpen(false,true);});
  mobile.addEventListener('change',()=>setOpen(false));setOpen(false);
})();
