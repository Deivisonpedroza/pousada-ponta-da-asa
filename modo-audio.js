/* Modo áudio do painel da equipe: figuras grandes, poucos botões e leitura em voz alta.
   Só é carregado para quem tem o modo ligado na tela Equipe. Sem este arquivo, o app mostra o painel normal. */
(function(){
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSS=`#ma>button{margin-bottom:22px}

body.ma #nav,body.ma #v-painel{display:none!important}
#ma{max-width:560px;margin:0 auto;padding-bottom:40px}
#ma button,#maEntrar button{width:100%;border-radius:22px;font-family:Sora,sans-serif;font-weight:700;font-size:22px;min-height:84px;display:flex;align-items:center;justify-content:center;gap:14px;margin-top:12px}
#ma button .f,#maEntrar button .f{font-size:44px;line-height:1}
#ma .ouvir,#maEntrar .ouvir{background:#f69a6b;color:#014553;border-color:#f69a6b;min-height:104px;font-size:26px}
#ma .falando{animation:maf 1s ease-in-out infinite}
@keyframes maf{50%{box-shadow:0 0 0 8px rgba(246,154,107,.4)}}
#ma .vou{background:#007c96;color:#fff;border-color:#007c96}
#ma .fim{background:#18794e;color:#fff;border-color:#18794e}
#ma .nao{background:#b3261e;color:#fff;border-color:#b3261e}
#ma .dois{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#ma .cx{background:var(--card);border:4px solid var(--cor);border-radius:26px;padding:14px;margin-bottom:22px;overflow:hidden}
#ma .cx.meu{border-style:dashed}
#ma .cx.tarde{animation:mat 1.2s infinite}
@keyframes mat{50%{box-shadow:0 0 0 8px rgba(196,50,10,.45)}}
#ma .lugar{display:flex;align-items:center;justify-content:center;gap:16px;background:var(--cor);color:#fff;margin:-15px -15px 12px;padding:11px 15px}
#ma .lugar .f{font-size:60px;line-height:1.1}
#ma .lugar .n{font-family:Sora,sans-serif;font-weight:700;font-size:76px;line-height:1}
#ma .nome{text-align:center;font-size:18px;font-weight:600}
#ma .oque{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:10px 0}
#ma .it{width:132px;text-align:center;font-size:15px;line-height:1.25;font-weight:600;position:relative}
#ma .it .f{display:grid;place-items:center;height:108px;font-size:84px;line-height:1}
#ma .it img{width:132px;height:108px;object-fit:cover;border-radius:16px;display:block}
#ma .it .q{position:absolute;top:-6px;right:-4px;background:#014553;color:#fff;border:3px solid var(--card);border-radius:99px;min-width:44px;height:44px;display:grid;place-items:center;font-size:24px;font-family:Sora,sans-serif}
#ma .rel{text-align:center;font-size:34px;line-height:1.2}
#ma .vazio{text-align:center;padding:34px 10px}#ma .vazio .f{font-size:110px;line-height:1.2}
#ma .faixa{border-radius:22px;padding:12px;text-align:center;font-size:18px;font-weight:700;background:var(--card);border:3px solid #a15c00;margin-bottom:14px}
#ma .faixa .f{font-size:54px;line-height:1.2;display:block}
#ma .gr{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#ma .gr button{flex-direction:column;gap:2px;font-size:13px;line-height:1.15;min-height:104px;padding:8px 2px;margin:0;overflow-wrap:anywhere}#ma .gr .n{font-size:38px;line-height:1}
#maEntrar{max-width:440px;margin:16px auto;text-align:center}
#maEntrar .tentar{background:#007c96;color:#fff;border-color:#007c96}
@media(prefers-reduced-motion:reduce){#ma .falando,#ma .cx.tarde{animation:none}}`;

const COR={manutencao:'#a84300',garcom:'#00687f',governanca:'#6b3fa0',recepcao:'#1f4fa3'};
const SETOR={manutencao:'Manutenção',garcom:'Garçom',governanca:'Governança',recepcao:'Recepção'};
const REDE='<svg viewBox="0 0 64 64" width="62" height="62" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="M8 6v52M56 6v52M8 18c8 34 40 34 48 0M8 18c14 14 34 14 48 0"/></svg>';
const FIG={
  'garcom|Quero pedir':'🙋','garcom|Chamar garçom':'🙋','garcom|Fechar a conta':'🧾',
  'governanca|Toalha de piscina':'🏊','governanca|Arrumar o quarto':'🛏️','governanca|Outros pedidos':'🧺',
  'manutencao|Ar-condicionado':'❄️','manutencao|Chuveiro':'🚿','manutencao|Energia':'💡','manutencao|TV e Wi‑Fi':'📺','manutencao|Outros':'🔧',
};
const FIGPROB={'Elétrica':'💡','Água e vazamento':'💧','Ar-condicionado':'❄️','TV e Wi‑Fi':'📺','Móvel ou estrutura':'🪑','Porta e fechadura':'🚪','Limpeza':'🧹','Jardim':'🌳'};
const FIGAREA={cozinha:'🍳',recepcao:'🛎️',jardim:'🌳',caminhos:'🚶',banheiros:'🚻',lavanderia:'🧺',estacionamento:'🚗',outro:'📍'};
// andamento da manutenção: [situação, figura, texto, relato gravado]
const MFIM=[['resolvido','🔧','Consertei','Consertado'],['resolvido','🔩','Troquei a peça','Peça trocada'],['resolvido','🔌','Só ajustei','Só precisou ajustar ou religar'],['resolvido','🩹','Provisório','Solução provisória'],['resolvido','🔍','Sem defeito','Não achei defeito']];
const MNAO=[['conserto','🛠️','Consertando',''],['peca','🔩','Falta peça',''],['tecnico','👷','Chamar técnico',''],['hospede','🚪','Quarto ocupado','']];
const FIGSIT={conserto:['🛠️','Em conserto'],peca:['🔩❌','Falta peça'],tecnico:['👷⏳','Esperando o técnico'],hospede:['🚪⏳','Esperando liberar o quarto']};
const FIGSETOR={garcom:'🍽️',governanca:'🧺',manutencao:'🔧',recepcao:'✉️'};
function lugar(id){
  const n=(/-(\d+)$/.exec(id)||[])[1]||'';
  const f=id.startsWith('chale')?'🏠':id.startsWith('restaurante')?'🍽️':id.startsWith('piscina')?'🏊':id.startsWith('barco')?'⛵':id==='redario'?REDE:id==='sinuca'?'🎱':id.startsWith('cabana')?'🛖':'🏖️';
  return {f,n};
}

/* ---------- voz ---------- */
const sint=window.speechSynthesis||null;
let voz=null,fila=[],vez=0,falandoJa=false;
function achaVoz(){
  if(!sint)return;
  const l=v=>String(v.lang||'').replace('_','-').toLowerCase(),vs=sint.getVoices()||[];
  voz=vs.find(v=>l(v)==='pt-br'&&v.localService)||vs.find(v=>l(v)==='pt-br')||vs.find(v=>l(v).startsWith('pt'))||null;
}
if(sint){achaVoz();try{sint.addEventListener('voiceschanged',achaVoz)}catch(e){sint.onvoiceschanged=achaVoz}}
// frases curtas: alguns celulares cortam leituras longas no meio
function partes(t){
  const r=[];
  String(t).replace(/\p{Extended_Pictographic}|\uFE0F/gu,'').split(/(?<=[.!?;:])\s+|\n+/).forEach(f=>{
    while(f.length>160){let c=f.lastIndexOf(' ',160);if(c<40)c=160;r.push(f.slice(0,c));f=f.slice(c)}
    if(/[\p{L}\p{N}]/u.test(f))r.push(f.trim());
  });
  return r;
}
function cala(){vez++;fila=[];falandoJa=false;if(sint)sint.cancel()}
function diz(t,fim){
  if(!sint){fim&&fim(false);return}
  cala();achaVoz();const v=vez,ps=partes(t);let i=0,ok=true,limite=0;falandoJa=true;
  const prox=()=>{
    clearTimeout(limite);
    if(v!==vez)return;
    if(!ok||i>=ps.length){fila=[];falandoJa=false;fim&&fim(ok);return}
    const u=new SpeechSynthesisUtterance(ps[i++]);
    u.lang='pt-BR';if(voz)u.voice=voz;u.rate=.92;
    let foi=false;const segue=k=>()=>{if(foi)return;foi=true;if(!k)ok=false;prox()};u.onend=segue(true);u.onerror=segue(false);
    fila=[u];// a referência evita que o navegador descarte a fala no meio
    limite=setTimeout(()=>{if(v===vez){ok=false;prox()}},30000);// navegador que não avisa o fim da fala
    sint.speak(u);
  };
  prox();
}

/* ---------- textos falados ---------- */
const limpa=s=>String(s).replace(/[\u2010-\u2015]/g,'-').replace(/\s*·\s*/g,', ').replace(/Wi-Fi/gi,'uai fai');
function quando(m){return m<1?'Pedido de agora.':m===1?'Pedido há 1 minuto.':m<60?`Pedido há ${m} minutos.`:m<120?'Pedido há mais de uma hora.':'Pedido há mais de duas horas.'}
const itensFala=o=>o.itens.map(i=>(+i.q>1?i.q+' unidades de ':'')+limpa(i.n)).join('. ');

function cria(c){
  if(!document.getElementById('maCss')){const s=document.createElement('style');s.id='maCss';s.textContent=CSS;document.head.appendChild(s)}
  document.body.classList.add('ma');
  const el=document.createElement('div');el.id='ma';document.querySelector('main').appendChild(el);
  let html='',falando=null,confirma=null,ocupado=false,semNet=false,esperando=[],prontoDito=null,espProb=[],reg=null,teste='',trava=null,pedindo=false;const vistos=new Set();

  const recado=o=>o.obs.startsWith(c.NO_REST)?o.obs.slice(c.NO_REST.length).replace(/^\. /,''):o.obs;
  const rest=o=>c.noRest(o.tipo,o.setor);
  const comida=o=>!!o.cozProntoEm&&['novo','aceito'].includes(o.status);// a cozinha marcou pronto
  const minutos=o=>Math.max(0,Math.floor((c.agora()-o.criadoEm)/60000));
  const total=o=>o.itens.reduce((a,i)=>a+(i.p!=null?i.p*i.q:0),0);
  // no aviso automático não entram o nome nem o recado do hóspede, que podem ser ouvidos por quem está perto
  const resumo=o=>`${limpa(o.localNome)}. ${SETOR[o.setor]||''}. ${o.itens.length?itensFala(o):'Recado'}.`;
  function completo(o){
    const t=total(o),r=recado(o);
    return [limpa(o.localNome)+'.',(SETOR[o.setor]||'')+'.',o.itens.length?itensFala(o)+'.':'',
      comida(o)?'A comida está pronta. Busque na cozinha.':'',rest(o)?'Servir no restaurante, não no chalé.':'',
      r?`O hóspede escreveu: ${limpa(r)}.`:'',o.nome?`Quem pediu: ${o.nome}.`:'',o.pulseira?`Pulseira ${o.pulseira}.`:'',
      t?`Total: ${t.toFixed(2).replace('.',',').replace(/,00$/,'')} reais. Lançar na Meep.`:'',quando(minutos(o)),
      o.status==='novo'?'Para atender, toque no botão azul.':o.status==='aceito'&&c.temPronto(o.tipo,o.setor,o.itens)?'Quando a comida estiver pronta, toque no botão azul.':'Quando terminar, toque no botão verde.',
    ].filter(Boolean).join(' ');
  }
  function lista(){
    const t0=c.inicioDoDia(),me=c.me();
    const all=Object.values(c.pedidos()).filter(o=>c.doDia(o,t0)&&COR[o.setor]).sort((a,b)=>a.criadoEm-b.criadoEm);
    return {novos:all.filter(o=>o.status==='novo'),meus:all.filter(o=>['aceito','pronto'].includes(o.status)&&o.atendente===me.nome)};
  }
  function item(o,i){
    const foto=c.foto(i.n),f=FIG[o.setor+'|'+i.n]||FIGSETOR[o.setor];
    return `<div class="it">${foto?`<img alt="" src="${esc(foto)}" data-f="${f}">`:`<span class="f" aria-hidden="true">${f}</span>`}${+i.q>1?`<span class="q">${esc(i.q)}</span>`:''}${esc(i.n)}</div>`;
  }
  function cartao(o){
    const l=lugar(o.local),min=minutos(o),meu=o.status!=='novo';
    const b=(cl,a,f,t)=>`<button class="${cl}" data-m="${a}" data-id="${esc(o.id)}"><span class="f" aria-hidden="true">${f}</span>${t}</button>`;
    const man=meu&&o.setor==='manutencao',u=man&&c.manUlt(o),op=man&&confirma==='man-'+o.id?MFIM:man&&confirma==='mna-'+o.id?MNAO:null;
    const acao=op?`<div class="gr" style="margin-top:12px">${op.map(([,f,t],i)=>`<button data-m="manOp" data-id="${esc(o.id)}" data-v="${i}"><span class="f" aria-hidden="true">${f}</span>${t}</button>`).join('')}</div>`+b('','manSai','🔙','Voltar')
      :confirma===o.id?`<div class="dois">${b('fim','sim','✅','Sim')}${b('nao','naoAinda','✕','Não')}</div>`
      :!meu?b('vou','aceitar','👍','Vou atender')
      :o.status==='aceito'&&c.temPronto(o.tipo,o.setor,o.itens)?b('vou','pronto','🛎️','Pronto para servir')
      :man?b('fim','manFim','✅','Terminei')+b('vou','manNao','⏳','Ainda não')
      :b('fim','fim','✅','Terminei');
    return `<div class="cx${meu?' meu':min>=5?' tarde':''}" style="--cor:${COR[o.setor]}">
      <div class="lugar"><span class="f" aria-hidden="true">${l.f}</span>${l.n?`<span class="n">${l.n}</span>`:''}</div>
      <div class="nome">${esc(o.localNome)}</div>
      <div class="oque">${o.itens.length?o.itens.map(i=>item(o,i)).join(''):`<div class="it"><span class="f" aria-hidden="true">✉️</span>Recado</div>`}</div>
      ${rest(o)?'<div class="rel" role="img" aria-label="Servir no restaurante, não no chalé">🏠❌ ➡️ 🍽️✅</div>':''}
      ${u&&FIGSIT[u.s]?`<div class="rel" role="img" aria-label="${FIGSIT[u.s][1]}">${FIGSIT[u.s][0]}</div>`:''}
      ${comida(o)?'<div class="rel" role="img" aria-label="Comida pronta na cozinha">🍳✅ ➡️ 🏃</div>':''}
      ${meu?'':`<div class="rel" aria-label="${min} minutos de espera">${min>=5?'⏰🔴':min>=2?'⏰🟡':'⏰🟢'}</div>`}
      ${b('ouvir'+(falando===o.id?' falando':''),'ouvir',falando===o.id?'⏹️':'🔊',falando===o.id?'Parar':'Ouvir')}${acao}</div>`;
  }
  // convocação: sem resposta fica no alto; respondida ou cancelada, embaixo dos pedidos
  function convoca(r){
    const E=c.escala(),k='esc-'+r.id,canc=r.situacao==='cancelado',s=canc?'canc':r.resposta||'esp',ini=E.comecou(r);
    const b=(cl,a,f,t)=>`<button class="${cl}" data-m="${a}" data-id="${esc(r.id)}"><span class="f" aria-hidden="true">${f}</span>${t}</button>`;
    return `<div class="cx" style="--cor:${canc||s==='nao'?'#5c5c5c':s==='sim'?'#18794e':'#a84300'}"><div class="lugar"><span class="f" aria-hidden="true">💼</span><span class="n" style="font-size:34px;text-align:center;line-height:1.25">${esc(E.horario(r)).replace(' e ','<br>')}</span></div>
      <div class="nome">${esc(E.rotulo(r))}</div><div class="rel" aria-hidden="true">${canc?'❌ 🏠':s==='sim'?'👍':s==='nao'?'👎':'❓'}</div>
      ${b('ouvir'+(falando===k?' falando':''),'escOuvir',falando===k?'⏹️':'🔊',falando===k?'Parar':'Ouvir')}${s==='esp'&&!ini?`<div class="dois">${b('fim','escSim','👍','Vou')}${b('nao','escNao','👎','Não posso')}</div>`:''}</div>`;
  }
  // problemas achados pela equipe: os abertos e os que esta pessoa está resolvendo
  const problemas=()=>c.problemas&&c.problemas()?c.problemas().abertos().filter(p=>p.status==='aberto'||p.responsavel_nome===c.me().nome):[];
  function problema(p){
    const l=lugar(p.local),k='pb-'+p.id,meu=p.status==='andamento',ft=c.problemas().foto(p),f=FIGPROB[p.tipo]||'🔧';
    const b=(cl,a,g,t)=>`<button class="${cl}" data-m="${a}" data-id="${esc(p.id)}"><span class="f" aria-hidden="true">${g}</span>${t}</button>`;
    return `<div class="cx${meu?' meu':p.urgente?' tarde':''}" style="--cor:${p.urgente?'#b3261e':'#5c5c5c'}"><div class="lugar"><span class="f" aria-hidden="true">${p.urgente?'🚨':'🛠️'}</span><span class="f" aria-hidden="true">${FIGAREA[p.local]||l.f}</span>${l.n?`<span class="n">${l.n}</span>`:''}</div>
      <div class="nome">${esc(p.local_nome)}</div><div class="oque"><div class="it"><span class="f" aria-hidden="true">${f}</span>${esc(p.tipo)}</div>${ft?`<div class="it" style="width:200px"><img alt="" src="${esc(ft)}" data-f="${f}" style="width:200px;height:150px"></div>`:''}</div>
      ${b('ouvir'+(falando===k?' falando':''),'pbOuvir',falando===k?'⏹️':'🔊',falando===k?'Parar':'Ouvir')}${confirma===k?`<div class="dois">${b('fim','pbSim','✅','Sim')}${b('nao','pbNao','✕','Não')}</div>`:meu?b('fim','pbFim','✅','Terminei'):b('vou','pbVou','👍','Vou resolver')}</div>`;
  }
  /* registrar problema em passos: lugar, tipo, urgência, foto e confirmação. Cada passo é falado. */
  const PASSO={lugar:'Onde é o problema? Toque no número do chalé ou na figura do lugar.',tipo:'O que é o problema?',urg:'É urgente? Se é urgente, toque no vermelho. Se pode esperar, toque no azul.',foto:'Tire uma foto do problema. Toque no botão azul.'};
  const resumoReg=()=>`${limpa(c.problemas().nomeDe(reg.local))}. ${limpa(reg.tipo)}. ${reg.urgente?'Urgente.':'Pode esperar.'} Se está certo, toque no verde. Se está errado, toque no vermelho.`;
  const falaReg=()=>fala(reg.passo==='fim'?resumoReg():PASSO[reg.passo],'reg');
  function telaReg(){
    const P=c.problemas(),b=(cl,a,f,t,v)=>`<button class="${cl}" data-m="${a}" data-v="${esc(v||'')}">${f?`<span class="${/^\d/.test(f)?'n':'f'}" aria-hidden="true">${f}</span>`:''}${esc(t)}</button>`;
    let h='<div class="cx" style="--cor:#5c5c5c"><div class="lugar"><span class="f" aria-hidden="true">🛠️➕</span></div>'+b('ouvir','rgOuvir','🔊','Ouvir');
    if(reg.passo==='lugar')h+=`<div class="rel" aria-hidden="true">🏠</div><div class="gr">${P.chales.map(l=>b('','rgLugar',l.id.split('-')[1],l.nome.split('· ')[1]||'',l.id)).join('')}</div><div class="rel" aria-hidden="true">🌳</div><div class="gr">${P.areas.map(([id,n])=>b('','rgLugar',FIGAREA[id]||lugar(id).f,n,id)).join('')}</div>`;
    if(reg.passo==='tipo')h+=`<div class="gr" style="margin-top:12px">${P.tipos.map(t=>b('','rgTipo',FIGPROB[t]||'🔧',t,t)).join('')}</div>`;
    if(reg.passo==='urg')h+=b('nao','rgUrg','🚨','Urgente','1')+b('vou','rgUrg','🕒','Pode esperar','');
    if(reg.passo==='foto')h+=b('vou','rgFoto','📷','Tirar foto')+(reg.tipo==='Outro'?'':b('','rgSemFoto','➡️','Sem foto'));
    if(reg.passo==='fim')h+=`<div class="nome">${esc(P.nomeDe(reg.local))}</div><div class="oque"><div class="it"><span class="f" aria-hidden="true">${FIGPROB[reg.tipo]||'🔧'}</span>${esc(reg.tipo)}</div>${reg.previa?`<div class="it" style="width:200px"><img alt="" src="${reg.previa}" data-f="📷" style="width:200px;height:150px"></div>`:''}</div><div class="rel" aria-hidden="true">${reg.urgente?'🚨':'🕒'}</div><div class="dois">${b('fim','rgSim','✅','Certo')}${b('nao','rgErro','✕','Errado')}</div>`;
    return h+b('','rgSai','🔙','Voltar')+'</div>';
  }
  const fechaReg=()=>{if(reg&&reg.previa)URL.revokeObjectURL(reg.previa);reg=null};
  const arq=document.createElement('input');arq.type='file';arq.accept='image/*';arq.setAttribute('capture','environment');arq.style.display='none';document.body.appendChild(arq);
  arq.addEventListener('change',async()=>{
    const a=arq.files[0],r=reg;if(!a||!r)return;
    try{const b=await c.problemas().reduz(a);if(reg!==r)return;r.blob=b;r.previa=URL.createObjectURL(b);r.passo='fim';falaReg()}
    catch(_){fala('A foto não deu certo. Tente de novo.')}
  });
  async function cliqueReg(m,v){
    if(m==='rgNovo'){reg={passo:'lugar',local:'',tipo:'',urgente:false,blob:null,previa:'',nomeFoto:''};window.scrollTo(0,0);falaReg();return}
    if(!reg||ocupado)return;
    if(m==='rgOuvir'){if(falando==='reg'){falando=null;cala();render()}else falaReg();return}
    if(m==='rgSai'){fechaReg();fala('Tudo bem. Nada foi registrado.');return}
    if(m==='rgFoto'){cala();arq.value='';arq.click();return}
    if(m==='rgErro'){fechaReg();await cliqueReg('rgNovo');return}
    if(m==='rgSim'){
      ocupado=true;fala('Enviando.');const r=reg;
      try{await c.problemas().registra(r,c.problemas().nomeDe(r.local));fechaReg();fala('Pronto. O problema foi registrado.')}
      catch(_){fala('Não salvou. Toque no verde para tentar de novo.')}finally{ocupado=false}
      return;
    }
    let dito='';
    if(m==='rgLugar'){reg.local=v;reg.passo='tipo';dito=limpa(c.problemas().nomeDe(v))}
    if(m==='rgTipo'){reg.tipo=v;reg.passo='urg';dito=limpa(v)}
    if(m==='rgUrg'){reg.urgente=!!v;reg.passo='foto'}
    if(m==='rgSemFoto')reg.passo='fim';
    window.scrollTo(0,0);if(dito)fala(dito+'. '+PASSO[reg.passo],'reg');else falaReg();
  }
  const textoProblema=p=>`${p.urgente?'Problema urgente.':'Problema para resolver.'} ${limpa(p.local_nome)}. ${limpa(p.tipo)}. ${p.descricao?limpa(p.descricao)+'.':''} Quem avisou: ${p.autor_nome}. ${p.status==='andamento'?'Quando terminar, toque no botão verde.':'Para resolver, toque no botão azul.'}`;
  const textoConvoca=r=>{const q=c.escala().fala(r);return r.situacao==='cancelado'?`Trabalho cancelado. Não precisa vir ${q}.`:r.resposta==='sim'?(c.escala().fixo()?`Seu horário de trabalho: ${q}.`:`Você confirmou. Trabalho ${q}.`):r.resposta==='nao'?`Você avisou que não pode vir ${q}.`:`Você está chamado para trabalhar ${q}.`+(c.escala().comecou(r)?'':' Se você vem, toque no verde. Se não pode, toque no vermelho.')};
  const convocacoes=()=>c.escala&&c.escala()?c.escala().minhas():[];
  function render(){
    acorda();
    const ativo=c.visivel();el.classList.toggle('hidden',!ativo);
    if(!ativo){if(falando){falando=null;cala()}return}
    confere();
    const {novos,meus}=lista(),me=c.me();
    const g=(m,f,t,cl)=>`<button class="${cl}" data-m="${m}"><span class="f" aria-hidden="true">${f}</span>${t}</button>`;
    let h='';
    if(reg&&c.problemas&&c.problemas()){// pedido novo continua aparecendo embaixo
      troca(telaReg()+novos.map(cartao).join(''));return}
    if(!sint)h+='<div class="faixa"><span class="f">🔇</span>Este navegador não lê em voz alta</div>';
    if(semNet)h+='<div class="faixa"><span class="f">📵</span>Sem internet</div>';
    if(me.em_servico===false)h+='<div class="faixa"><span class="f">🌙</span>Folga</div>';
    const som=c.somLigado();
    if(!som)h+=g('som','🔇','Ligar o som','vou');
    if(c.podeInstalar())h+=g('instalar','📲','Instalar','vou');
    if(!c.avisosLigados())h+=g('avisos','🔔','Ligar avisos','vou');
    const cv=convocacoes(),ab=cv.filter(r=>r.situacao==='convocado'&&!r.resposta);
    h+=novos.map(cartao).join('')+ab.map(convoca).join('')+meus.map(cartao).join('');
    const pbs=problemas();if(pbs.length)c.problemas().pedeFotos(pbs);
    if(!novos.length&&!meus.length&&!semNet)h+=`<div class="vazio"><div class="f" aria-hidden="true">😎👍</div><b>Nenhum pedido agora</b></div>${g('nada','🔊','Ouvir','ouvir')}`;
    h+=pbs.map(problema).join('');
    h+=cv.filter(r=>!ab.includes(r)).slice(0,cv.length&&c.escala().fixo()?1:3).map(convoca).join('');
    if(som&&c.avisosLigados())h+=teste==='pergunta'?`<div class="cx"><div class="lugar"><span class="f" aria-hidden="true">🔔❓</span></div><div class="nome">Tocou?</div><div class="dois">${g('tocou','👍','Sim','fim')}${g('naoTocou','👎','Não','nao')}</div></div>`:g('teste','🔔','Testar aviso','ouvir');
    h+=g('lanca','📝➕','Lançar pedido','vou');
    if(c.compra)h+=g('compra','🛒➕','Falta comprar','vou');
    if(c.problemas&&c.problemas())h+=g('rgNovo','🛠️➕','Avisar problema','vou');
    troca(h);
  }
  function troca(h){
    if(h!==html){
      html=h;el.innerHTML=h;
      el.querySelectorAll('img[data-f]').forEach(i=>i.addEventListener('error',()=>{const s=document.createElement('span');s.className='f';s.textContent=i.dataset.f;i.replaceWith(s)}));
    }
  }
  // com a tela apagada a página não consegue tocar nem falar, então ela fica acesa enquanto o som está ligado
  async function acorda(){
    if(document.hidden||!c.visivel()||c.me().em_servico===false||!c.somLigado()){solta();return}
    if(trava||pedindo||!navigator.wakeLock)return;
    pedindo=true;try{trava=await navigator.wakeLock.request('screen');trava.addEventListener('release',()=>{trava=null})}catch(_){trava=null}finally{pedindo=false}
  }
  const solta=()=>{if(trava)trava.release().catch(()=>{})};
  function fala(t,id){falando=id||null;render();diz(t,()=>{if(falando===(id||null)){falando=null;render()}})}
  // o navegador só deixa falar sozinho depois do primeiro toque na tela; antes disso, o botão Ouvir resolve
  function confere(){
    if(c.me().em_servico===false||!c.visivel()||document.hidden)return;
    // problema da equipe: fala só os novos (até 15 min) e os urgentes
    problemas().filter(p=>p.status==='aberto'&&!vistos.has(p.id)).forEach(p=>{vistos.add(p.id);if(p.autor!==c.me().user_id&&(p.urgente||c.agora()-new Date(p.criado_em)<9e5)){espProb.push(p.id);if(espProb.length===1)setTimeout(anunciaProb,1200)}});
    const pr=lista().meus.filter(comida),np=prontoDito?pr.filter(o=>!prontoDito.has(o.id)):[];prontoDito=new Set(pr.map(o=>o.id));
    if(np.length){if(c.somLigado())c.toca();const d=()=>falandoJa?setTimeout(d,1000):diz(np.map(o=>`Comida pronta. Busque na cozinha e leve para ${limpa(o.localNome)}.`).join(' '));setTimeout(d,900)}
    const n=lista().novos.filter(o=>!vistos.has(o.id));if(!n.length)return;
    n.forEach(o=>vistos.add(o.id));
    const parado=!esperando.length;esperando.push(...n.map(o=>o.id));if(parado)setTimeout(anuncia,900);
  }
  // os pedidos falam primeiro
  function anunciaProb(){
    if(falandoJa||esperando.length){setTimeout(anunciaProb,1000);return}
    const n=problemas().filter(p=>p.status==='aberto'&&espProb.includes(p.id));espProb=[];
    if(!n.length||document.hidden||!c.visivel())return;
    if(c.somLigado())c.toca();
    diz(n.slice(0,3).map(p=>`${p.urgente?'Problema urgente':'Problema novo'}. ${limpa(p.local_nome)}. ${limpa(p.tipo)}.`).join(' '));
  }
  function anuncia(){
    if(falandoJa){setTimeout(anuncia,1000);return}
    const n=esperando.map(id=>c.pedidos()[id]).filter(o=>o&&o.status==='novo');esperando=[];
    if(!n.length||document.hidden||!c.visivel())return;
    diz((n.length>1?`${n.length} pedidos novos. `:'Pedido novo. ')+n.slice(0,3).map(resumo).join(' '));
  }
  el.addEventListener('click',async e=>{
    const b=e.target.closest('button[data-m]');if(!b)return;
    c.ligaSom();
    setTimeout(render,300);// o navegador libera o som logo depois do toque
    const m=b.dataset.m,id=b.dataset.id,o=id&&c.pedidos()[id];
    if(m==='som'){setTimeout(c.toca,150);setTimeout(()=>{const n=lista().novos.length;diz(!c.somLigado()?'O som não ligou. Toque de novo.':'Som ligado. '+(n?n>1?`Tem ${n} pedidos esperando.`:'Tem 1 pedido esperando.':'Deixe esta tela aberta. Quando chegar um pedido, eu aviso.'))},700);return}
    if(m==='teste'){
      if(teste)return;teste='tocando';diz('Escute o aviso.');
      const espera=ms=>new Promise(r=>setTimeout(r,ms));
      try{await espera(2000);await c.testaAviso();await espera(3500);teste='pergunta';fala('O celular tocou? Se tocou, toque no verde. Se não tocou, toque no vermelho.')}
      catch(_){teste='';fala('Os avisos estão desligados neste celular. Mostre o celular ao administrador.')}
      return;
    }
    if(m==='tocou'){teste='';fala('Muito bem. O aviso está funcionando.');return}
    if(m==='naoTocou'){teste='';fala('O som dos avisos está desligado no celular. Mostre o celular ao administrador.');return}
    if(m==='lanca'){cala();c.lanca();return}
    if(m==='compra'){cala();c.compra();return}
    if(m==='nada'){diz('Nenhum pedido agora.');return}
    if(m==='avisos'){diz('Se o celular perguntar, toque em permitir.');c.ligaAvisos();setTimeout(render,3000);return}
    if(m==='instalar'){c.instala();return}
    if(m.startsWith('esc')){
      const r=convocacoes().find(x=>x.id===id),k='esc-'+id;if(!r)return;
      if(m==='escOuvir'){if(falando===k){falando=null;cala();render()}else fala(textoConvoca(r),k);return}
      if(ocupado)return;ocupado=true;
      try{const v=await c.escala().responde(id,m==='escSim');
        fala(v==='ok'?(m==='escSim'?'Certo. Você confirmou. Trabalho '+c.escala().fala(r)+'.':'Tudo bem. O administrador vai saber que você não pode.'):v==='mudou'?'Esta convocação mudou. Toque em ouvir de novo.':'Não salvou. Tente de novo.');
      }catch(_){fala('Não salvou. Tente de novo.')}finally{ocupado=false}
      return;
    }
    if(m.startsWith('rg')){cliqueReg(m,b.dataset.v);return}
    if(m.startsWith('pb')){
      const p=problemas().find(x=>x.id===id),k='pb-'+id;if(!p)return;
      if(m==='pbOuvir'){if(falando===k){falando=null;cala();render()}else fala(textoProblema(p),k);return}
      if(m==='pbFim'){confirma=k;fala(`Resolveu o problema de ${limpa(p.local_nome)}? Se resolveu, toque no verde. Se ainda não, toque no vermelho.`);return}
      if(m==='pbNao'){confirma=null;fala('Tudo bem. O problema continua com você.');return}
      if(ocupado)return;ocupado=true;
      try{const r=await c.problemas().muda(id,{status:m==='pbVou'?'andamento':'resolvido'});confirma=null;
        fala(r==='ok'?(m==='pbVou'?`Certo. ${limpa(p.local_nome)} é com você.`:'Muito bem. Problema resolvido.'):r==='mudou'?'Outra pessoa já pegou este problema.':'Não salvou. Tente de novo.');
      }catch(_){confirma=null;fala('Não salvou. Tente de novo.')}finally{ocupado=false}
      return;
    }
    if(!o)return;
    if(m==='ouvir'){if(falando===id){falando=null;cala();render()}else fala(completo(o),id);return}
    if(m==='manFim'){confirma='man-'+id;fala('O que você fez? '+MFIM.map(x=>x[2]).join('. ')+'. Toque na figura.');return}
    if(m==='manNao'){confirma='mna-'+id;fala('O que falta? Consertando ainda. Falta peça. Precisa de técnico. Quarto ocupado. Toque na figura.');return}
    if(m==='manSai'){confirma=null;fala('Tudo bem. Nada mudou.');return}
    if(m==='manOp'){
      if(ocupado)return;const x=(confirma==='man-'+id?MFIM:MNAO)[b.dataset.v];if(!x)return;ocupado=true;
      try{const r=await c.marca(id,x[0],x[3]);if(r!=='erro')confirma=null;
        if(r==='ok')fala(x[0]==='resolvido'?`Muito bem. ${x[2]}. Manutenção terminada.`:`Certo. ${x[2]}. O pedido continua com você.`);else render()}
      catch(_){fala('Não salvou. Tente de novo.')}finally{ocupado=false}
      return;
    }
    if(m==='fim'){confirma=id;fala(`Terminou ${limpa(o.localNome)}? Se terminou, toque no verde. Se ainda não, toque no vermelho.`);return}
    if(m==='naoAinda'){confirma=null;fala('Tudo bem. O pedido continua com você.');return}
    if(ocupado)return;
    if(m==='aceitar'&&o.status!=='novo'){fala('Outra pessoa já pegou este pedido.');return}
    ocupado=true;
    try{
      const alvo={aceitar:'aceito',pronto:'pronto',sim:'entregue'}[m];
      await c.act({aceitar:'aceitar',pronto:'pronto',sim:'entregar'}[m],id);
      const n=c.pedidos()[id];
      confirma=null;
      if(n&&n.status===alvo)fala(m==='aceitar'?`Certo. ${limpa(o.localNome)} é com você.`:m==='pronto'?'Certo. Está marcado como pronto. Depois de servir, toque no botão verde.':'Muito bem. Pedido terminado.');
      else render();
    }catch(_){confirma=null;fala('Não salvou. Tente de novo.')}
    finally{ocupado=false}
  });
  const volta=()=>{if(!document.hidden){c.recarrega();render()}else{falando=null;cala()}};
  document.addEventListener('visibilitychange',volta);
  return {
    render,atualiza(){semNet=false;render()},
    semInternet(){if(!semNet){semNet=true;render();diz('Sem internet. Os pedidos podem estar atrasados.')}},
    aviso(t){diz(t)},
    desliga(){cala();solta();document.removeEventListener('visibilitychange',volta);document.body.classList.remove('ma');fechaReg();arq.remove();el.remove()},
  };
}

/* tela de entrada: para quem usa o modo áudio neste aparelho e perdeu o acesso ou a conexão */
const ENTRAR='O aplicativo não conseguiu entrar. Toque no botão azul para tentar de novo. Se não entrar, procure o administrador e peça um novo acesso. Ele mostra um quadrado de pontinhos no celular dele. Aponte a câmera do seu celular para esse quadrado.';
function telaEntrar(ligada){
  let el=document.getElementById('maEntrar');
  if(!ligada){if(el){el.remove();cala()}return}
  if(el)return;
  if(!document.getElementById('maCss')){const s=document.createElement('style');s.id='maCss';s.textContent=CSS;document.head.appendChild(s)}
  el=document.createElement('div');el.id='maEntrar';
  el.innerHTML='<button class="ouvir"><span class="f" aria-hidden="true">🔊</span>Ouvir</button><button class="tentar"><span class="f" aria-hidden="true">🔄</span>Tentar de novo</button>';
  document.querySelector('main').prepend(el);
  el.querySelector('.ouvir').addEventListener('click',()=>diz(ENTRAR));
  el.querySelector('.tentar').addEventListener('click',()=>location.reload());
}
window.ModoAudio={cria,telaEntrar};
})();
