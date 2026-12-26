// Técnicas que leem o histórico. Cada uma dá uma nota a cada dezena usando só os
// sorteios já vistos; o placar compara as k melhores notas com o sorteio seguinte.
const TECNICAS={
 valor:[
  ['pop','Menos divididos','Prefere combinações que pouca gente joga, pelo modelo treinado com ganhadores reais. O prêmio por acerto tende a ser maior.'],
  ['cob','Cobertura','Espalha as dezenas entre os seus jogos, para não apostar duas vezes na mesma coisa.'],
  ['otim','Otimização conjunta','Recozimento simulado: troca dezenas milhares de vezes e melhora todos os seus jogos ao mesmo tempo, pelos critérios ligados.']],
 hist:[
  ['bayes','Frequência bayesiana','Probabilidade de cada dezena pela história inteira, com correção para amostra pequena (Dirichlet).'],
  ['quente','Quentes','Média móvel exponencial: sorteios recentes pesam mais.'],
  ['fria','Frias','O contrário das quentes: as que menos saíram nos últimos tempos.'],
  ['atraso','Atrasadas','As que estão há mais concursos sem sair.'],
  ['markov','Cadeia de Markov','Dezenas que mais costumam vir depois das que saíram no último concurso.'],
  ['rede','Rede de pares','Monta um grafo das dezenas que saem juntas e pontua as mais centrais (autovetor, a ideia do PageRank).'],
  ['ciclo','Ciclos','Autocorrelação de 1 a 20 concursos: procura ritmo de repetição, como na análise de séries temporais.'],
  ['ia','Aprendizado de máquina','Regressão logística que se reajusta a cada concurso com frequência curta, média e longa, atraso e repetição.'],
  ['comite','Comitê adaptativo','Junta as técnicas acima e dá mais peso às que vêm acertando mais (algoritmo Hedge).']],
 forma:[['perfil','Perfil típico','Só aceita jogos com soma, pares, seguidas e repetidas do último concurso dentro da faixa de 80% dos sorteios.']]
};
const HIST=TECNICAS.hist.map(t=>t[0]),BASE=HIST.filter(x=>x!='comite');
class Motor{
 constructor(N,k){Object.assign(this,{N,k,p:k/N,n:0,ult:[],J:[]});const f=()=>new Float64Array(N);
  this.tot=f();this.ew=f().fill(k/N);this.at=f();this.f10=f();this.f50=f();this.tr=new Float64Array(N*N);this.par=new Float64Array(N*N);
  this.v=f().fill(1);this.ac=new Float64Array(21);this.w=new Float64Array(6);this.h=Object.fromEntries(BASE.map(b=>[b,0]))}
 z(a){const N=this.N;let m=0,s=0;for(const x of a)m+=x;m/=N;for(const x of a)s+=(x-m)**2;s=Math.sqrt(s/N)||1;return a.map(x=>(x-m)/s)}
 x(i){const p=this.p,s=Math.sqrt(p*(1-p)),n=this.n;return [(this.f10[i]/10-p)/s*3.16,(this.f50[i]/50-p)/s*7.07,(this.tot[i]/n-p)/s*Math.sqrt(n),Math.min((n-this.at[i])*p,6)-1,this.ult1[i]-p,1]}
 notas(){if(this.c==this.n)return this.S;const {N,k,p,n}=this,S={},f=g=>this.z(Float64Array.from({length:N},(_,i)=>g(i)));
  const u=this.ult;this.ult1=new Uint8Array(N);for(const x of u)this.ult1[x-1]=1;
  S.bayes=f(i=>(this.tot[i]+50*p)/(n+50));S.quente=f(i=>this.ew[i]);S.fria=f(i=>-this.ew[i]);S.atraso=f(i=>n-this.at[i]);
  S.markov=f(i=>{let s=0;for(const m of u)s+=(this.tr[(m-1)*N+i]+20*p)/(this.tot[m-1]+20);return s});
  // autovetor do grafo de pares (excesso sobre o esperado), partindo da solução anterior
  const e=n*k*(k-1)/(N*(N-1));let v=this.v;for(let r=0;r<2;r++){const y=new Float64Array(N);let q=0;for(let i=0;i<N;i++){let s=0;for(let j=0;j<N;j++)if(i!=j)s+=(1+(this.par[i*N+j]-e)/(e+5))*v[j];y[i]=s;q+=s*s}q=Math.sqrt(q);v=y.map(x=>x/q)}this.v=v;S.rede=f(i=>v[i]);
  const J=this.J,L=J.length;S.ciclo=f(i=>{let s=0;for(let l=1;l<=20&&l<=L;l++)s+=this.ac[l]*(J[L-l][i]-p);return s});
  this.X=[];S.ia=f(i=>{const x=this.x(i);this.X[i]=x;let s=0;for(let j=0;j<6;j++)s+=this.w[j]*x[j];return s});
  let mx=Math.max(...Object.values(this.h));S.comite=f(i=>{let s=0;for(const b of BASE)s+=Math.exp(this.h[b]-mx)*S[b][i];return s});
  this.c=n;return this.S=S}
 topo(s){return Array.from(s,(x,i)=>[x+Math.random()*1e-6,i+1]).sort((a,b)=>b[0]-a[0]).slice(0,this.k).map(x=>x[1])}
 // aprende com um sorteio; devolve os acertos que cada técnica teria feito nele
 passo(d){const {N,k,p}=this,on=new Uint8Array(N);for(const x of d)on[x-1]=1;let R=null;
  if(this.n>=60){const S=this.notas();R={};const mu=k*p,dp=Math.sqrt(mu*(1-p)*(N-k)/(N-1));
   for(const t of HIST){let h=0;for(const x of this.topo(S[t]))h+=on[x-1];R[t]=h;if(t!='comite')this.h[t]+=.05*(h-mu)/dp}
   const g=new Float64Array(6),l0=Math.log(p/(1-p));for(let i=0;i<N;i++){const x=this.X[i];let s=l0;for(let j=0;j<6;j++)s+=this.w[j]*x[j];const r=on[i]-1/(1+Math.exp(-s));for(let j=0;j<6;j++)g[j]+=r*x[j]}
   const lr=.5/(N*Math.sqrt(this.n));for(let j=0;j<6;j++)this.w[j]+=lr*g[j]}
  const J=this.J,L=J.length;for(let l=1;l<=20&&l<=L;l++){const a=J[L-l];let s=0;for(let i=0;i<N;i++)s+=(on[i]-p)*(a[i]-p);this.ac[l]+=s}
  for(const m of this.ult)for(const x of d)this.tr[(m-1)*N+x-1]++;
  for(const a of d)for(const b of d)if(a!=b)this.par[(a-1)*N+b-1]++;
  this.n++;for(let i=0;i<N;i++){this.ew[i]+=.04*(on[i]-this.ew[i]);this.tot[i]+=on[i];this.f10[i]+=on[i]-(L>=10?J[L-10][i]:0);this.f50[i]+=on[i]-(L>=50?J[L-50][i]:0);if(on[i])this.at[i]=this.n}
  J.push(on);if(J.length>60)J.shift();this.ult=d;return R}
}
if(typeof module!='undefined')module.exports={Motor,HIST};
