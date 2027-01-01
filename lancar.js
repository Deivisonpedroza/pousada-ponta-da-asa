/* Lançar pedido direto: a equipe registra o pedido feito de boca, para ele entrar na mesma fila da cozinha.
   Carregado só quando alguém da equipe toca no botão. Tudo por toque: lugar, pratos com foto, conferir e enviar. */
(function(){
const CSS=`
#lcDlg{width:min(900px,calc(100% - 12px));max-width:none;height:calc(100dvh - 12px);max-height:none;padding:0;overflow:hidden}
#lcDlg[open]{display:flex;flex-direction:column}
#lcDlg .lc-t{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}
#lcDlg .lc-t h3{font-size:20px}#lcDlg .lc-t div{display:flex;gap:6px;flex:none}#lcDlg .lc-t button{padding:6px 12px}
#lcDlg .lc-c{flex:1;overflow-y:auto;padding:12px}
#lcDlg h4{font-family:Sora,sans-serif;font-size:16px;margin:16px 0 8px}#lcDlg h4:first-child{margin-top:0}
#lcDlg .lc-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
#lcDlg .lc-l button{min-height:84px;padding:6px 4px;font-weight:600;line-height:1.15;font-size:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
#lcDlg .lc-l .f{display:flex;align-items:center;gap:6px;font-size:28px;line-height:1.1}#lcDlg .lc-l .f b{font-family:Sora,sans-serif;font-size:32px}
#lcDlg .lc-k{display:flex;gap:6px;overflow-x:auto;padding:10px 12px 0;scrollbar-width:none}#lcDlg .lc-k button{flex:none;min-height:48px;white-space:nowrap}
#lcDlg .lc-p{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
#lcDlg .lc-i{position:relative}
#lcDlg .lc-i .a{width:100%;height:100%;padding:0 0 8px;overflow:hidden;font-weight:600;line-height:1.2;font-size:14px;display:flex;flex-direction:column;gap:6px}
#lcDlg .lc-i .ft{height:92px;width:100%;flex:none;background:var(--line);display:grid;place-items:center;font-size:44px;position:relative}
#lcDlg .lc-i img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#lcDlg .lc-i .nm{padding:0 8px;overflow-wrap:anywhere}
#lcDlg .lc-i.on .a{background:#007c96;color:#fff;border-color:#007c96;box-shadow:0 0 0 3px #007c96}
#lcDlg .lc-i .q{position:absolute;top:6px;right:6px;background:#014553;color:#fff;border:3px solid #fff;border-radius:99px;min-width:46px;height:46px;display:grid;place-items:center;font:700 22px Sora,sans-serif;pointer-events:none}
#lcDlg .lc-i .m{position:absolute;top:6px;left:6px;width:46px;min-height:46px;padding:0;border-radius:99px;font-size:26px;line-height:1;background:#b3261e;color:#fff;border:3px solid #fff}
#lcDlg .lc-r{border-top:1px solid var(--line);padding:10px 12px calc(10px + env(safe-area-inset-bottom));display:grid;gap:8px}
#lcDlg .lc-r .pri{min-height:64px;font-size:20px;width:100%}#lcDlg .lc-r .pri:disabled{opacity:.5}
#lcDlg .lc-o{display:flex;flex-wrap:wrap;gap:8px}#lcDlg .lc-o button{min-height:52px;font-weight:600}
#lcDlg .lc-o .al{border:2px solid #b3261e}#lcDlg .lc-o .al.on{background:#b3261e;color:#fff}
#lcDlg .lc-f{display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);font-size:18px;font-weight:600}
#lcDlg .lc-f .ft{width:72px;height:56px;border-radius:10px;overflow:hidden;position:relative;background:var(--line);display:grid;place-items:center;font-size:30px}#lcDlg .lc-f img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#lcDlg .lc-f b{font-family:Sora,sans-serif;font-size:24px;margin-right:6px}`;
const GRUPOS=[['Praia e piscina',/^(praia|cabana|piscina)/],['Barco Bar, redário e sinuca',/^(barco|redario|sinuca)/],['Restaurante',/^restaurante/],['Chalés (servido no restaurante)',/^chale/]];
const FIGCAT={'Porções':'🍟','Almoço/Jantar':'🍽️','Saladas':'🥗','Caldinhos':'🥣','Café e lanches':'☕','Sobremesa':'🍮'};
const ALERGIA='⚠ Alergia',AVISOS=[ALERGIA,'Sem sal','Sem cebola','Sem pimenta','Sem molho','Bem passado','Mal passado','Trazer as bebidas antes'];
const figLugar=id=>id.startsWith('chale')?'🏠':id.startsWith('restaurante')?'🍽️':id.startsWith('piscina')?'🏊':id.startsWith('barco')?'⛵':id==='redario'?'🌴':id==='sinuca'?'🎱':id.startsWith('cabana')?'🛖':'🏖️';
function cria(c){
  const {esc}=c,st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const d=document.createElement('dialog');d.id='lcDlg';document.body.appendChild(d);
  let passo='lugar',loc=null,q={},av=new Set(),busca='',cat='',envio='',ocupado=false,todos=[];
  const $=s=>d.querySelector(s);
  const total=()=>Object.values(q).reduce((a,x)=>a+x,0);
  const diz=(...t)=>{if(c.voz())c.diz(t)};
  const foto=i=>`<span class="ft"><span aria-hidden="true">${FIGCAT[i.c]||'🥤'}</span>${i.foto?`<img alt="" loading="lazy" src="${esc(i.foto)}" onerror="this.remove()">`:''}</span>`;
  const conta=n=>q[n]?`<span class="q">${q[n]}</span><button type="button" class="m" data-l="menos" data-v="${esc(n)}" aria-label="Tirar um ${esc(n)}">−</button>`:'';
  const cartao=i=>`<div class="lc-i${q[i.n]?' on':''}" data-n="${esc(i.n)}"><button type="button" class="a" data-l="mais" data-v="${esc(i.n)}">${foto(i)}<span class="nm">${esc(i.n)}</span></button><span class="ct">${conta(i.n)}</span></div>`;
  function pratos(){
    const t=c.norm(busca.trim());let l;
    if(t)l=todos.filter(i=>c.norm(i.n).includes(t)).slice(0,40);
    else if(cat)l=todos.filter(i=>i.c===cat);
    else{const top=c.maisPedidos();l=top.map(n=>todos.find(i=>i.n===n)).filter(Boolean).slice(0,12);if(l.length<6)l=[...l,...todos.filter(i=>i.coz&&!l.includes(i))].slice(0,12)}
    return l.length?`<div class="lc-p">${l.map(cartao).join('')}</div>`:'<p class="muted">Nada encontrado no cardápio.</p>';
  }
  const cats=()=>['',...new Set([...todos.filter(i=>i.coz),...todos].map(i=>i.c))].map(k=>`<button type="button" class="chip${k===cat&&!busca?' on':''}" data-l="cat" data-v="${esc(k)}">${k?(FIGCAT[k]||'🥤')+' '+esc(k):'⭐ Mais pedidos'}</button>`).join('');
  const pe=()=>`<button type="button" class="pri" data-l="confere"${total()?'':' disabled'}>${total()?`Conferir · ${total()} ${total()>1?'itens':'item'}`:'Toque nas fotos'}</button>`;
  function render(){
    const b=(a,t)=>`<button type="button" data-l="${a}">${t}</button>`;
    let corpo,fim='',meio='';
    if(passo==='lugar')corpo=GRUPOS.map(([t,r])=>`<h4>${t}</h4><div class="lc-l">${c.locais.filter(l=>r.test(l.id)).map(l=>{const n=(/-(\d+)$/.exec(l.id)||[])[1];return `<button type="button" data-l="local" data-v="${esc(l.id)}"><span class="f"><span aria-hidden="true">${figLugar(l.id)}</span>${n?`<b>${n}</b>`:''}</span>${esc(l.nome.replace(/^Restaurante · |^Chalé \d+ · /,''))}</button>`}).join('')}</div>`).join('');
    else if(passo==='pratos'){
      meio=`<div class="lc-k">${cats()}</div>`;corpo=`<input id="lcBusca" type="search" autocomplete="off" placeholder="🔍 Buscar (opcional)" aria-label="Buscar no cardápio" style="margin-bottom:12px"><div id="lcPratos">${pratos()}</div>`;fim=pe();
    }else{
      corpo=todos.filter(i=>q[i.n]).map(i=>`<div class="lc-f">${foto(i)}<div><b>${q[i.n]}×</b>${esc(i.n)}</div></div>`).join('')+`<h4>Algum detalhe especial?</h4><div class="lc-o">${AVISOS.map(a=>`<button type="button" class="chip${a===ALERGIA?' al':''}${av.has(a)?' on':''}" data-l="aviso" data-v="${a}">${a}</button>`).join('')}</div><label for="lcObs" style="display:block;margin:14px 0 6px;font-weight:600">Explique melhor, se precisar</label><textarea id="lcObs" rows="3" maxlength="180" placeholder="Ex.: o molho separado"></textarea><p class="small muted" style="margin:6px 0 0">Para falar em vez de digitar, toque aqui em cima e depois no microfone 🎤 do teclado.</p>`;
      fim='<button type="button" class="pri" data-l="envia">✅ Mandar para a cozinha</button>';
    }
    d.innerHTML=`<div class="lc-t"><h3>${passo==='lugar'?'De onde é o pedido?':(passo==='confere'?'Confira: ':'')+esc(loc.nome)}</h3><div>${passo==='lugar'?'':b('volta','← Voltar')}<button type="button" data-l="voz" aria-label="Ler em voz alta" aria-pressed="${c.voz()}">${c.voz()?'🔊':'🔇'}</button>${b('fecha','✕')}</div></div>${meio}<div class="lc-c">${corpo}</div>${fim?`<div class="lc-r">${fim}</div>`:''}`;
    const s=$('#lcBusca');if(s)s.value=busca;
  }
  // alergia vem primeiro, com o texto que diz a quê
  const obs=()=>{const t=$('#lcObs').value.trim(),l=[...av].filter(a=>a!==ALERGIA);return (av.has(ALERGIA)?['ALERGIA: '+t,...l]:[...l,t]).filter(Boolean).join('. ')};
  d.addEventListener('input',e=>{if(e.target.id==='lcBusca'){busca=e.target.value;$('#lcPratos').innerHTML=pratos();$('.lc-k').innerHTML=cats()}});
  d.addEventListener('click',async e=>{
    const b=e.target.closest('button[data-l]');if(!b||ocupado)return;const a=b.dataset.l,v=b.dataset.v;
    if(a==='fecha'){d.close();return}
    if(a==='voz'){c.mudaVoz();render();diz('Voz ligada.');return}
    if(a==='volta'){passo=passo==='confere'?'pratos':'lugar';av.clear();render();return}
    if(a==='local'){loc=c.locais.find(l=>l.id===v);passo='pratos';render();diz(loc.nome,'Toque nas fotos do pedido.');return}
    if(a==='cat'){cat=v;busca='';render();$('.lc-k .on').scrollIntoView({block:'nearest',inline:'center'});return}
    if(a==='mais'||a==='menos'){
      if(a==='mais'){if(!q[v]&&Object.keys(q).length>=30)return;q[v]=Math.min((q[v]||0)+1,50)}else if(--q[v]<=0)delete q[v];
      const i=b.closest('.lc-i');i.classList.toggle('on',!!q[v]);i.querySelector('.ct').innerHTML=conta(v);$('.lc-r').innerHTML=pe();
      diz(q[v]?q[v]+' '+v:'Tirou '+v);return}
    if(a==='confere'){passo='confere';render();diz('Confira.',loc.nome,...Object.entries(q).map(([n,x])=>x+' '+n),'Se está certo, toque no botão de baixo.');return}
    if(a==='aviso'){av.has(v)?av.delete(v):av.add(v);b.classList.toggle('on',av.has(v));if(v===ALERGIA){const t=$('#lcObs');t.placeholder=av.has(v)?'Alergia a quê?':'Ex.: o molho separado';if(av.has(v)){diz('Alergia a quê? Escreva ou fale no microfone do teclado.');t.focus()}}else if(av.has(v))diz(v);return}
    if(a==='envia'){
      if(av.has(ALERGIA)&&!$('#lcObs').value.trim()){c.toast('Escreva a que o hóspede tem alergia.');diz('Falta dizer a que o hóspede tem alergia.');$('#lcObs').focus();return}
      ocupado=true;b.disabled=true;b.textContent='Enviando…';
      // o mesmo número em nova tentativa: se a primeira chegou e só a resposta se perdeu, não duplica
      const ok=await c.envia(envio,loc,Object.entries(q).map(([n,x])=>({n,q:x,p:todos.find(i=>i.n===n).p})),obs());
      ocupado=false;if(ok){d.close();diz('Pronto. Está na fila.')}else{b.disabled=false;b.textContent='Tentar de novo'}
    }
  });
  return {abre(){passo='lugar';loc=null;q={};av.clear();busca='';cat='';envio=c.novoId();todos=c.itens();render();if(!d.open)d.showModal();diz('De onde é o pedido?')}};
}
window.Lancar={cria};
})();
