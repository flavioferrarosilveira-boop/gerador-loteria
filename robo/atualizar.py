"""Atualiza data/*.json com os concursos novos. So usa a biblioteca padrao.

Fontes, nesta ordem (a Caixa costuma recusar os servidores do GitHub):
  1. API da Caixa            dezenas, premios, mes da sorte, proximo concurso
  2. loteriascaixa-api       mesmos campos, projeto aberto de guto-alves
  3. eitchtee/loterias.json  so dezenas e datas, projeto aberto (MIT)
Um concurso so entra se passar na validacao; nada ja gravado e apagado.
"""
import json, os, re, sys, urllib.request, datetime as dt
AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
JOGOS = {
    'mega': dict(api='megasena', bruto='mega-sena', N=60, k=6, faixas=3),
    'loto': dict(api='lotofacil', bruto='lotofacil', N=25, k=15, faixas=5),
    'dia':  dict(api='diadesorte', bruto='dia-de-sorte', N=31, k=7, faixas=5),
}
MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']
CAIXA = 'https://servicebus2.caixa.gov.br/portaldeloterias/api/'
ABERTA = 'https://loteriascaixa-api.herokuapp.com/api/'
BRUTO = 'https://raw.githubusercontent.com/eitchtee/loterias.json/main/data/'
fora = set()

def baixar(url, tempo=25):
    base = url.split('/')[2]
    if base in fora: return None
    try:
        r = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 gerador-loteria', 'Accept': 'application/json'})
        with urllib.request.urlopen(r, timeout=tempo) as f: return json.load(f)
    except Exception as e:
        print('  sem resposta:', url, '-', e)
        if base != 'raw.githubusercontent.com': fora.add(base)

def iso(s):
    m = re.fullmatch(r'(\d\d)/(\d\d)/(\d{4})', (s or '').strip())
    if not m: return None
    d = dt.date(int(m[3]), int(m[2]), int(m[1])); return d.isoformat()

def mes(s):
    s = (s or '').strip().lower()
    return MESES.index(s) if s in MESES else None

def valido(c, j):
    n, data, dz = c[0], c[1], c[2]
    return isinstance(n, int) and data and data <= (dt.date.today() + dt.timedelta(days=1)).isoformat() \
        and len(dz) == j['k'] and len(set(dz)) == j['k'] and all(1 <= x <= j['N'] for x in dz)

def normaliza(b, j):
    """Resposta da Caixa ou da API aberta -> ([n, data, dezenas, premios, mes], proximo)"""
    if not b: return None, None
    try:
        if 'listaDezenas' in b:
            n, data, dz, ms = b['numero'], iso(b['dataApuracao']), b['listaDezenas'], b.get('nomeTimeCoracaoMesSorte')
            pr = [(p['faixa'], p['numeroDeGanhadores'], p['valorPremio']) for p in b.get('listaRateioPremio') or []]
            px = (b.get('numeroConcursoProximo'), b.get('dataProximoConcurso'), b.get('valorEstimadoProximoConcurso'))
        else:
            n, data, dz, ms = b['concurso'], iso(b['data']), b['dezenas'], b.get('mesSorte')
            pr = [(p['faixa'], p['ganhadores'], p['valorPremio']) for p in b.get('premiacoes') or []]
            px = (b.get('proximoConcurso'), b.get('dataProximoConcurso'), b.get('valorEstimadoProximoConcurso'))
        pr = [[int(g), round(float(v or 0), 2)] for _, g, v in sorted(pr)]
        if len(pr) != j['faixas'] or not any(g for g, _ in pr): pr = None
        c = [int(n), data, sorted(int(x) for x in dz), pr, mes(ms)]
        prox = dict(concurso=int(px[0]), data=iso(px[1]), estimado=float(px[2] or 0)) if px[0] and iso(px[1]) else None
        return (c if valido(c, j) else None), prox
    except (KeyError, TypeError, ValueError) as e:
        print('  resposta inesperada:', e); return None, None

def grava(arq, d):
    linhas = ',\n'.join(json.dumps(c, separators=(',', ':')) for c in d['concursos'])
    cab = {k: v for k, v in d.items() if k != 'concursos'}
    with open(arq, 'w', encoding='utf-8') as f:
        f.write(json.dumps(cab, ensure_ascii=False)[:-1] + ', "concursos": [\n' + linhas + '\n]}\n')

def atualiza(nome, j):
    arq = os.path.join(AQUI, nome + '.json')
    d = json.load(open(arq, encoding='utf-8'))
    antes = json.dumps([d['concursos'], d.get('proximo')])
    por = {c[0]: c for c in d['concursos']}
    ultimo = max(por)
    def junta(c):
        v = por.get(c[0])
        if v is None: por[c[0]] = c; print('  novo', c[0], c[1], c[2])
        elif v[2] != c[2]: print('  DIVERGENCIA no', c[0], v[2], 'x', c[2], '- mantido o gravado')
        else:
            if v[3] is None: v[3] = c[3]
            if v[4] is None: v[4] = c[4]
    achou = False
    for base in (CAIXA, ABERTA):
        c, prox = normaliza(baixar(base + j['api'] + ('' if base == CAIXA else '/latest')), j)
        if not c: continue
        achou = True
        junta(c)
        if prox and prox['concurso'] == c[0] + 1 and c[0] >= ultimo: d['proximo'] = prox
        # concursos que faltam e os recentes ainda sem premio ou sem mes
        falta = [n for n in range(ultimo + 1, c[0]) if n not in por]
        falta += [n for n in sorted(por)[-80:] if por[n][3] is None or (nome == 'dia' and por[n][4] is None)]
        for n in falta:
            x, _ = normaliza(baixar(f"{base}{j['api']}/{n}"), j)
            if x and x[0] == n: junta(x)
        if base.split('/')[2] not in fora: break
    bruto = baixar(BRUTO + j['bruto'] + '.json', 60) or []
    achou = achou or len(bruto) > 0
    for b in bruto:
        n = b.get('concurso')
        if isinstance(n, int) and n > ultimo:
            c = [n, iso(b.get('data')), sorted(int(x) for x in b.get('resultado', [])), None, None]
            if valido(c, j): junta(c)
    d['concursos'] = [por[n] for n in sorted(por)]
    if (d.get('proximo') or {}).get('concurso', 0) <= max(por): d['proximo'] = None
    if json.dumps([d['concursos'], d.get('proximo')]) != antes:
        d['atualizado'] = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
        grava(arq, d)
    print(nome, 'ultimo concurso', max(por), '' if achou else '(nenhuma fonte respondeu)')
    return achou

if __name__ == '__main__':
    ok = [atualiza(n, j) for n, j in JOGOS.items()]
    sys.exit(0 if any(ok) else 1)
