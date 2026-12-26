# Gerador de loteria

Gera, guarda e confere jogos da Mega-Sena, Lotofácil e Dia de Sorte. A página é estática (`index.html` + `app.js`) e lê os concursos de `data/`.

## Atualização dos concursos

`.github/workflows/atualizar.yml` roda `robo/atualizar.py` quatro vezes por dia e grava os concursos novos. Para rodar na hora: Actions → Atualizar concursos → Run workflow.

O robô tenta a API da Caixa (que costuma recusar os servidores do GitHub), depois [loterias-api](https://github.com/guto-alves/loterias-api) e por fim [loterias.json](https://github.com/eitchtee/loterias.json) (MIT). Todo concurso é validado antes de entrar, e o que já foi gravado não é apagado. A base inicial de prêmios veio de [LotteryBrasilDATA](https://github.com/tomasbp2/LotteryBrasilDATA).

## Modo “menos divididos”

Não aumenta a chance de acertar. `data/popularidade.json` guarda um modelo ajustado ao número de ganhadores de concursos antigos, que estima quanta gente joga combinações parecidas. Foi testado nos 30% de concursos mais recentes, que ficaram fora do ajuste. A penalidade para sequências inteiras (como 1-2-3-4-5-6) é uma suposição, não vem do modelo.

## Técnicas

`tecnicas.js` percorre os concursos em ordem e treina cada técnica só com o passado: frequência bayesiana, média móvel exponencial, atraso, cadeia de Markov, rede de pares, autocorrelação, regressão logística e um comitê adaptativo. A aba Teste real mostra quanto cada uma acertou e repete o teste numa urna viciada, para conferir se o método detecta vício quando ele existe.

Programa independente, sem ligação com a Caixa. Proibido para menores de 18 anos.
