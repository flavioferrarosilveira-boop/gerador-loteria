{
const G={
 mega:{id:'mega',nome:'Mega-Sena',N:60,k:6,preco:6,cor:'#157a50',fx:[[6,'Sena'],[5,'Quina'],[4,'Quadra']],cols:10,pool:[7,12],max:20,semana:3,fixo:{}},
 loto:{id:'loto',nome:'Lotofácil',N:25,k:15,preco:3.5,cor:'#8a0a80',fx:[[15,'15 acertos'],[14,'14 acertos'],[13,'13 acertos'],[12,'12 acertos'],[11,'11 acertos']],cols:5,pool:[16,18],max:20,semana:6,fixo:{13:35,12:14,11:7}},
 dia:{id:'dia',nome:'Dia de Sorte',N:31,k:7,preco:2.5,cor:'#a3560c',fx:[[7,'7 acertos'],[6,'6 acertos'],[5,'5 acertos'],[4,'4 acertos']],cols:7,pool:[8,12],max:15,semana:6,mes:true,fixo:{5:25,4:5}}
};
const PRECO_DESDE='2025-07-10';
const MES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
let g=G.mega,last=[],D={},POP={},desd=[],MO={},LIG=new Set(['pop','cob']);
const $=id=>document.getElementById(id);
const fmt=(x,d=0)=>x.toLocaleString('pt-BR',{maximumFractionDigits:d,minimumFractionDigits:d});
const brl=x=>x.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:x>=1e5?0:2,minimumFractionDigits:x>=1e5?0:2});
const pad=n=>String(n).padStart(2,'0');
const dia=s=>s?s.split('-').reverse().join('/'):'';
const pl=(n,a,b)=>`${fmt(n)} ${n==1?a:b}`;
function C(n,k){if(k<0||k>n)return 0;let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return Math.round(r)}
const preco=n=>C(n,g.k)*g.preco;
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};

// sorteio criptográfico sem viés
const buf=new Uint32Array(256);let bi=256;
function u32(){if(bi>=256){crypto.getRandomValues(buf);bi=0}return buf[bi++]}
function rint(n){const lim=Math.floor(4294967296/n)*n;let x;do{x=u32()}while(x>=lim);return x%n}
const rapido=n=>Math.floor(Math.random()*n);
function pick(N,k,R=rint,fix=[],exc=[]){const a=[];for(let i=1;i<=N;i++)if(!fix.includes(i)&&!exc.includes(i))a.push(i);const m=k-fix.length;for(let i=0;i<m;i++){const j=i+R(a.length-i);[a[i],a[j]]=[a[j],a[i]]}return fix.concat(a.slice(0,m)).sort((x,y)=>x-y)}

// popularidade ajustada aos ganhadores reais: devolve log(gente que joga parecido / média)
function pop(t){
 const M=POP[g.id],n=t.length,k=g.k,s=new Set(t);let v=0;
 for(const x of t)v+=M.pesos[x-1];
 v=v*k/n-M.pesos.reduce((a,b)=>a+b,0)*k/g.N;
 let adj=0,tri=0,ev=0;const L={},Co={};
 for(const x of t){if(s.has(x+1)){adj++;if(s.has(x+2))tri++}if(x%2==0)ev++;const l=Math.floor((x-1)/g.cols),c=(x-1)%g.cols;L[l]=(L[l]||0)+1;Co[c]=(Co[c]||0)+1}
 const par=o=>Object.values(o).reduce((a,x)=>a+x*(x-1)/2,0),q=k*(k-1)/(n*(n-1)),q3=q*(k-2)/(n-2);
 const f=[adj*q,tri*q3,par(L)*q,par(Co)*q,(ev*k/n-k*Math.floor(g.N/2)/g.N)**2];
 f.forEach((x,i)=>v+=M.f[i]*(x-M.mu[i]));
 // jogos "desenhados" (sequência inteira) fogem do modelo linear: muita gente faz
 let run=1,mr=1;for(let i=1;i<n;i++){run=t[i]==t[i-1]+1?run+1:1;mr=Math.max(mr,run)}
 if(mr>=(g.k==15?10:5))v+=1.5;
 return v}
const popTxt=v=>{const p=Math.round((1-Math.exp(v))*100);return p>0?`<b>${p}% menos</b> gente joga parecido`:p<0?`<b>${-p}% mais</b> gente joga parecido`:'na média de popularidade'};
const inter=(a,b)=>{const s=new Set(b);let c=0;for(const x of a)if(s.has(x))c++;return c};

// probabilidades
const hyper=(h,n=g.k)=>C(n,h)*C(g.N-n,g.k-h)/C(g.N,g.k);
const pmin=n=>{let p=0;for(let h=g.fx.at(-1)[0];h<=g.k;h++)p+=hyper(h,n);return p};
const um=p=>p>=.9995?'quase certo':p<=0?'—':'1 em '+fmt(1/p,1/p<10?1:0);
const pct=p=>fmt(p*100,p>=.01?1:p>=1e-4?3:p>=1e-6?5:7)+'%';

// prêmio de um jogo (com qualquer nº de dezenas) num concurso
function confere(c,t,mes){
 const h=inter(t,c[2]),n=t.length,fx=[];let val=0,falta=false;
 g.fx.forEach(([a,nm],i)=>{const q=C(h,a)*C(n-h,g.k-a);if(!q)return;
  const v=c[3]?.[i]?.[1]||g.fixo[a];if(v)val+=q*v;else falta=true;fx.push([q,nm])});
 let ms=null;if(g.mes&&mes!=null&&c[4]!=null){ms=c[4]==mes;if(ms)val+=2.5*C(n,g.k)}
 return {h,fx,val,falta,ms}}

const draws=()=>D[g.id].concursos,ult=()=>draws().at(-1),proxN=()=>ult()[0]+1;
function balls(t,mes,hit,mesHit){return `<div class="balls">${t.map(x=>`<span class="b ${hit&&!hit.includes(x)?'off':''}">${pad(x)}</span>`).join('')}${mes!=null?`<span class="b mes ${mesHit===false?'off':''}">${MES[mes]}</span>`:''}</div>`}

// ---------- jogo e seções
$('games').innerHTML=Object.values(G).map(x=>`<button data-g="${x.id}" aria-pressed="false">${x.nome}</button>`).join('');
$('games').onclick=e=>{const b=e.target.closest('button');if(b&&POP.mega)setGame(b.dataset.g)};
function rota(){const h=location.hash.slice(1),v=$('v-'+h)?h:'gerar';for(const a of $('nav').children){const on=a.hash=='#'+v;$('v-'+a.hash.slice(1)).hidden=!on;on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
 if(!POP.mega)return;if(v=='meus')meus();if(v=='resultados')resultados();if(v=='teste'&&!$('lTab').innerHTML)teste()}
addEventListener('hashchange',()=>{rota();scrollTo(0,Math.min(scrollY,document.querySelector('header').offsetHeight))});
function setGame(id){
 g=G[id];document.documentElement.style.setProperty('--ac',g.cor);store.set('lot-jogo',id);
 for(const b of $('games').children)b.setAttribute('aria-pressed',b.dataset.g==id);
 const q=$('qtd').value||5;$('qtd').innerHTML=[1,2,3,5,7,10,15,20,30].map(n=>`<option ${n==q?'selected':''}>${n}</option>`).join('');
 let h='';for(let n=g.k;n<=g.max;n++)h+=`<option value="${n}">${n} · ${brl(preco(n))}</option>`;
 for(const i of ['dez','fD','pDez'])$(i).innerHTML=h;
 $('fF').value=g.semana;$('mDe').value=$('mAte').value=proxN();$('rN').value='';
 $('fixos').value=$('excluir').value='';
 status();gerar();prova();orcamento();plano();custo();prob();evIni();setupDesd();$('lTab').innerHTML='';$('tecTxt').textContent='';rota()}
function status(){const u=ult(),p=D[g.id].proximo;
 const hoje=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
 $('status').textContent=`Último concurso: ${u[0]}, ${dia(u[1])}.`+(p&&p.data>=hoje?` Próximo: ${p.concurso}, ${dia(p.data)}${p.estimado?`, prêmio estimado em ${mi(p.estimado)}`:''}.`:'');
 $('fonte').textContent=`${fmt(D.mega.concursos.length+D.loto.concursos.length+D.dia.concursos.length)} concursos na base. Última atualização: ${new Date(D[g.id].atualizado.replace('Z',':00Z')).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}. Resultados da Caixa, obtidos por loterias.json (eitchtee), LotteryBrasilDATA (tomasbp2) e loterias-api (guto-alves).`}
const mi=v=>v>=1e9?`R$ ${fmt(v/1e9,v%1e9?1:0)} ${v<2e9?'bilhão':'bilhões'}`:`R$ ${fmt(v/1e6,v%1e6?1:0)} ${v<2e6?'milhão':'milhões'}`;

// ---------- gerar
const lista=s=>[...new Set((s.match(/\d+/g)||[]).map(Number).filter(x=>x>=1&&x<=g.N))];
const TD=Object.fromEntries(Object.values(TECNICAS).flat().map(t=>[t[0],t]));
$('tec').innerHTML=[['valor','Aumentam o prêmio ou evitam desperdício'],['hist','Leem o histórico'],['forma','Formato do jogo']].map(([c,n])=>`<div class="tec"><span>${n}</span><div>${TECNICAS[c].map(t=>`<button data-t="${t[0]}" aria-pressed="false">${t[1]}</button>`).join('')}</div></div>`).join('')+'<div class="row"><button class="ln" data-p="todas">Ligar todas</button><button class="ln" data-p="padrao">Recomendadas</button><button class="ln" data-p="nada">Nenhuma, aleatório puro</button></div>';
function pintaTec(){for(const b of $('tec').querySelectorAll('[data-t]'))b.setAttribute('aria-pressed',LIG.has(b.dataset.t));store.set('lot-tec',[...LIG])}
$('tec').onclick=e=>{const b=e.target.closest('button');if(!b||!POP.mega)return;const t=b.dataset.t,p=b.dataset.p;
 if(t){LIG.has(t)?LIG.delete(t):LIG.add(t);let x=`<b>${TD[t][1]}.</b> ${TD[t][2]}`;
  if(HIST.includes(t)){const m=motor(),u=placar(m.T[t],m.n);x+=` Nos ${fmt(m.n)} concursos testados fez ${fmt(u.m,2)} acertos por jogo; ao acaso seriam ${fmt(g.k*g.k/g.N,2)}.`}
  $('tecTxt').innerHTML=x}
 else{LIG=new Set(p=='nada'?[]:p=='padrao'?['pop','cob']:Object.keys(TD).filter(x=>x!='fria'));$('tecTxt').textContent=p=='todas'?'Todas ligadas, menos Frias, que anularia Quentes.':''}
 pintaTec();gerar()};
// percorre toda a história uma vez por loteria; serve ao gerador e ao placar
function roda(ds,N,k){const M=new Motor(N,k),T={};for(const t of HIST)T[t]=new Float64Array(k+1);let n=0;for(const d of ds){const r=M.passo(d);if(r){n++;for(const t in r)T[t][r[t]]++}}return{M,T,n}}
function motor(){const u=ult()[0];if(MO[g.id]?.u!=u)MO[g.id]={u,...roda(draws().map(c=>c[2]),g.N,g.k)};return MO[g.id]}
function placar(t,n){const mu=g.k*g.k/g.N,dp=Math.sqrt(mu*(1-g.k/g.N)*(g.N-g.k)/(g.N-1)/n),low=g.fx.at(-1)[0];let m=0,c=0;for(let h=0;h<=g.k;h++){m+=h*t[h];if(h>=low)c+=t[h]}m/=n;return{m,c,z:(m-mu)/dp}}
// perfil típico: faixas centrais de 80% de sorteios uniformes, por tamanho de jogo
const PF={};
const forma=(t,u)=>{let s=0,e=0,a=0;for(let i=0;i<t.length;i++){s+=t[i];if(t[i]%2==0)e++;if(i&&t[i]==t[i-1]+1)a++}return[s,e,a,inter(t,u)]};
function perfil(n){const K=g.id+n;if(!PF[K]){const u=pick(g.N,g.k,rapido),A=Array.from({length:4000},()=>forma(pick(g.N,n,rapido),u));PF[K]=[0,1,2,3].map(i=>{const v=A.map(a=>a[i]).sort((a,b)=>a-b);return[v[400],v[3599]]})}return PF[K]}
function avaliador(n,L){const hs=HIST.filter(t=>L.has(t)),S=hs.length?motor().M.notas():null,u=ult()[2],pf=L.has('perfil')?perfil(n):null,w=S&&Array.from({length:g.N},(_,i)=>hs.reduce((a,t)=>a+S[t][i],0)/Math.sqrt(hs.length));
 return t=>{let e=0;if(L.has('pop'))e+=pop(t);if(w){let s=0;for(const x of t)s+=w[x-1];e-=.3*s/Math.sqrt(n)}if(pf){const f=forma(t,u);for(let i=0;i<4;i++)if(f[i]<pf[i][0]||f[i]>pf[i][1])e+=5}return e}}
const sobra=(a,b,E)=>{const d=Math.max(0,inter(a,b)-E);return .12*d*d};
function gerar(){
 const q=+$('qtd').value,n=+$('dez').value,fix=lista($('fixos').value),exc=lista($('excluir').value).filter(x=>!fix.includes(x));
 if(fix.length>=n){$('resumo').textContent=`Você fixou ${fix.length} dezenas. O máximo é ${n-1} num jogo de ${n}.`;return}
 if(g.N-exc.length<n){$('resumo').textContent='Você excluiu dezenas demais para montar o jogo.';return}
 const L=LIG,nota=avaliador(n,L),guia=L.has('pop')||L.has('perfil')||HIST.some(t=>L.has(t)),cob=L.has('cob')||L.has('otim'),E=n*n/g.N,out=[],vistos=new Set();
 for(let i=0;i<q;i++){let best=null,bs=1e9;
  for(let k=0;k<(guia||cob?400:30);k++){const t=pick(g.N,n,rint,fix,exc),key=t.join();if(vistos.has(key))continue;
   let s=nota(t);if(cob)for(const o of out)s+=sobra(t,o.t,E);
   if(s<bs){bs=s;best={t}}if(!guia&&!cob)break}
  if(!best)break;vistos.add(best.t.join());out.push(best)}
 if(L.has('otim')&&out.length)recoze(out,nota,E,fix,exc);
 for(const o of out){o.v=pop(o.t);o.mes=g.mes?rint(12):null}
 last=out;const cs=C(n,g.k)*out.length,u=ult()[2];
 $('resumo').innerHTML=`<b>${brl(cs*g.preco)}</b> por ${pl(out.length,'jogo','jogos')}. Chance de ${g.fx[0][1].toLowerCase()}: <b>${um(cs/C(g.N,g.k))}</b>, igual com qualquer técnica.${out.length<q?' Não há mais combinações diferentes com essas escolhas.':''}`;
 $('tks').innerHTML=out.map(o=>{const f=forma(o.t,u);return `<div class="tk">${balls(o.t,o.mes)}<div class="meta"><span>${popTxt(o.v)}</span><span>Soma ${f[0]}</span><span>${pl(f[1],'par','pares')}</span><span>${pl(f[3],'repetida','repetidas')} do último</span></div></div>`}).join('')}
function recoze(out,nota,E,fix,exc){const P=5000*Math.min(4,Math.ceil(out.length/3)),liv=[];for(let i=1;i<=g.N;i++)if(!fix.includes(i)&&!exc.includes(i))liv.push(i);if(liv.length<=out[0].t.length-fix.length)return;
 const N=out.map(o=>nota(o.t)),custo=(t,i)=>{let s=0;out.forEach((o,j)=>{if(j!=i)s+=inter(t,o.t)==t.length?50:sobra(t,o.t,E)});return s};
 for(let p=0;p<P;p++){const T=.15*(1-p/P)+1e-4,i=rapido(out.length),t=out[i].t,sai=t.filter(x=>!fix.includes(x))[rapido(t.length-fix.length)];let en;do en=liv[rapido(liv.length)];while(t.includes(en));
  const y=t.map(x=>x==sai?en:x).sort((a,b)=>a-b),ny=nota(y),d=ny+custo(y,i)-N[i]-custo(t,i);if(d<0||Math.random()<Math.exp(-d/T)){out[i].t=y;N[i]=ny}}}
$('btnGerar').onclick=gerar;for(const i of ['qtd','dez'])$(i).onchange=gerar;
const linha=(t,m)=>t.map(pad).join(' ')+(m!=null?' '+MES[m]:'');
async function copiar(txt,b){const a=b.textContent;try{await navigator.clipboard.writeText(txt);b.textContent='Copiado'}catch(e){b.textContent='Não foi possível copiar'}setTimeout(()=>b.textContent=a,1600)}
$('btnCopiar').onclick=e=>copiar(g.nome+'\n'+last.map(o=>linha(o.t,o.mes)).join('\n'),e.target);
function guardar(js,b){const m=store.get('lot-meus',[]);let n=0;for(const o of js){if(m.some(x=>x.g==g.id&&x.t.join()==o.t.join()&&x.de==proxN()))continue;m.push({g:g.id,t:o.t,m:o.mes??null,de:proxN(),ate:proxN()});n++}
 const ok=store.set('lot-meus',m),a=b.textContent;b.textContent=!ok?'Este navegador não permite guardar':n?`Guardados para o ${proxN()}`:'Já estavam guardados';setTimeout(()=>b.textContent=a,2200)}
$('btnSalvar').onclick=e=>guardar(last,e.target);
function prova(){const M=POP[g.id],e=Object.entries(M.pago),nm={mega:{4:'Quadra',5:'Quina'},loto:{14:'14 acertos'},dia:{6:'6 acertos'}}[g.id];
 $('provaTxt').textContent=`O modelo aprendeu quais dezenas as pessoas preferem usando o número de ganhadores de concursos antigos. Depois foi testado em ${M.teste} concursos que ele não conhecia. Quando saiu uma combinação que ele previa ser pouco jogada, cada ganhador recebeu bem mais:`;
 $('prova').innerHTML=e.map(([f,[a,b]])=>`<span>${nm[f]}, pouco jogada</span><div style="width:100%"></div><b>${brl(a)}</b><span>${nm[f]}, muito jogada</span><div style="width:${b/a*100}%;opacity:.55"></div><b>${brl(b)}</b>`).join('');
 const o=M.pesos.map((p,i)=>[p,i+1]).sort((a,b)=>b[0]-a[0]);
 $('provaNota').textContent=`Prêmio mediano por ganhador, de ${dia(M.testeDesde)} a ${dia(M.testeAte)}: 20% menos jogadas contra 20% mais jogadas. Correlação entre previsto e real: ${fmt(M.rho,2)} (1 seria perfeita). Dezenas mais jogadas: ${o.slice(0,6).map(x=>pad(x[1])).join(', ')}. Menos jogadas: ${o.slice(-6).reverse().map(x=>pad(x[1])).join(', ')}. Isso não muda a chance de acertar.`}

// ---------- meus jogos
function meus(){
 const all=store.get('lot-meus',[]),m=all.map((o,i)=>({...o,i})).filter(o=>o.g==g.id);let gasto=0,ganho=0,falta=false;
 const h=m.map(o=>{const cs=draws().filter(c=>c[0]>=o.de&&c[0]<=o.ate),r=cs.map(c=>[c,confere(c,o.t,o.m)]);
  gasto+=cs.length*preco(o.t.length);let v=0;for(const [,x] of r){v+=x.val;falta||=x.falta}ganho+=v;
  const b=r.length?r.reduce((a,x)=>x[1].h>=a[1].h?x:a):null,esp=o.ate-Math.max(o.de-1,ult()[0]);
  const premio=b&&(b[1].fx.length?b[1].fx.map(([q,n])=>q>1?`${fmt(q)}× ${n}`:n).join(', '):'sem faixa premiada');
  return `<div class="tk">${balls(o.t,o.m,b&&b[0][2],b?b[1].ms===true:undefined)}<div class="meta">${b?`<span>${r.length>1?'Melhor: concurso':'Concurso'} ${b[0][0]}, <b>${pl(b[1].h,'acerto','acertos')}</b>${g.id=='mega'||b[1].fx.length!=1||b[1].fx[0][0]>1?', '+premio:''}</span>${v?`<span>Prêmios: <b>${brl(v)}</b></span>`:''}`:''}${esp>0?`<span>Aguardando ${esp>1?pl(esp,'concurso','concursos')+' a partir do ':'o concurso '}${Math.max(o.de,proxN())}</span>`:''}<button class="ln" data-x="${o.i}">Remover</button></div></div>`}).join('');
 $('mLista').innerHTML=h||`<p>Nenhum jogo de ${g.nome} guardado. Gere jogos e toque em “Guardar todos”, ou adicione abaixo os que você já fez.</p>`;
 $('mKpi').innerHTML=m.length?[[m.length,'jogos guardados'],[brl(gasto),'gasto nos já sorteados'],[brl(ganho),falta?'em prêmios, falta o valor de algum':'em prêmios'],[brl(ganho-gasto).replace('-','−'),'saldo']].map(([a,b])=>`<div class="kpi"><b>${a}</b><span>${b}</span></div>`).join(''):''}
$('mLista').onclick=e=>{const x=e.target.dataset.x;if(x==null)return;const m=store.get('lot-meus',[]);m.splice(+x,1);store.set('lot-meus',m);meus()};
$('mAdd').onclick=()=>{const de=+$('mDe').value,ate=Math.max(de,+$('mAte').value||de),m=store.get('lot-meus',[]),ruim=[];let n=0;
 if(!(de>=1)){$('mMsg').textContent='Informe o número do concurso.';return}
 $('mTxt').value.split('\n').forEach((l,i)=>{if(!l.trim())return;const t=lista(l).sort((a,b)=>a-b),qt=(l.match(/\d+/g)||[]).length,ms=MES.findIndex(x=>l.toLowerCase().includes(x.toLowerCase()));
  if(t.length!=qt||t.length<g.k||t.length>g.max){ruim.push(i+1);return}m.push({g:g.id,t,m:g.mes&&ms>=0?ms:null,de,ate});n++});
 const ok=store.set('lot-meus',m);$('mMsg').textContent=!ok?'Este navegador não permite guardar.':(n?`${pl(n,'jogo adicionado','jogos adicionados')}. `:'')+(ruim.length?`Linha ${ruim.join(', ')}: use de ${g.k} a ${g.max} dezenas diferentes, de 1 a ${g.N}.`:n?'':'Digite pelo menos um jogo.');if(n&&!ruim.length)$('mTxt').value='';meus()};
$('mCopiar').onclick=e=>copiar(store.get('lot-meus',[]).map(o=>`${G[o.g].nome} ${o.de}${o.ate>o.de?'-'+o.ate:''}: ${linha(o.t,o.m)}`).join('\n'),e.target);

// ---------- resultados
function resultados(){
 const n=+$('rN').value,cs=draws(),sel=n?cs.filter(c=>c[0]==n):cs.slice(-6).reverse();
 $('rLista').innerHTML=sel.map(c=>`<div class="tk"><p style="margin-top:0"><b>${c[0]}</b> <span class="mut">${dia(c[1])}</span></p>${balls(c[2],c[4])}<div class="meta">${c[3]?g.fx.slice(0,3).map(([,nm],i)=>`<span>${nm}: ${c[3][i][0]?`${fmt(c[3][i][0])} × ${brl(c[3][i][1])}`:'acumulou'}</span>`).join(''):'<span>Prêmios ainda não carregados</span>'}<span>${popTxt(pop(c[2]))}</span></div></div>`).join('')||`<p>Concurso não encontrado. A base vai do 1 ao ${ult()[0]}.</p>`;
 const per=+$('rPer').value,u=per?cs.slice(-per):cs,f=Array(g.N+1).fill(0),at=Array(g.N+1).fill(cs.length);
 for(const c of u)for(const x of c[2])f[x]++;
 cs.forEach((c,i)=>{for(const x of c[2])at[x]=cs.length-1-i});
 const E=u.length*g.k/g.N,mx=Math.max(...f),v=f.slice(1);
 $('rFreq').innerHTML=v.map((x,i)=>`<i style="height:${x/mx*100}%" title="${pad(i+1)}: ${x} vezes"></i>`).join('')+`<u style="bottom:${E/mx*100}%"></u>`;
 $('rAx').innerHTML=`<span>01</span><span>${pad(Math.round(g.N/2))}</span><span>${g.N}</span>`;
 const X=v.reduce((a,x)=>a+(x-E)**2/E,0)*(g.N-1)/(g.N-g.k),gl=g.N-1,z=((X/gl)**(1/3)-(1-2/(9*gl)))/Math.sqrt(2/(9*gl)),p=1-phi(z);
 $('rTxt').innerHTML=`A linha tracejada é o esperado: ${fmt(E,1)} vezes cada. ${p>.05?`As diferenças são do tamanho que o acaso produz: sorteios perfeitamente justos dariam diferenças iguais ou maiores em <b>${fmt(p*100)}%</b> das vezes.`:`As diferenças são maiores que o comum: sorteios justos dariam algo assim em ${p<.001?'<b>menos de 0,1%</b>':`só <b>${fmt(p*100,1)}%</b>`} das vezes. Mesmo assim, apostar sempre nas mais sorteadas não rendeu acima do acaso: veja em Teste real.`}`;
 const o=v.map((x,i)=>[i+1,x,at[i+1]]),a=[...o].sort((x,y)=>y[1]-x[1]),b=[...o].sort((x,y)=>y[2]-x[2]);
 $('rTab').innerHTML='<tr><th>Mais sorteadas</th><th>Menos sorteadas</th><th>Há mais tempo sem sair</th></tr>'+[0,1,2,3,4,5].map(i=>`<tr><td><b>${pad(a[i][0])}</b> · ${a[i][1]}×</td><td><b>${pad(a.at(-1-i)[0])}</b> · ${a.at(-1-i)[1]}×</td><td><b>${pad(b[i][0])}</b> · ${pl(b[i][2],'concurso','concursos')}</td></tr>`).join('');
 const px=D[g.id].proximo;$('rProx').innerHTML=g.id=='mega'&&px?.concurso==3100?`<div class="box"><p><b>Mega da Virada, concurso 3100.</b> Sorteio em ${dia(px.data)}, às 11h, com prêmio estimado em ${mi(px.estimado)}. Não acumula. É o concurso em que o prêmio mais costuma ser dividido, então fugir das dezenas populares pesa mais.</p></div>`:''}
function phi(z){const t=1/(1+.2316419*Math.abs(z)),d=.3989423*Math.exp(-z*z/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p}
$('rN').oninput=$('rPer').onchange=resultados;

// ---------- custo
function orcamento(){const v=+$('oV').value||0,rows=[];
 for(let n=g.k;n<=g.max;n++){const q=Math.floor(v/preco(n)+1e-9);if(q<1)break;const cs=q*C(n,g.k);rows.push([q,n,q*preco(n),Math.min(1,cs/C(g.N,g.k)),1-(1-pmin(n))**q])}
 const f=g.fx.at(-1)[1].toLowerCase();
 $('oTab').innerHTML=rows.length?`<tr><th>Como dividir</th><th>Custo</th><th>${g.fx[0][1]}</th><th>Pelo menos ${f}</th></tr>`+rows.map(r=>`<tr><td>${pl(r[0],'jogo','jogos')} de ${r[1]}</td><td>${brl(r[2])}</td><td>${um(r[3])}</td><td>${um(r[4])}</td></tr>`).join(''):'';
 $('oTxt').textContent=!rows.length?`A aposta mínima custa ${brl(g.preco)}.`:rows.length>1?`Com o mesmo dinheiro, vários jogos simples premiam com mais frequência. Um jogo com mais dezenas premia menos vezes, mas paga vários prêmios de uma vez quando acerta. A chance do prêmio principal por real gasto é igual.`:''}
$('oV').oninput=orcamento;
function plano(){const J=Math.max(1,+$('fJ').value||1),n=+$('fD').value,F=Math.max(1,+$('fF').value||1),M=Math.max(1,+$('fM').value||1),r=(+$('fR').value||0)/100;
 const c=J*preco(n),mes=c*F*52/12,q=Math.round(F*52/12*M),tot=c*q,p=Math.min(1,J*C(n,g.k)/C(g.N,g.k)),P=-Math.expm1(q*Math.log1p(-Math.min(p,1-1e-12))),fv=r?mes*(((1+r)**M-1)/r):tot;
 $('fOut').innerHTML=[[brl(c),'por concurso'],[brl(mes),'por mês'],[brl(tot),`em ${pl(M,'mês','meses')}, ${pl(q,'concurso','concursos')}`],[um(P),`chance de ${g.fx[0][1].toLowerCase()} no período`],[fmt(q*J*pmin(n),1),`jogos premiados esperados, ${g.fx.at(-1)[1].toLowerCase()} ou mais`],[brl(fv),`se aplicasse a ${fmt(r*100,2)}% ao mês`]].map(([a,b])=>`<div class="kpi"><b>${a}</b><span>${b}</span></div>`).join('')}
for(const i of ['fJ','fD','fF','fM','fR'])$(i).oninput=plano;
function custo(){const T=C(g.N,g.k),f=g.fx.at(-1)[1].toLowerCase();let h=`<tr><th>Dezenas</th><th>Preço</th><th>${g.fx[0][1]}</th><th>Pelo menos ${f}</th><th>Idem, em jogos simples</th></tr>`;
 for(let n=g.k;n<=g.max;n++){const c=C(n,g.k);h+=`<tr><td>${n}</td><td>${brl(preco(n))}</td><td>${um(c/T)}</td><td>${um(pmin(n))}</td><td>${um(-Math.expm1(c*Math.log1p(-pmin(g.k))))}</td></tr>`}
 $('tCusto').innerHTML=h;$('tNota').textContent=`A última coluna mostra a chance de premiar gastando o mesmo valor em jogos simples. Preço calculado como o número de apostas simples contidas no jogo vezes ${brl(g.preco)}. Confira na lotérica antes de pagar.`}
function prob(){const n=+$('pDez').value,pr=preco(n);$('tProb').innerHTML='<tr><th>Faixa</th><th>Chance</th><th>Em %</th><th>Gasto médio até acertar</th></tr>'+g.fx.map(([a,nm])=>{const p=hyper(a,n);return `<tr><td>${nm}</td><td>${um(p)}</td><td>${pct(p)}</td><td>${p?brl(pr/p):'—'}</td></tr>`}).join('')+(g.mes?`<tr><td>Mês de Sorte</td><td>1 em 12</td><td>${pct(1/12)}</td><td>${brl(12*pr)}</td></tr>`:'')}
$('pDez').onchange=prob;
function menores(){// retorno médio das faixas menores desde o preço atual
 const cs=draws().filter(c=>c[1]>=PRECO_DESDE&&c[3]);let v=g.mes?2.5/12:0;
 g.fx.forEach(([a],i)=>{if(!i)return;const x=cs.map(c=>c[3][i][1]).filter(x=>x>0);v+=hyper(a)*x.reduce((s,y)=>s+y,0)/Math.max(1,x.length)});return v}
function apostas(c){const i=g.fx.length-1;return c?.[3]?c[3][i][0]/hyper(g.fx[i][0]):0}
function evIni(){const p=D[g.id].proximo,cs=draws().filter(c=>c[3]).slice(-12).map(apostas).sort((a,b)=>a-b);
 $('eP').value=p?.estimado?p.estimado/1e6:{mega:40,loto:2,dia:1}[g.id];
 $('eA').value=g.id=='mega'&&p?.concurso==3100?600:Math.max(1,Math.round(cs[cs.length>>1]/1e6));ev()}
function ev(){const P=(+$('eP').value||0)*1e6,A=(+$('eA').value||0)*1e6,q=1/C(g.N,g.k),low=menores();
 const val=f=>{const l=A*q*f;return P*(l>1e-9?-Math.expm1(-l)/l:1)};
 let s=0;for(let i=0;i<300;i++){let b=9;for(let k=0;k<40;k++)b=Math.min(b,pop(pick(g.N,g.k,rapido)));s+=b}
 const f=Math.exp(s/300),a=val(1),b=val(f);
 $('eOut').innerHTML=[[brl(q*a+low),`volta em média por aposta comum de ${brl(g.preco)}`],[brl(q*b+low),'volta em média por jogo pouco popular'],[fmt(A*q,1),'ganhadores esperados do prêmio principal'],[mi(Math.round(b/1e5)*1e5),`sua parte média se acertar com jogo pouco popular; com jogo comum, ${mi(Math.round(a/1e5)*1e5)}`]].map(([x,y])=>`<div class="kpi"><b>${x}</b><span>${y}</span></div>`).join('');
 const m=q*b+low;$('eTxt').textContent=(m<g.preco?`Mesmo no melhor caso, cada ${brl(g.preco)} apostados voltam ${brl(m)} em média. `:`A conta fica acima do preço, mas quase todo esse valor está em um prêmio de 1 em ${fmt(1/q)}: o resultado mais provável continua sendo perder a aposta. `)+`As faixas menores entram pela média paga desde ${dia(PRECO_DESDE)}. ${g.id=='mega'?'Na Virada passada foram cerca de 720 milhões de apostas simples, estimadas pelo número de quadras. ':''}A vantagem do jogo pouco popular no prêmio principal é uma extrapolação do que foi medido nas faixas menores.`}
$('eP').oninput=$('eA').oninput=ev;

// ---------- desdobramento
let dSel=new Set();
function setupDesd(){dSel=new Set();const m=g.fx.at(-1)[0];$('dGrid').style.gridTemplateColumns=`repeat(${g.cols},minmax(0,1fr))`;
 $('dGrid').innerHTML=Array.from({length:g.N},(_,i)=>`<button data-n="${i+1}" aria-pressed="false">${pad(i+1)}</button>`).join('');
 $('dP').innerHTML='';for(let p=m;p<=g.k;p++)$('dP').innerHTML+=`<option ${p==g.k?'selected':''}>${p}</option>`;$('dT').innerHTML='';fillT();limpa();paint()}
function limpa(){$('dRes').textContent='';$('dTks').innerHTML='';desd=[];$('dSalvar').hidden=true}
function fillT(){const p=+$('dP').value,m=g.fx.at(-1)[0],cur=+$('dT').value||p-1,s=Math.max(m,Math.min(cur,p));$('dT').innerHTML='';for(let t=m;t<=p;t++)$('dT').innerHTML+=`<option ${t==s?'selected':''}>${t}</option>`}
$('dP').onchange=()=>{fillT();limpa()};$('dT').onchange=limpa;
function paint(){for(const b of $('dGrid').children)b.setAttribute('aria-pressed',dSel.has(+b.dataset.n));$('dInfo').textContent=`${dSel.size} escolhidas. Marque de ${g.pool[0]} a ${g.pool[1]}.`}
$('dGrid').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=+b.dataset.n;if(dSel.has(n))dSel.delete(n);else if(dSel.size<g.pool[1])dSel.add(n);limpa();paint()};
$('dRand').onclick=()=>{let b=null,s=9;for(let i=0;i<200;i++){const t=pick(g.N,(g.pool[0]+g.pool[1])>>1),v=pop(t);if(v<s){s=v;b=t}}dSel=new Set(b);limpa();paint()};
$('dLimpar').onclick=()=>{dSel=new Set();limpa();paint()};
function combos(v,k){const o=[];(function r(s,m,d){if(d==k){o.push(m);return}for(let i=s;i<=v-(k-d);i++)r(i+1,m|(1<<i),d+1)})(0,0,0);return o}
function bits(x){x-=(x>>>1)&0x55555555;x=(x&0x33333333)+((x>>>2)&0x33333333);return(((x+(x>>>4))&0x0F0F0F0F)*0x01010101)>>>24}
function cobre(v,k,p,t){const T=combos(v,k),P=combos(v,p);if(T.length*P.length>8e6)return null;
 const cov=T.map(a=>{const l=[];for(let j=0;j<P.length;j++)if(bits(a&P[j])>=t)l.push(j);return l}),de=P.map(()=>[]);cov.forEach((l,i)=>{for(const j of l)de[j].push(i)});
 let melhor=null;for(let r=0;r<(T.length*P.length>1e6?1:8);r++){const gain=cov.map(l=>l.length),ok=new Uint8Array(P.length);let left=P.length;const ch=[];
  while(left){let b=-1,bg=0,e=0;for(let i=0;i<gain.length;i++){if(gain[i]>bg){bg=gain[i];b=i;e=1}else if(gain[i]==bg&&bg&&rint(++e)==0)b=i}if(b<0)break;ch.push(T[b]);for(const j of cov[b])if(!ok[j]){ok[j]=1;left--;for(const y of de[j])gain[y]--}}
  if(!melhor||ch.length<melhor.length)melhor=ch}return melhor}
$('dGo').onclick=()=>{const po=[...dSel].sort((a,b)=>a-b),v=po.length,p=+$('dP').value,t=+$('dT').value;if(v<g.pool[0]){$('dRes').textContent=`Marque pelo menos ${g.pool[0]} dezenas.`;return}
 $('dRes').textContent='Calculando…';setTimeout(()=>{const ch=cobre(v,g.k,p,t);if(!ch){$('dRes').textContent='Grupo grande demais para este cálculo. Marque menos dezenas.';return}
  desd=ch.map(m=>({t:po.filter((_,b)=>m&(1<<b)),mes:g.mes?rint(12):null}));const full=C(v,g.k);
  $('dRes').innerHTML=`<b>${pl(ch.length,'jogo','jogos')}, ${brl(ch.length*g.preco)}.</b> Se saírem ${p} dezenas do seu grupo, pelo menos um jogo faz ${t} ou mais. A chance de isso acontecer é de ${um((()=>{let s=0;for(let h=p;h<=g.k;h++)s+=hyper(h,v);return s})())}. Jogar todas as combinações custaria ${brl(full*g.preco)}.`;
  $('dTks').innerHTML=desd.map(o=>`<div class="tk">${balls(o.t,o.mes)}</div>`).join('');$('dSalvar').hidden=false},30)};
$('dSalvar').onclick=e=>guardar(desd,e.target);

// ---------- teste com sorteios reais
function viciada(){const a=[];for(let j=1;j<=g.N;j++)a.push([Math.log(Math.random())/(j<=5?1.4:1),j]);return a.sort((x,y)=>y[0]-x[0]).slice(0,g.k).map(x=>x[1]).sort((x,y)=>x-y)}
function teste(){const f=$('lF').value;$('lGo').disabled=true;$('lNota').textContent='Calculando…';
 setTimeout(()=>{const {N,k}=g,ds=f=='real'?draws().map(c=>c[2]):Array.from({length:f=='sim'?20000:3000},()=>f=='sim'?pick(N,k,rapido):viciada()),r=f=='real'?motor():roda(ds,N,k),n=r.n,X={pop:0,perfil:0,puro:0,repete:0};
  for(const x in X)X[x]=new Float64Array(k+1);const pf=perfil(k),i0=ds.length-n;
  for(let i=i0;i<ds.length;i++){const d=ds[i],u=ds[i-1],m=new Set(d),e=t=>{let h=0;for(const x of t)if(m.has(x))h++;return h};
   let b,bs=9,t;for(let q=0;q<10;q++){t=pick(N,k,rapido);const v=pop(t);if(v<bs){bs=v;b=t}}X.pop[e(b)]++;X.puro[e(t)]++;X.repete[e(u)]++;
   for(let q=0;q<60;q++){t=pick(N,k,rapido);if(forma(t,u).every((v,j)=>v>=pf[j][0]&&v<=pf[j][1]))break}X.perfil[e(t)]++}
  const L=[...HIST.map(t=>[TD[t][1],r.T[t]]),[TD.perfil[1],X.perfil],[TD.pop[1],X.pop],['Repetir o último',X.repete],['Aleatório puro',X.puro]].map(([a,t])=>[a,placar(t,n)]).sort((a,b)=>b[1].m-a[1].m),mu=k*k/N,low=g.fx.at(-1),ac=L.filter(x=>x[1].z>2.9),ab=L.filter(x=>x[1].z<-2.9);
  $('lTab').innerHTML=`<tr><th>Técnica</th><th>Média de acertos</th><th>Vezes com ${low[1].toLowerCase()} ou mais</th><th>Acima do acaso?</th></tr>`+L.map(([a,p])=>`<tr><td>${a}</td><td>${fmt(p.m,3)}</td><td>${fmt(p.c)}</td><td>${p.z>2.9?'<b>Sim</b>':'Não'}</td></tr>`).join('')+`<tr><td><b>Esperado ao acaso</b></td><td><b>${fmt(mu,3)}</b></td><td><b>${fmt(pmin(k)*n,1)}</b></td><td></td></tr>`;
  $('lNota').textContent=`${fmt(n)} sorteios, com ${L.length} técnicas. `+(f=='vic'?`Aqui as dezenas 01 a 05 têm 40% mais peso na urna, de propósito. ${ac.length?`${pl(ac.length,'técnica percebeu','técnicas perceberam')} o vício, então o método funciona quando existe algo para achar.`:'Nesta rodada nenhuma percebeu o vício.'} Compare com os concursos reais.`:ac.length?`Passou da margem do acaso: ${ac.map(x=>x[0]).join(', ')}. Com tantas técnicas testadas, isso pode ser sorte; só vale se continuar nos próximos concursos.`:'Nenhuma técnica passou da margem do acaso. A ordem da lista é, em grande parte, sorte.');
  $('lGo').disabled=false},30)}
$('lGo').onclick=teste;$('lF').onchange=teste;

// ---------- concurso mais novo direto da internet, se a base ainda não tiver
async function aoVivo(){if(!/github\.io$/.test(location.hostname))return;
 for(const [id,api] of [['mega','megasena'],['loto','lotofacil'],['dia','diadesorte']])try{
  const r=await fetch(`https://loteriascaixa-api.herokuapp.com/api/${api}/latest`,{signal:AbortSignal.timeout(8000)}),b=await r.json(),cs=D[id].concursos,x=G[id],dz=[...new Set(b.dezenas.map(Number))].sort((a,c)=>a-c),iso=s=>/^\d\d\/\d\d\/\d{4}$/.test(s)?s.split('/').reverse().join('-'):null;
  if(b.concurso!==cs.at(-1)[0]+1||dz.length!=x.k||dz.some(n=>!(n>=1&&n<=x.N))||!iso(b.data))continue;
  const pr=(b.premiacoes||[]).sort((a,c)=>a.faixa-c.faixa).map(p=>[+p.ganhadores||0,+p.valorPremio||0]),ms=MES.findIndex(m=>m.toLowerCase()==String(b.mesSorte||'').toLowerCase());
  cs.push([b.concurso,iso(b.data),dz,pr.length==x.fx.length+(x.mes?1:0)&&pr.some(p=>p[0])?pr:null,ms>=0?ms:null]);
  D[id].proximo=iso(b.dataProximoConcurso||'')?{concurso:b.concurso+1,data:iso(b.dataProximoConcurso),estimado:+b.valorEstimadoProximoConcurso||0}:null;
  if(g.id==id){status();evIni();rota()}
 }catch(e){}}

rota();
Promise.all(['popularidade','mega','loto','dia'].map(f=>fetch(`data/${f}.json`,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(f);return r.json()}))).then(([p,a,b,c])=>{
 const nm={mega:'megasena',loto:'lotofacil',dia:'diadesorte'};for(const i in nm)POP[i]=p[nm[i]];D={mega:a,loto:b,dia:c};
 const s=store.get('lot-jogo','mega');LIG=new Set(store.get('lot-tec',['pop','cob']).filter(t=>TD[t]));pintaTec();setGame(G[s]?s:'mega');aoVivo();
}).catch(e=>{console.error(e);$('status').textContent='Não consegui carregar os concursos. Verifique a internet e recarregue a página.'});
}
