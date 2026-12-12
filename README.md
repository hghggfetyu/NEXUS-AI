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

## Integração Kaggle (experimental)

Selecione **Original · Colab** ou **Kaggle · Experimental** no painel. O original mantém seu motor, cenários, métricas e histórico. O Kaggle usa os cinco arquivos originais em `models/kaggle/`, com hashes SHA-256 registrados após extrair o anexo fornecido pelo usuário. Nunca substitua o joblib por arquivo não confiável: a desserialização Python pode executar código. Os hashes detectam alterações; não são prova independente da autoria do modelo.

O modelo Kaggle requer uma API Python local adicional. A implantação estática Vercel e `npm run preview` continuam atendendo o original, mas **não fornecem a API Kaggle**. Sem API, o painel informa indisponibilidade e não gera previsões.

Em Python 3.12 (testado nesta integração), na raiz:

```bash
python -m venv .venv
# Linux/macOS
.venv/bin/pip install -r models/kaggle/requirements.txt
.venv/bin/python -m backend.server
# Windows: use .venv\Scripts\pip.exe e .venv\Scripts\python.exe
```

Em outro terminal, execute `npm ci` e `npm run dev`. O Vite encaminha `/api` para `127.0.0.1:8765`. `INICIAR.bat` inicia somente o frontend; mantenha a API no outro terminal. O servidor Python é de desenvolvimento, escuta apenas loopback e não deve ser exposto como serviço de produção.

O exportador informa Python 3.13.18. A compatibilidade aqui foi verificada em Python 3.12.14 com todas as cinco versões exatas do requirements exportado; não foi executado teste em Python 3.13.18.

```bash
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/pip check
.venv/bin/python -m scripts.sensitivity
npm test
npm run build
```

Veja [arquitetura, auditoria e limitações](docs/KAGGLE.md) e [CHANGELOG](CHANGELOG.md). AI4I 2020 é sintético, o modelo não foi validado em máquinas reais e o sistema não é uma solução industrial certificada.
