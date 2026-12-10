# NEXUS AI 1.0.0

Simulador de detecção de anomalias industriais. Ajuste seis condições da máquina, consulte o índice calculado pelo Random Forest e salve análises no navegador.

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

## Origem dos resultados

O motor usa as 50 árvores do arquivo `NEXUS_resultados (1).zip`. Os três índices exportados do Colab são 0% no perfil de rotina, 76% no intermediário e 100% no elevado. Veja a [documentação técnica](docs/TECNICA.md) para as regras de inferência e a origem de cada artefato.
