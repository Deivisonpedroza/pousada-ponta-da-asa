/* Problemas encontrados pela própria equipe nos chalés e nas áreas da pousada.
   Carregado só para quem entrou no painel. Autor, responsável e horas são gravados pelo banco. */
(function(){
const AREAS=[['restaurante','Restaurante'],['cozinha','Cozinha'],['recepcao','Recepção'],['piscina','Piscina'],['barco-bar','Barco Bar'],['redario','Redário'],['sinuca','Sinuca'],
  ['cabana','Cabana da Praia'],['praia','Praia'],['jardim','Jardim'],['caminhos','Caminhos e iluminação'],['banheiros','Banheiros comuns'],['lavanderia','Lavanderia'],['estacionamento','Estacionamento']];
const TIPOS=['Elétrica','Água e vazamento','Ar-condicionado','TV e Wi‑Fi','Móvel ou estrutura','Porta e fechadura','Limpeza','Jardim','Outro'];
// o que olhar no chalé, na limpeza ou na inspeção: [texto, tipo do problema]
const OLHAR=[['Ar-condicionado','Ar-condicionado'],['Chuveiro','Água e vazamento'],['Vaso, pia e torneiras','Água e vazamento'],['Luzes e tomadas','Elétrica'],['TV e Wi‑Fi','TV e Wi‑Fi'],
  ['Portas, janelas e fechaduras','Porta e fechadura'],['Cama e móveis','Móvel ou estrutura'],['Paredes, teto e piso','Móvel ou estrutura'],['Cheiro, mofo ou insetos','Limpeza'],['Outra coisa','Outro']];
const MOTIVO={limpeza:'Limpeza',inspecao:'Inspeção'};
const DIAS=90;// histórico de resolvidos
const CSS=`
#v-problemas .pb{border-left:6px solid var(--line);margin-bottom:10px}#v-problemas .pb.urg{border-left-color:var(--bad)}#v-problemas .pb.fim{opacity:.8}
#v-problemas .pb .where{font-family:Sora;font-weight:700;font-size:19px}
#v-problemas .pb p{margin:6px 0;overflow-wrap:anywhere}
#v-problemas .pb .foto{display:block;padding:0;border:0;background:none;margin:8px 0}#v-problemas .pb .foto img{height:130px;width:auto;max-width:100%;border-radius:12px;display:block;background:var(--line)}
#v-problemas .act{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#v-problemas .act button{flex:1 1 auto}
#v-problemas .selo{font-size:13px;font-weight:700;color:#fff;background:#b3261e;border-radius:99px;padding:2px 10px;white-space:nowrap}
#v-problemas form label.t{display:block;font-weight:600;margin:16px 0 6px}
#v-problemas .chips{display:flex;gap:8px;flex-wrap:wrap}
#v-problemas .dois{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#v-problemas .urgOn{background:#b3261e;color:#fff;border-color:#b3261e;font-weight:700}
#v-problemas .previa{height:150px;width:auto;max-width:100%;border-radius:12px;display:block;margin-top:10px}
#v-problemas .ol{border-top:1px solid var(--line);padding:10px 0}#v-problemas .ol .li{display:flex;justify-content:space-between;gap:10px;align-items:center}
#v-problemas .ol.on{border-left:6px solid var(--bad);padding-left:12px}
#pbFoto{max-width:900px;padding:10px}#pbFoto img{width:100%;max-height:78vh;object-fit:contain;display:block;border-radius:12px;margin-bottom:10px}`;

// foto do celular tem vários MB: reduz para subir rápido (e sem a localização gravada nela)
async function reduz(arq){
  const url=URL.createObjectURL(arq);
  try{
    const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('foto'));i.src=url});
    const k=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.8));if(!b)throw new Error('foto');return b;
  }finally{URL.revokeObjectURL(url)}
}

function cria(c){
  const {sb,esc,toast}=c,$=s=>document.querySelector(s);
  if(!$('#pbCss')){const s=document.createElement('style');s.id='pbCss';s.textContent=CSS;document.head.appendChild(s)}
  const box=$('#v-problemas');
  let P={},vistos=null,carregou=false,falhou=false,form=null,conf=null,CF={},enviando=false,htmlLista='';
  const urls={},pedindo=new Set();
  const lista=()=>Object.values(P);
  const abertos=()=>lista().filter(p=>p.status==='aberto'||p.status==='andamento')
    .sort((a,b)=>b.urgente-a.urgente||new Date(a.criado_em)-new Date(b.criado_em));
  const noLocal=id=>abertos().filter(p=>p.local===id);
  function haQuanto(t){
    const m=Math.max(0,Math.floor((c.agora()-new Date(t))/60000)),h=Math.floor(m/60),d=Math.floor(h/24);
    return m<1?'agora':m<60?`há ${m} min`:h<24?`há ${h} h`:d===1?'há 1 dia':`há ${d} dias`;
  }
  const data=t=>new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'America/Maceio'});

  /* ---------- dados ---------- */
  async function carrega(){
    const desde=new Date(c.agora()-DIAS*864e5).toISOString();
    const [a,r,k]=await Promise.all([sb.from('problemas').select('*').in('status',['aberto','andamento']).order('criado_em',{ascending:true}).limit(500),
      sb.from('problemas').select('*').eq('status','resolvido').gte('resolvido_em',desde).order('resolvido_em',{ascending:false}).limit(300),
      sb.from('conferencias').select('*').gte('criado_em',desde).order('criado_em',{ascending:false}).limit(500)]);
    if(a.error||r.error){falhou=!carregou;mudou();return}
    if(!k.error){CF={};(k.data||[]).forEach(x=>{if(!CF[x.local])CF[x.local]=x})}
    falhou=false;carregou=true;P=Object.fromEntries([...(r.data||[]),...(a.data||[])].map(p=>[p.id,p]));mudou();
  }
  function recebe(p){if(p&&p.id){P[p.id]=p;mudou()}}
  function mudou(){
    const ab=abertos();
    if(carregou){
      const n=vistos?ab.filter(p=>!vistos.has(p.id)&&p.autor!==c.me()?.user_id):[];
      vistos=new Set(lista().map(p=>p.id));
      const u=n.filter(p=>p.urgente);if(u.length)c.urgente(u);
    }
    c.mudou(ab.length);if(c.visivel())desenha();
  }
  async function muda(id,ch){
    const p=P[id];if(!p)return 'mudou';
    // só muda se ninguém mudou antes
    const {data,error}=await sb.from('problemas').update(ch).eq('id',id).eq('status',p.status).select().maybeSingle();
    if(error)return 'erro';
    if(!data){await carrega();return 'mudou'}
    recebe(data);return 'ok';
  }
  async function pedeFotos(ps){
    const f=ps.map(p=>p.foto).filter(x=>x&&!(urls[x]&&urls[x].ate>c.agora())&&!pedindo.has(x));if(!f.length)return;
    f.forEach(x=>pedindo.add(x));
    const {data}=await sb.storage.from('problemas').createSignedUrls(f,43200);
    f.forEach(x=>pedindo.delete(x));
    (data||[]).forEach(d=>{if(d.signedUrl)urls[d.path]={u:d.signedUrl,ate:c.agora()+36e6}});
    if((data||[]).some(d=>d.signedUrl)){if(c.visivel())desenha();c.fotos()}
  }
  const foto=p=>p.foto&&urls[p.foto]?urls[p.foto].u:'';

  /* ---------- tela ---------- */
  function cartao(p){
    const eu=c.me()||{},b=(a,t,cl)=>`<button class="${cl||''}" data-p="${a}" data-id="${esc(p.id)}">${t}</button>`;
    const pode=p.autor===eu.user_id||eu.papel==='admin';
    const acts=p.status==='aberto'?b('assumir','Vou resolver','sea')+b('resolver','Resolvido')+(pode?b('cancelar','Apagar'):'')
      :p.status==='andamento'?b('resolver','Resolvido','pri')+b('devolver','Devolver')+(pode?b('cancelar','Apagar'):'')
      :b('reabrir','Voltou a dar problema');
    return `<div class="card pb ${p.urgente&&p.status!=='resolvido'?'urg':''} ${p.status==='resolvido'?'fim':''}">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><span class="where">${esc(p.local_nome)}</span>${p.status==='resolvido'?'':p.urgente?'<span class="selo">Urgente</span>':''}</div>
      <div><b>${esc(p.tipo)}</b> <span class="small muted">· ${p.status==='resolvido'?'resolvido em '+data(p.resolvido_em):haQuanto(p.criado_em)}</span></div>
      ${p.descricao?`<p>${esc(p.descricao)}</p>`:''}
      ${p.foto?`<button class="foto" data-p="foto" data-id="${esc(p.id)}" aria-label="Ver a foto maior">${foto(p)?`<img src="${esc(foto(p))}" alt="Foto do problema">`:'<span class="small muted">Carregando foto…</span>'}</button>`:''}
      <div class="small muted">Registrado por ${esc(p.autor_nome)}${MOTIVO[p.origem]?` na ${MOTIVO[p.origem].toLowerCase()}`:''} em ${data(p.criado_em)}${p.status==='andamento'?` · <b>${esc(p.responsavel_nome)} está resolvendo</b>`:''}${p.status==='resolvido'?` · Resolvido por ${esc(p.resolvido_nome)}`:''}</div>
      ${p.solucao?`<p class="small"><b>O que foi feito:</b> ${esc(p.solucao)}</p>`:''}<div class="act">${acts}</div></div>`;
  }
  function desenha(){
    if(form||conf)return;// não mexe na tela de quem está preenchendo
    if(!carregou){box.innerHTML=falhou?'<p class="muted">Os problemas não carregaram. Confira a internet e recarregue a página.</p>':'<p class="muted">Carregando…</p>';htmlLista='';return}
    const ab=abertos(),no=ab.filter(p=>p.status==='aberto'),an=ab.filter(p=>p.status==='andamento');
    const re=lista().filter(p=>p.status==='resolvido').sort((a,b)=>new Date(b.resolvido_em)-new Date(a.resolvido_em));
    const hosp=c.hospedes();
    const col=(t,l,v,n)=>`<div class="col"><h3><span>${t}</span> <span>${l.length}</span></h3>${l.slice(0,n||999).map(cartao).join('')||`<p class="muted small">${v}</p>`}</div>`;
    const h=`<h2 style="font-size:28px;margin:8px 0">Problemas da pousada</h2>
      <p class="muted" style="margin-top:0">Viu algo quebrado, vazando ou fora do lugar? Registre aqui. Os pedidos de manutenção dos hóspedes aparecem aqui e no Painel.</p>
      <button class="pri" data-p="novo" style="min-height:56px;font-size:18px;margin:0 8px 10px 0">+ Registrar problema</button><button data-p="conferir" style="min-height:56px;font-size:18px;margin-bottom:10px">Conferir chalé (limpeza ou inspeção)</button>
      ${hosp?`<h3 style="margin:10px 0">Pedidos dos hóspedes</h3>${hosp}`:''}
      <div class="cols">${col('Para resolver',no,'Nenhum problema esperando.')}${col('Resolvendo',an,'Ninguém resolvendo agora.')}${col('Resolvidos (90 dias)',re,'Nada resolvido ainda.',20)}</div>`;
    if(h!==htmlLista||!box.querySelector('.cols')){htmlLista=h;box.innerHTML=h}
    pedeFotos([...ab,...re.slice(0,20)]);
  }
  const guarda=()=>{if(!form)return;form.outro=$('#pbOutro')?$('#pbOutro').value:form.outro;form.desc=$('#pbDesc')?$('#pbDesc').value:form.desc};
  function desenhaForm(){
    const f=form,ja=f.local&&f.local!=='outro'?noLocal(f.local):[];
    box.innerHTML=`<form id="pbForm" class="card" style="max-width:640px;margin:0 auto">
      <h2 style="font-size:24px">Registrar problema</h2>
      <label class="t" for="pbLocal">Onde?</label>
      <select id="pbLocal"><option value="">Escolha o lugar</option><optgroup label="Chalés">${c.chales.map(l=>`<option value="${esc(l.id)}">${esc(l.nome)}</option>`).join('')}</optgroup>
        <optgroup label="Áreas da pousada">${AREAS.map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}<option value="outro">Outro lugar</option></optgroup></select>
      ${f.local==='outro'?'<input id="pbOutro" maxlength="60" placeholder="Escreva o lugar" aria-label="Escreva o lugar" style="margin-top:8px">':''}
      ${ja.length?`<div class="rest" role="note">Já registrado aqui: ${ja.map(p=>esc(p.tipo+(p.descricao?' ('+p.descricao.slice(0,60)+')':''))).join('; ')}</div>`:''}
      <label class="t">O que é?</label>
      <div class="chips">${TIPOS.map(t=>`<button type="button" class="chip ${t===f.tipo?'on':''}" data-p="tipo" data-t="${esc(t)}" aria-pressed="${t===f.tipo}">${esc(t)}</button>`).join('')}</div>
      <label class="t" for="pbDesc">Conte o problema</label>
      <textarea id="pbDesc" rows="3" maxlength="500" placeholder="Ex.: torneira da pia pingando sem parar"></textarea>
      <label class="t" for="pbArq">Foto (ajuda quem vai resolver)</label>
      <input id="pbArq" type="file" accept="image/*">
      ${f.previa?`<img class="previa" src="${f.previa}" alt="Foto escolhida"><button type="button" data-p="semFoto" style="margin-top:8px">Remover a foto</button>`:''}
      <label class="t">É urgente?</label>
      <div class="dois"><button type="button" data-p="normal" class="${f.urgente?'':'sea'}" aria-pressed="${!f.urgente}">Pode esperar</button><button type="button" data-p="urgente" class="${f.urgente?'urgOn':''}" aria-pressed="${f.urgente}">Urgente</button></div>
      <p class="small muted">${f.urgente?'Avisa todos de plantão e os administradores. Use para risco, vazamento forte ou hóspede sem poder usar o chalé.':'Avisa os administradores e fica na lista até alguém resolver.'}</p>
      <div style="display:flex;gap:8px;margin-top:14px"><button type="button" data-p="fechar">Voltar</button><button class="pri" id="pbEnviar" style="flex:1;min-height:52px;font-size:17px">Registrar</button></div></form>`;
    $('#pbLocal').value=f.local;$('#pbDesc').value=f.desc;if($('#pbOutro'))$('#pbOutro').value=f.outro;
    $('#pbLocal').addEventListener('change',e=>{guarda();form.local=e.target.value;desenhaForm()});
    $('#pbArq').addEventListener('change',async e=>{
      const a=e.target.files[0];if(!a)return;const f0=form;
      try{const b=await reduz(a);if(form!==f0)return;guarda();soltaPrevia();form.blob=b;form.nomeFoto='';form.previa=URL.createObjectURL(b);desenhaForm()}
      catch(_){e.target.value='';toast('Não consegui abrir esta foto. Tente outra.')}
    });
    $('#pbForm').addEventListener('submit',e=>{e.preventDefault();envia()});
  }
  /* ---------- conferência do chalé ---------- */
  const guardaConf=()=>{if(conf)box.querySelectorAll('[data-desc]').forEach(t=>{conf.itens[t.dataset.desc].desc=t.value})};
  function desenhaConf(){
    const f=conf,ja=f.local?noLocal(f.local):[],ult=CF[f.local],n=Object.keys(f.itens).length;
    box.innerHTML=`<form id="cfForm" class="card" style="max-width:640px;margin:0 auto">
      <h2 style="font-size:24px">Conferir chalé</h2>
      <label class="t">Você está fazendo</label>
      <div class="dois">${Object.entries(MOTIVO).map(([k,t])=>`<button type="button" data-p="motivo" data-t="${k}" class="${f.motivo===k?'sea':''}" aria-pressed="${f.motivo===k}">${t}</button>`).join('')}</div>
      <label class="t" for="cfLocal">Qual chalé?</label>
      <select id="cfLocal"><option value="">Escolha o chalé</option>${c.chales.map(l=>`<option value="${esc(l.id)}">${esc(l.nome)}</option>`).join('')}</select>
      ${ult?`<p class="small muted" style="margin:6px 0 0">Última conferência: ${data(ult.criado_em)}, por ${esc(ult.autor_nome)}</p>`:''}
      ${ja.length?`<div class="rest" role="note">Já registrado neste chalé, não precisa repetir: ${ja.map(p=>esc(p.tipo+(p.descricao?' ('+p.descricao.slice(0,60)+')':''))).join('; ')}</div>`:''}
      <label class="t">Olhe cada item e toque só no que tem problema</label>
      ${OLHAR.map(([t],i)=>{const it=f.itens[i];return `<div class="ol ${it?'on':''}"><div class="li"><b>${esc(t)}</b><button type="button" data-p="item" data-i="${i}" aria-pressed="${!!it}" class="${it?'urgOn':''}">${it?'Com problema ✓':'Tem problema'}</button></div>
        ${it?`<textarea data-desc="${i}" rows="2" maxlength="500" aria-label="O que está errado: ${esc(t)}" placeholder="O que está errado?" style="margin-top:8px"></textarea>
        ${it.previa?`<img class="previa" src="${it.previa}" alt="Foto escolhida">`:''}
        <div class="act"><button type="button" data-p="itFoto" data-i="${i}">${it.previa?'Trocar a foto':'Pôr foto'}</button><button type="button" data-p="itUrg" data-i="${i}" class="${it.urgente?'urgOn':''}" aria-pressed="${it.urgente}">${it.urgente?'Urgente ✓':'É urgente'}</button></div>`:''}</div>`}).join('')}
      <input id="cfArq" type="file" accept="image/*" class="hidden">
      <div style="display:flex;gap:8px;margin-top:14px"><button type="button" data-p="fechar">Voltar</button><button class="pri" id="cfEnviar" style="flex:1;min-height:52px;font-size:17px">${textoConf(n)}</button></div></form>`;
    $('#cfLocal').value=f.local;box.querySelectorAll('[data-desc]').forEach(t=>{t.value=f.itens[t.dataset.desc].desc});
    $('#cfLocal').addEventListener('change',e=>{guardaConf();f.local=e.target.value;desenhaConf()});
    $('#cfArq').addEventListener('change',async e=>{
      const a=e.target.files[0],it=f.itens[f.fotoDe];if(!a||!it)return;
      try{const b=await reduz(a);if(conf!==f)return;guardaConf();if(it.previa)URL.revokeObjectURL(it.previa);it.blob=b;it.nomeFoto='';it.previa=URL.createObjectURL(b);desenhaConf()}
      catch(_){e.target.value='';toast('Não consegui abrir esta foto. Tente outra.')}
    });
    $('#cfForm').addEventListener('submit',e=>{e.preventDefault();enviaConf()});
  }
  const textoConf=n=>n?`Terminar com ${n} problema${n>1?'s':''}`:'Conferi, está tudo certo';
  async function enviaConf(){
    if(enviando)return;guardaConf();const f=conf;
    if(!f.motivo){toast('Escolha limpeza ou inspeção');return}
    if(!f.local){toast('Escolha o chalé');return}
    const its=Object.entries(f.itens);
    if(its.some(([i,x])=>OLHAR[i][1]==='Outro'&&!x.desc.trim()&&!x.blob)){toast('Em "Outra coisa", escreva o problema ou ponha uma foto');return}
    enviando=true;$('#cfEnviar').disabled=true;$('#cfEnviar').textContent='Enviando…';
    try{
      for(const [,x] of its)await sobeFoto(x);
      const {error}=await sb.rpc('registrar_conferencia',{p_id:f.id,p_local:f.local,p_local_nome:c.chales.find(l=>l.id===f.local).nome,p_motivo:f.motivo,
        // o nome do item vai junto do texto, para quem resolve saber onde olhar
        p_itens:its.map(([i,x])=>({tipo:OLHAR[i][1],descricao:(OLHAR[i][0]===OLHAR[i][1]||OLHAR[i][1]==='Outro'?x.desc.trim():OLHAR[i][0]+(x.desc.trim()?': '+x.desc.trim():'')).slice(0,500),urgente:x.urgente,foto:x.nomeFoto||null}))});
      if(error)throw error;
      fecha();toast(its.length?`Conferência gravada com ${its.length} problema${its.length>1?'s':''}`:'Conferência gravada: tudo certo');await carrega();
    }catch(e){toast(e&&e.message==='foto'?'Uma foto não subiu. Tente de novo.':'Não salvou. Confira a internet e tente de novo.')}
    finally{enviando=false;if($('#cfEnviar')){$('#cfEnviar').disabled=false;$('#cfEnviar').textContent=textoConf(its.length)}}
  }
  // sobe a foto uma vez só, mesmo que o envio seja repetido
  async function sobeFoto(x){
    if(!x.blob||x.nomeFoto)return;
    const n=c.novoId()+'.jpg',r=await sb.storage.from('problemas').upload(n,x.blob,{contentType:'image/jpeg'});
    if(r.error)throw new Error('foto');x.nomeFoto=n;
  }
  const soltaPrevia=()=>{if(form&&form.previa)URL.revokeObjectURL(form.previa)};
  function fecha(){soltaPrevia();form=null;if(conf)Object.values(conf.itens).forEach(x=>x.previa&&URL.revokeObjectURL(x.previa));conf=null;htmlLista='';desenha();window.scrollTo(0,0)}
  const nomeDe=id=>(c.chales.find(l=>l.id===id)||{}).nome||AREAS.find(a=>a[0]===id)[1];
  async function registra(f,nome){
    await sobeFoto(f);
    const {data:d,error}=await sb.from('problemas').insert({local:f.local,local_nome:nome,tipo:f.tipo,descricao:(f.desc||'').trim(),urgente:!!f.urgente,foto:f.nomeFoto||null}).select().single();
    if(error||!d)throw new Error('banco');
    recebe(d);
  }
  async function envia(){
    if(enviando)return;guarda();const f=form,desc=f.desc.trim(),outro=f.outro.trim().replace(/\s+/g,' ');
    if(!f.local||(f.local==='outro'&&!outro)){toast('Escolha o lugar');return}
    if(!f.tipo){toast('Escolha o que é');return}
    if(f.tipo==='Outro'&&!desc&&!f.blob){toast('Conte o problema ou mande uma foto');return}
    enviando=true;const bt=$('#pbEnviar');bt.disabled=true;bt.textContent='Enviando…';
    try{
      await registra(f,f.local==='outro'?outro:nomeDe(f.local));fecha();toast('Problema registrado');
    }catch(e){toast(e.message==='foto'?'A foto não subiu. Tente de novo ou remova a foto e registre sem ela.':'Não salvou. Confira a internet e tente de novo.')}
    finally{enviando=false;if($('#pbEnviar')){$('#pbEnviar').disabled=false;$('#pbEnviar').textContent='Registrar'}}
  }
  async function faz(id,ch,ok){const r=await muda(id,ch);toast(r==='ok'?ok:r==='mudou'?'Outra pessoa já mexeu neste problema. A lista foi atualizada.':'Não salvou. Tente de novo.')}
  function resolver(id){
    const d=$('#pbDlg');$('#pbSol').value='';d.returnValue='';
    d.onclose=()=>{if(d.returnValue==='ok')faz(id,{status:'resolvido',solucao:$('#pbSol').value.trim().slice(0,300)},'Problema resolvido')};
    d.showModal();
  }
  box.addEventListener('click',e=>{
    const b=e.target.closest('[data-p]');if(!b)return;const a=b.dataset.p,id=b.dataset.id,p=P[id];
    if(enviando)return;
    if(a==='novo'){form={local:'',outro:'',tipo:'',desc:'',urgente:false,blob:null,previa:'',nomeFoto:''};desenhaForm();window.scrollTo(0,0);return}
    if(a==='fechar'){fecha();return}
    if(['tipo','normal','urgente','semFoto'].includes(a)){
      guarda();if(a==='tipo')form.tipo=b.dataset.t;else if(a==='semFoto'){soltaPrevia();form.blob=null;form.previa='';form.nomeFoto=''}else form.urgente=a==='urgente';
      desenhaForm();return}
    if(a==='conferir'){conf={id:c.novoId(),motivo:'',local:'',itens:{},fotoDe:null};desenhaConf();window.scrollTo(0,0);return}
    if(a==='motivo'){guardaConf();conf.motivo=b.dataset.t;desenhaConf();return}
    if(a==='item'||a==='itUrg'||a==='itFoto'){
      const i=b.dataset.i,x=conf.itens[i];guardaConf();
      if(a==='itFoto'){conf.fotoDe=i;$('#cfArq').value='';$('#cfArq').click();return}
      if(a==='itUrg')x.urgente=!x.urgente;
      else if(!x)conf.itens[i]={desc:'',urgente:false,blob:null,previa:'',nomeFoto:''};
      else{if((x.desc.trim()||x.blob)&&!c.confirmar('Tirar este problema da lista?'))return;if(x.previa)URL.revokeObjectURL(x.previa);delete conf.itens[i]}
      desenhaConf();return}
    if(!p)return;
    if(a==='foto'){if(foto(p)){$('#pbFoto img').src=foto(p);$('#pbFoto').showModal()}return}
    if(a==='assumir')faz(id,{status:'andamento'},'Ficou com você');
    if(a==='devolver')faz(id,{status:'aberto'},'Voltou para a lista');
    if(a==='resolver')resolver(id);
    if(a==='reabrir'&&c.confirmar(`Abrir de novo o problema de ${p.local_nome}?`))faz(id,{status:'aberto'},'Problema aberto de novo');
    if(a==='cancelar'&&c.confirmar(`Apagar o registro de ${p.local_nome}? Use só para registro errado ou repetido.`))faz(id,{status:'cancelado'},'Registro apagado');
  });
  return {carrega,recebe,muda,abertos,noLocal,registra,nomeDe,reduz,areas:AREAS,tipos:TIPOS,chales:c.chales,ultima:l=>CF[l]?`Conferido em ${data(CF[l].criado_em)} por ${CF[l].autor_nome}`:'',foto,pedeFotos,haQuanto,abre(){htmlLista='';if(form)desenhaForm();else if(conf)desenhaConf();else desenha();carrega()},atualiza(){if(c.visivel())desenha()}};
}
window.Problemas={cria};
})();
