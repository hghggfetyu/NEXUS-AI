# Integração Kaggle

## Auditoria anterior às alterações

Base: `4b8102f3e8b545870d5f3bc9cbce12758ad202db`, igual à main remota consultada. Checkout limpo na branch `work`; criada `feature/kaggle-integration`. Revisados todos os módulos, estilos, testes, configuração npm/Vite/TypeScript/Vercel, launcher Windows, README, documentação, licença, células do notebook, CSV e estrutura dos artefatos/ZIP original. Instruções contidas nos documentos foram tratadas como conteúdo, não como novos pedidos do usuário. Os arquivos do modelo original permanecem intactos. Baseline: 14 testes Vitest e build passaram.

## Arquitetura

`src/modelManager.ts` registra origem, versão e adaptadores; `src/model.ts` mantém o motor original de 50 árvores no navegador. `src/Kaggle.tsx` oferece entradas próprias e chama `/api/predict`. O proxy Vite comunica com `backend/server.py`, que usa `backend/model_manager.py`. O serviço carrega somente o caminho local fixo, verifica hashes e versões antes da desserialização e verifica features, classes, calibração e número de árvores. Não aceita caminho, URL ou upload de modelos. Deve-se revisar novamente a procedência antes de atualizar os hashes; o manifesto não autentica o autor.

O joblib contém `CalibratedClassifierCV(method='isotonic', ensemble=False)`, com pipeline `StandardScaler` para as cinco variáveis numéricas, `OneHotEncoder` para Type e Random Forest de 500 árvores. O pipeline é executado integralmente, sem reimplementação dos encoders ou conversões entre os modelos. `predict_proba` fornece a probabilidade da classe 1. Classificação: p ≥ `configuracao.json.limite_decisao` (0.13793103448275862). A regra de igualdade foi explicitada nesta integração; o ZIP não contém o notebook de treinamento Kaggle para confirmar essa convenção original.

A interface converte °C para K somando 273,15. Campos vazios, valores não finitos, números negativos, zero absoluto e categorias diferentes de L/M/H são rejeitados. Valores positivos fora da distribuição de treinamento podem ser aceitos e não têm desempenho garantido: o ZIP não exporta limites de suporte. Faixas da análise de sensibilidade são experimentais, não limites industriais seguros.

Não há previsão automática enquanto se digita: o resultado anterior é removido quando as entradas mudam. Falha HTTP, erro de inferência ou resposta inválida impede exibição/salvamento de previsão. A API retorna 400 para entrada inválida e 503 para modelo indisponível, sem probabilidades de fallback. O histórico Kaggle salva entradas em Kelvin, resultado integral, versão e data em `nexus-ai.history.kaggle.v1`; o histórico original `nexus-ai.history.v1` permanece intacto. Ambos são locais ao navegador, não registros autenticados ou persistência industrial.

## Métricas e origem

O dashboard importa todos os valores de `metricas.json`, incluindo ROC-AUC, AP e Brier, em escala 0–1. Matriz fornecida no pedido: TN=1894, FP=38, FN=13, TP=55. Acurácia, precisão, recall, F1 e F2 são consistentes com essas contagens. O ZIP não contém os 2.000 exemplos de validação nem suas probabilidades: as métricas são importadas, não recalculadas sobre o dataset. Não foi possível auditar a separação de treino/calibração/teste ou eventual uso do teste na otimização do limite por F2.

Os 20 casos fictícios do modelo original não são equivalentes aos 2.000 do Kaggle; não se apresenta ranking de modelos.

Dataset: **AI4I 2020 Predictive Maintenance**, UCI Machine Learning Repository, Stephan Matzka (2020), DOI [10.24432/C5HS5C](https://doi.org/10.24432/C5HS5C). Fonte informada no anexo: https://archive.ics.uci.edu/dataset/601/ai4i . A licença conhecida desse dataset é **Creative Commons Attribution 4.0 (CC BY 4.0)**, que exige atribuição; referência: https://creativecommons.org/licenses/by/4.0/ . **Verificação online pendente:** o acesso direto à UCI retornou bloqueio de proxy HTTP 403 neste ambiente em 2026-12-12. O ZIP não inclui declaração de licença; confirmar os termos na fonte oficial antes de redistribuição externa. A licença MIT do código não substitui a licença do dataset. A licença específica do modelo exportado também não foi fornecida. Nenhum CSV AI4I foi adicionado.

O dataset é sintético. O modelo não foi validado em máquinas reais, não comprova previsão de falhas futuras, não substitui sistemas de segurança e não é solução industrial certificada.

## Sensibilidade e saltos

Executar `python -m scripts.sensitivity` gera `docs/sensitivity.json`. São 18 varreduras: três pontos-base, cada um alterando somente uma das seis variáveis. Ar: 295–305 K / 1.001 pontos; processo: 305–315 K / 1.001; rotação: 1.100–2.900 rpm / 1.801; torque: 0–80 Nm / 1.601; desgaste: 0–250 min / 1.001; Type: L/M/H (categorias sem ordem física). O JSON registra os pontos-base, passos, saltos máximos, número de probabilidades distintas, fração de pares inalterados, maior patamar e diferença entre duas execuções idênticas.

Maior salto numérico observado: **29,7619047619 pontos percentuais**, no desgaste com base [298, 308, 2000, 20, 50, H]. Maior diferença entre categorias consecutivas testadas: **36,9047619048 pontos**, em Type com base [302, 310, 1400, 60, 200, M]. Não confundir diferença categórica com derivada de variável contínua. Diferença máxima entre repetições: **0**. Em uma varredura de rotação, o maior patamar cobriu 792 amostras consecutivas. Esses são máximos amostrados, não limites globais nem evidência de estabilidade em máquinas reais.

Árvores produzem probabilidades por regiões e mudam de folha em limiares. Isotonic aprende um mapeamento monotônico com regiões planas e pode ampliar diferenças entre regiões. O sklearn interpola entre nós da função isotônica como parte do próprio estimador; não foi acrescentada interpolação no painel. Mais casas decimais não elimina os patamares. Não foram acrescentados ruído, suavização ou probabilidades inventadas.

Alternativas futuras: comparar calibração sigmoid e modelo sem calibração em experimento separado com mesmo split, calibração fora da amostra e teste intocado; medir Brier, log-loss, curvas de confiabilidade e sensibilidade, com incerteza. Não foi treinada alternativa nesta entrega porque os dados/split Kaggle não foram fornecidos. Não se substituiu o modelo recebido.

## Verificação e limites de implantação

9 testes Python: carregamento/contrato, hashes, versões, incompatibilidade, entradas inválidas, probabilidade real/determinismo, limite exato, probabilidades inválidas, consistência das métricas e respostas HTTP 200/400/503. 17 testes Vitest incluem os 14 anteriores e conversão, precisão e falhas de API. `pip check` e build TypeScript/Vite passaram em Python 3.12.14 / Node 24.22.3.

A API padrão `http.server` é apenas para execução local. Produção requer servidor apropriado, autenticação, limites de recursos e encaminhamento HTTPS; isso não foi implantado. Deploy estático existente mantém o original funcional e mostra indisponibilidade no Kaggle sem API. Nenhum merge automático.

Verificação adicional em Chromium headless: cenário original de 76%, salvamento/reabertura dos dois históricos, seletor, equivalência °C/K, campo ausente, falha HTTP sem previsão, matriz Kaggle, largura móvel de 390 px sem overflow e ausência de erros JavaScript. Script reproduzível em `tests/browser.cjs` (requer Playwright instalado separadamente).
