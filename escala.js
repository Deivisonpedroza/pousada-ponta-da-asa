/* Escala da equipe. Administrador: monta a semana, convoca e vê as respostas. Funcionário: vê os próprios dias e responde.
   Carregado só para quem entrou no painel. Quem pode ver o quê é decidido pelo banco (políticas da tabela escala). */
(function(){
const FUNC={cozinha:'Cozinha',atendimento:'Atendimento',governanca:'Governança',lavanderia:'Lavanderia',servicos:'Serviços gerais'};
const TURNO={qualquer:'Dia ou noite',dia:'Só de dia',noite:'Só à noite'};
const podeNo=(p,t)=>!p.turno||p.turno==='qualquer'||p.turno===(t?'noite':'dia');
const SEM=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const DESCANSO=11*60,SEGUIDOS=6,JANELA=28;// 11 h entre um turno e outro; até 6 dias seguidos; rodízio olha 28 dias
const CSS=`
#v-escala .dia{margin-bottom:14px}#v-escala .dia.passou{opacity:.6}
#v-escala .dia h3{font-size:18px;display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}
#v-escala .tn{margin-top:10px;font-weight:600;font-size:14px}
#v-escala .pes{display:flex;width:100%;text-align:left;gap:10px;align-items:center;justify-content:space-between;margin-top:6px;border-left:6px solid var(--line)}
#v-escala .pes.sim{border-left-color:var(--ok)}#v-escala .pes.esp{border-left-color:var(--warn)}#v-escala .pes.nao{border-left-color:var(--bad)}
#v-escala .falta{color:var(--bad);font-weight:600;font-size:14px;margin-top:6px}
#v-escala .selo{font-size:13px;font-weight:700;white-space:nowrap;flex:none}
#v-escala .cv{border-left:6px solid var(--line);margin-bottom:12px}#v-escala .cv.esp{border-color:var(--coral)}#v-escala .cv.sim{border-left-color:var(--ok)}
#v-escala .cv .qd{font-family:Sora;font-weight:700;font-size:22px}#v-escala .cv .hr{font-size:30px;font-family:Sora;font-weight:700}
#v-escala .dois{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}#v-escala .dois button{min-height:60px;font-size:19px;font-weight:700}
#v-escala .vg{display:grid;grid-template-columns:minmax(0,1fr) 72px 72px;gap:8px;align-items:center;margin-top:6px}
#v-escala .di{display:inline-flex;min-height:40px;padding:6px 12px;margin:6px 6px 0 0;font-weight:600}#v-escala .di.falt{color:var(--bad);text-decoration:line-through}
#v-escala .tot2{font-family:Sora;font-weight:700;font-size:24px}
#v-escala .bar b{font-family:Sora}
@media(max-width:600px){#v-escala .stack tr{display:block}#v-escala .stack td{display:inline}#v-escala .stack td:first-child,#v-escala .stack td:last-child{display:block}#v-escala .stack td:not(:first-child):not(:nth-last-child(-n+2))::after{content:' ·\\a0'}}
#escDlg label{display:block;margin-top:10px}`;

/* ---------- datas: texto AAAA-MM-DD, sem depender do fuso do celular ---------- */
const mais=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const dow=d=>new Date(d+'T12:00:00Z').getUTCDay();
const segunda=d=>mais(d,-((dow(d)+6)%7));
const curto=d=>d.slice(8)+'/'+d.slice(5,7);
const min=h=>+h.slice(0,2)*60+ +h.slice(3,5);
const h5=h=>String(h).slice(0,5);
// horário partido: o segundo período é opcional
const sai=r=>r.fim2||r.fim;
const partes=r=>[[r.inicio,r.fim],...(r.inicio2?[[r.inicio2,r.fim2]]:[])];
const horario=r=>partes(r).map(([a,b])=>`${h5(a)} às ${h5(b)}`).join(' e ');
// alertas da jornada de quem é fixo: 8 h por dia e 44 h por semana (Constituição, art. 7º, XIII), 11 h entre dias e folga semanal (CLT, arts. 66 e 67)
function alertas(p){
  if(!p.fixo||!p.entrada)return [];
  const r={inicio:p.entrada,fim:p.saida,inicio2:p.entrada2,fim2:p.saida2};
  const m=partes(r).reduce((a,[i,f])=>a+min(f)-min(i),0),d=1440-min(sai(r))+min(r.inicio),s=m*(p.folga==null?7:6),h=x=>String(Math.round(x/6)/10).replace('.',',')+' h';
  return [m>480+60&&`${h(m)} por dia (limite: 8 h)`,d<DESCANSO&&`${h(d)} de descanso entre os dias (mínimo: 11 h)`,m>480+60&&s>44*60&&`${h(s)} por semana (limite: 44 h)`,p.folga==null&&'sem folga semanal'].filter(Boolean);
}
// horário de quem tem horário próprio; sem ele, vale o do turno
const dele=(p,ini,fim)=>p.entrada?{inicio:p.entrada,fim:p.saida,inicio2:p.entrada2||null,fim2:p.saida2||null}:{inicio:ini,fim,inicio2:null,fim2:null};
const vale=r=>r.situacao!=='cancelado'&&r.resposta!=='nao';

/* ---------- rodízio (sem tela, para poder testar) ----------
   Chama primeiro quem tem menos dias nos últimos 28; no empate, quem está há mais tempo sem vir. */
function sugere({pessoas,linhas,cfg,dias,agoraDia,agoraMin}){
  const L=linhas.map(r=>({...r})),novas=[];
  const de=(f,d)=>L.find(r=>r.funcionario===f&&r.dia===d);
  const vivo=(f,d)=>{const r=de(f,d);return r&&vale(r)?r:null};
  const turnoDe=r=>min(r.inicio)<min(cfg.turnos[1][0])?0:1;
  const total=(f,d)=>L.filter(r=>r.funcionario===f&&vale(r)&&r.dia>mais(d,-JANELA)&&r.dia<=dias[dias.length-1]).length;
  const naSemana=(f,d)=>{const s=segunda(d);return L.filter(r=>r.funcionario===f&&vale(r)&&r.dia>=s&&r.dia<=mais(s,6)).length};
  const seguidos=(f,d)=>{let n=1;for(let i=1;vivo(f,mais(d,-i));i++)n++;for(let i=1;vivo(f,mais(d,i));i++)n++;return n};
  const ultimo=(f,d)=>L.filter(r=>r.funcionario===f&&vale(r)&&r.dia<d).reduce((m,r)=>r.dia>m?r.dia:m,'');
  const noTurno=(f,t)=>L.filter(r=>r.funcionario===f&&vale(r)&&turnoDe(r)===t).length;
  // fixos com horário definido entram todos os dias, menos na folga; não ocupam as vagas dos diaristas
  for(const p of pessoas.filter(p=>p.fixo&&p.ativo&&p.entrada))for(const d of dias){
    if(d<agoraDia||(d===agoraDia&&min(p.entrada)<=agoraMin)||dow(d)===p.folga||de(p.id,d))continue;
    const r={dia:d,funcionario:p.id,inicio:p.entrada,fim:p.saida,inicio2:p.entrada2||null,fim2:p.saida2||null,situacao:'rascunho',resposta:null};L.push(r);novas.push(r);
  }
  for(const d of dias)for(const t of [0,1])for(const fn in FUNC){
    const [ini,fim]=cfg.turnos[t];
    if(d<agoraDia)continue;
    const time=pessoas.filter(p=>p.funcao===fn&&!p.fixo);
    let falta=(cfg.vagas[fn]||[0,0])[t]-time.filter(p=>{const r=vivo(p.id,d);return r&&turnoDe(r)===t}).length;
    while(falta-->0){
      const c=time.filter(p=>{
        if(!p.ativo||!podeNo(p,t)||de(p.id,d))return false;
        // diarista com horário próprio só entra no turno em que esse horário começa
        const h=dele(p,ini,fim);
        if(p.entrada&&turnoDe(h)!==t)return false;
        if(d===agoraDia&&min(h.inicio)<=agoraMin)return false;
        const a=vivo(p.id,mais(d,-1)),b=vivo(p.id,mais(d,1));
        if(a&&1440-min(sai(a))+min(h.inicio)<DESCANSO)return false;
        if(b&&1440-min(sai(h))+min(b.inicio)<DESCANSO)return false;
        return naSemana(p.id,d)<cfg.max_semana&&seguidos(p.id,d)<=SEGUIDOS;
      }).sort((x,y)=>total(x.id,d)-total(y.id,d)||ultimo(x.id,d).localeCompare(ultimo(y.id,d))||noTurno(x.id,t)-noTurno(y.id,t)||x.nome.localeCompare(y.nome));
      if(!c.length)break;
      const r={dia:d,funcionario:c[0].id,...dele(c[0],ini,fim),situacao:'rascunho',resposta:null};
      L.push(r);novas.push(r);
    }
  }
  return novas;
}
// trechos entre o começo do 1º turno e o fim do 2º em que não há ninguém escalado
function buracos(linhas,cfg){
  const r=[];let p=min(cfg.turnos[0][0]);const fim=min(cfg.turnos[1][1]);
  linhas.filter(vale).flatMap(partes).map(([i,f])=>[min(i),min(f)]).sort((a,b)=>a[0]-b[0]).forEach(([a,b])=>{if(a>p)r.push([p,Math.min(a,fim)]);p=Math.max(p,b)});
  if(p<fim)r.push([p,fim]);
  return r.filter(([a,b])=>b>a);
}

// quinzena do dia: de 1 a 15 ou de 16 ao fim do mês
function quinzena(d){
  const m=d.slice(0,8);if(+d.slice(8)<=15)return [m+'01',m+'15'];
  return [m+'16',new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7),0,12)).toISOString().slice(0,10)];
}
const reais=v=>'R$ '+Number(v).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');

function cria(c){
  const {sb,esc,toast}=c,$=s=>document.querySelector(s);
  if(!$('#escCss')){const s=document.createElement('style');s.id='escCss';s.textContent=CSS;document.head.appendChild(s)}
  const box=$('#v-escala');
  const hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const hoje=()=>new Date(c.agora()-3*36e5).toISOString().slice(0,10);
  const minAgora=()=>min(new Date(c.agora()-3*36e5).toISOString().slice(11,16));
  const quando=d=>d===hoje()?'Hoje':d===mais(hoje(),1)?'Amanhã':SEM[dow(d)][0].toUpperCase()+SEM[dow(d)].slice(1);
  let tela='escala',qz=null,DI=[],EQZ=[];// pagamento: quinzena aberta, diárias e convocações dela
  let sem=null,P=[],L=[],cfg=null,EQ=[],minha=[],sou=null,htmlMinha='',ocupado=false;
  const pessoa=id=>P.find(p=>p.id===id)||{nome:'?',apelido:'',funcao:''};
  const cham=p=>p.apelido||p.nome.split(' ')[0];
  const adm=()=>c.me()&&c.me().papel==='admin';

  /* ---------- funcionário ---------- */
  async function carregaMinha(){
    const f=await sb.from('funcionarios').select('*').eq('user_id',c.me().user_id).maybeSingle();
    if(f.error)return false;
    sou=f.data||null;
    if(!sou){minha=[];return true}
    const r=await sb.from('escala').select('*').eq('funcionario',sou.id).gte('dia',hoje()).order('dia',{ascending:true}).limit(60);
    if(r.error)return false;
    minha=(r.data||[]).filter(x=>x.situacao!=='rascunho'&&(x.dia>hoje()||min(sai(x))>minAgora()));return true;
  }
  const abertas=()=>minha.filter(r=>r.situacao==='convocado'&&!r.resposta&&!comecou(r));
  const comecou=r=>r.dia<hoje()||(r.dia===hoje()&&min(r.inicio)<=minAgora());
  async function responde(id,vai){
    const {error}=await sb.rpc('responder_convocacao',{p_id:id,p_vai:vai});
    await carregaMinha();
    if(error)return String(error.message||'').includes('convocacao_mudou')?'mudou':'erro';
    return 'ok';
  }
  function cartaoMeu(r){
    const s=r.situacao==='cancelado'?'canc':r.resposta||'esp',b=(v,cl,t)=>`<button class="${cl}" data-r="${v}" data-id="${esc(r.id)}">${t}</button>`;
    return `<div class="card cv ${s}"><div class="qd">${quando(r.dia)}, ${curto(r.dia)}</div><div class="hr">${partes(r).map(([a,b])=>`${h5(a)} às ${h5(b)}`).join('<br>')}</div>
      ${s==='canc'?'<b style="color:var(--bad)">Cancelado. Não precisa vir.</b>':s==='sim'?`<b style="color:var(--ok)">${sou&&sou.fixo?'✓ Seu horário':'✓ Você confirmou'}</b>`:s==='nao'?'<b class="muted">Você avisou que não pode</b>':'<b style="color:var(--warn)">Você está convocado(a). Pode vir?</b>'}
      ${s==='canc'||comecou(r)?'':s==='esp'?`<div class="dois">${b('sim','sea','✓ Vou')}${b('nao','','Não posso')}</div>`:`<div style="margin-top:8px">${s==='sim'?b('nao','','Não posso mais'):b('sim','','Agora posso ir')}</div>`}</div>`;
  }
  function renderMinha(){
    const v=minha.length?minha.map(cartaoMeu).join(''):`<div class="card"><b>${sou?'Você não está convocado(a) por enquanto.':'Seu nome ainda não foi ligado à escala.'}</b><p class="muted" style="margin:6px 0 0">${sou?'Quando for, aparece aqui o dia e o horário, e chega um aviso no celular.':'Peça ao administrador para ligar seu acesso ao seu nome na tela Escala.'}</p></div>`;
    const h=`<h2 style="font-size:28px;margin:8px 0">Minha escala</h2>${v}`;
    if(h!==htmlMinha||!box.querySelector('h2')){htmlMinha=h;box.innerHTML=h}
  }

  /* ---------- administrador ---------- */
  async function carrega(){
    const de=mais(sem,-JANELA),ate=mais(sem,7);
    const [p,l,k,e]=await Promise.all([sb.from('funcionarios').select('*').order('nome',{ascending:true}),
      sb.from('escala').select('*').gte('dia',de).lte('dia',ate).limit(1000),sb.from('escala_config').select('*').maybeSingle(),sb.from('equipe').select('*').order('nome',{ascending:true})]);
    if(p.error||l.error||k.error||!k.data)return false;
    P=p.data||[];L=l.data||[];cfg=k.data;EQ=(e.data||[]).filter(x=>x.aprovado);return true;
  }
  const dias=()=>Array.from({length:7},(_,i)=>mais(sem,i));
  const doDia=d=>L.filter(r=>r.dia===d&&r.situacao!=='cancelado').sort((a,b)=>a.inicio.localeCompare(b.inicio)||pessoa(a.funcionario).funcao.localeCompare(pessoa(b.funcionario).funcao));
  const estado=r=>r.situacao==='rascunho'?['','não avisado','var(--mut)']:r.resposta==='sim'&&pessoa(r.funcionario).fixo?(!pessoa(r.funcionario).user_id&&!r.whats_em?['esp','falta avisar','var(--warn)']:['sim','fixo','var(--ok)']):r.resposta==='sim'?['sim','✓ vai','var(--ok)']:r.resposta==='nao'?['nao','✕ não pode','var(--bad)']:!pessoa(r.funcionario).user_id&&!r.whats_em?['esp','falta avisar','var(--warn)']:['esp','sem resposta','var(--warn)'];
  const linha=r=>{const p=pessoa(r.funcionario),[cl,t,cor]=estado(r);
    return `<button class="pes ${cl}" data-x="linha" data-id="${esc(r.id)}"><span><b>${esc(cham(p))}</b> <span class="small muted">${esc(FUNC[p.funcao]||'')}${!r.inicio2&&cfg.turnos.some(t=>t[0]===h5(r.inicio)&&t[1]===h5(r.fim))?'':` · ${horario(r)}`}</span></span><span class="selo" style="color:${cor}">${t}</span></button>`};
  function faltas(d,t){
    const L1=doDia(d).filter(vale).filter(r=>(min(r.inicio)<min(cfg.turnos[1][0])?0:1)===t&&!pessoa(r.funcionario).fixo);
    return Object.keys(FUNC).map(f=>[f,(cfg.vagas[f]||[0,0])[t]-L1.filter(r=>pessoa(r.funcionario).funcao===f).length]).filter(x=>x[1]>0);
  }
  function cartaoDia(d){
    const R=doDia(d),passou=d<hoje(),b=passou?[]:buracos(R,cfg);
    return `<div class="card dia ${passou?'passou':''}"><h3><span>${quando(d)}, ${curto(d)}</span>${passou?'':b.length?`<span class="small" style="color:var(--bad)">Sem ninguém: ${b.map(([x,y])=>hm(x)+' às '+hm(y)).join(', ')}</span>`:'<span class="small" style="color:var(--ok)">✓ coberto</span>'}</h3>
      ${[0,1].map(t=>{const rs=R.filter(r=>(min(r.inicio)<min(cfg.turnos[1][0])?0:1)===t),f=passou?[]:faltas(d,t);
        return `<div class="tn">${cfg.turnos[t][0]} às ${cfg.turnos[t][1]}</div>${rs.map(linha).join('')||'<span class="small muted">Ninguém escalado.</span>'}${f.length?`<div class="falta">Falta: ${f.map(([k,n])=>n+' '+FUNC[k].toLowerCase()).join(', ')}</div>`:''}`}).join('')}
      ${passou?'':`<button data-x="add" data-d="${d}" style="margin-top:10px;width:100%">+ Colocar alguém</button>`}</div>`;
  }
  function render(){
    if(!adm()){renderMinha();return}
    if(tela==='pag'){renderPag();return}
    const D=dias(),ini=D[0],fim=D[6],rasc=L.filter(r=>r.situacao==='rascunho'&&r.dia>=hoje()&&r.dia>=ini&&r.dia<=fim);
    const conta=id=>L.filter(r=>r.funcionario===id&&vale(r)&&r.dia>mais(fim,-JANELA)&&r.dia<=fim).length;
    const nestaSem=id=>L.filter(r=>r.funcionario===id&&vale(r)&&r.dia>=ini&&r.dia<=fim).length;
    const sel=[...P].sort((a,b)=>(b.ativo-a.ativo)||(b.fixo-a.fixo)||a.funcao.localeCompare(b.funcao)||a.nome.localeCompare(b.nome));
    const novos=!P.length;
    box.innerHTML=`<h2 style="font-size:28px;margin:8px 0">Escala da equipe</h2>${abas()}
      <div class="bar"><button data-x="ant" aria-label="Semana anterior">‹</button><b>${curto(ini)} a ${curto(fim)}</b><button data-x="prox" aria-label="Próxima semana">›</button></div>
      <div class="bar"><button data-x="sugerir" class="${rasc.length?'':'pri'}" ${fim<hoje()||novos?'disabled':''}>Sugerir a semana</button>
        <button data-x="convocar" class="pri" ${rasc.length?'':'disabled'}>Convocar${rasc.length?' ('+rasc.length+')':''}</button>
        <button data-x="grupo">Copiar para o grupo</button></div>
      <p class="small muted" style="margin-top:0">A sugestão chama primeiro quem trabalhou menos nos últimos 28 dias e deixa 11 horas de descanso entre um turno e outro. Ninguém é avisado antes de você tocar em <b>Convocar</b>. Toque num nome para mudar.</p>
      ${P.filter(p=>p.ativo&&alertas(p).length).map(p=>`<div class="card" role="note" style="border-color:var(--bad);margin-bottom:12px"><b style="color:var(--bad)">Atenção à jornada: ${esc(cham(p))}</b><div class="small">${alertas(p).join(' · ')}</div></div>`).join('')}
      ${D.map(cartaoDia).join('')}
      <h2 style="font-size:24px;margin:24px 0 8px">Funcionários</h2>
      <button data-x="novo" class="pri" style="margin-bottom:8px">+ Novo funcionário</button>
      <div class="scroll"><table class="stack"><thead><tr><th>Nome</th><th>Chamado de</th><th>Função</th><th>Tipo</th><th>Nesta semana</th><th>28 dias</th><th>App</th><th></th></tr></thead><tbody>${sel.map(p=>`<tr${p.ativo?'':' style="opacity:.55"'}><td><b>${esc(p.nome)}</b></td><td>${esc(p.apelido||'—')}</td><td>${esc(FUNC[p.funcao])}</td><td>${p.fixo?`Fixo · ${p.entrada?horario({inicio:p.entrada,fim:p.saida,inicio2:p.entrada2,fim2:p.saida2}):'<b style="color:var(--bad)">sem horário</b>'} · ${p.folga==null?'<b style="color:var(--bad)">sem folga</b>':'folga '+SEM[p.folga]}`:'Diarista'+(podeNo(p,0)&&podeNo(p,1)?'':' · '+TURNO[p.turno].toLowerCase())+(p.entrada?' · '+horario({inicio:p.entrada,fim:p.saida,inicio2:p.entrada2,fim2:p.saida2}):'')}${p.ativo?'':' · inativo'}</td><td>${nestaSem(p.id)} ${nestaSem(p.id)===1?'dia':'dias'} na semana</td><td>${conta(p.id)} em 28 dias</td><td>${p.user_id?'✓ recebe no app':'só WhatsApp'}</td><td><button data-x="editar" data-id="${esc(p.id)}">Editar</button></td></tr>`).join('')||'<tr><td colspan="8">Nenhum funcionário cadastrado.</td></tr>'}</tbody></table></div>
      <details class="card" style="margin:16px 0"><summary><b>Turnos e quantas pessoas por função</b></summary>
        <p class="small muted">Os fixos entram todos os dias, no horário deles, além destas vagas. O horário e a folga ficam em Funcionários, no botão Editar.</p>
        <div class="vg small muted"><span></span><span>Manhã</span><span>Noite</span></div>
        ${Object.entries(FUNC).map(([k,n])=>`<div class="vg"><span>${n}</span>${[0,1].map(t=>`<input type="number" min="0" max="9" inputmode="numeric" data-v="${k}" data-t="${t}" value="${(cfg.vagas[k]||[0,0])[t]}" aria-label="${n}, ${t?'noite':'manhã'}">`).join('')}</div>`).join('')}
        ${[0,1].map(t=>`<div class="vg" style="grid-template-columns:minmax(0,1fr) 120px 120px"><span>Turno da ${t?'noite':'manhã'}</span>${[0,1].map(i=>`<input type="time" data-h="${t}" data-i="${i}" value="${cfg.turnos[t][i]}" aria-label="${i?'Fim':'Começo'} do turno da ${t?'noite':'manhã'}">`).join('')}</div>`).join('')}
        <div class="vg" style="grid-template-columns:minmax(0,1fr) 72px"><span>Máximo de dias por semana para cada diarista</span><input type="number" min="1" max="6" id="escMax" value="${cfg.max_semana}"></div>
        <button data-x="cfg" class="pri" style="margin-top:12px">Salvar</button></details>
      <dialog id="escDlg"></dialog>`;
  }
  async function abre(){
    if(!adm()){await carregaMinha();if(c.visivel())renderMinha();return}
    if(!sem)sem=segunda(hoje());
    if(!await carrega()||(tela==='pag'&&!await carregaPag())){box.innerHTML='<p class="muted">A escala não carregou. Recarregue a página.</p>';return}
    if(c.visivel())render();
  }
  function dialogo(h,fn){
    const d=$('#escDlg');d.innerHTML=`<form method="dialog">${h}</form>`;d.returnValue='';
    d.onclose=()=>{if(d.returnValue&&d.returnValue!=='cancel')fn(d.returnValue,d)};d.showModal();
  }
  const pe=(ok)=>`<div style="display:flex;gap:8px;margin-top:14px"><button value="cancel" formnovalidate>Fechar</button><button class="pri" value="ok" style="flex:1">${ok}</button></div>`;
  const dois=(a,b,x,y)=>`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="small muted">Volta (se houver)<input type="time" id="${x}" value="${a?h5(a):''}"></label><label class="small muted">Saída final<input type="time" id="${y}" value="${b?h5(b):''}"></label></div>`;
  const horas=(a,b,a2,b2)=>`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="small muted">Entrada<input type="time" id="xI" value="${h5(a)}" required></label><label class="small muted">Saída<input type="time" id="xF" value="${h5(b)}" required></label></div>${dois(a2,b2,'xI2','xF2')}`;
  const lidas=()=>{const i=$('#xI').value,f=$('#xF').value;if(!i||!f||min(f)<=min(i)){toast('A saída tem que ser depois da entrada, no mesmo dia');return null}
    const i2=$('#xI2').value||null,f2=$('#xF2').value||null;if(!i2!==!f2||(i2&&(min(i2)<=min(f)||min(f2)<=min(i2)))){toast('Confira o segundo período');return null}
    return {inicio:i,fim:f,inicio2:i2,fim2:f2}};
  const salvou=e=>{if(e)toast('Não salvou. Tente de novo.');return !e};
  const proximas=id=>L.filter(r=>r.funcionario===id&&r.situacao==='convocado'&&r.resposta!=='nao'&&!(r.dia<hoje()||(r.dia===hoje()&&min(sai(r))<=minAgora()))).sort((a,b)=>a.dia.localeCompare(b.dia));
  const textoWhats=(p,R)=>`Pousada Ponta da Asa\n\nOlá, ${cham(p)}! ${p.fixo?'Seu horário de trabalho':'Convocação de trabalho'}:\n${R.map(r=>`• ${SEM[dow(r.dia)]}, ${curto(r.dia)}, das ${horario(r).replace(' e ',' e das ')}`).join('\n')}${p.fixo?'':'\n\nResponda SIM se você vem ou NÃO se não pode.'}`;
  const textoGrupo=()=>`Escala da equipe, ${curto(sem)} a ${curto(mais(sem,6))}\n\n`+dias().filter(d=>d>=hoje()).map(d=>`*${SEM[dow(d)][0].toUpperCase()+SEM[dow(d)].slice(1)}, ${curto(d)}*\n`+(doDia(d).filter(r=>vale(r)&&r.situacao==='convocado').map(r=>`${horario(r)}: ${cham(pessoa(r.funcionario))}`).join('\n')||'Ninguém convocado')).join('\n\n');

  function editaLinha(r){
    const p=pessoa(r.funcionario),conv=r.situacao==='convocado',passou=r.dia<hoje();
    dialogo(`<h3 style="font-size:20px">${esc(cham(p))}</h3><p class="small muted" style="margin:4px 0">${esc(FUNC[p.funcao])} · ${SEM[dow(r.dia)]}, ${curto(r.dia)}</p>
      ${conv&&r.resposta!=='nao'&&!passou?`<button value="whats" formnovalidate class="sea" style="width:100%;margin-top:6px">Avisar pelo WhatsApp</button>`:''}
      ${conv?`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><button value="sim" formnovalidate>Confirmou</button><button value="nao" formnovalidate>Não pode</button></div>`:''}
      ${passou?'':horas(r.inicio,r.fim,r.inicio2,r.fim2)}
      ${passou?'':`<button value="tirar" formnovalidate style="width:100%;margin-top:12px;color:var(--bad)">${conv?'Cancelar a convocação':'Tirar da escala'}</button>`}${passou?'<button value="cancel" style="width:100%;margin-top:12px">Fechar</button>':pe('Salvar horário')}`,
    async a=>{
      let e;
      if(a==='whats'){
        window.open('https://wa.me/?text='+encodeURIComponent(textoWhats(p,proximas(p.id))),'_blank','noopener');
        ({error:e}=await sb.from('escala').update({whats_em:new Date(c.agora()).toISOString()}).in('id',proximas(p.id).map(x=>x.id)));
      }else if(a==='sim'||a==='nao')({error:e}=await sb.from('escala').update({resposta:a,respondido_em:new Date(c.agora()).toISOString()}).eq('id',r.id));
      else if(a==='tirar'){
        if(conv){if(!confirm(`Cancelar a convocação de ${cham(p)}? ${p.user_id?'A pessoa recebe um aviso no celular.':'Avise a pessoa pelo WhatsApp.'}`))return;({error:e}=await sb.rpc('cancelar_convocacao',{p_id:r.id}))}
        else({error:e}=await sb.from('escala').delete().eq('id',r.id));
      }else{
        const h=lidas();if(!h||horario(h)===horario(r))return;
        ({error:e}=await sb.from('escala').update({...h,situacao:'rascunho',resposta:null,respondido_em:null,aviso:null}).eq('id',r.id));
        if(!e&&conv)toast('Horário mudou. Toque em Convocar para avisar de novo.');
      }
      salvou(e);abre();
    });
  }
  function adiciona(d){
    const oc=new Set(doDia(d).map(r=>r.funcionario)),fim=mais(sem,6);
    const n=id=>L.filter(r=>r.funcionario===id&&vale(r)&&r.dia>mais(fim,-JANELA)&&r.dia<=fim).length;
    const op=P.filter(p=>p.ativo&&!oc.has(p.id)).sort((a,b)=>n(a.id)-n(b.id)||a.nome.localeCompare(b.nome));
    if(!op.length){toast('Todos já estão neste dia');return}
    dialogo(`<h3 style="font-size:20px">${quando(d)}, ${curto(d)}</h3>
      <label class="small muted">Quem<select id="xP">${op.map(p=>`<option value="${esc(p.id)}">${esc(cham(p))} · ${esc(FUNC[p.funcao])} · ${p.fixo?'fixo':n(p.id)+' em 28 dias'}${podeNo(p,0)&&podeNo(p,1)?'':' · '+TURNO[p.turno].toLowerCase()}</option>`).join('')}</select></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">${cfg.turnos.map((t,i)=>`<button type="button" data-tt="${i}">${t[0]} às ${t[1]}</button>`).join('')}</div>
      ${horas(...cfg.turnos[0])}${pe('Colocar')}`,async()=>{
      const h=lidas();if(!h)return;const f=$('#xP').value,q=pessoa(f),noite=min(h.inicio)>=min(cfg.turnos[1][0]);
      if(!podeNo(q,noite?1:0)&&!confirm(`${cham(q)} trabalha ${TURNO[q.turno].toLowerCase()}. Colocar mesmo assim?`))return;
      const {error}=await sb.from('escala').upsert({dia:d,funcionario:f,...h,situacao:'rascunho',resposta:null,respondido_em:null,convocado_em:null,whats_em:null,aviso:null},{onConflict:'dia,funcionario'});
      salvou(error);abre();
    });
    const poe=h=>{$('#xI').value=h5(h.inicio);$('#xF').value=h5(h.fim);$('#xI2').value=h.inicio2?h5(h.inicio2):'';$('#xF2').value=h.fim2?h5(h.fim2):''};
    $('#xP').onchange=()=>poe(dele(pessoa($('#xP').value),...cfg.turnos[0]));$('#xP').onchange();
    $('#escDlg').querySelectorAll('[data-tt]').forEach(b=>b.addEventListener('click',()=>{const t=cfg.turnos[b.dataset.tt];$('#xI').value=t[0];$('#xF').value=t[1];$('#xI2').value=$('#xF2').value=''}));
  }
  function editaPessoa(p){
    const usados=new Set(P.filter(x=>!p||x.id!==p.id).map(x=>x.user_id));
    dialogo(`<h3 style="font-size:20px">${p?'Editar funcionário':'Novo funcionário'}</h3>
      <label class="small muted">Nome completo<input id="pN" maxlength="60" required value="${esc(p?p.nome:'')}"></label>
      <label class="small muted">Como é chamado(a)<input id="pA" maxlength="30" value="${esc(p?p.apelido:'')}"></label>
      <label class="small muted">Função<select id="pF">${Object.entries(FUNC).map(([k,n])=>`<option value="${k}" ${p&&p.funcao===k?'selected':''}>${n}</option>`).join('')}</select></label>
      <label class="small muted">Tipo<select id="pT"><option value="0">Diarista (entra no rodízio)</option><option value="1" ${p&&p.fixo?'selected':''}>Fixo (não entra no rodízio)</option></select></label>
      <label class="small muted">Turno<select id="pH">${Object.entries(TURNO).map(([k,n])=>`<option value="${k}" ${p&&p.turno===k?'selected':''}>${n}</option>`).join('')}</select></label>
      <p class="small muted" style="margin:10px 0 0">Horário próprio. No diarista, deixe vazio para seguir os turnos.</p>
      <div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="small muted">Entrada<input type="time" id="pE" value="${p&&p.entrada?h5(p.entrada):''}"></label><label class="small muted">Saída<input type="time" id="pD" value="${p&&p.saida?h5(p.saida):''}"></label></div>${dois(p&&p.entrada2,p&&p.saida2,'pE2','pD2')}</div>
      <div id="pX" ${p&&p.fixo?'':'class="hidden"'}><label class="small muted">Folga da semana<select id="pG"><option value="">Ainda não definida</option>${SEM.map((n,i)=>`<option value="${i}" ${p&&p.folga===i?'selected':''}>${n}</option>`).join('')}</select></label></div>
      <label class="small muted">Acesso no app de pedidos<select id="pU"><option value="">Não usa o app (avisar no WhatsApp)</option>${EQ.filter(e=>!usados.has(e.user_id)).map(e=>`<option value="${esc(e.user_id)}" ${p&&p.user_id===e.user_id?'selected':''}>${esc(e.nome)}</option>`).join('')}</select></label>
      ${p?`<label class="small muted">Situação<select id="pS"><option value="1">Ativo</option><option value="0" ${p.ativo?'':'selected'}>Inativo (não é mais chamado)</option></select></label>`:''}${pe('Salvar')}`,async()=>{
      const nome=$('#pN').value.trim();if(!nome){toast('Escreva o nome');return}
      const fixo=$('#pT').value==='1',en=$('#pE').value||null,sa=$('#pD').value||null;
      if(!en!==!sa||(en&&min(sa)<=min(en))){toast('Confira a entrada e a saída');return}
      const e2=en&&$('#pE2').value||null,s2=en&&$('#pD2').value||null;
      if(!e2!==!s2||(e2&&(min(e2)<=min(sa)||min(s2)<=min(e2)))){toast('Confira o segundo período');return}
      const v={entrada2:e2,saida2:s2,turno:$('#pH').value,entrada:en,saida:sa,folga:fixo&&$('#pG').value!==''?+$('#pG').value:null,nome,apelido:$('#pA').value.trim(),funcao:$('#pF').value,fixo,user_id:$('#pU').value||null,ativo:p?$('#pS').value==='1':true};
      const {error}=p?await sb.from('funcionarios').update(v).eq('id',p.id):await sb.from('funcionarios').insert(v);
      salvou(error);abre();
    });
    $('#pT').onchange=()=>$('#pX').classList.toggle('hidden',$('#pT').value!=='1');
  }
  /* ---------- pagamento por quinzena: conta o dia conferido pelo administrador, não a convocação ---------- */
  const abas=()=>`<div class="bar"><button class="chip ${tela==='escala'?'on':''}" data-x="verEscala">Escala</button><button class="chip ${tela==='pag'?'on':''}" data-x="verPag">Pagamento</button></div>`;
  const comecouTurno=r=>r.dia<hoje()||(r.dia===hoje()&&min(r.inicio)<=minAgora());
  async function carregaPag(){
    if(!qz)qz=quinzena(hoje());
    const [d,e]=await Promise.all([sb.from('diarias').select('*').gte('dia',qz[0]).lte('dia',qz[1]).order('dia',{ascending:true}).limit(1000),
      sb.from('escala').select('*').gte('dia',qz[0]).lte('dia',qz[1]).order('dia',{ascending:true}).limit(1000)]);
    if(d.error||e.error)return false;
    DI=d.data||[];EQZ=e.data||[];return true;
  }
  const aConferir=()=>EQZ.filter(r=>r.situacao==='convocado'&&r.resposta!=='nao'&&!pessoa(r.funcionario).fixo&&comecouTurno(r)&&!DI.some(d=>d.dia===r.dia&&d.funcionario===r.funcionario));
  const devidas=id=>DI.filter(d=>d.funcionario===id&&d.situacao==='trabalhou'&&!d.pago_em);
  const soma=l=>l.reduce((a,d)=>a+Number(d.valor),0);
  const nd=n=>n+(n===1?' diária':' diárias');
  function renderPag(){
    const conf=aConferir(),porDia=[...new Set(conf.map(r=>r.dia))],tr=DI.filter(d=>d.situacao==='trabalhou'),dev=tr.filter(d=>!d.pago_em),pg=tr.filter(d=>d.pago_em);
    const gente=P.filter(p=>DI.some(d=>d.funcionario===p.id)).sort((a,b)=>a.nome.localeCompare(b.nome));
    box.innerHTML=`<h2 style="font-size:28px;margin:8px 0">Pagamento da quinzena</h2>${abas()}
      <div class="bar"><button data-x="qAnt" aria-label="Quinzena anterior">‹</button><b>${curto(qz[0])} a ${curto(qz[1])}</b><button data-x="qProx" aria-label="Próxima quinzena">›</button></div>
      <div class="card dia"><div class="dois" style="margin:0"><div><span class="small muted">Falta pagar</span><div class="tot2" id="qDeve">${reais(soma(dev))}</div><span class="small muted">${nd(dev.length)}</span></div><div><span class="small muted">Já pago</span><div class="tot2" id="qPago">${reais(soma(pg))}</div><span class="small muted">${nd(pg.length)}</span></div></div></div>
      ${porDia.length?`<h2 style="font-size:22px;margin:20px 0 8px">Quem veio?</h2><p class="small muted" style="margin-top:0">Só entra no pagamento quem você confirmar aqui.</p>`:''}
      ${porDia.map(d=>{const rs=conf.filter(r=>r.dia===d);return `<div class="card dia"><h3><span>${quando(d)}, ${curto(d)}</span>${rs.length>1?`<button data-x="todos" data-d="${d}">Todos vieram</button>`:''}</h3>${rs.map(r=>`<div style="display:flex;gap:8px;align-items:center;margin-top:8px"><span style="flex:1"><b>${esc(cham(pessoa(r.funcionario)))}</b><br><span class="small muted">${horario(r)}</span></span><button class="sea" data-x="veio" data-id="${esc(r.id)}">Veio</button><button data-x="faltou" data-id="${esc(r.id)}">Faltou</button></div>`).join('')}</div>`}).join('')}
      <h2 style="font-size:22px;margin:20px 0 8px">Por pessoa</h2>
      <button data-x="lancar" class="pri" style="margin-bottom:10px">+ Lançar um dia</button>
      ${gente.map(p=>{const ds=DI.filter(d=>d.funcionario===p.id),dv=devidas(p.id),pp=ds.filter(d=>d.pago_em),t=ds.filter(d=>d.situacao==='trabalhou');
        return `<div class="card dia" data-p="${esc(p.id)}"><h3><span>${esc(p.nome)}</span><span>${reais(soma(t))}</span></h3><div class="small muted">${nd(t.length)}${pp.length?` · ${reais(soma(pp))} pago em ${curto(new Date(Date.parse(pp[pp.length-1].pago_em)-3*36e5).toISOString().slice(0,10))}`:''}</div>
        ${ds.map(d=>`<button class="di ${d.situacao==='faltou'?'falt':''}" data-x="diaria" data-id="${esc(d.id)}">${curto(d.dia)}${d.pago_em?' ✓':''}${d.situacao==='trabalhou'&&Number(d.valor)!==Number(cfg.diaria)?' · '+reais(d.valor):''}</button>`).join('')}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${dv.length?`<button class="pri" data-x="pagar" data-id="${esc(p.id)}" style="flex:1">Marcar ${reais(soma(dv))} como pago</button>`:t.length?'<b style="color:var(--ok);align-self:center;flex:1">✓ Tudo pago</b>':''}${pp.length?`<button data-x="desfazer" data-id="${esc(p.id)}">Desfazer pagamento</button>`:''}${t.length?`<button data-x="resumo" data-id="${esc(p.id)}">Enviar resumo</button>`:''}</div></div>`}).join('')||'<p class="muted">Nenhum dia conferido nesta quinzena.</p>'}
      <details class="card" style="margin:16px 0"><summary><b>Valor da diária: ${reais(cfg.diaria)}</b></summary><p class="small muted">O valor novo vale para os dias conferidos daqui para a frente. Os dias já conferidos não mudam.</p>
        <label class="small muted">Valor em reais<input id="qVal" inputmode="decimal" value="${Number(cfg.diaria).toFixed(2).replace('.',',')}"></label><button data-x="valor" class="pri" style="margin-top:10px">Salvar valor</button></details>
      <p class="small muted">${P.some(p=>p.fixo)?`Fora desta conta, por serem fixos: ${P.filter(p=>p.fixo).map(p=>esc(cham(p))).join(', ')}. `:''}Só administradores veem os valores.</p>
      <dialog id="escDlg"></dialog>`;
  }
  const lerValor=t=>{const s=String(t).trim().replace(/[R$\s]/g,''),n=Number(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s);return s&&n>=0&&n<100000?Math.round(n*100)/100:null};
  const registra=(rs,vale)=>sb.from('diarias').insert(rs.map(r=>({dia:r.dia,funcionario:r.funcionario,situacao:vale?'trabalhou':'faltou',valor:vale?Number(cfg.diaria):0})));
  function editaDiaria(d){
    const p=pessoa(d.funcionario);
    if(d.pago_em){toast('Este dia já foi pago. Desfaça o pagamento para mudar.');return}
    dialogo(`<h3 style="font-size:20px">${esc(cham(p))} · ${curto(d.dia)}</h3><p class="small muted" style="margin:4px 0">${d.situacao==='faltou'?'Marcado como falta':'Trabalhou'}</p>
      <label class="small muted">Valor deste dia<input id="dV" inputmode="decimal" value="${Number(d.situacao==='faltou'?cfg.diaria:d.valor).toFixed(2).replace('.',',')}"></label>
      ${d.situacao==='trabalhou'?'<button value="faltou" formnovalidate style="width:100%;margin-top:12px">Marcar falta</button>':''}
      <button value="apagar" formnovalidate style="width:100%;margin-top:8px;color:var(--bad)">Apagar este registro</button>${pe(d.situacao==='faltou'?'Trabalhou':'Salvar valor')}`,async a=>{
      let e;
      if(a==='apagar')({error:e}=await sb.from('diarias').delete().eq('id',d.id));
      else if(a==='faltou')({error:e}=await sb.from('diarias').update({situacao:'faltou',valor:0}).eq('id',d.id));
      else{const v=lerValor($('#dV').value);if(v==null){toast('Confira o valor');return}({error:e}=await sb.from('diarias').update({situacao:'trabalhou',valor:v}).eq('id',d.id))}
      salvou(e);abre();
    });
  }
  function lanca(){
    const h=hoje(),max=qz[1]<h?qz[1]:h;if(qz[0]>h){toast('Esta quinzena ainda não começou');return}
    const op=P.filter(p=>!p.fixo).sort((a,b)=>(b.ativo-a.ativo)||a.nome.localeCompare(b.nome));
    dialogo(`<h3 style="font-size:20px">Lançar um dia trabalhado</h3><p class="small muted" style="margin:4px 0">Para quem trabalhou sem estar na escala.</p>
      <label class="small muted">Quem<select id="lP">${op.map(p=>`<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}</select></label>
      <label class="small muted">Dia<input type="date" id="lD" min="${qz[0]}" max="${max}" value="${max}" required></label>
      <label class="small muted">Valor<input id="lV" inputmode="decimal" value="${Number(cfg.diaria).toFixed(2).replace('.',',')}"></label>${pe('Lançar')}`,async()=>{
      const f=$('#lP').value,d=$('#lD').value,v=lerValor($('#lV').value);
      if(!d||d<qz[0]||d>max){toast('Escolha um dia desta quinzena, até hoje');return}if(v==null){toast('Confira o valor');return}
      if(DI.some(x=>x.funcionario===f&&x.dia===d)){toast('Esta pessoa já tem registro neste dia');return}
      salvou((await sb.from('diarias').insert({dia:d,funcionario:f,situacao:'trabalhou',valor:v})).error);abre();
    });
  }
  async function acaoPag(x,b){
    const id=b.dataset.id;
    if(x==='verEscala'||x==='verPag'){tela=x==='verPag'?'pag':'escala';await abre()}
    else if(x==='qAnt'||x==='qProx'){qz=quinzena(mais(x==='qAnt'?qz[0]:qz[1],x==='qAnt'?-1:1));await abre()}
    else if(x==='veio'||x==='faltou'||x==='todos'){
      const {error}=await registra(x==='todos'?aConferir().filter(r=>r.dia===b.dataset.d):EQZ.filter(r=>r.id===id),x!=='faltou');salvou(error);await abre();
    }else if(x==='diaria')editaDiaria(DI.find(d=>d.id===id));
    else if(x==='lancar')lanca();
    else if(x==='pagar'){
      const l=devidas(id),p=pessoa(id);if(!confirm(`Confirmar que você pagou ${reais(soma(l))} a ${cham(p)}, por ${nd(l.length)}?`))return;
      const {error}=await sb.from('diarias').update({pago_em:new Date(c.agora()).toISOString()}).in('id',l.map(d=>d.id));if(salvou(error))toast('Pagamento registrado');await abre();
    }else if(x==='desfazer'){
      const l=DI.filter(d=>d.funcionario===id&&d.pago_em);if(!confirm(`Desfazer o pagamento de ${cham(pessoa(id))} nesta quinzena? ${reais(soma(l))} volta para "Falta pagar".`))return;
      const {error}=await sb.from('diarias').update({pago_em:null}).in('id',l.map(d=>d.id));salvou(error);await abre();
    }else if(x==='resumo'){
      const p=pessoa(id),l=DI.filter(d=>d.funcionario===id&&d.situacao==='trabalhou'),dv=devidas(id);
      window.open('https://wa.me/?text='+encodeURIComponent(`Pousada Ponta da Asa\n\n${p.nome}\nQuinzena de ${curto(qz[0])} a ${curto(qz[1])}\n${l.map(d=>`• ${curto(d.dia)}: ${reais(d.valor)}`).join('\n')}\n\nTotal: ${reais(soma(l))} (${nd(l.length)})\n${dv.length?'A pagar: '+reais(soma(dv)):'Pago'}\n\nSe algum dia estiver errado, avise.`),'_blank','noopener');
    }else if(x==='valor'){
      const v=lerValor($('#qVal').value);if(v==null){toast('Confira o valor');return}
      const {error}=await sb.from('escala_config').update({diaria:v}).eq('id',true);if(salvou(error))toast('Valor salvo');await abre();
    }else return false;
    return true;
  }
  async function acao(b){
    const x=b.dataset.x;
    if(await acaoPag(x,b))return;
    if(x==='ant'||x==='prox'){sem=mais(sem,x==='ant'?-7:7);await abre()}
    else if(x==='linha')editaLinha(L.find(r=>r.id===b.dataset.id));
    else if(x==='add')adiciona(b.dataset.d);
    else if(x==='novo')editaPessoa(null);
    else if(x==='editar')editaPessoa(P.find(p=>p.id===b.dataset.id));
    else if(x==='sugerir'){
      const n=sugere({pessoas:P,linhas:L,cfg,dias:dias(),agoraDia:hoje(),agoraMin:minAgora()});
      if(!n.length){toast('Nada a preencher: vagas completas ou ninguém disponível');return}
      const {error}=await sb.from('escala').insert(n.map(({dia,funcionario,inicio,fim,inicio2,fim2})=>({dia,funcionario,inicio,fim,inicio2:inicio2||null,fim2:fim2||null})));
      if(salvou(error))toast(n.length+(n.length===1?' turno sugerido':' turnos sugeridos')+'. Confira antes de convocar.');await abre();
    }else if(x==='convocar'){
      const R=L.filter(r=>r.situacao==='rascunho'&&r.dia>=hoje()&&r.dia>=sem&&r.dia<=mais(sem,6)),ps=[...new Set(R.map(r=>r.funcionario))].map(pessoa),w=ps.filter(p=>!p.user_id);
      if(!confirm(`Convocar ${ps.length} ${ps.length===1?'pessoa':'pessoas'}? Quem usa o app recebe o aviso agora.${w.length?` Pelo WhatsApp, você avisa: ${w.map(cham).join(', ')}.`:''}`))return;
      const {error}=await sb.rpc('convocar_escala',{p_de:sem,p_ate:mais(sem,6)});
      if(salvou(error))toast(w.length?'Convocados. Agora toque em quem está com "falta avisar".':'Convocados.');await abre();
    }else if(x==='grupo'){
      const t=textoGrupo();try{if(navigator.share&&/Android|iPhone|iPad/.test(navigator.userAgent))await navigator.share({text:t});else{await navigator.clipboard.writeText(t);toast('Copiado. Cole no grupo.')}}catch(e){if(e.name!=='AbortError')toast('Não consegui copiar')}
    }else if(x==='cfg'){
      const v={},t=[[],[]];box.querySelectorAll('[data-v]').forEach(i=>{(v[i.dataset.v]=v[i.dataset.v]||[0,0])[i.dataset.t]=Math.max(0,Math.min(9,+i.value||0))});
      box.querySelectorAll('[data-h]').forEach(i=>{t[i.dataset.h][i.dataset.i]=i.value});
      if(t.some(([a,z])=>!a||!z||min(z)<=min(a))||min(t[1][0])<=min(t[0][0])){toast('Confira os horários dos turnos');return}
      const {error}=await sb.from('escala_config').update({vagas:v,turnos:t,max_semana:Math.max(1,Math.min(6,+$('#escMax').value||6))}).eq('id',true);
      if(salvou(error))toast('Salvo');await abre();
    }
  }
  box.onclick=async e=>{// onclick, e não addEventListener: entrar com outra pessoa recria o módulo na mesma página
    const b=e.target.closest('[data-x],[data-r]');if(!b||ocupado)return;
    ocupado=true;
    try{
      if(b.dataset.x)await acao(b);
      else{const r=await responde(b.dataset.id,b.dataset.r==='sim');toast(r==='ok'?(b.dataset.r==='sim'?'Confirmado. Até lá!':'Avisamos o administrador.'):r==='mudou'?'Esta convocação mudou. Veja de novo.':'Não salvou. Tente de novo.');renderMinha();c.mudou()}
    }catch(_){toast('Não salvou. Tente de novo.')}
    finally{ocupado=false}
  };
  return {abre,carregaMinha,responde,comecou,minhas:()=>minha,fixo:()=>!!(sou&&sou.fixo),abertas,
    atualiza(){if(!adm()&&c.visivel())renderMinha()},
    fala(r){const d=r.dia===hoje()?'hoje':r.dia===mais(hoje(),1)?'amanhã':'';const h=x=>{const m=min(x);return Math.floor(m/60)+(m%60?' e '+m%60:'')};
      return `${d?d+', ':''}${SEM[dow(r.dia)]}${[0,6].includes(dow(r.dia))?'':'-feira'}, dia ${+r.dia.slice(8)}, ${partes(r).map(([a,b])=>`das ${h(a)} às ${h(b)} horas`).join(', e depois ')}`},
    rotulo:r=>`${quando(r.dia)}, ${curto(r.dia)}`,horario};
}
window.Escala={cria,sugere,buracos,alertas,quinzena};
})();
