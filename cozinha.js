/* Painel da cozinha: fila dos pratos por ordem de chegada, em uma tela fixa na cozinha.
   Só é carregado para a equipe, quando a tela #cozinha é aberta. Sem este arquivo, o painel de pedidos segue normal.
   Mostra só o que a cozinha faz. As horas de "Comecei" e "Pronto" são gravadas pelo banco (cozinha_marca). */
(function(){
const ALERGIA=/al[eé]rg|intoler|cel[ií]ac/i;// vale também para o que o hóspede escreve no app
const AMARELO=15,VERMELHO=25;// minutos desde o pedido do hóspede
const CSS=`
body.coz header{display:none}body.coz main{max-width:none;padding:12px}
#v-cozinha .cz-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
#v-cozinha .cz-top h2{font-size:28px;margin-right:auto}
#v-cozinha .cz-top button{min-height:48px}
#v-cozinha .cz-av{border-radius:14px;padding:14px 16px;font-size:20px;font-weight:700;margin-bottom:12px;background:#b3261e;color:#fff;width:100%;text-align:left;border:0;display:flex;justify-content:space-between;gap:12px;align-items:center}
#v-cozinha .cz-av.som{background:var(--coral);color:#014553}
#v-cozinha .cz-av span{flex:none;border:2px solid currentColor;border-radius:10px;padding:6px 12px;font-size:17px}
#v-cozinha .cz-junto{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;font-size:18px}
#v-cozinha .cz-junto b{background:var(--ink);color:var(--bg);border-radius:10px;padding:6px 12px}
#v-cozinha .cz-fila{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px;align-items:start}
#v-cozinha .cz{background:var(--card);border:3px solid var(--cor);border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
#v-cozinha .cz.t1{--cor:#18794e}#v-cozinha .cz.t2{--cor:#f5b84a}#v-cozinha .cz.t3{--cor:#b3261e}
#v-cozinha .cz-cab{background:var(--cor);color:#fff;display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 14px;font-family:Sora,sans-serif;font-weight:700}
#v-cozinha .t2 .cz-cab{color:#2b1d00}
#v-cozinha .cz-cab .n{font-size:26px}#v-cozinha .cz-cab .m{white-space:nowrap;flex:none;font-size:30px;font-variant-numeric:tabular-nums}
#v-cozinha .cz-c{padding:12px 14px 14px;display:grid;gap:10px}
#v-cozinha .cz-l{display:flex;justify-content:space-between;gap:10px;align-items:center}
#v-cozinha .cz-l b{font-family:Sora,sans-serif;font-size:21px;line-height:1.15}
#v-cozinha .cz-l button{flex:none;min-width:52px;min-height:48px;padding:0;font-size:24px}
#v-cozinha .cz ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
#v-cozinha .cz li{display:grid;grid-template-columns:auto 1fr;gap:10px;font-size:21px;line-height:1.2;font-weight:600;align-items:baseline}
#v-cozinha .cz li i{font-style:normal;font-family:Sora,sans-serif;font-size:27px}
#v-cozinha .cz-obs{background:#ffe08a;color:#2b1d00;border-radius:10px;padding:8px 10px;font-size:19px;font-weight:700}
#v-cozinha .cz-obs.al{background:#b3261e;color:#fff;font-size:22px}
#v-cozinha .cz-dup{background:#b3261e;color:#fff;border-radius:10px;padding:8px 10px;font-size:17px;font-weight:700}
#v-cozinha .cz-b{display:grid;grid-template-columns:1.3fr 1fr;gap:8px}#v-cozinha .cz-b.um{grid-template-columns:1fr}
#v-cozinha .cz-b button{min-height:72px;padding:8px;font-size:23px;font-weight:700}
#v-cozinha .ok{background:#18794e;color:#fff;border-color:#18794e}
#v-cozinha .cz-desf{min-height:44px;font-size:16px;background:none}
#v-cozinha .cz-vz{text-align:center;padding:60px 10px;font-size:26px;font-weight:600}
#v-cozinha .cz-pr{margin-top:18px}#v-cozinha .cz-pr h3{font-size:19px;margin-bottom:8px}
#v-cozinha .cz-pr>div{display:flex;gap:10px;flex-wrap:wrap}
#v-cozinha .cz-p{background:var(--card);border:2px solid #18794e;border-radius:14px;padding:8px 8px 8px 14px;display:flex;gap:14px;align-items:center;font-size:17px}
#v-cozinha .cz-p.tarde{border-color:#b3261e}`;

function cria(c){
  const {esc,diz,limpa}=c,sint=c.temVoz,el=document.getElementById('v-cozinha');
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  let html='',vistos=null,canc=[],ocupado=false,ultimo=0,semNet=false,trava=null,pedindo=false;

  const pratos=o=>o.itens.filter(i=>i.p!=null&&c.daCozinha(i.n));
  const min=t=>Math.max(0,Math.floor((c.agora()-t)/60000));
  const espera=m=>m<60?m+' min':Math.floor(m/60)+'h'+String(m%60).padStart(2,'0');
  const obs=o=>o.obs.startsWith(c.NO_REST)?o.obs.slice(c.NO_REST.length).replace(/^\. /,''):o.obs;
  const assina=o=>o.local+'|'+pratos(o).map(i=>i.q+'x'+i.n).sort().join('|');
  function listas(){
    const t0=c.inicioDoDia(),l=Object.values(c.pedidos()).filter(o=>o.criadoEm>=t0&&pratos(o).length).sort((a,b)=>a.criadoEm-b.criadoEm);
    const vivos=l.filter(o=>['novo','aceito','pronto'].includes(o.status));
    return {l,fila:vivos.filter(o=>!o.cozProntoEm&&o.status!=='pronto'),prontos:vivos.filter(o=>o.cozProntoEm||o.status==='pronto')};
  }
  // mesmo lugar e mesmos pratos em até 10 minutos: pode ser envio repetido do hóspede
  const igual=(o,l)=>{const a=assina(o);return l.find(x=>x!==o&&x.status!=='cancelado'&&x.criadoEm<=o.criadoEm&&o.criadoEm-x.criadoEm<6e5&&assina(x)===a)};

  function cartao(o,i,l){
    const m=min(o.criadoEm),t=m>=VERMELHO?'t3':m>=AMARELO?'t2':'t1',dup=igual(o,l),ob=obs(o),outros=o.itens.length-pratos(o).length;
    const b=(cl,a,tx)=>`<button class="${cl}" data-z="${a}" data-id="${esc(o.id)}">${tx}</button>`;
    return `<article class="cz ${t}"><div class="cz-cab"><span class="n">${i+1}º</span><span>${o.cozInicioEm?'Fazendo há '+espera(min(o.cozInicioEm)):t==='t3'?'Atrasado':''}</span><span class="m">${espera(m)}</span></div><div class="cz-c">
      <div class="cz-l"><div><b>${esc(o.localNome)}</b><div class="small muted">pedido às ${c.hhmm(o.criadoEm)}${o.status==='novo'?' · garçom ainda não aceitou':o.atendente?' · '+esc(o.atendente):''}</div></div>${sint?`<button data-z="ouvir" data-id="${esc(o.id)}" aria-label="Ouvir o pedido">🔊</button>`:''}</div>
      ${dup?`<div class="cz-dup">Igual ao pedido das ${c.hhmm(dup.criadoEm)}. Confirme com o garçom antes de fazer.</div>`:''}
      <ul>${pratos(o).map(p=>`<li><i>${esc(p.q)}×</i>${esc(p.n)}</li>`).join('')}</ul>
      ${ob?ALERGIA.test(ob)?`<div class="cz-obs al">⚠ ${esc(ob)}</div>`:`<div class="cz-obs">“${esc(ob)}”</div>`:''}
      ${outros?'<div class="small muted">O bar também tem itens deste pedido.</div>':''}
      ${o.cozInicioEm?`<div class="cz-b um">${b('ok','pronto','Pronto')}</div>${b('cz-desf','desfazer','Não comecei, voltar')}`:`<div class="cz-b">${b('sea','comecei','Comecei')}${b('ok','pronto','Pronto')}</div>`}
    </div></article>`;
  }
  // mesmo prato em mais de um pedido ainda não começado
  function junto(fila){
    const s={};fila.filter(o=>!o.cozInicioEm).forEach(o=>pratos(o).forEach(p=>{const x=s[p.n]=s[p.n]||{q:0,l:new Set()};x.q+=+p.q||1;x.l.add(o.id)}));
    const r=Object.entries(s).filter(([,x])=>x.l.size>1).sort((a,b)=>b[1].q-a[1].q).slice(0,4);
    return r.length?`<div class="cz-junto">Dá para fazer junto: ${r.map(([n,x])=>`<b>${x.q}× ${esc(n)}</b>`).join('')}</div>`:'';
  }
  function render(){
    acorda();
    if(!c.visivel())return;
    const {l,fila,prontos}=listas();
    let h=`<div class="cz-top"><h2>Cozinha · ${fila.length?fila.length+' na fila':'fila vazia'}</h2><button class="pri" data-z="lanca">+ Pedido direto</button><button data-z="fixar">${c.fixo()?'Aparelho fixo na cozinha ✓':'Fixar neste aparelho'}</button><button data-z="sair">Voltar ao painel</button></div>`;
    if(semNet)h+='<div class="cz-av">Sem internet. Pedidos novos não estão chegando: peça ao garçom para avisar por voz.</div>';
    if(!c.somLigado())h+='<button class="cz-av som" data-z="som">O som está desligado. Toque aqui para ouvir os pedidos novos.<span>Ligar</span></button>';
    h+=canc.map(id=>c.pedidos()[id]).filter(Boolean).map(o=>`<button class="cz-av" data-z="viCanc" data-id="${esc(o.id)}">CANCELADO, não faça: ${esc(o.localNome)}, ${esc(pratos(o).map(p=>p.q+'× '+p.n).join(', '))}<span>Entendi</span></button>`).join('');
    h+=junto(fila);
    h+=fila.length?`<div class="cz-fila">${fila.map((o,i)=>cartao(o,i,l)).join('')}</div>`:'<div class="cz-vz">Nenhum prato esperando.</div>';
    if(prontos.length)h+=`<div class="cz-pr"><h3>Prontos, esperando o garçom (${prontos.length})</h3><div>${prontos.map(o=>{const m=o.cozProntoEm?min(o.cozProntoEm):null;return `<div class="cz-p${m>=5?' tarde':''}"><div><b>${esc(o.localNome)}</b>${m==null?'':' · há '+espera(m)}<div class="small muted">${esc(pratos(o).map(p=>p.q+'× '+p.n).join(', '))}</div></div>${o.cozProntoEm?`<button data-z="desfazer" data-id="${esc(o.id)}">Desfazer</button>`:''}</div>`}).join('')}</div></div>`;
    if(h!==html){html=h;el.innerHTML=h}
  }
  // nas falas não entra o nome do hóspede
  const frases=o=>[limpa(o.localNome)+'.',...pratos(o).map(p=>p.q+' '+limpa(p.n)+'.'),obs(o)?(ALERGIA.test(obs(o))?'Cuidado, alergia. ':'Atenção, detalhe do pedido: ')+limpa(obs(o))+'.':''];
  function confere(){
    const {l,fila}=listas(),ids=new Set(fila.map(o=>o.id));
    if(vistos){
      const novos=fila.filter(o=>!vistos.has(o.id)),cs=l.filter(o=>o.status==='cancelado'&&vistos.has(o.id)&&!canc.includes(o.id));
      canc.push(...cs.map(o=>o.id));
      if(c.visivel()&&(novos.length||cs.length)){
        c.toca();
        setTimeout(()=>diz([...cs.flatMap(o=>['Pedido cancelado. Não faça.',...frases(o)]),...(novos.length>1?[novos.length+' pedidos novos.']:novos.length?['Pedido novo.']:[]),...novos.slice(0,3).flatMap(frases)]),700);
      }
    }
    vistos=ids;
  }
  // tela sempre acesa enquanto o painel da cozinha está aberto
  async function acorda(){
    if(document.hidden||!c.visivel()){if(trava)trava.release().catch(()=>{});return}
    if(trava||pedindo||!navigator.wakeLock)return;
    pedindo=true;try{trava=await navigator.wakeLock.request('screen');trava.addEventListener('release',()=>{trava=null})}catch(_){trava=null}finally{pedindo=false}
  }
  el.addEventListener('click',async e=>{
    const b=e.target.closest('button[data-z]');if(!b)return;
    const a=b.dataset.z,id=b.dataset.id,o=id&&c.pedidos()[id];
    if(a==='som'){c.ligaSom();setTimeout(()=>{c.toca();render()},300);return}
    if(a==='lanca'){c.lanca();return}
    if(a==='fixar'){c.fixa(!c.fixo());render();return}
    if(a==='sair'){c.fixa(false);diz([]);c.sai();return}
    if(!o)return;
    if(a==='ouvir'){diz(frases(o));return}
    if(a==='viCanc'){canc=canc.filter(x=>x!==id);render();return}
    // os cartões mudam de lugar depois do toque: um segundo toque sem querer cairia em outro pedido
    if(ocupado||Date.now()-ultimo<700)return;
    ocupado=true;b.disabled=true;
    try{await c.marca(id,a)}finally{ocupado=false;ultimo=Date.now();html='';render()}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&c.visivel())c.recarrega();acorda()});
  addEventListener('offline',()=>{semNet=true;render()});
  addEventListener('online',()=>{if(c.visivel())c.recarrega()});
  return {
    render(){document.body.classList.toggle('coz',c.visivel());render()},
    atualiza(){semNet=false;confere();render()},
    semInternet(){semNet=true;render()},
  };
}
window.Cozinha={cria};
})();
