# NEXUS AI 1.1.0 — Precision Update

Simulador de detecção de anomalias industriais. Ajuste seis condições pelos sliders ou campos numéricos, consulte o índice e salve análises no navegador. O seletor de modelo mantém o Random Forest 1.0.0 disponível para comparação com a regressão logística calibrada da versão 1.1.0.

**Uso educacional com dados fictícios. Revisão humana obrigatória.** O índice não é calibrado como probabilidade de falha, e as métricas da base sintética não estimam desempenho em equipamentos reais.

## Executar

Use Node.js 22.12+ da linha 22 ou Node.js 24, com npm. No Windows, execute `INICIAR.bat`. Pelo terminal, na raiz do repositório:

```bash
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite. O simulador fica em `/`, as métricas em `/metricas` e as análises salvas em `/historico`.

## Testar e gerar o build

```bash
npm test
npm run build
npm run preview
```

## Vercel

Importe o repositório como projeto Vite. Selecione Node.js 22 ou 24. O arquivo `vercel.json` define a instalação com `npm ci`, a saída em `dist` e as rotas acessíveis por URL direta. A aplicação roda no navegador e dispensa API e variáveis de ambiente.

## Modelos e dados

A versão 1.1.0 usa regressão logística com calibração por temperatura, treinada com uma nova base sintética de 10.000 registros e partições independentes de treino, calibração e teste. A página de métricas inclui a comparação dos cinco candidatos com o modelo original, além de gráficos com previsões de sensibilidade para cada variável.

A versão 1.0.0 continua executando as 50 árvores de `NEXUS_resultados (1).zip`. No modo original, os três perfis reproduzem 0%, 76% e 100%. A base `base_limpa.csv`, o notebook original e o ZIP foram preservados.

- [Relatório comparativo da versão 1.1.0](docs/PRECISION-UPDATE.md)
- [Documentação técnica e instruções para reproduzir o estudo](docs/TECNICA.md)
