{
const SB_URL='https://oqhgmtjiazskvanuoafo.supabase.co';
const SB_KEY='sb_publishable_GDZD1tSH6o6Oj2tmK5WpSg_Be7BsITq';
const sb=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true}});

const CHALES=['Poxim','Zabelê','Don Rodrigues','Corurugi','Tupã','Mutum','Caetés','Coruripe','Sardinha','Casa do Patrão','Casa Grande','Baleeira'];
const LOCS=[
  ...CHALES.map((n,i)=>({id:'chale-'+(i+1),nome:'Chalé '+(i+1)+' · '+n,tipo:'chale'})),
  ...Array.from({length:10},(_,i)=>({id:'restaurante-'+(i+1),nome:'Restaurante · Mesa '+(i+1),tipo:'mesa'})),
  ...Array.from({length:3},(_,i)=>({id:'piscina-'+(i+1),nome:'Mesa '+(i+1)+' · Piscina',tipo:'mesa'})),
  ...Array.from({length:4},(_,i)=>({id:'barco-bar-'+(i+1),nome:'Barco Bar '+(i+1),tipo:'mesa'})),
  {id:'redario',nome:'Redário',tipo:'mesa'},
  {id:'sinuca',nome:'Sinuca',tipo:'mesa'},
  {id:'cabana-da-praia',nome:'Cabana da Praia',tipo:'praia'},
  ...Array.from({length:3},(_,i)=>({id:'praia-'+(i+1),nome:'Praia '+(i+1),tipo:'praia'})),
];
const SETORES={garcom:'Garçom e bar',governanca:'Governança',manutencao:'Manutenção',recepcao:'Recepção',administracao:'Administração'};
const SETLBL={garcom:'Garçom',governanca:'Governança',manutencao:'Manutenção',recepcao:'Recepção'};
const OPS=['garcom','governanca','manutencao','recepcao'];
const MENU=[
  {sec:'Chamar garçom',setor:'garcom',itens:[{n:'Quero pedir',d:'O garçom vem anotar',dChale:'O garçom atende você no restaurante'},{n:'Fechar a conta',d:'O garçom traz a conta',tipos:['mesa','praia']}]},
  {sec:'Governança',setor:'governanca',itens:[{n:'Toalha de piscina',d:'Levamos até você'},{n:'Arrumar o quarto',d:'Limpeza do chalé',tipos:['chale']},{n:'Outros pedidos',d:'Escreva o que precisa',w:1}]},
  {sec:'Manutenção',setor:'manutencao',tipos:['chale'],itens:[{n:'Ar-condicionado'},{n:'Chuveiro'},{n:'Energia'},{n:'TV e Wi‑Fi'},{n:'Outros',d:'Escreva o problema',w:1}]},
  {sec:'Recepção',setor:'recepcao',itens:[{n:'Deixar recado',d:'Escreva sua mensagem',w:1,recado:1}]},
];
const ITEMSETOR={};MENU.forEach(s=>s.itens.forEach(i=>{ITEMSETOR[i.n]=s.setor}));ITEMSETOR['Chamar garçom']='garcom';
const MITEM={};MENU.forEach(s=>s.itens.forEach(i=>MITEM[s.setor+'|'+i.n]={...i,setor:s.setor,sec:s.sec}));

// Pedido ao garçom feito no chalé: o serviço é no restaurante. A observação leva este texto para o garçom ver também no aviso do celular.
const NO_REST='SERVIR NO RESTAURANTE';
const noRest=(tipo,setor)=>tipo==='chale'&&setor==='garcom';
// Pedido do cardápio feito no chalé passa por "pronto": a equipe avisa e o hóspede vem à mesa livre do restaurante.
const doCard=itens=>itens.some(i=>i.p!=null);
const temPronto=(tipo,setor,itens)=>noRest(tipo,setor)&&doCard(itens);
// Só chama o garçom (sem itens do cardápio) fora do chalé: alguém vai até a pessoa anotar ou levar a conta.
const soChama=(tipo,setor,itens)=>setor==='garcom'&&!noRest(tipo,setor)&&itens.length>0&&!doCard(itens);

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{return localStorage.getItem(k)??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const toast=m=>{if(MA)MA.aviso(m);const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2800)};
const mins=ms=>ms==null?'—':(ms<60000?Math.round(ms/1000)+' s':(ms/60000).toFixed(1).replace('.',',')+' min');
// Hora certa: a do servidor. O relógio do celular pode estar errado, então o app mede a diferença e corrige.
// Date.now é corrigido na página toda porque o login do Supabase também o usa: com o relógio atrasado,
// ele não renovava o acesso vencido e o painel parava de carregar depois de 1 hora.
const relogio=Date.now.bind(Date);let ajuste=0;
Date.now=()=>relogio()+ajuste;
const agora=()=>Date.now();
// Consulta sem o login da pessoa: com o acesso vencido, o servidor recusaria até a pergunta da hora.
async function acertaHora(){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),5000),a=relogio();
  try{
    const r=await fetch(SB_URL+'/rest/v1/rpc/hora_servidor',{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json'},body:'{}',signal:c.signal});
    const h=r.ok?new Date(await r.json()).getTime():NaN,b=relogio();
    if(h&&b>=a&&b-a<10000)ajuste=h-(a+b)/2;
  }catch(e){}finally{clearTimeout(t)}
}
// Horário da pousada (Alagoas, UTC-3, sem horário de verão), qualquer que seja o fuso do celular
const FUSO='America/Maceio',FUSO_MS=3*36e5;
const hhmm=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:FUSO});
const startToday=()=>Math.floor((agora()-FUSO_MS)/864e5)*864e5+FUSO_MS;
const brl=v=>'R$ '+Number(v).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const T=v=>v?new Date(v).getTime():null;
const newId=()=>(crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));
const fromDb=(r,adm)=>({id:r.id,local:r.local,localNome:r.local_nome,tipo:r.tipo,pulseira:r.pulseira,origem:r.origem||'',nome:r.nome||'',setor:adm?'administracao':r.setor,categoria:r.categoria||'',itens:r.itens||[],obs:r.obs||'',status:r.status,criadoEm:T(r.criado_em),aceitoEm:T(r.aceito_em),entregueEm:T(r.entregue_em),atendente:r.atendente||'',cancHospEm:T(r.cancelado_hospede_em),cozInicioEm:T(r.coz_inicio_em),cozProntoEm:T(r.coz_pronto_em),manLog:Array.isArray(r.manut_log)?r.manut_log:[]});

/* ---------- andamento da manutenção ---------- */
// Cada registro fica em pedidos.manut_log ({s: situação, t: o que aconteceu, por, em}), gravado só pelo banco (manutencao_marca).
const MSIT={conserto:'Em conserto',peca:'Falta peça ou material',tecnico:'Esperando técnico de fora',hospede:'Esperando liberar o quarto',resolvido:'Resolvido'};
// o que o hóspede lê: só a situação, nunca o relato
const MHOSP={conserto:'Em conserto',peca:'Aguardando peça',tecnico:'Técnico chamado',hospede:'Aguardando liberar o quarto'};
const MFIM=['Consertado','Peça trocada','Só precisou ajustar ou religar','Solução provisória','Não achei defeito'];
const manUlt=o=>o.manLog[o.manLog.length-1]||null;
const manAberta=o=>o.setor==='manutencao'&&['novo','aceito'].includes(o.status);
// conserto pode passar de um dia para o outro: continua na tela até alguém resolver
const doDia=(o,t0)=>o.criadoEm>=t0||manAberta(o)||(o.setor==='manutencao'&&o.entregueEm>=t0);
const idade=ms=>ms<36e5?mins(ms):ms<864e5?Math.floor(ms/36e5)+' h':Math.floor(ms/864e5)+(ms<1728e5?' dia':' dias');

/* ---------- state ---------- */
let ORD={};let me=null;// {user_id,nome,papel,aprovado}
let curLoc=null;let curView='inicio';
const STAFFV=['painel','cozinha','problemas','compras','escala','relatorio','chales','qrcodes','equipe'];
const INSTAGRAM='pontadaasapousada';// ex.: 'pontadaasa' (sem @)
const VIEWS=['inicio','hospede','login','espera','instalar',...STAFFV];

/* ---------- modo áudio ---------- */
// Tela alternativa do painel, ligada por pessoa na tela Equipe. Se o arquivo não carregar, fica o painel normal.
let MA=null,maLoad=null;
const maArquivo=()=>maLoad=maLoad||new Promise((ok,no)=>{const s=document.createElement('script');s.src='modo-audio.js?v=20270102b';s.onload=()=>ok(window.ModoAudio);s.onerror=()=>{maLoad=null;s.remove();no(new Error('modo-audio'))};document.head.appendChild(s)});
const fotoDe=n=>{for(const c of CARDAPIO)for(const it of c.i)if(it[0]===n&&it[2])return CARD_IMG+it[2];return ''};
async function modoAudio(){
  const on=!!(me&&me.aprovado&&me.papel==='equipe'&&me.modo_audio);
  if(me&&(on||ls.get('pda_modo_audio','')))ls.set('pda_modo_audio',on?'1':'');
  if(!on){if(MA){MA.desliga();MA=null}return}
  if(MA)return;
  try{const M=await Promise.race([maArquivo(),new Promise((_,no)=>setTimeout(()=>no(new Error('modo-audio lento')),6000))]);if(!MA)MA=M.cria({NO_REST,noRest,temPronto,act,ligaSom,foto:fotoDe,lanca:abreLancar,compra:pedeCompra,me:()=>me||{},pedidos:()=>ORD,agora,inicioDoDia:startToday,visivel:()=>curView==='painel',recarrega:()=>me&&loadOrders(),
    escala:()=>ESC,problemas:()=>PROB,doDia,manUlt,marca:marcaManutencao,
    avisosLigados:()=>!pushOk()||$('#pushBtn').textContent.includes('✓'),ligaAvisos:()=>$('#pushBtn').click(),somLigado:()=>!!audio&&audio.state==='running',toca:beep,testaAviso,podeInstalar:()=>!!bip,instala:()=>$('#instBtn').click()})}catch(e){console.error(e)}
}
function modoAudioEntrar(v){
  const precisa=(v==='login'||v==='espera')&&ls.get('pda_modo_audio','')==='1';
  if(precisa)maArquivo().then(M=>M.telaEntrar(curView==='login'||curView==='espera')).catch(()=>{});
  else if(window.ModoAudio)window.ModoAudio.telaEntrar(false);
}

/* ---------- escala da equipe ---------- */
// Arquivo à parte, carregado só para a equipe. Se não carregar, o painel de pedidos segue normal.
let ESC=null,escLoad=null;
const escArquivo=()=>escLoad=escLoad||new Promise((ok,no)=>{const s=document.createElement('script');s.src='escala.js?v=20261228c';s.onload=()=>ok(window.Escala);s.onerror=()=>{escLoad=null;s.remove();no(new Error('escala'))};document.head.appendChild(s)});
async function escala(){
  try{const M=await escArquivo();if(!ESC)ESC=M.cria({sb,esc,toast,agora,me:()=>me,visivel:()=>curView==='escala',mudou:avisoEscala});
    if(me&&await ESC.carregaMinha())avisoEscala()}catch(e){console.error(e)}
}
function avisoEscala(){
  const n=ESC&&me&&me.papel!=='admin'?ESC.abertas().length:0;
  $('#escAviso').classList.toggle('hidden',!n);$('#escAvisoTxt').textContent=n===1?'Você tem 1 convocação para responder.':`Você tem ${n} convocações para responder.`;
  if(ESC)ESC.atualiza();if(MA)MA.render();
}

/* ---------- problemas encontrados pela equipe ---------- */
let PROB=null,probLoad=null;
const probArquivo=()=>probLoad=probLoad||new Promise((ok,no)=>{const s=document.createElement('script');s.src='problemas.js?v=20270102b';s.onload=()=>ok(window.Problemas);s.onerror=()=>{probLoad=null;s.remove();no(new Error('problemas'))};document.head.appendChild(s)});
async function problemas(){
  try{const M=await probArquivo();if(!me)return;
    if(!PROB)PROB=M.cria({sb,esc,toast,agora,confirmar,novoId:newId,chales:LOCS.filter(l=>l.tipo==='chale'),me:()=>me,visivel:()=>curView==='problemas',hospedes:manLista,
      mudou:n=>{$('#navProb').textContent='Problemas'+(n?` (${n})`:'');if(MA)MA.render()},
      fotos:()=>MA&&MA.render(),
      urgente:l=>{if(me&&me.em_servico!==false&&!MA&&curView!=='cozinha'){beep();toast('Problema urgente: '+l.map(p=>p.local_nome).join(', '))}}});
    await PROB.carrega()}catch(e){console.error(e)}
}

/* ---------- lista de compras ---------- */
let COMP=null,compLoad=null;
const compArquivo=()=>compLoad=compLoad||new Promise((ok,no)=>{const s=document.createElement('script');s.src='compras.js?v=20270102a';s.onload=()=>ok(window.Compras);s.onerror=()=>{compLoad=null;s.remove();no(new Error('compras'))};document.head.appendChild(s)});
async function compras(){
  try{const M=await compArquivo();if(!me)return;
    if(!COMP)COMP=M.cria({sb,esc,toast,norm,agora,confirmar,novoId:newId,me:()=>me,visivel:()=>curView==='compras',diz:f=>diz(f.filter(Boolean).map(limpaFala)),
      voz:()=>ls.get('pda_lanca_voz',MA?'1':'')==='1',mudaVoz:()=>ls.set('pda_lanca_voz',ls.get('pda_lanca_voz',MA?'1':'')==='1'?'':'1'),
      cardapio:()=>CARDAPIO.flatMap(c=>c.i.map(it=>({n:it[0],c:c.c,foto:it[2]?CARD_IMG+it[2]:''}))),
      mudou:(n,u)=>{$('#navComp').textContent='Compras'+(n?` (${n}${u?' 🔴':''})`:'')}});
    await COMP.carrega()}catch(e){console.error(e)}
}
async function pedeCompra(){if(!COMP)await compras();if(COMP)COMP.abre();else toast('Não abriu. Confira a internet e toque de novo.')}

/* ---------- painel da cozinha ---------- */
// Arquivo à parte, carregado só quando a tela da cozinha é aberta.
let COZ=null,cozLoad=null;
const cozArquivo=()=>cozLoad=cozLoad||new Promise((ok,no)=>{const s=document.createElement('script');s.src='cozinha.js?v=20270101a';s.onload=()=>ok(window.Cozinha);s.onerror=()=>{cozLoad=null;s.remove();no(new Error('cozinha'))};document.head.appendChild(s)});
async function cozinha(){
  try{const M=await cozArquivo();if(!me)return;
    if(!COZ){COZ=M.cria({esc,agora,hhmm,NO_REST,daCozinha:n=>COZ_NOMES.has(n),pedidos:()=>ORD,inicioDoDia:startToday,visivel:()=>curView==='cozinha',recarrega:()=>me&&loadOrders(),
      marca:marcaCozinha,toca:beep,ligaSom,lanca:abreLancar,diz,limpa:limpaFala,temVoz:!!sint,somLigado:()=>!!audio&&audio.state==='running',
      fixo:()=>ls.get('pda_cozinha','')==='1',fixa:v=>ls.set('pda_cozinha',v?'1':''),sai:()=>{location.hash='painel'}});
      COZ.atualiza()}
    COZ.render()}catch(e){console.error(e);if(curView==='cozinha')$('#v-cozinha').innerHTML='<p class="muted">O painel da cozinha não carregou. Recarregue a página.</p>'}
}
// "comecei", "pronto" ou "desfazer": a hora é a do banco, que também recusa pedido já entregue ou cancelado
async function marcaCozinha(id,acao){
  let r;try{r=await sb.rpc('cozinha_marca',{p_id:id,p_acao:acao})}catch(e){r={error:e}}
  if(r.error){toast('Não salvou. Confira a internet e toque de novo.');return}
  const l=(r.data||[])[0];
  if(!l){toast('Este pedido já foi entregue ou cancelado.');await loadOrders();return}
  ORD[id]=fromDb(l,false);refresh();
}

/* ---------- lançar pedido direto ---------- */
// Pedido feito de boca, registrado pela equipe para entrar na mesma fila. Já entra como aceito por quem lançou.
let LAN=null,lanLoad=null;
const lanArquivo=()=>lanLoad=lanLoad||new Promise((ok,no)=>{const s=document.createElement('script');s.src='lancar.js?v=20270101a';s.onload=()=>ok(window.Lancar);s.onerror=()=>{lanLoad=null;s.remove();no(new Error('lancar'))};document.head.appendChild(s)});
async function abreLancar(){
  try{const M=await lanArquivo();
    if(!LAN)LAN=M.cria({esc,norm,toast,novoId:newId,locais:LOCS,envia:enviaLancado,diz:f=>diz(f.map(limpaFala)),
      voz:()=>ls.get('pda_lanca_voz',MA?'1':'')==='1',mudaVoz:()=>ls.set('pda_lanca_voz',ls.get('pda_lanca_voz',MA?'1':'')==='1'?'':'1'),
      itens:()=>CARDAPIO.flatMap(c=>c.i.map(it=>({n:it[0],p:it[1],c:c.c,foto:it[2]?CARD_IMG+it[2]:'',coz:COZ_NOMES.has(it[0])}))),
      maisPedidos:()=>{const n={};Object.values(ORD).forEach(o=>{if(o.status!=='cancelado')o.itens.forEach(i=>{if(COZ_NOMES.has(i.n))n[i.n]=(n[i.n]||0)+(+i.q||1)})});return Object.entries(n).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}});
    LAN.abre()}catch(e){console.error(e);toast('Não abriu. Confira a internet e toque de novo.')}
}
async function enviaLancado(id,loc,itens,obs){
  let r;try{r=await sb.rpc('lancar_pedido',{p_id:id,p_local:loc.id,p_itens:itens,p_obs:noRest(loc.tipo,'garcom')?NO_REST+(obs?'. '+obs:''):obs})}catch(e){r={error:e}}
  const l=(r.data||[])[0];
  if(r.error||!l){const m=String(r.error&&r.error.message||'');
    toast(m.includes('sem_estadia')?'Este chalé está sem check-in ativo. Escolha a mesa onde o hóspede está.':m.includes('cozinha_encerrada')?COZ_AVISO:m.includes('limite_envios')?'Muitos pedidos seguidos neste lugar. Espere um minuto.':'Não salvou. Confira a internet e toque de novo.');return false}
  ORD[id]=fromDb(l,false);refresh();toast('Está na fila: '+loc.nome);return true;
}
$('#lancarBtn').addEventListener('click',abreLancar);

/* ---------- router ---------- */
let primeiraRota=true;
async function route(){
  const abriu=primeiraRota;primeiraRota=false;
  // aparelho fixo na cozinha: o ícone do app abre direto a tela dela
  if(abriu&&/^#?(painel)?$/.test(location.hash)&&ls.get('pda_cozinha','')==='1'){location.replace('#cozinha');return}
  const h=decodeURIComponent(location.hash.slice(1)).split('/')[0]||'inicio';
  if(h==='entrar'){const c=decodeURIComponent(location.hash.slice(1)).split('/')[1]||'';return entrarCodigo(c,true)}
  if(h==='sair'){await pushOff();await sb.auth.signOut();me=null;location.hash='painel';return}
  const loc=LOCS.find(l=>l.id===h);
  let v=loc?'hospede':(VIEWS.includes(h)?h:'inicio');
  curLoc=loc||null;
  if(v==='instalar'&&!(me&&me.aprovado)){v=await ensureStaff()||'instalar';if(v==='painel')v='instalar'}
  if(STAFFV.includes(v)){
    if(!me||!me.aprovado)v=await ensureStaff()||v;
  }
  if(MA&&(v==='cozinha'||v==='instalar'||v==='escala'||v==='problemas'||v==='compras'))v='painel';
  curView=v;modoAudioEntrar(v);if(MA)MA.render();if(COZ)COZ.render();
  VIEWS.forEach(x=>$('#v-'+x).classList.toggle('hidden',x!==v));
  $('#nav').classList.toggle('hidden',!(me&&me.aprovado)||v==='hospede');
  $('#navEquipe').classList.toggle('hidden',!(me&&me.papel==='admin'));
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+v));
  $('#mode').textContent=v==='hospede'?'Pedido pelo celular':(me&&me.aprovado?'Equipe: '+me.nome:'');
  if(v==='hospede')renderGuest();
  if(v==='painel'){renderPanel();pushState().then(()=>MA&&MA.render());pushSync()}
  if(v==='cozinha')cozinha();
  if(v==='relatorio'){loadReport();renderReport()}
  if(v==='qrcodes')renderQR();
  if(v==='chales')loadChales();
  if(v==='equipe')loadEquipe();
  if(v==='problemas'){if(PROB)PROB.abre();else problemas().then(()=>PROB?PROB.atualiza():$('#v-problemas').innerHTML='<p class="muted">Os problemas não carregaram. Recarregue a página.</p>')}
  if(v==='compras'){if(COMP){COMP.atualiza();COMP.carrega()}else compras().then(()=>COMP?COMP.atualiza():$('#v-compras').innerHTML='<p class="muted">A lista não carregou. Recarregue a página.</p>')}
  if(v==='escala')escala().then(()=>ESC?ESC.abre():$('#v-escala').innerHTML='<p class="muted">A escala não carregou. Recarregue a página.</p>');
  window.scrollTo(0,0);
}
addEventListener('hashchange',route);

/* ---------- staff auth ---------- */
async function ensureStaff(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return 'login';
  const uid=session.user.id;
  let {data,error}=await sb.from('equipe').select('*').eq('user_id',uid).maybeSingle();
  if(!data){
    const nome=(ls.get('pda_nome_cad','')||session.user.email.split('@')[0]).slice(0,60);
    await sb.from('equipe').insert({user_id:uid,email:session.user.email,nome});
    ({data}=await sb.from('equipe').select('*').eq('user_id',uid).maybeSingle());
  }
  if(!data||!data.aprovado){me=data||null;return 'espera'}
  me=data;$('#staffName').textContent=me.nome;
  await modoAudio();
  somAuto();
  await loadOrders();subscribe();escala();problemas();compras();
  return null;
}
let signup=false;
$('#toggleSignup').addEventListener('click',e=>{e.preventDefault();signup=!signup;$('#nomeWrap').classList.toggle('hidden',!signup);$('#loginBtn').textContent=signup?'Criar cadastro':'Entrar';$('#toggleSignup').textContent=signup?'Já tenho cadastro: entrar':'Primeiro acesso? Criar cadastro';$('#loginTitle').textContent=signup?'Cadastro da equipe':'Acesso da equipe'});
$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();$('#loginMsg').textContent='Aguarde…';
  const email=$('#lEmail').value.trim(),password=$('#lSenha').value;
  if(signup){
    const nome=$('#lNome').value.trim();if(!nome){$('#loginMsg').textContent='Escreva seu nome.';return}
    ls.set('pda_nome_cad',nome);
    const {data,error}=await sb.auth.signUp({email,password,options:{data:{nome},emailRedirectTo:location.origin+location.pathname+'#painel'}});
    if(error){$('#loginMsg').textContent='Erro: '+error.message;return}
    if(!data.session){
      const r=await sb.auth.signInWithPassword({email,password});
      if(r.error){$('#loginMsg').textContent='Cadastro criado. Peça ao administrador para aprovar seu acesso na tela Equipe. Depois volte aqui e entre com seu e-mail e senha.';$('#toggleSignup').click();return}
    }
  }else{
    const {error}=await sb.auth.signInWithPassword({email,password});
    if(error){$('#loginMsg').textContent='E-mail ou senha incorretos, ou cadastro ainda não aprovado pelo administrador.';return}
  }
  $('#loginMsg').textContent='';route();
});
$('#esperaSair').addEventListener('click',()=>location.hash='sair');

/* ---------- orders (staff) ---------- */
async function loadOrders(){
  await acertaHora();
  const since=new Date(startToday()-7*864e5).toISOString();
  const n={};
  const p=await sb.from('pedidos').select('*').gte('criado_em',since).order('criado_em',{ascending:false}).limit(1000);
  // sem resposta, mantém o que já está na tela: apagar a lista faria parecer que não há pedidos
  if(p.error){if(MA)MA.semInternet();if(COZ)COZ.semInternet();return}
  (p.data||[]).forEach(r=>n[r.id]=fromDb(r,false));
  // manutenção ainda aberta, mesmo com mais de 7 dias; se a consulta falhar, mantém a que já estava na tela
  const mv=await sb.from('pedidos').select('*').eq('setor','manutencao').in('status',['novo','aceito']).lt('criado_em',since).limit(200);
  if(mv.error)Object.values(ORD).filter(o=>manAberta(o)&&!n[o.id]).forEach(o=>n[o.id]=o);else (mv.data||[]).forEach(r=>n[r.id]=fromDb(r,false));
  if(me.papel==='admin'){
    const o=await sb.from('ouvidoria').select('*').gte('criado_em',new Date(startToday()-30*864e5).toISOString()).order('criado_em',{ascending:false}).limit(500);
    (o.data||[]).forEach(r=>n[r.id]=fromDb(r,true));
  }
  ORD=n;refresh();if(curView==='relatorio')loadReport();
}
let chan=null;
function subscribe(){
  if(chan)return;
  chan=sb.channel('pda');
  chan.on('postgres_changes',{event:'*',schema:'public',table:'pedidos'},pl=>{if(pl.new&&pl.new.id){ORD[pl.new.id]=fromDb(pl.new,false);refresh()}});
  if(me.papel==='admin')chan.on('postgres_changes',{event:'*',schema:'public',table:'ouvidoria'},pl=>{if(pl.new&&pl.new.id){ORD[pl.new.id]=fromDb(pl.new,true);refresh()}});
  chan.on('postgres_changes',{event:'*',schema:'public',table:'problemas'},pl=>{if(PROB)PROB.recebe(pl.new)});
  chan.on('postgres_changes',{event:'*',schema:'public',table:'compras'},pl=>{if(COMP)COMP.recebe(pl.new)});
  chan.subscribe();
  setInterval(async()=>{if(me&&me.aprovado){const {data}=await sb.from('equipe').select('*').eq('user_id',me.user_id).maybeSingle();if(data){me=data;await modoAudio()}loadOrders();escala();problemas();compras()}},60000);
}
function refresh(){checkNew();if(MA)MA.atualiza();if(COZ)COZ.atualiza();if(curView==='painel')renderPanel();if(curView==='relatorio')renderReport();if(PROB)PROB.atualiza()}

/* ---------- guest ---------- */
const pulse=()=>ls.get('pda_nome','');
const myIds=()=>{try{return JSON.parse(ls.get('pda_meus','[]'))}catch(e){return[]}};
let mine={};// id -> {resumo,localNome,criadoEm,status,atendente}
try{mine=JSON.parse(ls.get('pda_meus_det','{}'))}catch(e){mine={}}
function saveMine(){const t0=startToday();for(const k in mine)if(mine[k].criadoEm<(mine[k].man&&!['entregue','cancelado'].includes(mine[k].status)?t0-7*864e5:t0))delete mine[k];ls.set('pda_meus_det',JSON.stringify(mine))}
function askPulse(after){
  $('#pulseIn').value=pulse();
  const d=$('#dlg');
  d.onclose=()=>{if(d.returnValue==='ok'){const v=$('#pulseIn').value.trim().replace(/\s+/g,' ').split(' ')[0].slice(0,30);if(v){ls.set('pda_nome',v);renderGuestHead();after&&after()}}};
  d.showModal();
}
function renderGuestHead(){$('#locName').textContent=curLoc.nome;$('#pulseBtn').textContent=pulse()||'Informar'}
function renderGuest(){
  renderGuestHead();
  closeCard();
  if(INSTAGRAM){$('#instaBtn').href='https://instagram.com/'+INSTAGRAM;$('#instaTxt').textContent='Poste suas fotos e marque @'+INSTAGRAM;$('#instaBtn').classList.remove('hidden')}
  $('#semEstadia').classList.add('hidden');$('#guestBody').classList.remove('hidden');
  if(curLoc.tipo==='chale'){const l=curLoc;sb.rpc('chale_ativo',{l:l.id}).then(({data,error})=>{if(curLoc!==l||error)return;$('#semEstadia').classList.toggle('hidden',!!data);$('#guestBody').classList.toggle('hidden',!data)})}
  renderAcesso(null);if(curLoc.tipo!=='chale')checkAcesso();
  $('#restNote').classList.toggle('hidden',curLoc.tipo!=='chale');$('#cartRest').classList.toggle('hidden',curLoc.tipo!=='chale');
  const secs=MENU.filter(s=>!s.tipos||s.tipos.includes(curLoc.tipo));
  const ok=x=>!x.tipos||x.tipos.includes(curLoc.tipo);
  $('#menu').innerHTML=secs.map(s=>`<div class="sec"><h3>${esc(s.sec)}</h3><div class="grid${s.setor==='garcom'&&s.itens.filter(ok).length>1?' g2':''}">${s.itens.filter(ok).map(i=>`<button class="item${s.setor==='garcom'?' hot':''}" data-k="${esc(s.setor+'|'+i.n)}"><b>${esc(i.n)}</b>${i.d?`<span class="small muted">${esc(curLoc.tipo==='chale'&&i.dChale||i.d)}</span>`:''}</button>`).join('')}</div></div>`).join('');
  $('#menu').querySelectorAll('.item').forEach(b=>b.addEventListener('click',()=>tap(MITEM[b.dataset.k],b)));
  renderMine();pollMine();
  if(!pulse())setTimeout(()=>askPulse(),300);
}
/* código do cliente (day use ou chalé) para mesas e praia */
const acTok=()=>ls.get('pda_acesso','')||null;
function renderAcesso(s){
  const falta=!!s&&!s.valido;
  $('#acOk').classList.toggle('hidden',!(s&&s.valido));
  if(s&&s.valido)$('#acOk').textContent='✓ '+s.rotulo+' · vale até '+fmtData(new Date(s.ate));
  $('#acBox').classList.toggle('hidden',!(falta&&s.exigir));
  $('#acAbrir').classList.toggle('hidden',!(falta&&!s.exigir));
  if(curLoc.tipo!=='chale'){$('#guestBody').classList.toggle('hidden',falta&&s.exigir);if(falta&&s.exigir)closeCard()}
}
async function checkAcesso(){
  const l=curLoc,t=acTok();
  const {data,error}=await sb.rpc('situacao_acesso',{p_token:t});
  if(curLoc!==l||error||!data)return;
  if(t&&!data.valido&&acTok()===t)ls.set('pda_acesso','');
  renderAcesso(data);
}
$('#acAbrir').addEventListener('click',()=>{$('#acAbrir').classList.add('hidden');$('#acBox').classList.remove('hidden');$('#acIn').focus()});
$('#acIn').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,4)});
$('#acForm').addEventListener('submit',async e=>{
  e.preventDefault();const c=$('#acIn').value;
  if(c.length!==4){$('#acMsg').textContent='O código tem 4 números.';return}
  $('#acMsg').textContent='Conferindo…';
  const {data,error}=await sb.rpc('usar_codigo',{p_codigo:c});
  if(error||!data){$('#acMsg').textContent='Não deu certo. Verifique o Wi‑Fi e tente de novo.';return}
  if(data.erro){$('#acMsg').textContent=data.erro==='bloqueado'?'Muitas tentativas. Fale com a recepção ou chame o garçom.':'Código errado ou vencido. Confira com a recepção.';return}
  ls.set('pda_acesso',data.token);$('#acIn').value='';$('#acMsg').textContent='';
  renderAcesso({...data,valido:true});toast('Tudo certo. Pode pedir!');
});
const erroEnvio=(m,limite,outro)=>{
  if(m.includes('sem_acesso')){checkAcesso();return 'Digite o código que a recepção entregou para você.'}
  if(m.includes('cozinha_encerrada')){acertaHora().then(()=>{if(!$('#cardView').classList.contains('hidden'))renderCard()});return COZ_AVISO+' Tire os pratos para enviar o resto.'}
  return m.includes('sem_estadia')?'Este chalé está sem hospedagem ativa. Fale com a recepção.':m.includes('limite_envios')?limite:outro};
function tap(it,btn){
  if(!it)return;
  if(!pulse()){askPulse(()=>tap(it,btn));return}
  if(noRest(curLoc.tipo,it.setor)){const d=$('#restDlg');d.returnValue='';d.onclose=()=>{if(d.returnValue==='ok')send([[it.n,1]],'')};d.showModal();return}
  if(!it.w){btn&&(btn.disabled=true,setTimeout(()=>btn.disabled=false,3000));send([[it.n,1]],'');return}
  $('#txtTitle').textContent=it.recado?'Recado para a recepção':it.sec+': '+it.n;
  $('#txtIn').value='';const d=$('#txtDlg');
  d.onclose=()=>{const t=$('#txtIn').value.trim().slice(0,300);if(d.returnValue!=='ok')return;if(!t){toast('Escreva o que precisa');return}
    it.recado?send([],t):send([[it.n,1]],t)};
  d.showModal();setTimeout(()=>$('#txtIn').focus(),50);
}
let sending=false;
async function send(itens,obs,forceSetor){
  if(!pulse()){askPulse(()=>send(itens,obs,forceSetor));return false}
  if(sending)return false;sending=true;
  try{
    const groups={};
    itens.forEach(([n,q,p])=>{const s=forceSetor||ITEMSETOR[n]||'garcom';(groups[s]=groups[s]||[]).push(p!=null?{n,q,p}:{n,q})});
    if(obs&&!itens.length)groups.recepcao=[];
    const rows=Object.keys(groups).map(s=>({id:newId(),local:curLoc.id,local_nome:curLoc.nome,tipo:curLoc.tipo,nome:pulse(),setor:s,itens:groups[s],obs:noRest(curLoc.tipo,s)?(NO_REST+(obs?'. '+obs:'')).slice(0,300):obs||'',acesso:acTok()}));
    const {error}=await sb.from('pedidos').insert(rows);
    if(error){const m=String(error.message||'');toast(erroEnvio(m,'Muitos pedidos seguidos. Espere um minuto.','Não foi possível enviar. Verifique o Wi‑Fi e tente de novo.'));return false}
    rows.forEach(r=>mine[r.id]={resumo:r.itens.length?r.itens.map(i=>i.q+'× '+i.n).join(', '):'Recado: '+r.obs,localNome:r.local_nome,criadoEm:agora(),status:'novo',atendente:'',rest:noRest(r.tipo,r.setor),card:doCard(r.itens),chama:soChama(r.tipo,r.setor,r.itens),man:r.setor==='manutencao'});
    saveMine();renderMine();
    toast(rows.some(r=>temPronto(r.tipo,r.setor,r.itens))?'Pedido enviado. Avisamos nesta tela quando estiver pronto.':rows.some(r=>noRest(r.tipo,r.setor))?'Pedido enviado. Esperamos você no restaurante!':rows.some(r=>doCard(r.itens))?'Pedido enviado. Acompanhe o preparo nesta tela.':rows.length>1?'Pedido enviado aos setores certos':'Pedido enviado. Aguarde a confirmação nesta tela.');
    return true;
  }finally{sending=false}
}
$('#pulseBtn').addEventListener('click',()=>askPulse());
const OTIPOS=['Reclamação','Sugestão','Elogio'];let otipo='Reclamação';
function renderOT(){$('#ouvTipos').innerHTML=OTIPOS.map(t=>`<button type="button" class="chip ${t===otipo?'on':''}" data-t="${t}">${t}</button>`).join('');$('#ouvTipos').querySelectorAll('.chip').forEach(b=>b.addEventListener('click',()=>{otipo=b.dataset.t;renderOT()}))}
$('#ouvBtn').addEventListener('click',()=>{
  if(!pulse()){askPulse(()=>$('#ouvBtn').click());return}
  renderOT();$('#ouvTxt').value='';const d=$('#ouvDlg');
  d.onclose=async()=>{const t=$('#ouvTxt').value.trim().slice(0,600);if(d.returnValue!=='ok'||!t)return;
    const r={id:newId(),local:curLoc.id,local_nome:curLoc.nome,tipo:curLoc.tipo,nome:pulse(),categoria:otipo,obs:t,acesso:acTok()};
    const {error}=await sb.from('ouvidoria').insert(r);
    if(error){const m=String(error.message||'');toast(erroEnvio(m,'Muitas mensagens seguidas. Espere alguns minutos.','Não foi possível enviar. Tente de novo.'));return}
    mine[r.id]={resumo:'Mensagem à administração ('+otipo+')',localNome:r.local_nome,criadoEm:agora(),status:'novo',atendente:''};saveMine();renderMine();
    toast('Enviado à administração. Obrigado!')};
  d.showModal()});
const STLABEL={novo:'Recebido',aceito:'Anotado, aguarde',pronto:'Pronto',entregue:'Entregue',cancelado:'Cancelado'};
const stTxt=o=>o.man&&o.status==='entregue'?'Resolvido':o.man&&o.status==='aceito'&&MHOSP[o.sit]?MHOSP[o.sit]:o.status==='aceito'?(o.card?'Preparando':o.rest?'Em atendimento':o.chama?'Garçom a caminho':STLABEL.aceito):STLABEL[o.status]||'';
// Etapas do pedido do cardápio. O app não sabe quanto falta, por isso a barra só se move, sem porcentagem nem tempo.
// Sem o toque "Pronto para servir", o pedido passa de Preparando direto para Entregue.
function etapas(o){
  if(!o.card||!['novo','aceito','pronto'].includes(o.status))return '';
  const nomes=['Anotado','Preparando',o.rest||o.status==='pronto'?'Pronto':'Entregue'];
  const feitas={novo:0,aceito:1,pronto:3}[o.status],atual=o.status==='aceito'?1:-1;
  return `<div class="etapas" role="img" aria-label="${o.status==='novo'?'Aguardando alguém anotar o pedido':'Etapa atual: '+(atual===1?'Preparando':'Pronto')}">${nomes.map((n,i)=>`<div class="${i<feitas?'ok':i===atual?'on':''}"><i></i><span>${n}</span></div>`).join('')}</div>`;
}
// O hóspede cancela só enquanto ninguém aceitou; o banco confere de novo. "rest" só existe em pedido, não em mensagem à administração.
const podeCancelar=o=>o.status==='novo'&&'rest' in o;
let mineHtml='';
function renderMine(){
  const list=Object.entries(mine).sort((a,b)=>b[1].criadoEm-a[1].criadoEm);
  const html=list.length?list.map(([id,o])=>`<div class="card" style="padding:12px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(o.resumo)}</b><span class="st ${esc(o.status)}">${stTxt(o)}</span></div>${etapas(o)}${o.status==='pronto'?`<div class="rest pronto">${o.rest?'Seu pedido está pronto! Venha ao restaurante e escolha uma mesa livre. Servimos você lá.':'Seu pedido está pronto! Já vamos levar até você.'}</div>`:''}<div class="small muted">${esc(o.localNome)}${o.rest?' · <b>servido no restaurante</b>':''} · pedido às ${hhmm(o.criadoEm)}${o.atendente&&o.status!=='novo'?' · '+esc(o.atendente):''}</div>${podeCancelar(o)?`<button type="button" class="canc" data-c="${esc(id)}">Cancelar pedido</button><div class="small muted" style="margin-top:6px">${o.card?'Você só pode cancelar antes de o preparo começar.':'Você só pode cancelar antes de a equipe começar a atender.'}</div>`:o.card&&o.status==='aceito'?'<div class="small muted">Já está em preparação, por isso não pode mais ser cancelado.</div>':''}</div>`).join(''):'<p class="muted">Nenhum pedido ainda.</p>';
  // a consulta roda a cada 10 s: só redesenha se algo mudou, para a barra não recomeçar
  if(html!==mineHtml){mineHtml=html;$('#mine').innerHTML=html}
}
$('#mine').addEventListener('click',e=>{
  const b=e.target.closest('button[data-c]');if(!b)return;const id=b.dataset.c,o=mine[id];if(!o)return;
  $('#cancResumo').textContent=o.resumo;const d=$('#cancDlg');d.returnValue='';
  d.onclose=()=>{if(d.returnValue==='ok')cancelaMeu(id)};
  d.showModal();
});
async function cancelaMeu(id){
  const {data,error}=await sb.rpc('cancelar_meu_pedido',{p_id:id});const o=mine[id];
  if(error||!data||!o){toast('Não foi possível cancelar. Verifique o Wi‑Fi e tente de novo.');return}
  o.status=data;saveMine();renderMine();
  toast(data==='cancelado'?'Pedido cancelado.':data==='entregue'?'Este pedido já foi entregue.':o.card?'Seu pedido já está em preparação e não pode mais ser cancelado.':'A equipe já está atendendo este pedido. Fale com ela para mudar.');
  pollMine();
}
function avisaPronto(rest){
  toast(rest?'Seu pedido está pronto! Venha ao restaurante.':'Seu pedido está pronto! Já vamos levar até você.');beep();
  try{navigator.vibrate&&navigator.vibrate([300,120,300])}catch(e){}
  $('#mine').scrollIntoView({behavior:'smooth',block:'center'});
}
// Com a tela bloqueada ou a página fechada o navegador para a consulta; ao voltar, confere na hora.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&curView==='hospede')pollMine()});
let pollT=null;
async function pollMine(){
  clearTimeout(pollT);
  const ids=Object.keys(mine).filter(k=>!['entregue','cancelado'].includes(mine[k].status)).slice(0,50);
  if(ids.length){
    const {data}=await sb.rpc('status_meus',{ids});
    let ficouPronto=null;
    (data||[]).forEach(r=>{if(mine[r.id]&&mine[r.id].status!=='cancelado'){if(r.status==='pronto'&&mine[r.id].status!=='pronto')ficouPronto=mine[r.id];mine[r.id].status=r.status;mine[r.id].atendente=r.atendente}});
    const mi=ids.filter(k=>mine[k]&&mine[k].man);
    if(mi.length){const r=await sb.rpc('manutencao_meus',{ids:mi});(r.data||[]).forEach(x=>{if(mine[x.id])mine[x.id].sit=x.situacao})}
    saveMine();if(curView==='hospede'){renderMine();if(ficouPronto)avisaPronto(ficouPronto.rest)}
  }
  if(curView==='hospede')pollT=setTimeout(pollMine,10000);
}


/* ---------- cardápio ---------- */
let cart={};// 'c-i' -> qtd
const PI=k=>{const [c,i]=k.split('-').map(Number);const it=CARDAPIO[c].i[i];return {n:it[0],p:it[1],img:it[2],d:it[3]}};
// A cozinha recebe pedidos das 07:00 às 21:00, hora da pousada. Bebidas, sorvetes e frigobar continuam. O banco confere de novo (trg_cozinha_pedidos):
// produto novo da cozinha entra também na função itens_cozinha().
const COZ_INI=7,COZ_FIM=21,COZ_CATS=['Porções','Almoço/Jantar','Saladas','Caldinhos','Café e lanches','Sobremesa'],COZ_FORA=['Café 500gr Don Quim (100% Arábico)'];
const daCozinha=k=>{const [c,i]=k.split('-').map(Number);return COZ_CATS.includes(CARDAPIO[c].c)&&!COZ_FORA.includes(CARDAPIO[c].i[i][0])};
const COZ_NOMES=new Set(CARDAPIO.flatMap((c,ci)=>c.i.filter((_,ii)=>daCozinha(ci+'-'+ii)).map(it=>it[0])));
const cozFechada=()=>{const h=new Date(agora()-FUSO_MS).getUTCHours();return h<COZ_INI||h>=COZ_FIM};
const COZ_AVISO='A cozinha encerrou às 21:00 e volta às 07:00.';
const norm=t=>t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
let cvCat=0;
function openCard(){
  if(!pulse()){askPulse(openCard);return}
  $('#cvLoc').textContent=curLoc.nome;$('#cvBusca').value='';
  $('#cardView').classList.remove('hidden');document.body.style.overflow='hidden';
  renderCats();renderCard();updBar();
  if(location.hash.indexOf('/cardapio')<0)history.pushState({cv:1},'',location.hash+'/cardapio');
}
function closeCard(){$('#cardView').classList.add('hidden');document.body.style.overflow=''}
addEventListener('popstate',()=>{if(!$('#cardView').classList.contains('hidden'))closeCard()});
function renderCats(){
  $('#cvCats').innerHTML=CARDAPIO.map((c,i)=>`<button type="button" class="chip ${i===cvCat?'on':''}" data-c="${i}">${esc(c.c)}</button>`).join('');
  $('#cvCats').querySelectorAll('.chip').forEach(b=>b.addEventListener('click',()=>{cvCat=+b.dataset.c;$('#cvBusca').value='';renderCats();renderCard();$('#cvList').scrollTop=0}));
  const on=$('#cvCats .chip.on');on&&on.scrollIntoView({block:'nearest',inline:'center'});
}
// Aviso no alto do cardápio: com a cozinha aberta, só nas categorias dela; fechada, sempre.
let cozEra=null;
function renderCoz(){
  const f=cozEra=cozFechada(),n=$('#cvCoz'),busca=$('#cvBusca').value.trim();
  n.classList.toggle('rest',f);
  n.classList.toggle('hidden',!f&&(!!busca||!COZ_CATS.includes(CARDAPIO[cvCat].c)));
  n.textContent=f?COZ_AVISO+' Bebidas, sorvetes e frigobar continuam disponíveis.':'A cozinha recebe pedidos das 07:00 às 21:00.';
}
// Tira do pedido o que a cozinha não faz mais e diz o que saiu. Devolve true se tirou algo.
function tiraCozinha(){
  const ks=cozFechada()?Object.keys(cart).filter(daCozinha):[];
  $('#cartCoz').classList.toggle('hidden',!ks.length);if(!ks.length)return false;
  $('#cartCoz').textContent=COZ_AVISO+' Tiramos do seu pedido: '+ks.map(k=>PI(k).n).join(', ')+'.';
  ks.forEach(k=>delete cart[k]);updBar();renderCard();return true;
}
// Com o cardápio aberto na virada das 21:00 ou das 07:00, a tela muda sozinha.
setInterval(()=>{if(curView==='hospede'&&!$('#cardView').classList.contains('hidden')&&cozFechada()!==cozEra){renderCard();if($('#cartDlg').open&&tiraCozinha())renderCart()}},10000);
function piRow(k){
  const it=PI(k),q=cart[k]||0,fora=daCozinha(k)&&cozFechada();
  return `<div class="pi${fora?' fora':''}" data-k="${k}"><img loading="lazy" alt="" src="${esc(CARD_IMG+it.img)}" onerror="this.style.visibility='hidden'"><div><div class="nm">${esc(it.n)}</div>${it.d?`<div class="small muted ds">${esc(it.d)}</div>`:''}<div class="pr">${brl(it.p)}</div></div>
  ${fora?'<div class="small enc">Volta<br>às 07:00</div></div>':`<div class="qty">${q?`<button type="button" data-d="-1" aria-label="Tirar um ${esc(it.n)}">−</button><span>${q}</span>`:''}<button type="button" class="add" data-d="1" aria-label="Adicionar ${esc(it.n)}">+</button></div></div>`}`;
}
function renderCard(){
  renderCoz();
  const t=norm($('#cvBusca').value.trim());
  let html='';
  if(t){
    CARDAPIO.forEach((c,ci)=>{const ks=c.i.map((it,ii)=>[it,ci+'-'+ii]).filter(([it])=>norm(it[0]+' '+it[3]+' '+c.c).includes(t)).map(x=>x[1]);if(ks.length)html+=`<h3>${esc(c.c)}</h3>`+ks.map(piRow).join('')});
    html=html||'<p class="muted" style="margin-top:20px">Nada encontrado. Tente outra palavra ou chame o garçom.</p>';
  }else{const c=CARDAPIO[cvCat];html=`<h3>${esc(c.c)}</h3>`+c.i.map((_,ii)=>piRow(cvCat+'-'+ii)).join('')}
  $('#cvList').innerHTML=html;
}
$('#cvList').addEventListener('click',e=>{
  const b=e.target.closest('button[data-d]');if(!b)return;
  const row=b.closest('.pi'),k=row.dataset.k;
  const n=(cart[k]||0)+(+b.dataset.d);
  if(n>0&&!cart[k]&&Object.keys(cart).length>=30){toast('Máximo de 30 produtos por pedido');return}
  if(n<=0)delete cart[k];else cart[k]=Math.min(n,50);
  row.outerHTML=piRow(k);updBar();
});
$('#cvBusca').addEventListener('input',renderCard);
$('#cvVoltar').addEventListener('click',()=>history.state&&history.state.cv?history.back():closeCard());
const cartTot=()=>Object.entries(cart).reduce((a,[k,q])=>a+PI(k).p*q,0);
function updBar(){
  const n=Object.values(cart).reduce((a,q)=>a+q,0);
  $('#cvVer').disabled=!n;
  $('#cvVer').textContent=n?`Ver pedido · ${n} ${n>1?'itens':'item'} · ${brl(cartTot())}`:'Seu pedido está vazio';
}
function renderCart(){
  const e=Object.entries(cart);
  $('#cartLoc').textContent=curLoc.nome+' · '+pulse();
  $('#cartList').innerHTML=e.map(([k,q])=>{const it=PI(k);return `<div class="ci" data-k="${k}"><div><div>${esc(it.n)}</div><div class="small muted">${brl(it.p)} cada · ${brl(it.p*q)}</div></div><div class="qty"><button type="button" data-d="-1" aria-label="Tirar um">−</button><span>${q}</span><button type="button" class="add" data-d="1" aria-label="Mais um">+</button></div></div>`}).join('')||'<p class="muted">Nada escolhido ainda.</p>';
  $('#cartTot').textContent=brl(cartTot());
}
$('#cartList').addEventListener('click',e=>{
  const b=e.target.closest('button[data-d]');if(!b)return;const k=b.closest('.ci').dataset.k;
  const n=(cart[k]||0)+(+b.dataset.d);if(n<=0)delete cart[k];else cart[k]=Math.min(n,50);
  renderCart();updBar();renderCard();
});
$('#cvVer').addEventListener('click',()=>{
  tiraCozinha();renderCart();const d=$('#cartDlg');
  d.onclose=async()=>{
    if(d.returnValue!=='ok')return;
    if(cozFechada()&&Object.keys(cart).some(daCozinha)){$('#cvVer').click();return}
    const e=Object.entries(cart);if(!e.length){toast('Escolha pelo menos um item');return}
    const itens=e.map(([k,q])=>{const it=PI(k);return [it.n,q,it.p]});
    const obs=$('#cartObs').value.trim().slice(0,300);
    if(curLoc.tipo==='chale')ligaSom();// o toque em Enviar libera o som do aviso de pronto
    const ok=await send(itens,obs,'garcom');
    if(ok){cart={};$('#cartObs').value='';updBar();history.state&&history.state.cv?history.back():closeCard()}
  };
  d.showModal();
});
$('#cardapioBtn').addEventListener('click',openCard);

/* ---------- panel ---------- */
let filt=ls.get('pda_setor','todos');
function renderSetores(){
  const opts={todos:'Todos da operação',...SETORES};
  if(!me||me.papel!=='admin')delete opts.administracao;
  if(!opts[filt])filt='todos';
  $('#setores').innerHTML=Object.entries(opts).map(([k,v])=>`<button class="chip ${k===filt?'on':''}" data-s="${k}">${k==='administracao'?'Ouvidoria (privado)':v}</button>`).join('');
  $('#setores').querySelectorAll('.chip').forEach(b=>b.addEventListener('click',()=>{filt=b.dataset.s;ls.set('pda_setor',filt);renderPanel()}));
}
let audio=null;
// mesmo formato do aviso de pedido em sw.js, para testar o som que o celular usa de verdade
async function testaAviso(){
  const reg=await navigator.serviceWorker.getRegistration();
  if(!reg||Notification.permission!=='granted')throw new Error('avisos desligados');
  await reg.showNotification('Teste de aviso',{body:'É assim que cada pedido novo vai tocar.',tag:'teste',renotify:true,requireInteraction:true,vibrate:[300,120,300,120,300],icon:'icon-192.png',badge:'icon-192.png',data:{url:'./#painel'}});
  setTimeout(()=>reg.getNotifications({tag:'teste'}).then(l=>l.forEach(n=>n.close())).catch(()=>{}),20000);
}
function ligaSom(){try{
  if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();audio.onstatechange=mostraSom}
  if(audio.state!=='running')audio.resume().catch(()=>{});
  mostraSom();
}catch(e){}}
function mostraSom(){const on=audio&&audio.state==='running';$('#soundBtn').textContent=on?'Som ligado ✓ · testar':'🔇 Toque para ligar o som';if(MA)MA.render()}
// som ligado por padrão para a equipe: tenta ao abrir e, se o navegador exigir um toque, liga no primeiro toque em qualquer lugar
const somAuto=()=>{if(me&&me.aprovado&&!(audio&&audio.state==='running'))ligaSom()};
document.addEventListener('click',somAuto,true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)somAuto()});
$('#soundBtn').addEventListener('click',()=>{ligaSom();if(!audio){toast('Som indisponível neste navegador');return}setTimeout(beep,150)});
function beep(){if(!audio||audio.state!=='running')return;const t=audio.currentTime;[0,.18,.36].forEach(d=>{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(.35,t+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d+.15);o.connect(g).connect(audio.destination);o.start(t+d);o.stop(t+d+.16)})}
// voz do celular, usada na cozinha e ao lançar pedido direto (o modo áudio tem a dele)
const sint=window.speechSynthesis||null;let falas=[];
if(sint)sint.getVoices();// alguns navegadores só carregam as vozes depois da primeira consulta
// minúsculas porque nome em maiúsculas pode ser soletrado
const limpaFala=s=>String(s).toLowerCase().replace(/\s*·\s*/g,', ').replace(/\s+-\s+/g,', ');
function diz(frases){
  if(!sint)return;sint.cancel();
  const vs=sint.getVoices()||[],l=v=>String(v.lang||'').replace('_','-').toLowerCase();
  const voz=vs.find(v=>l(v)==='pt-br'&&v.localService)||vs.find(v=>l(v)==='pt-br')||vs.find(v=>l(v).startsWith('pt'));
  // a lista guardada evita que o navegador descarte a fala no meio
  falas=frases.filter(Boolean).map(t=>{const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';if(voz)u.voice=voz;u.rate=.92;return u});
  falas.forEach(u=>sint.speak(u));
}
let seen=null,prontoVisto=null;
const inFilt=o=>filt==='todos'?OPS.includes(o.setor):o.setor===filt;
// o som toca para pedido de qualquer setor: o botão de setor filtra só o que aparece na tela
// a tela da cozinha tem os avisos dela: aqui não toca para bebida, toalha e outros setores
function checkNew(){
  if(curView==='cozinha'){seen=prontoVisto=null;return}
  const pr=Object.values(ORD).filter(comidaPronta);
  if(prontoVisto&&me&&me.em_servico!==false&&!MA){const n=pr.filter(o=>!prontoVisto.has(o.id));if(n.length){beep();toast('Comida pronta: '+n.map(o=>o.localNome).join(', '))}}
  prontoVisto=new Set(pr.map(o=>o.id));
  const ids=Object.values(ORD).filter(o=>o.status==='novo').map(o=>o.id);
  if(seen&&me&&me.em_servico!==false&&ids.some(i=>!seen.has(i))){beep();try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
  if(seen&&me&&me.em_servico!==false){
    const c=Object.values(ORD).filter(o=>o.cancHospEm&&seen.has(o.id));
    if(c.length)toast('O hóspede cancelou o pedido: '+c.map(o=>o.localNome).join(', '));
  }
  seen=new Set(ids);
}
// a cozinha marcou pronto e ninguém entregou ainda
const comidaPronta=o=>!!o.cozProntoEm&&['novo','aceito'].includes(o.status);
function tier(o){if(o.setor==='manutencao'&&manUlt(o))return 't2';const a=agora()-o.criadoEm;return a<5*60000?'t1':a<10*60000?'t2':'t3'}
// do mais novo para o mais antigo
const manHist=o=>o.manLog.length?`<div class="man">${[...o.manLog].reverse().map((r,i)=>`<div class="${i?'small muted':''}"><b>${esc(MSIT[r.s]||r.s)}</b>${r.t?': '+esc(r.t):''} <span class="small muted">${dataBr(r.em,{day:'2-digit',month:'2-digit'})} ${hhmm(r.em)}, ${esc(r.por)}</span></div>`).join('')}</div>`:'';
function ordCard(o){
  const rest=noRest(o.tipo,o.setor),obs=rest&&o.obs.startsWith(NO_REST)?o.obs.slice(NO_REST.length).replace(/^\. /,''):o.obs;
  const adm=o.setor==='administracao',canc=o.status==='cancelado';
  const age=Math.max(0,(o.status==='entregue'?o.entregueEm:agora())-o.criadoEm);
  const tot=o.itens.reduce((a,i)=>a+(i.p!=null?i.p*i.q:0),0);
  const items=o.itens.length?`${comidaPronta(o)?`<div class="rest pronto">Comida pronta há ${mins(Math.max(0,agora()-o.cozProntoEm))}. Buscar na cozinha agora</div>`:o.cozInicioEm&&o.status==='aceito'?`<div class="small"><b>A cozinha começou às ${hhmm(o.cozInicioEm)}</b></div>`:''}<ul>${o.itens.map(i=>`<li>${esc(i.q)}× ${esc(i.n)}${i.p!=null?' · '+brl(i.p*i.q):''}</li>`).join('')}</ul>${tot?`<div class="tot">Total ${brl(tot)}${o.status==='cancelado'?' · não lançar':' · lançar na Meep'}</div>`:''}`:'';
  const act=o.status==='novo'?`<button class="sea" data-a="aceitar" data-id="${esc(o.id)}">${adm?'Assumir':rest&&doCard(o.itens)?'Aceitar pedido':rest||soChama(o.tipo,o.setor,o.itens)?'Vou atender':'Anotado, aguarde'}</button><button data-a="cancelar" data-id="${esc(o.id)}">Cancelar</button>`
    :o.status==='aceito'&&temPronto(o.tipo,o.setor,o.itens)?`<button class="pri" data-a="pronto" data-id="${esc(o.id)}">Pronto para servir</button>`
    :o.status==='pronto'?`<button class="pri" data-a="entregar" data-id="${esc(o.id)}">Servido na mesa</button>`
    :o.status==='aceito'&&o.setor==='manutencao'?`<button class="sea" data-a="andamento" data-id="${esc(o.id)}">Informar situação</button><button class="pri" data-a="resolver" data-id="${esc(o.id)}">Resolvido</button>`
    :o.status==='aceito'?`<button class="pri" data-a="entregar" data-id="${esc(o.id)}">${adm?'Resolvido':'Entregue'}</button>`
    :o.status==='entregue'&&!adm&&me&&me.papel==='admin'?`<button data-a="cancelar" data-id="${esc(o.id)}">Cancelar</button>`:'';
  return `<div class="ord ${o.status==='entregue'||adm||canc?'':tier(o)}"><div class="top"><span class="where">${esc(o.localNome)}</span><span class="age">${canc?'cancelado às '+hhmm(o.cancHospEm):(o.status==='entregue'?'em ':'')+(o.setor==='manutencao'?idade(age):mins(age))}</span></div>
  <div class="small muted">${adm?'<b>Privado</b> · '+esc(o.categoria)+' · ':''}${esc(o.nome||'Sem nome')} · ${esc(SETORES[o.setor]||'')} · ${o.criadoEm<startToday()?dataBr(o.criadoEm,{day:'2-digit',month:'2-digit'})+' às ':''}${hhmm(o.criadoEm)}${o.atendente?' · '+esc(o.atendente):''}</div>${o.origem?`<div class="small"><b>${esc(o.origem)}</b>${o.pulseira?' · Pulseira '+esc(o.pulseira):''}</div>`:''}${rest?`<div class="rest${o.status==='pronto'?' pronto':''}">${o.status==='pronto'?'Pronto. Servir em mesa livre do restaurante quando o hóspede chegar':'Servir em mesa livre do restaurante, não no chalé'}</div>`:''}${items}${obs?`<div><i>“${esc(obs)}”</i></div>`:''}${manHist(o)}<div class="act">${act}</div></div>`;
}
function renderPanel(){
  if(MA){MA.render();return}
  renderSetores();
  $('#folgaAviso').classList.toggle('hidden',!(me&&me.em_servico===false));
  const t0=startToday();const isAdm=filt==='administracao';
  const all=Object.values(ORD).filter(o=>(isAdm||doDia(o,t0))&&inFilt(o));
  $('#hNovo').textContent=isAdm?'Abertas':'Novos';$('#hAceito').textContent=isAdm?'Em análise':'Em atendimento';$('#hEntregue').textContent=isAdm?'Resolvidas (30 dias)':'Entregues hoje';
  const by=s=>all.filter(o=>o.status===s);
  const nv=by('novo').sort((a,b)=>a.criadoEm-b.criadoEm),ac=[...by('aceito'),...by('pronto')].sort((a,b)=>comidaPronta(b)-comidaPronta(a)||a.criadoEm-b.criadoEm),en=by('entregue').sort((a,b)=>b.entregueEm-a.entregueEm).slice(0,15);
  $('#cNovo').textContent=nv.length;$('#cAceito').textContent=ac.length;$('#cEntregue').textContent=by('entregue').length;
  $('#lNovo').innerHTML=nv.map(ordCard).join('')||'<p class="muted small">Nenhum pedido esperando.</p>';
  const ca=all.filter(o=>o.cancHospEm).sort((a,b)=>b.cancHospEm-a.cancHospEm);
  $('#cancHosp').classList.toggle('hidden',!ca.length);$('#cCanc').textContent=ca.length;$('#lCanc').innerHTML=ca.slice(0,5).map(ordCard).join('');
  $('#lAceito').innerHTML=ac.map(ordCard).join('')||'<p class="muted small">Ninguém em atendimento.</p>';
  $('#lEntregue').innerHTML=en.map(ordCard).join('')||'<p class="muted small">Nada concluído ainda.</p>';
  document.querySelectorAll('#v-painel [data-a]').forEach(b=>b.addEventListener('click',()=>act(b.dataset.a,b.dataset.id)));
}
async function act(a,id){
  const o=ORD[id];if(!o)return;
  if(a==='andamento'||a==='resolver'){abreAndamento(id,a==='resolver'?'resolvido':'');return}
  const table=o.setor==='administracao'?'ouvidoria':'pedidos';
  if(a==='cancelar'&&o.status==='entregue'&&!confirmar(`Cancelar o pedido já entregue de ${o.localNome}? Ele sai do Relatório.`))return;
  let ch;// aceito_em e entregue_em são carimbados pelo banco (trigger carimba_horas)
  if(a==='aceitar')ch={status:'aceito',atendente:me.nome};
  if(a==='pronto')ch={status:'pronto'};
  if(a==='entregar')ch={status:'entregue',atendente:o.atendente||me.nome};
  if(a==='cancelar')ch={status:'cancelado',atendente:me.nome};
  const {data,error}=await sb.from(table).update(ch).eq('id',id).select().maybeSingle();
  const travou=error&&['cancelado_pelo_hospede','ja_entregue'].find(m=>String(error.message||'').includes(m));
  if(travou){// a tela estava desatualizada: busca a situação certa
    const r=await sb.from('pedidos').select('*').eq('id',id).maybeSingle();
    if(r.data){ORD[id]=fromDb(r.data,false);seen&&seen.delete(id);refresh()}
    toast(travou==='ja_entregue'?'Este pedido já foi entregue.'+(a==='cancelar'?' Só o administrador pode cancelar.':''):'O hóspede cancelou este pedido. Não precisa atender.');return;
  }
  if(error||!data){toast('Não salvou. Tente de novo.');return}
  ORD[id]=fromDb(data,table==='ouvidoria');refresh();
}

// Registro do andamento: situação por toque e, se a pessoa quiser, o que aconteceu por escrito. Resolvido exige dizer o que foi feito.
let man=null;
const avisaMan=t=>$('#manMsg').textContent=t;// o aviso comum ficaria atrás da janela aberta
function desenhaAndamento(){
  $('#manSit').innerHTML=Object.entries(MSIT).map(([k,t])=>`<button type="button" class="chip ${man.s===k?'on':''}" data-s="${k}" aria-pressed="${man.s===k}">${t}</button>`).join('');
  const f=man.s==='resolvido';$('#manFimBox').classList.toggle('hidden',!f);
  $('#manFim').innerHTML=MFIM.map(t=>`<button type="button" class="chip ${man.f===t?'on':''}" data-f="${t}" aria-pressed="${man.f===t}">${t}</button>`).join('');
  $('#manTxtLbl').textContent=f?'Quer contar mais? (opcional)':'O que aconteceu? (opcional)';
}
function abreAndamento(id,s){
  const o=ORD[id];if(!o)return;man={id,s,f:''};$('#manOnde').textContent=o.localNome+' · '+(o.itens.map(i=>i.n).join(', ')||'Manutenção');
  $('#manTxt').value='';avisaMan('');desenhaAndamento();$('#manDlg').showModal();
}
$('#manSit').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){man.s=b.dataset.s;avisaMan('');desenhaAndamento()}});
$('#manFim').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){avisaMan('');man.f=man.f===b.dataset.f?'':b.dataset.f;desenhaAndamento()}});
$('#manForm').addEventListener('submit',async e=>{
  if(e.submitter&&e.submitter.value==='x')return;
  e.preventDefault();const b=$('#manOk');if(b.disabled)return;
  if(!man.s){avisaMan('Escolha a situação.');return}
  const t=$('#manTxt').value.trim(),relato=(man.s==='resolvido'&&man.f?man.f+(t?'. '+t:''):t).slice(0,300);
  if(man.s==='resolvido'&&!relato){avisaMan('Toque no que foi feito ou escreva.');return}
  avisaMan('');b.disabled=true;const r=await marcaManutencao(man.id,man.s,relato);b.disabled=false;
  if(r==='erro')avisaMan('Não salvou. Confira a internet e tente de novo.');else $('#manDlg').close();
});
// 'ok', 'mudou' (já resolvido ou cancelado) ou 'erro' (nada foi salvo)
async function marcaManutencao(id,s,relato){
  let r;try{r=await sb.rpc('manutencao_marca',{p_id:id,p_situacao:s,p_relato:relato||''})}catch(e){r={error:e}}
  if(r.error){if(MA)toast('Não salvou. Tente de novo.');return 'erro'}
  const l=(r.data||[])[0];
  if(!l){toast('Este pedido já foi resolvido ou cancelado.');await loadOrders();return 'mudou'}
  ORD[id]=fromDb(l,false);refresh();if(!MA)toast(s==='resolvido'?'Manutenção resolvida':'Situação registrada');return 'ok';
}
// pedidos de manutenção dos hóspedes, mostrados também na aba Problemas para haver uma lista só de consertos
const manLista=()=>Object.values(ORD).filter(manAberta).sort((a,b)=>a.criadoEm-b.criadoEm).map(ordCard).join('');
document.addEventListener('click',e=>{const b=e.target.closest('#v-problemas [data-a]');if(b)act(b.dataset.a,b.dataset.id)});

/* ---------- report ---------- */
function bars(el,rows,fmt){const mx=Math.max(1,...rows.map(r=>r[1]));el.innerHTML=rows.length?rows.map(r=>`<div class="row"><span>${esc(r[0])}</span><span class="tr"><span class="fl" style="display:block;width:${(r[1]/mx*100).toFixed(1)}%"></span></span><span>${esc(fmt(r))}</span></div>`).join(''):'<p class="muted small">Sem dados ainda.</p>'}
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
// Período do relatório. "Hoje" usa o que o painel já tem; os outros buscam no banco, porque o painel só guarda 7 dias.
const REP_INI=Date.UTC(2026,11,1)+FUSO_MS;// primeiro mês com uso real (começou em 27/12/2026)
let rep={per:'hoje',mes:0,rows:{},chave:'',estado:'ok',ver:30};
const mesDe=(t,n)=>{const d=new Date(t-FUSO_MS);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1)+FUSO_MS};
const dataBr=(t,o)=>new Date(t).toLocaleDateString('pt-BR',{timeZone:FUSO,...o});
function repFaixa(){
  const h=startToday(),am=h+864e5;
  if(rep.per==='ontem')return {de:h-864e5,ate:h,nome:'Ontem'};
  if(rep.per==='7dias')return {de:h-6*864e5,ate:am,nome:'Últimos 7 dias'};
  if(rep.per==='mes'){const de=mesDe(agora(),rep.mes);return {de,ate:mesDe(agora(),rep.mes+1),nome:dataBr(de,{month:'long',year:'numeric'}).replace(/^./,c=>c.toUpperCase())}}
  return {de:h,ate:am,nome:'Hoje'};
}
async function loadReport(){
  if(rep.per==='hoje')return;
  const f=repFaixa(),chave=f.de+'-'+f.ate;
  if(rep.chave!==chave){rep.chave=chave;rep.rows={};rep.estado='carregando'}
  const n={};let erro=null;
  for(let i=0;;i+=1000){// o banco entrega no máximo 1000 linhas por vez
    let r;try{r=await sb.from('pedidos').select('*').gte('criado_em',new Date(f.de).toISOString()).lt('criado_em',new Date(f.ate).toISOString()).order('criado_em').order('id').range(i,i+999)}catch(e){r={error:e}}
    if(rep.chave!==chave)return;// a pessoa já trocou de período
    if(r.error){erro=r.error;break}
    r.data.forEach(x=>n[x.id]=fromDb(x,false));
    if(r.data.length<1000)break;
  }
  if(!erro){rep.rows=n;rep.estado='ok'}else if(rep.estado!=='ok')rep.estado='erro';
  if(curView==='relatorio')renderReport();
}
function repMuda(per,mes){rep.per=per;rep.mes=mes||0;rep.ver=30;loadReport();renderReport()}
$('#repPer').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)repMuda(b.dataset.p)});
$('#repAnt').addEventListener('click',()=>repMuda('mes',rep.mes-1));
$('#repProx').addEventListener('click',()=>repMuda('mes',rep.mes+1));
$('#repMais').addEventListener('click',()=>{rep.ver+=100;renderReport()});
$('#repDeNovo').addEventListener('click',()=>{rep.chave='';loadReport();renderReport()});
const SITUACAO={novo:'Esperando',aceito:'Em atendimento',pronto:'Pronto para servir',entregue:'Entregue',cancelado:'Cancelado'};
function renderReport(){
  const hoje=rep.per==='hoje',f=repFaixa();
  document.querySelectorAll('#repPer [data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===rep.per));
  $('#repMes').classList.toggle('hidden',rep.per!=='mes');
  if(rep.per==='mes'){$('#repMesNome').textContent=f.nome;$('#repAnt').disabled=f.de<=REP_INI;$('#repProx').disabled=rep.mes>=0}
  const pronto=hoje||(rep.estado==='ok'&&rep.chave===f.de+'-'+f.ate);
  $('#repCorpo').classList.toggle('hidden',!pronto);$('#repErro').classList.toggle('hidden',pronto||rep.estado!=='erro');
  if(!pronto){$('#repTitle').textContent=rep.estado==='erro'?f.nome:'Carregando…';if(rep.estado!=='erro'&&rep.chave!==f.de+'-'+f.ate)loadReport();return}
  $('#repInicio').classList.toggle('hidden',f.de>REP_INI+26*864e5||f.ate<=REP_INI);
  // o painel recebe as mudanças na hora, então vale mais que a última busca
  const tudo=Object.values(hoje?ORD:{...rep.rows,...ORD}).filter(o=>o.criadoEm>=f.de&&o.criadoEm<f.ate&&OPS.includes(o.setor));
  const all=tudo.filter(o=>o.status!=='cancelado'),canc=tudo.length-all.length;
  const done=all.filter(o=>o.entregueEm&&o.setor!=='manutencao');// conserto pode levar dias e distorceria o tempo de entrega
  const acc=all.filter(o=>o.aceitoEm);
  const tAcc=avg(acc.map(o=>o.aceitoEm-o.criadoEm)),tDone=avg(done.map(o=>o.entregueEm-o.criadoEm));
  const in10=done.length?Math.round(done.filter(o=>o.entregueEm-o.criadoEm<=600000).length/done.length*100):null;
  const late=hoje?all.filter(o=>!o.entregueEm&&o.setor!=='manutencao'&&agora()-o.criadoEm>600000).length:0;
  const ouv=Object.values(ORD).filter(o=>o.setor==='administracao'&&o.status==='novo').length;
  const np=all.length+(all.length===1?' pedido':' pedidos');
  $('#repTitle').textContent=all.length?(tDone!=null?`${f.nome}: ${np}, tempo médio de entrega ${mins(tDone)}`:`${f.nome}: ${np}, nenhum entregue ainda`):(hoje?'Nenhum pedido hoje ainda':`${f.nome}: nenhum pedido`);
  const k=[[hoje?'Pedidos hoje':'Pedidos no período',all.length],['Até alguém aceitar',mins(tAcc)],['Até entregar',mins(tDone)],['Entregues em até 10 min',in10==null?'—':in10+'%']];
  $('#kpis').innerHTML=k.map(x=>`<div class="card kpi"><span class="small muted">${x[0]}</span><b>${x[1]}</b></div>`).join('')
    +(late?`<div class="card kpi" style="grid-column:1/-1;border-color:var(--bad)"><span class="small" style="color:var(--bad)">Atrasados agora (mais de 10 min sem entrega)</span><b style="color:var(--bad)">${late}</b></div>`:'')
    +(hoje&&me&&me.papel==='admin'&&ouv?`<div class="card kpi" style="grid-column:1/-1"><span class="small muted">Ouvidoria aberta</span><b>${ouv}</b></div>`:'');
  // onde o tempo dos pratos é gasto: só conta pedido em que a cozinha tocou nos botões
  const et=[['Na fila da cozinha','criadoEm','cozInicioEm'],['No preparo','cozInicioEm','cozProntoEm'],['Pronto, esperando o garçom','cozProntoEm','entregueEm']]
    .map(([n,a,b])=>{const v=all.filter(o=>o[a]&&o[b]&&o[b]>=o[a]).map(o=>o[b]-o[a]);return [n,avg(v),v.length]}).filter(x=>x[2]);
  $('#repCoz').classList.toggle('hidden',!et.length);bars($('#byCoz'),et,r=>mins(r[1])+' · '+r[2]);
  const umDia=f.ate-f.de<=864e5;
  $('#repDias').classList.toggle('hidden',umDia);
  if(!umDia){
    const dd={};all.forEach(o=>{const d=Math.floor((o.criadoEm-FUSO_MS)/864e5);(dd[d]=dd[d]||[]).push(o)});
    bars($('#byDia'),Object.entries(dd).sort((a,b)=>b[0]-a[0]).map(([d,v])=>[dataBr(d*864e5+FUSO_MS,{weekday:'short',day:'2-digit',month:'2-digit'}),v.length]),r=>r[1]);
  }
  const st={};done.forEach(o=>{(st[o.atendente||'Sem nome']=st[o.atendente||'Sem nome']||[]).push(o.entregueEm-o.criadoEm)});
  bars($('#byStaff'),Object.entries(st).map(([k,v])=>[k,avg(v),v.length]).sort((a,b)=>a[1]-b[1]),r=>mins(r[1])+' · '+r[2]);
  const se={};all.forEach(o=>se[SETORES[o.setor]]=(se[SETORES[o.setor]]||0)+1);
  bars($('#bySetor'),Object.entries(se).sort((a,b)=>b[1]-a[1]),r=>r[1]);
  const lc={};all.forEach(o=>lc[o.localNome]=(lc[o.localNome]||0)+1);
  bars($('#byLoc'),Object.entries(lc).sort((a,b)=>b[1]-a[1]).slice(0,8),r=>r[1]);
  const it={};all.forEach(o=>o.itens.forEach(i=>it[i.n]=(it[i.n]||0)+(+i.q||1)));
  bars($('#byItem'),Object.entries(it).sort((a,b)=>b[1]-a[1]).slice(0,8),r=>r[1]);
  const li=tudo.sort((a,b)=>b.criadoEm-a.criadoEm);
  $('#repLista').innerHTML=li.slice(0,rep.ver).map(o=>`<div class="at"><div><b>${esc(o.localNome)}</b> <span class="small muted">${umDia?'':dataBr(o.criadoEm,{day:'2-digit',month:'2-digit'})+' às '}${hhmm(o.criadoEm)}</span><div class="small">${esc(o.itens.map(i=>(i.q>1?i.q+'x ':'')+i.n).join(', '))}</div>${manHist(o)}</div><div class="small at-d">${o.status==='entregue'&&o.entregueEm?'<b>'+(o.setor==='manutencao'?idade:mins)(o.entregueEm-o.criadoEm)+'</b>':esc(manUlt(o)&&o.status==='aceito'?MSIT[manUlt(o).s]:SITUACAO[o.status]||o.status)}${o.atendente?`<br><span class="muted">${esc(o.atendente)}</span>`:''}</div></div>`).join('')||'<p class="muted small">Sem dados ainda.</p>';
  $('#repListaTit').textContent=`Todos os atendimentos (${all.length}${canc?` e ${canc} cancelado${canc>1?'s':''}`:''})`;
  $('#repMais').classList.toggle('hidden',li.length<=rep.ver);
}

/* ---------- QR ---------- */
function renderQR(){
  const base=location.origin+location.pathname;
  $('#qrs').innerHTML=LOCS.map(l=>{const q=qrcode(0,'M');q.addData(base+'#'+l.id);q.make();return `<div class="qr"><b>${esc(l.nome)}</b>${q.createSvgTag({cellSize:4,margin:2,scalable:true})}<span>Conecte no Wi‑Fi e aponte a câmera para pedir</span></div>`}).join('');
  $('#qrs').querySelectorAll('svg').forEach(s=>{s.style.width='160px';s.style.height='160px';s.style.display='block';s.style.margin='6px auto'});
}

/* ---------- team (admin) ---------- */
async function loadEquipe(){
  if(!me||me.papel!=='admin'){$('#eqRows').innerHTML='<tr><td colspan="4">Só o administrador vê esta tela.</td></tr>';return}
  const {data}=await sb.from('equipe').select('*').order('criado_em');
  const ap=(data||[]).filter(r=>r.aprovado);const on=ap.filter(r=>r.em_servico!==false);
  $('#eqResumo').textContent=`· ${on.length} de ${ap.length} de plantão agora`+(on.length?': '+on.map(r=>r.nome).join(', '):'');
  $('#eqRows').innerHTML=(data||[]).map(r=>`<tr><td>${esc(r.nome)}</td><td>${/^equipe-/.test(r.email)?'<span class="muted">acesso por código</span>':esc(r.email)}</td><td>${r.aprovado?(r.papel==='admin'?'Administrador':r.papel==='recepcao'?'Recepção':'Aprovado'):'<b>Pendente</b>'}</td><td>${r.aprovado?(r.em_servico!==false?`<button class="sea" data-e="folga" data-u="${esc(r.user_id)}">De plantão ✓</button>`:`<button data-e="plantao" data-u="${esc(r.user_id)}">Folga</button>`):'—'}</td><td>${r.user_id===me.user_id?`<button data-e="acesso" data-u="${esc(r.user_id)}" data-n="${esc(r.nome)}">Entrar em outro aparelho</button>`:
    (r.aprovado?`<button data-e="acesso" data-u="${esc(r.user_id)}" data-n="${esc(r.nome)}">Novo acesso</button> <button data-e="bloquear" data-u="${esc(r.user_id)}">Bloquear</button> ${r.papel==='admin'?`<button data-e="equipe" data-u="${esc(r.user_id)}">Tirar admin</button>`:(r.papel==='recepcao'?`<button data-e="equipe" data-u="${esc(r.user_id)}">Tirar recepção</button>`:`<button data-e="recepcao" data-u="${esc(r.user_id)}">Tornar recepção</button> <button data-e="${r.modo_audio?'semaudio':'audio'}" data-u="${esc(r.user_id)}">${r.modo_audio?'Modo áudio ✓':'Modo áudio'}</button>`)+` <button data-e="admin" data-u="${esc(r.user_id)}">Tornar admin</button>`}`:`<button class="sea" data-e="aprovar" data-u="${esc(r.user_id)}">Aprovar</button>`)}</td></tr>`).join('');
  $('#eqRows').querySelectorAll('[data-e]').forEach(b=>b.addEventListener('click',async()=>{
    const u=b.dataset.u,e=b.dataset.e;let error;
    if(e==='acesso'){await gerarAcesso({user_id:u},b.dataset.n);return}
    if(e==='aprovar')({error}=await sb.rpc('aprovar_membro',{u}));
    else if(e==='folga'||e==='plantao')({error}=await sb.from('equipe').update({em_servico:e==='plantao'}).eq('user_id',u));
    else if(e==='audio'||e==='semaudio')({error}=await sb.from('equipe').update({modo_audio:e==='audio'}).eq('user_id',u));
    else{const ch=e==='bloquear'?{aprovado:false,papel:'equipe'}:{papel:e};({error}=await sb.from('equipe').update(ch).eq('user_id',u))}
    if(!error&&u===me.user_id&&(e==='folga'||e==='plantao'))me.em_servico=e==='plantao';
    if(error)toast('Não salvou');loadEquipe()}));
}


/* ---------- acesso por código ---------- */
const fmtCod=c=>c.slice(0,4)+' '+c.slice(4);
async function fnAcesso(body,auth){
  const r=await fetch(SB_URL+'/functions/v1/acesso',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,...(auth?{Authorization:'Bearer '+auth}:{})},body:JSON.stringify(body)});
  let j={};try{j=await r.json()}catch(_){}return {ok:r.ok,status:r.status,...j};
}
let entrando=false;
async function entrarCodigo(cod,viaLink){
  if(entrando)return;// o código é de uso único: um segundo toque gastaria uma tentativa à toa
  cod=String(cod).replace(/\D/g,'');
  // iPhone fora do app instalado: não gastar o código aqui (o app instalado não enxerga este login)
  if(viaLink&&isIOS&&!standalone){ls.set('pda_cod_ios',cod);history.replaceState(null,'','#instalar');me=null;showView('instalar');renderInstalar(cod);return}
  if(cod.length!==8){codMsg('O código tem 8 números. Confira e tente de novo.');if(viaLink)location.hash='login';return}
  codMsg('Entrando…');entrando=true;$('#codBtn').disabled=true;
  try{
    const r=await fnAcesso({acao:'entrar',codigo:cod});
    if(!r.ok||!r.token_hash){
      codMsg(r.status===429?'Muitas tentativas. Espere 10 minutos.':r.erro==='bloqueado_membro'?'Seu acesso está bloqueado. Fale com o administrador.':'Código errado, vencido ou já usado. Peça um novo ao administrador.');
      if(viaLink)history.replaceState(null,'','#login'),showView('login');return;
    }
    await sb.auth.signOut().catch(()=>{});
    const {error}=await sb.auth.verifyOtp({token_hash:r.token_hash,type:'magiclink'});
    if(error){codMsg('Não deu certo. Peça um novo código ao administrador.');return}
    ls.set('pda_cod_ios','');me=null;
    // o app instalado já abre em #painel: trocar o hash pelo mesmo valor não dispara hashchange, então chama route() direto
    history.replaceState(null,'',standalone?'#painel':'#instalar');
    await route();
    $('#codIn').value='';codMsg('');
  }catch(_){
    codMsg('A conexão falhou. Feche o aplicativo, abra de novo e, se ainda pedir o código, digite outra vez.');
    if(viaLink)history.replaceState(null,'','#login'),showView('login');
  }finally{entrando=false;$('#codBtn').disabled=false}
}
function codMsg(t){const el=$('#codMsg');if(el)el.textContent=t}
function showView(v){curView=v;VIEWS.forEach(x=>$('#v-'+x).classList.toggle('hidden',x!==v));$('#nav').classList.add('hidden')}
$('#codForm').addEventListener('submit',e=>{e.preventDefault();entrarCodigo($('#codIn').value,false)});
$('#codIn').addEventListener('input',e=>{const d=e.target.value.replace(/\D/g,'').slice(0,8);e.target.value=d.length>4?d.slice(0,4)+' '+d.slice(4):d});

let bip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e;if(curView==='instalar')renderInstalar()});
addEventListener('appinstalled',()=>{bip=null;ls.set('pda_instalado','1');if(curView==='instalar')renderInstalar()});
function renderInstalar(codIOS){
  $('#instNome').textContent=me&&me.nome?me.nome.split(' ')[0]:'equipe';
  const done=standalone||ls.get('pda_instalado','')==='1';
  const c=codIOS||ls.get('pda_cod_ios','');
  $('#instOk').classList.toggle('hidden',!done);
  $('#instAndroid').classList.toggle('hidden',done||isIOS||!bip);
  $('#instManual').classList.toggle('hidden',done||isIOS||!!bip);
  $('#instIOS').classList.toggle('hidden',done||!isIOS);
  $('#instCod').textContent=c?fmtCod(c):'(peça o código ao administrador)';
  const logado=!!(me&&me.aprovado);
  $('#inst2').classList.toggle('hidden',!logado||(isIOS&&!standalone));
  $('#instFim').classList.toggle('hidden',!logado);
  if(logado)pushState().then(()=>{$('#instPush').textContent=$('#pushBtn').textContent.includes('✓')?'🔔 Avisos ligados ✓':'🔔 Ligar avisos'});
}
$('#instBtn').addEventListener('click',async()=>{if(!bip)return;bip.prompt();const r=await bip.userChoice;bip=null;if(r.outcome==='accepted')ls.set('pda_instalado','1');renderInstalar()});
$('#instPush').addEventListener('click',()=>{$('#pushBtn').click();setTimeout(renderInstalar,2500)});
$('#instFim').addEventListener('click',()=>{location.hash='painel'});

$('#eqNovo').addEventListener('click',()=>{
  $('#txtTitle').textContent='Nome do funcionário';$('#txtIn').value='';$('#txtIn').placeholder='Ex.: Maria (cozinha)';
  const d=$('#txtDlg');const btn=d.querySelector('button.pri');const old=btn.textContent;btn.textContent='Cadastrar';
  d.onclose=async()=>{btn.textContent=old;$('#txtIn').placeholder='Conte o que precisa';if(d.returnValue!=='ok')return;
    const nome=$('#txtIn').value.trim().slice(0,30);if(!nome)return;await gerarAcesso({nome},nome)};
  d.showModal();
});
async function gerarAcesso(body,nome){
  const {data:{session}}=await sb.auth.getSession();if(!session){toast('Entre de novo');return}
  const r=await fnAcesso({acao:'criar',...body},session.access_token);
  if(!r.ok||!r.codigo){toast('Não foi possível gerar o acesso. Tente de novo.');return}
  const url=location.origin+location.pathname+'#entrar/'+r.codigo;
  const q=qrcode(0,'M');q.addData(url);q.make();
  $('#acQR').innerHTML=q.createSvgTag({cellSize:5,margin:1,scalable:true});
  $('#acNome').textContent=nome;$('#acCod').textContent=fmtCod(r.codigo);
  $('#acessoDlg').showModal();loadEquipe();
}


/* ---------- chalés: hospedagem ativa ---------- */
const pad=n=>String(n).padStart(2,'0');
const toLocalInput=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtData=d=>d.toLocaleString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
async function loadChales(){
  const [{data,error},ac]=await Promise.all([sb.from('estadias').select('*'),
    sb.from('acessos_cliente').select('id,codigo,tipo,local,nome,pulseira,ate,criado_em').gt('ate',new Date(agora()).toISOString()).order('criado_em',{ascending:false})]);
  if(error){$('#chRows').innerHTML='<p class="muted">Não carregou. Recarregue a página.</p>';return}
  const E=Object.fromEntries((data||[]).map(r=>[r.local,r]));const hoje=new Date(agora());
  const pode=!!me&&(me.papel==='admin'||me.papel==='recepcao');
  $('#chAviso').classList.toggle('hidden',pode);
  const cod=Object.fromEntries((ac.data||[]).filter(a=>a.tipo==='chale').map(a=>[a.local,a.codigo]));
  renderDayUse(ac,pode);loadExigencia();
  $('#chRows').innerHTML=LOCS.filter(l=>l.tipo==='chale').map(l=>{const e=E[l.id];const on=e&&e.ate&&new Date(e.ate)>hoje;
    return `<div class="ch ${on?'on':''}"><div><b>${esc(l.nome)}</b><div class="small ${on?'':'muted'}">${on?`✓ Ativo até ${esc(fmtData(new Date(e.ate)))}${e.hospede?' · '+esc(e.hospede):''}${cod[l.id]?` · Código <b>${esc(cod[l.id])}</b>`:''}`:'Sem hóspede: QR desligado'}</div>${PROB&&PROB.noLocal(l.id).length?`<a class="small" href="#problemas" style="color:var(--bad);font-weight:600">⚠ Problema aberto: ${esc(PROB.noLocal(l.id).map(p=>p.tipo).join(', '))}</a>`:''}${PROB&&PROB.ultima(l.id)?`<div class="small muted">${esc(PROB.ultima(l.id))}</div>`:''}</div>
    <div class="acts">${!pode?'':on?`<button data-a="mudar" data-l="${l.id}">Mudar check-out</button><button data-a="sair" data-l="${l.id}">Check-out agora</button>`:`<button class="pri" data-a="entrar" data-l="${l.id}">Check-in</button>`}</div></div>`}).join('');
  $('#chRows').querySelectorAll('[data-a]').forEach(b=>b.addEventListener('click',()=>acaoChale(b.dataset.a,b.dataset.l,E[b.dataset.l])));
}
async function acaoChale(a,l,e){
  const nome=LOCS.find(x=>x.id===l).nome;
  if(a==='sair'){if(!confirmar(`Encerrar a hospedagem do ${nome}? O QR do chalé desliga na hora.`))return;
    const {error}=await sb.from('estadias').upsert({local:l,ate:new Date(agora()).toISOString(),hospede:null,atualizado_por:me.user_id,atualizado_em:new Date(agora()).toISOString()});
    if(error)toast('Não salvou');loadChales();return}
  let d;if(e&&e.ate&&new Date(e.ate)>new Date(agora()))d=new Date(e.ate);else{d=new Date(agora());d.setDate(d.getDate()+1);d.setHours(12,0,0,0)}
  $('#ciNome').textContent=nome;$('#ciAte').value=toLocalInput(d);$('#ciHosp').value=a==='mudar'&&e?e.hospede||'':'';
  const dlg=$('#ciDlg');
  dlg.onclose=async()=>{if(dlg.returnValue!=='ok')return;const ate=new Date($('#ciAte').value);
    if(isNaN(ate)||ate<=new Date(agora())){toast('O check-out tem que ser depois de agora');return}
    if(ate-agora()>60*864e5){toast('Máximo de 60 dias');return}
    const {error}=await sb.from('estadias').upsert({local:l,ate:ate.toISOString(),hospede:$('#ciHosp').value.trim().slice(0,40)||null,atualizado_por:me.user_id,atualizado_em:new Date(agora()).toISOString()});
    if(error){toast('Não salvou');loadChales();return}
    toast('Check-in feito. O QR do chalé está ligado.');loadChales();
    const {data:c}=await sb.from('acessos_cliente').select('codigo').eq('tipo','chale').eq('local',l).gt('ate',new Date(agora()).toISOString()).maybeSingle();
    if(c)mostraCodigo(nome,c.codigo,'Para pedir nas mesas, na piscina e na praia. Vale até o check-out.')};
  dlg.showModal();
}
function confirmar(t){return window.confirm(t)}

/* ---------- day use: um código por cliente, das 09:00 às 18:00 do dia (o banco confere em abrir_day_use) ---------- */
const DU_CEDO='O day use abre às 09:00.',DU_TARDE='O day use de hoje venceu às 18:00. Abra amanhã, a partir das 09:00.';
const foraDoDayUse=()=>{const h=hhmm(agora());return h<'09:00'?DU_CEDO:h>='18:00'?DU_TARDE:''};
function mostraCodigo(nome,cod,txt){$('#cdNome').textContent=nome;$('#cdCod').textContent=cod;$('#cdTxt').textContent=txt;$('#cdDlg').showModal()}
function renderDayUse(ac,pode){
  $('#duNovo').classList.toggle('hidden',!pode);
  if(ac.error){$('#duRows').innerHTML='<p class="muted">Não carregou. Recarregue a página.</p>';return}
  const L=(ac.data||[]).filter(a=>a.tipo==='dayuse');
  $('#duRows').innerHTML=L.map(a=>`<div class="ch on"><div><b>${esc(a.nome)}</b><div class="small">Código <b>${esc(a.codigo)}</b>${a.pulseira?' · Pulseira '+esc(a.pulseira):''} · chegou às ${hhmm(a.criado_em)}</div></div><div class="acts">${pode?`<button data-du="${esc(a.id)}" data-n="${esc(a.nome)}">Encerrar</button>`:''}</div></div>`).join('')||'<p class="muted">Nenhum day use aberto hoje.</p>';
  $('#duRows').querySelectorAll('[data-du]').forEach(b=>b.addEventListener('click',async()=>{
    if(!confirmar(`Encerrar o day use de ${b.dataset.n}? O código para de funcionar na hora.`))return;
    const {error}=await sb.rpc('encerrar_day_use',{p_id:b.dataset.du});if(error)toast('Não salvou');loadChales()}));
}
$('#duNovo').addEventListener('click',()=>{
  const fora=foraDoDayUse();if(fora){toast(fora);return}
  $('#duNome').value='';$('#duPuls').value='';const d=$('#duDlg');d.returnValue='';
  d.onclose=async()=>{if(d.returnValue!=='ok')return;const nome=$('#duNome').value.trim();if(!nome){toast('Escreva o nome do cliente');return}
    const {data,error}=await sb.rpc('abrir_day_use',{p_nome:nome,p_pulseira:$('#duPuls').value.trim()||null});
    if(error||!data){const m=String(error&&error.message||'');toast(m.includes('day_use_cedo')?DU_CEDO:m.includes('day_use_encerrado')?DU_TARDE:'Não salvou. Tente de novo.');return}
    loadChales();mostraCodigo(data.nome,data.codigo,'Day use: vale só hoje, até as 18:00.')};
  d.showModal();
});
let exigir=false;
async function loadExigencia(){
  const adm=!!me&&me.papel==='admin';$('#exCard').classList.toggle('hidden',!adm);if(!adm)return;
  const {data}=await sb.rpc('situacao_acesso',{p_token:null});if(!data){$('#exCard').classList.add('hidden');return}
  exigir=data.exigir;
  $('#exTxt').textContent=exigir?'Ligado: nas mesas e na praia, só pede quem tem código válido.':'Desligado: qualquer pessoa com o QR code consegue pedir nas mesas e na praia. Ligue quando a recepção já estiver entregando os códigos.';
  $('#exBtn').textContent=exigir?'Desligar':'Ligar';$('#exBtn').className=exigir?'':'pri';
}
$('#exBtn').addEventListener('click',async()=>{
  if(!confirmar(exigir?'Deixar pedir sem código nas mesas e na praia?':'A partir de agora, só pede nas mesas e na praia quem tiver código. Ligar?'))return;
  const {error}=await sb.rpc('definir_exigencia',{p_exigir:!exigir});if(error)toast('Não salvou');loadExigencia()});

/* ---------- avisos (web push) ---------- */
const VAPID='BLKPoBc8o6seVPglRNg-2KZH25Zp176fp_1Ab2OQSGspsHP5Oc1M8nxZFxaXVBhuED5LqRWkEEgt_m1R924JyBE';
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const pushOk=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const b64u=s=>{const p='='.repeat((4-s.length%4)%4);const r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(r,c=>c.charCodeAt(0))};
function pushHint(t){const el=$('#pushHint');el.textContent=t||'';el.classList.toggle('hidden',!t)}
async function pushReg(){return navigator.serviceWorker.register('sw.js')}
// setor fixo em 'todos': quem recebe é decidido na função avisar (equipe de plantão), não pelo filtro da tela
async function pushSave(sub){
  const j=sub.toJSON();
  const {error}=await sb.from('push_subs').upsert({endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,setor:'todos',user_id:me.user_id},{onConflict:'endpoint'});
  return !error;
}
async function pushState(){
  if(!pushOk()||!me){$('#pushBtn').textContent='Ativar avisos no celular';return}
  try{const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();
    if(sub&&Notification.permission==='granted'){$('#pushBtn').textContent='Avisos ligados ✓';$('#pushBtn').classList.remove('pri')}
    else{$('#pushBtn').textContent='Ativar avisos no celular';$('#pushBtn').classList.add('pri')}}catch(e){}
}
async function pushSync(){
  if(!pushOk()||!me)return;
  try{const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();
    if(sub)pushHint(await pushSave(sub)?'Todo pedido, de qualquer setor, avisa neste celular enquanto você estiver de plantão. Pode bloquear o celular.':'Os avisos deste celular não foram confirmados. Toque no botão de avisos para ligar de novo.')}catch(e){}
}
async function pushOff(){
  try{if(!pushOk())return;const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();
    if(sub){await sb.from('push_subs').delete().eq('endpoint',sub.endpoint);await sub.unsubscribe()}}catch(e){}
}
// toda falha ao ligar os avisos abre esta janela, com o que fazer e um detalhe técnico para mandar numa foto
function pushAjuda(titulo,passos,erro){
  $('#avTit').textContent=titulo;
  $('#avPassos').replaceChildren(...passos.map(t=>{const l=document.createElement('li');l.textContent=t;return l}));
  $('#avDet').textContent=`Detalhe: ${isIOS?'iPhone':'outro aparelho'} · ${standalone?'aberto pelo ícone':'aberto no navegador'} · avisos ${pushOk()?'aceitos':'não aceitos'} · permissão ${'Notification' in window?Notification.permission:'nenhuma'}${erro?' · '+String(erro.name||'')+' '+String(erro.message||erro).slice(0,120):''}`;
  if(MA)MA.aviso('Os avisos não ligaram. Mostre o celular ao administrador.');
  const d=$('#avDlg');if(!d.open)d.showModal();
}
const REINSTALA=['Apague o ícone da pousada da Tela de Início, se já existir.','Abra pedidos.pontadaasa.com.br/#painel no Safari (a bússola azul).','Toque em Compartilhar (o quadrado com a seta para cima) e em "Adicionar à Tela de Início".','Se aparecer "Abrir como App da Web", deixe ligado. Toque em Adicionar.','Abra o app pelo ícone novo, entre de novo, toque em "Ativar avisos no celular" e em Permitir.'];
const noPrazo=(p,ms,oque)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('sem resposta: '+oque)),ms))]);
let ligandoAvisos=false;
$('#pushBtn').addEventListener('click',async()=>{
  if(ligandoAvisos)return;
  if(!pushOk()){
    if(isIOS)pushAjuda(standalone?'Este iPhone não aceitou os avisos':'No iPhone, os avisos só funcionam pelo ícone do app',standalone?['Confira se o iPhone está atualizado: precisa do iOS 16.4 ou mais novo.',...REINSTALA]:REINSTALA);
    else pushAjuda('Este navegador não recebe avisos',['Abra pedidos.pontadaasa.com.br/#painel no Chrome ou no Samsung Internet.','Toque em "Ativar avisos no celular" e em Permitir.']);
    return}
  ligandoAvisos=true;$('#pushBtn').textContent='Aguarde…';
  try{
    const perm=await noPrazo(Notification.requestPermission(),60000,'permissão');
    if(perm!=='granted'){
      if(isIOS)pushAjuda('Os avisos não foram permitidos',['Abra Ajustes → Notificações → Pedidos PdA e ligue "Permitir Notificações".','Volte ao app e toque de novo em "Ativar avisos no celular".','Se "Pedidos PdA" não aparecer nos Ajustes, instale o app de novo:',...REINSTALA]);
      else pushAjuda('Os avisos não foram permitidos',['Abra Configurações do celular → Notificações → Notificações do aplicativo.',standalone?'Escolha Pedidos PdA (ou o navegador) e ligue "Permitir notificações".':'Escolha o navegador que você usa e ligue "Permitir notificações".','Volte ao app e toque de novo em "Ativar avisos no celular".']);
      return}
    await noPrazo(pushReg(),15000,'registro');const reg=await noPrazo(navigator.serviceWorker.ready,15000,'serviço de avisos');
    const novo=()=>noPrazo(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPID)}),20000,'inscrição');
    let sub=await reg.pushManager.getSubscription(),salvo=!!sub&&await pushSave(sub);
    // sem registro, ou registro preso a outra pessoa que usou este celular: cria um novo
    if(!salvo){if(sub)await sub.unsubscribe();sub=await novo();salvo=await pushSave(sub)}
    if(!salvo)throw new Error('não salvou');
    await pushState();await pushSync();toast('Avisos ligados!');
    reg.showNotification('Avisos ligados ✓',{body:'É assim que cada pedido novo vai tocar.',icon:'icon-192.png',vibrate:[300,120,300]}).catch(()=>{});
  }catch(e){console.error(e);pushAjuda('Não consegui ligar os avisos',['Confira se o celular está com internet.','Feche o app por completo, abra de novo e toque em "Ativar avisos no celular".','Se continuar assim, mande uma foto desta tela para o administrador.'],e)}
  finally{ligandoAvisos=false;await pushState()}
});

/* ---------- boot ---------- */
setInterval(()=>{if(curView==='painel')renderPanel();if(curView==='cozinha'&&COZ)COZ.render();if(curView==='relatorio')renderReport();$('#clock').textContent='Atualizado '+new Date(agora()).toLocaleTimeString('pt-BR',{timeZone:FUSO})},15000);
const telaHospede=/^#(chale|restaurante|piscina|barco|redario|sinuca|cabana|praia)/.test(location.hash);
if('serviceWorker' in navigator&&!telaHospede)navigator.serviceWorker.register('sw.js').catch(()=>{});
sb.auth.onAuthStateChange((ev)=>{if(ev==='SIGNED_OUT'){me=null;const tinha=MA;if(MA){MA.desliga();MA=null}ESC=null;PROB=null;$('#escAviso').classList.add('hidden');if(chan){sb.removeChannel(chan);chan=null}ORD={};if(tinha)route()}});
const horaCerta=acertaHora();
// ao voltar para o app, confere a hora de novo: o relógio pode ter mudado
document.addEventListener('visibilitychange',()=>{if(!document.hidden)acertaHora().then(()=>{if(curView==='painel')renderPanel()})});
// a equipe só entra com a hora certa, para o login saber se o acesso venceu; o hóspede não espera
if(telaHospede)route();else horaCerta.then(route);
}
