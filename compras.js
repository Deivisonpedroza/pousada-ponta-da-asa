/* Lista de compras: a equipe marca o que está faltando (ou escreve), com quantidade e prazo, e quem vai às compras marca o que trouxe.
   Carregado só para quem entrou no painel. Autor, comprador e horas são gravados pelo banco. */
(function(){
// [categoria, figura, unidade comum, produtos]. Produto: 'Nome', 'Nome|figura' ou 'Nome|figura|unidade'.
// Insumos deduzidos dos pratos e drinks do cardápio. Para mudar o catálogo, edite aqui.
const CATALOGO=[
  ['Carnes e peixes','🥩','kg',['Camarão|🦐','Filé de camarão|🦐','Polvo|🐙','Peixe em postas|🐟','Filé de tilápia|🐟','Pilombeta ou agulhinha|🐟','Filé mignon|🥩','Contrafilé|🥩','Carne para iscas|🥩','Carne de sol|🥩','Carne moída|🥩','Filé de frango|🍗']],
  ['Frutas e verduras','🥬','kg',['Tomate|🍅','Tomate cereja|🍅','Cebola branca|🧅','Alho|🧄','Pimentão|🫑','Batata|🥔','Macaxeira|🍠','Alface|🥬|un','Folhas verdes|🥬|maço','Pepino|🥒','Abacaxi|🍍|un','Hortelã|🌿|maço','Manjericão|🌿|maço','Coentro|🌿|maço','Cebolinha|🌿|maço','Cenoura|🥕','Legumes variados|🥦','Limão|🍋','Limão siciliano|🍋','Laranja|🍊','Tangerina|🍊','Maracujá|🟡','Morango|🍓|bandeja','Uva|🍇','Banana|🍌','Mamão papaia|🥭','Melancia|🍉|un','Melão|🍈|un','Gengibre|🫚','Pimenta dedo-de-moça|🌶️|bandeja','Coco verde|🥥|un','Coco ralado|🥥|pacote']],
  ['Mercearia','🛒','kg',['Arroz branco|🍚','Arroz para risoto|🍚','Espaguete|🍝|pacote','Feijão|🫘','Farinha de mandioca|🥣','Farinha de trigo|🌾','Farinha de rosca|🍞','Goma de tapioca|🫓','Flocão para cuscuz|🌽|pacote','Açúcar|🧂','Sal|🧂','Azeite|🫒|garrafa','Óleo|🛢️|garrafa','Vinagre|🧴|garrafa','Pimenta-do-reino|🌶️|pacote','Molho de tomate|🥫|un','Leite de coco|🥥|garrafa','Azeite de dendê|🫙|garrafa','Leite condensado|🥫|un','Creme de leite|🥫|un','Ketchup|🍅|un','Mostarda|🟡|un','Café em pó|☕|pacote','Chá|🍵|caixa','Adoçante|💧|un']],
  ['Laticínios, ovos e padaria','🧀','un',['Ovos|🥚|bandeja','Leite|🥛|caixa','Manteiga|🧈|kg','Queijo mussarela|🧀|kg','Queijo parmesão|🧀|kg','Queijo gorgonzola|🧀|kg','Queijo coalho|🧀|kg','Presunto|🥓|kg','Iogurte|🥛','Pão francês|🥖','Pão de forma|🍞|pacote','Torradas|🍞|pacote','Bolo|🍰']],
  ['Bar: drinks e gelo','🍸','garrafa',['Vodka nacional|🍸','Rum|🥃','Gin|🍸','Tequila|🥃','Cachaça para caipirinha|🥃','Vermute rosso|🍷','Aperol|🍹','Licor de laranja|🍊','Licor de pêssego|🍑','Licor de cassis|🫐','Curaçau Blue|🔵','Xarope de grenadine|🔴','Xarope de gengibre|🫚','Xarope de açúcar|🍯','Suco de cranberry|🧃|un','Ginger ale|🥤|lata','Canela em pau|🪵|pacote','Polpa de fruta|🧊|kg','Gelo|🧊|saco']],
  // as bebidas, sorvetes e itens de frigobar vendidos prontos entram aqui, lidos do cardápio
  ['Descartáveis','🥤','pacote',['Guardanapo|🧻','Copo descartável|🥤','Canudo|🥤','Embalagem para viagem|🥡','Papel-toalha|🧻','Papel-filme|🎞️|rolo','Papel-alumínio|🎞️|rolo','Palito de dente|🪥','Saco de lixo|🗑️','Luva descartável|🧤|caixa']],
  ['Limpeza e lavanderia','🧽','un',['Detergente|🧴','Água sanitária|🧴|litro','Desinfetante|🧴|litro','Álcool 70%|🧴|litro','Limpador multiuso|🧴','Limpa-vidros|🪟','Esponja|🧽','Pano de chão|🧹','Vassoura|🧹','Rodo|🧹','Balde|🪣','Sabão para roupa|🧼|kg','Amaciante|🧺|litro','Inseticida|🦟']],
  ['Chalés e banheiros','🛏️','un',['Papel higiênico|🧻|fardo','Sabonete|🧼','Xampu|🧴','Condicionador|🧴','Lençol|🛏️','Fronha|🛏️','Travesseiro|🛏️','Toalha de banho|🛁','Toalha de rosto|🛁','Toalha de piscina|🏖️']],
  ['Gás, piscina e manutenção','🔧','un',['Gás de cozinha|🔥|botijão','Cloro para piscina|🏊|kg','Algicida|🏊|litro','Lâmpada|💡','Pilha|🔋|pacote','Resistência de chuveiro|🚿','Torneira|🚰','Veda-rosca|🔩','Fita isolante|🔌','Tinta|🎨|lata','Combustível|⛽|litro']],
];
// Produtos vendidos prontos: [categoria do cardápio, categoria na lista, figura, unidade, o que fica fora por não ser um produto comprado]
const PRONTOS=[
  ['Cervejas','Cervejas','🍺','un',/^balde|^latão /i,['Latão Devassa','Latão Amstel','Latão Skol','Latão Bohemia']],
  ['Bebidas sem álcool','Água, refrigerante e suco','🥤','un',/suco|jarra|cooler|coco verde|gelo/i],
  ['Doses','Destilados e licores','🥃','garrafa',/gin tônica|orloff/i,['Vodka Orloff','Vodka Slova']],['Cachaça','Destilados e licores','🥃','garrafa',/$^/],
  ['Espumantes','Vinhos e espumantes','🍾','garrafa',/$^/],['Vinho Branco','Vinhos e espumantes','🍷','garrafa',/$^/],['Vinho Rosé','Vinhos e espumantes','🍷','garrafa',/$^/],['Vinho Tinto','Vinhos e espumantes','🍷','garrafa',/$^/],
  ['Picolés e sorvetes','Picolés e sorvetes','🍦','un',/$^/],['Frigobar','Salgadinhos e frigobar','🍿','un',/$^/],
];
const UNIDADES=['un','kg','litro','pacote','caixa','fardo','garrafa','lata','saco','maço','bandeja','rolo','botijão'];
const PLURAL={un:'un',kg:'kg',litro:'litros',pacote:'pacotes',caixa:'caixas',fardo:'fardos',garrafa:'garrafas',lata:'latas',saco:'sacos','maço':'maços',bandeja:'bandejas',rolo:'rolos','botijão':'botijões'};
const DIAS=30;// histórico de comprados
const CSS=`
#v-compras h3{font-size:18px;margin:20px 0 8px}
#v-compras .cp{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;background:var(--card);border:1px solid var(--line);border-left:6px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px}
#v-compras .cp.urg{border-left-color:var(--bad)}
#v-compras .cp .ok{width:52px;height:52px;padding:0;border-radius:14px;border:3px solid var(--sea2);background:none;font-size:26px;line-height:1}
#v-compras .cp.fim .ok{background:#18794e;border-color:#18794e;color:#fff}#v-compras .cp.fim b{text-decoration:line-through;font-weight:400}
#v-compras .cp b{font-size:18px;overflow-wrap:anywhere}#v-compras .cp .qt{font-family:Sora,sans-serif;font-weight:700;font-size:18px;color:var(--sea2);white-space:nowrap}
#v-compras .sl{display:inline-block;border-radius:99px;padding:1px 10px;font-size:13px;font-weight:700;background:var(--line)}#v-compras .sl.u{background:#b3261e;color:#fff}
#v-compras .dupla{display:flex;gap:8px;flex-wrap:wrap}#v-compras .dupla button{min-height:56px;font-size:17px}
#cpDlg{width:min(900px,calc(100% - 12px));max-width:none;height:calc(100dvh - 12px);max-height:none;padding:0;overflow:hidden}
#cpDlg[open]{display:flex;flex-direction:column}
#cpDlg .t{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}#cpDlg .t h3{font-size:20px;overflow-wrap:anywhere}#cpDlg .t div{display:flex;gap:6px;flex:none}#cpDlg .t button{padding:6px 12px}
#cpDlg .k{display:flex;gap:6px;overflow-x:auto;padding:10px 12px 0;scrollbar-width:none;flex:none}#cpDlg .k button{flex:none;min-height:48px;white-space:nowrap}
#cpDlg .c{flex:1;overflow-y:auto;padding:12px}
#cpDlg .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
#cpDlg .g button{position:relative;min-height:112px;padding:8px 4px;font-weight:600;font-size:14px;line-height:1.2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;overflow-wrap:anywhere}
#cpDlg .ft{width:54px;height:54px;flex:none;display:grid;place-items:center;font-size:38px;line-height:1;position:relative;border-radius:10px;overflow:hidden}#cpDlg .ft img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#cpDlg .g .on{border:3px solid #18794e}#cpDlg .g .ja{background:#18794e;color:#fff;border-radius:99px;padding:1px 8px;font-size:13px}
#cpDlg h4{font-family:Sora,sans-serif;font-size:17px;margin:18px 0 8px}#cpDlg h4:first-child{margin-top:0}
#cpDlg .q{display:grid;grid-template-columns:72px minmax(0,160px) 72px;gap:10px;justify-content:center}#cpDlg .q button{min-height:68px;font-size:34px;padding:0;line-height:1}#cpDlg .q input{text-align:center;font:700 30px Sora,sans-serif}
#cpDlg .w{display:flex;flex-wrap:wrap;gap:8px}#cpDlg .w .chip{min-height:46px}
#cpDlg .p{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#cpDlg .p button{min-height:60px;font-weight:600}#cpDlg .p .on{background:#007c96;color:#fff;border-color:#007c96}#cpDlg .p .on.u{background:#b3261e;border-color:#b3261e}
#cpDlg .r{border-top:1px solid var(--line);padding:10px 12px calc(10px + env(safe-area-inset-bottom));display:grid;gap:8px}#cpDlg .r .pri{min-height:60px;font-size:19px}`;

function cria(c){
  const {sb,esc,toast,norm}=c;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const box=document.querySelector('#v-compras'),d=document.createElement('dialog');d.id='cpDlg';document.body.appendChild(d);
  const $=s=>d.querySelector(s);
  let L={},carregou=false,falhou=false,htmlLista='',cat='',busca='',it=null,f=null,ocupado=false;
  const diz=(...t)=>{if(c.voz())c.diz(t)};

  /* ---------- catálogo ---------- */
  const CAT=CATALOGO.flatMap(([k,fig,un,l])=>l.map(x=>{const [n,g,u]=x.split('|');return {n,c:k,f:g||fig,u:u||un,foto:''}}));
  const FIG=Object.fromEntries(CATALOGO.map(x=>[x[0],x[1]]));FIG.Outros='📦';
  (()=>{
    const vistos=new Set(CAT.map(i=>norm(i.n))),novos=[];
    const por=(n,p,foto)=>{if(!vistos.has(norm(n))){vistos.add(norm(n));novos.push({n,c:p[1],f:p[2],u:p[3],foto})}};
    PRONTOS.forEach(p=>{
      FIG[p[1]]=FIG[p[1]]||p[2];
      c.cardapio().filter(x=>x.c===p[0]&&!p[4].test(x.n)).forEach(x=>{
        let n=x.n.trim().replace(/\s*-?\s*(dose|garrafa grande|garrafinha|garrafa)$/i,'').replace(/^cerveja /i,'');
        if(n===n.toUpperCase())n=n[0]+n.slice(1).toLowerCase();
        por(n[0].toUpperCase()+n.slice(1),p,x.foto)});
      (p[5]||[]).forEach(n=>por(n,p,''))});
    CAT.push(...novos);
  })();
  // o que alguém já escreveu uma vez passa a aparecer para tocar
  function todos(){
    const tem=new Set(CAT.map(i=>norm(i.n))),ex=[];
    Object.values(L).forEach(x=>{const k=norm(x.nome);if(!tem.has(k)){tem.add(k);ex.push({n:x.nome,c:'Outros',f:'📦',u:x.unidade,foto:''})}});
    return [...CAT,...ex];
  }
  const cats=()=>[...new Set(todos().map(i=>i.c))];
  const abertas=()=>Object.values(L).filter(x=>x.status==='pedido');
  const naLista=n=>abertas().find(x=>norm(x.nome)===norm(n));
  const num=v=>String(+v).replace('.',',');
  const qt=x=>`${num(x.qtd)} ${+x.qtd>1?PLURAL[x.unidade]||x.unidade:x.unidade}`;

  /* ---------- prazo ---------- */
  const dia=n=>new Date(c.agora()-3*36e5+n*864e5).toISOString().slice(0,10);// dia na pousada (UTC-3)
  const dm=s=>s.slice(8,10)+'/'+s.slice(5,7);
  const prazoTxt=x=>x.urgente?'Urgente':!x.prazo?'Sem pressa':x.prazo<dia(0)?'Atrasado, era para '+dm(x.prazo):x.prazo===dia(0)?'Para hoje':x.prazo===dia(1)?'Para amanhã':'Até '+dm(x.prazo);
  const aperta=x=>x.urgente||(x.prazo&&x.prazo<=dia(0));
  const ordem=(a,b)=>aperta(b)-aperta(a)||(a.prazo||'9999').localeCompare(b.prazo||'9999')||a.nome.localeCompare(b.nome);

  /* ---------- dados ---------- */
  async function carrega(){
    const [a,b]=await Promise.all([sb.from('compras').select('*').eq('status','pedido').order('criado_em').limit(500),
      sb.from('compras').select('*').eq('status','comprado').gte('comprado_em',new Date(c.agora()-DIAS*864e5).toISOString()).order('comprado_em',{ascending:false}).limit(500)]);
    if(a.error||b.error){falhou=!carregou;mudou();return}
    falhou=false;carregou=true;L=Object.fromEntries([...b.data,...a.data].map(x=>[x.id,x]));mudou();
  }
  function recebe(x){if(x&&x.id){L[x.id]=x;mudou()}}
  function mudou(){c.mudou(abertas().length,abertas().filter(aperta).length);if(c.visivel())desenha();if(d.open&&!it)pintaItens()}
  async function muda(id,ch){
    const x=L[id];if(!x)return false;let r;
    try{r=await sb.from('compras').update(ch).eq('id',id).eq('status',x.status).select().maybeSingle()}catch(e){r={error:e}}
    if(r.error){toast(r.error.code==='23505'?'Este produto já foi pedido de novo e está na lista.':'Não salvou. Confira a internet e toque de novo.');return false}
    if(!r.data){toast('Outra pessoa já mexeu neste item. A lista foi atualizada.');await carrega();return false}
    recebe(r.data);return true;
  }

  /* ---------- a lista ---------- */
  function linha(x){
    const fim=x.status==='comprado';
    return `<div class="cp${fim?' fim':aperta(x)?' urg':''}"><button class="ok" data-c="${fim?'volta':'comprei'}" data-id="${esc(x.id)}" aria-label="${fim?'Devolver para a lista':'Comprei'}: ${esc(x.nome)}">${fim?'✓':''}</button>
      <div><b>${esc(x.nome)}</b>${fim?'':` <span class="sl${aperta(x)?' u':''}">${prazoTxt(x)}</span>`}${x.obs?`<div>${esc(x.obs)}</div>`:''}
      <div class="small muted">${fim?`Comprado por ${esc(x.comprado_nome)} em ${new Date(x.comprado_em).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Maceio'})}`:`Pedido por ${esc(x.autor_nome)}${x.mudado_nome&&x.mudado_nome!==x.autor_nome?`, alterado por ${esc(x.mudado_nome)}`:''}`}</div></div>
      <div style="text-align:right"><div class="qt">${qt(x)}</div>${fim?'':`<button data-c="muda" data-id="${esc(x.id)}" style="min-height:40px;padding:6px 12px;margin-top:4px">Mudar</button>`}</div></div>`;
  }
  // urgentes primeiro; o resto por tipo de produto, que é como se anda no mercado
  function grupos(){
    const ab=abertas().sort(ordem),g=[['🔴 Comprar já',ab.filter(aperta)]],ks=[...cats(),'Outros'];
    const resto=ab.filter(x=>!aperta(x));
    [...new Set([...ks,...resto.map(x=>x.categoria)])].forEach(k=>g.push([(FIG[k]||'📦')+' '+k,resto.filter(x=>x.categoria===k)]));
    return g.filter(x=>x[1].length);
  }
  function desenha(){
    if(!carregou){box.innerHTML=falhou?'<p class="muted">A lista não carregou. Confira a internet e recarregue a página.</p>':'<p class="muted">Carregando…</p>';htmlLista='';return}
    const ab=abertas(),cp=Object.values(L).filter(x=>x.status==='comprado').sort((a,b)=>new Date(b.comprado_em)-new Date(a.comprado_em));
    const aberto=box.querySelector('details')?.open;
    const h=`<h2 style="font-size:28px;margin:8px 0">Lista de compras</h2>
      <p class="muted" style="margin-top:0">Viu que está acabando? Ponha aqui. Quem for comprar toca no quadrado do que já trouxe.</p>
      <div class="dupla"><button class="pri" data-c="novo">+ Pedir produto</button>${ab.length?'<button data-c="zap">Mandar a lista no WhatsApp</button><button data-c="copia">Copiar a lista</button>':''}</div>
      ${ab.length?grupos().map(([t,l])=>`<h3>${esc(t)} <span class="muted">${l.length}</span></h3>${l.map(linha).join('')}`).join(''):'<p class="card" style="margin-top:16px">Nada para comprar agora.</p>'}
      ${cp.length?`<details style="margin-top:20px"><summary style="cursor:pointer;min-height:44px;font-weight:600">Comprados nos últimos ${DIAS} dias (${cp.length})</summary>${cp.slice(0,100).map(linha).join('')}</details>`:''}`;
    if(h!==htmlLista){htmlLista=h;box.innerHTML=h;const dt=box.querySelector('details');if(dt)dt.open=!!aberto}
  }
  const texto=()=>'*Lista de compras · Ponta da Asa*\n'+grupos().map(([t,l])=>`\n*${t}*\n`+l.map(x=>`☐ ${x.nome}: ${qt(x)}${x.urgente||!x.prazo?'':' ('+prazoTxt(x).toLowerCase()+')'}${x.obs?' - '+x.obs:''}`).join('\n')).join('\n');
  box.addEventListener('click',async e=>{
    const b=e.target.closest('[data-c]');if(!b)return;const a=b.dataset.c,x=L[b.dataset.id];
    if(a==='novo'){abre();return}
    if(a==='zap'){window.open('https://wa.me/?text='+encodeURIComponent(texto()),'_blank','noopener');return}
    if(a==='copia'){try{await navigator.clipboard.writeText(texto());toast('Lista copiada')}catch(_){toast('Não copiou. Use o botão do WhatsApp.')}return}
    if(!x)return;
    if(a==='muda'){abre();escolhe(todos().find(i=>norm(i.n)===norm(x.nome))||{n:x.nome,c:x.categoria,f:'📦',u:x.unidade,foto:''},true);return}
    b.disabled=true;
    if(a==='comprei'){if(await muda(x.id,{status:'comprado'}))toast(x.nome+': comprado')}
    if(a==='volta'){if(await muda(x.id,{status:'pedido'}))toast(x.nome+' voltou para a lista')}
    b.disabled=false;
  });

  /* ---------- pedir produto ---------- */
  const figura=i=>`<span class="ft"><span aria-hidden="true">${i.f}</span>${i.foto?`<img alt="" loading="lazy" src="${esc(i.foto)}" onerror="this.remove()">`:''}</span>`;
  const limpo=t=>t.trim().replace(/\s+/g,' ').slice(0,80);
  function itens(){
    const t=norm(busca.trim()),ts=todos(),l=t?ts.filter(i=>norm(i.n).includes(t)).slice(0,60):ts.filter(i=>i.c===cat),n=limpo(busca);
    const novo=n.length>1&&!ts.some(i=>norm(i.n)===t)?`<button type="button" class="pri" data-c="escrito" style="width:100%;min-height:60px;margin-bottom:12px">+ Pedir “${esc(n)}”</button>`:'';
    return novo+`<div class="g">${l.map(i=>{const x=naLista(i.n);return `<button type="button" data-c="item" data-n="${esc(i.n)}"${x?' class="on"':''}>${figura(i)}<span>${esc(i.n)}</span>${x?`<span class="ja">✓ ${qt(x)}</span>`:''}</button>`}).join('')}</div>`;
  }
  const chips=()=>cats().map(k=>`<button type="button" class="chip${k===cat&&!busca?' on':''}" data-c="cat" data-k="${esc(k)}">${FIG[k]||'📦'} ${esc(k)}</button>`).join('');
  function pintaItens(){if($('#cpItens')){$('#cpItens').innerHTML=itens();$('.r').innerHTML=pe()}}
  const pe=()=>{const n=abertas().length;return `<button type="button" class="pri" data-c="fecha">${n?`Pronto · ${n} na lista`:'Fechar'}</button>`};
  const PRAZOS=[['urgente','🔴 Urgente, acabou'],['amanha','🟠 Até amanhã'],['semana','🟢 Em até 7 dias'],['livre','⚪ Sem pressa']];
  function render(){
    const topo=(t,v)=>`<div class="t"><h3>${esc(t)}</h3><div>${v?'<button type="button" data-c="volta">← Voltar</button>':''}<button type="button" data-c="voz" aria-label="Ler em voz alta" aria-pressed="${c.voz()}">${c.voz()?'🔊':'🔇'}</button><button type="button" data-c="fecha" aria-label="Fechar">✕</button></div></div>`;
    if(!it){
      d.innerHTML=topo('O que está faltando?')+`<div style="padding:10px 12px 0"><input id="cpBusca" type="search" maxlength="80" autocomplete="off" placeholder="🔍 Buscar ou escrever o produto" aria-label="Buscar ou escrever o produto"></div><div class="k">${chips()}</div><div class="c" id="cpItens">${itens()}</div><div class="r">${pe()}</div>`;
      $('#cpBusca').value=busca;return;
    }
    const x=f.id&&L[f.id],eu=c.me()||{};
    d.innerHTML=topo(it.n,true)+`<div class="c"><div style="display:flex;justify-content:center;margin-bottom:8px">${figura(it)}</div>
      ${x?`<p class="rest" role="note">Já está na lista: ${qt(x)}, pedido por ${esc(x.autor_nome)}. Aqui você muda o pedido.</p>`:''}
      <h4>Quanto?</h4><div class="q"><button type="button" data-c="menos" aria-label="Diminuir">−</button><input id="cpQtd" inputmode="decimal" maxlength="7" aria-label="Quantidade"><button type="button" data-c="mais" aria-label="Aumentar">+</button></div>
      <div class="w" style="margin-top:10px;justify-content:center">${[...new Set([it.u,f.u,...UNIDADES])].map(u=>`<button type="button" class="chip${u===f.u?' on':''}" data-c="un" data-k="${esc(u)}" aria-pressed="${u===f.u}">${esc(u)}</button>`).join('')}</div>
      <h4>Para quando?</h4><div class="p">${PRAZOS.map(([k,t])=>`<button type="button" data-c="prazo" data-k="${k}" class="${f.p===k?'on':''}${k==='urgente'?' u':''}" aria-pressed="${f.p===k}">${t}</button>`).join('')}</div>
      <label for="cpData" style="display:block;margin:10px 0 6px">Ou escolha o dia</label><input id="cpData" type="date" min="${dia(0)}">
      <h4><label for="cpObs">Marca ou detalhe (se precisar)</label></h4><input id="cpObs" maxlength="200" placeholder="Ex.: marca, tamanho">
      ${x&&(x.autor===eu.user_id||eu.papel==='admin')?'<button type="button" data-c="tira" style="margin-top:16px;color:var(--bad)">Tirar da lista</button>':''}</div>
      <div class="r"><button type="button" class="pri" data-c="poe">${x?'Salvar a mudança':'✅ Pôr na lista'}</button></div>`;
    $('#cpQtd').value=f.q;$('#cpObs').value=f.obs;$('#cpData').value=f.p==='data'?f.data:'';
    $('#cpData').addEventListener('change',e=>{guarda();f.data=e.target.value;f.p=f.data?'data':'semana';const y=$('.c').scrollTop;render();$('.c').scrollTop=y});
  }
  const guarda=()=>{f.q=$('#cpQtd').value;f.obs=$('#cpObs').value};
  const valor=t=>{const v=Math.round(parseFloat(String(t).replace(',','.'))*100)/100;return v>0&&v<100000?v:0};
  function escolhe(i,direto){
    const x=naLista(i.n);it=i;
    f=x?{id:x.id,q:num(x.qtd),u:x.unidade,obs:x.obs,p:x.urgente?'urgente':x.prazo?'data':'livre',data:x.prazo||''}:{id:'',novo:c.novoId(),q:'1',u:i.u,obs:'',p:'semana',data:''};
    f.direto=!!direto;render();diz(i.n,x?'Já está na lista.':'','Quanto precisa? E para quando?');
  }
  async function poe(){
    guarda();const q=valor(f.q);if(!q){toast('Escreva a quantidade');$('#cpQtd').focus();return}
    const v={qtd:q,unidade:f.u,obs:limpo(f.obs),urgente:f.p==='urgente',prazo:f.p==='urgente'?dia(0):f.p==='amanha'?dia(1):f.p==='semana'?dia(7):f.p==='data'?f.data:null};
    const b=$('[data-c=poe]'),nome=it.n;ocupado=true;b.disabled=true;let ok=false;
    if(f.id)ok=await muda(f.id,v);
    else{
      // o mesmo número em nova tentativa: se a primeira chegou e só a resposta se perdeu, não duplica
      let r;try{r=await sb.from('compras').insert({id:f.novo,nome,categoria:it.c,...v}).select().single()}catch(e){r={error:e}}
      if(r.error&&r.error.code==='23505'){
        await carrega();const x=naLista(nome);
        if(x&&x.id===f.novo)ok=true;
        else{ocupado=false;if(x){const dir=f.direto;toast('Outra pessoa acabou de pedir. Confira a quantidade.');escolhe(it,dir)}else{b.disabled=false;toast('Não salvou. Toque de novo.')}return}
      }else if(r.error)toast('Não salvou. Confira a internet e toque de novo.');
      else{recebe(r.data);ok=true}
    }
    ocupado=false;if(!ok){b.disabled=false;return}
    toast(`${nome}: ${qt(v)} na lista`);diz(nome,num(q)+' '+(q>1?PLURAL[f.u]||f.u:f.u),'Está na lista.');segue();
  }
  function segue(){const dir=f.direto;it=null;f=null;busca='';if(dir)d.close();else render()}
  d.addEventListener('cancel',e=>{if(ocupado)e.preventDefault()});
  d.addEventListener('close',()=>{it=null;f=null});
  d.addEventListener('input',e=>{if(e.target.id==='cpBusca'){busca=e.target.value;$('#cpItens').innerHTML=itens();$('.k').innerHTML=chips()}});
  d.addEventListener('click',async e=>{
    const b=e.target.closest('[data-c]');if(!b||ocupado)return;const a=b.dataset.c,k=b.dataset.k;
    if(a==='fecha'){d.close();return}
    if(a==='voz'){if(it)guarda();c.mudaVoz();render();diz('Voz ligada.');return}
    if(a==='volta'){const dir=f.direto;it=null;f=null;if(dir)d.close();else render();return}
    if(a==='cat'){cat=k;busca='';render();$('.k .on').scrollIntoView({block:'nearest',inline:'center'});diz(k);return}
    if(a==='item'){escolhe(todos().find(i=>i.n===b.dataset.n));return}
    if(a==='escrito'){const n=limpo(busca);escolhe({n:n[0].toUpperCase()+n.slice(1),c:'Outros',f:'📦',u:'un',foto:''});return}
    if(a==='poe'){poe();return}
    if(a==='tira'){if(!c.confirmar(`Tirar ${it.n} da lista?`))return;ocupado=true;const ok=await muda(f.id,{status:'cancelado'});ocupado=false;if(ok){toast('Saiu da lista');segue()}return}
    guarda();
    if(a==='mais'||a==='menos'){const v=valor(f.q);f.q=num(a==='mais'?Math.floor(v)+1:Math.max(v>1?Math.ceil(v)-1:v||1,.01));$('#cpQtd').value=f.q;diz(f.q);return}
    const y=$('.c').scrollTop;
    if(a==='un'){f.u=k;diz(k)}
    if(a==='prazo'){f.p=k;diz(PRAZOS.find(p=>p[0]===k)[1].replace(/^\S+ /,''))}
    render();$('.c').scrollTop=y;
  });
  function abre(){it=null;f=null;busca='';cat=cat||cats()[0];render();if(!d.open)d.showModal();diz('O que está faltando? Toque na figura.');if(!carregou)carrega()}
  return {carrega,recebe,abre,atualiza(){if(c.visivel())desenha()}};
}
window.Compras={cria};
})();
