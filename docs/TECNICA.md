# Documentação técnica

A aplicação usa React, TypeScript, Vite, Tailwind CSS e Recharts. Os dois modelos rodam no navegador. `src/model.ts` contém o motor da versão 1.0.0 e as regras de alertas compartilhadas. `src/precision.ts` executa o modelo da versão 1.1.0. O formulário recalcula o índice a cada alteração e pode copiar os valores de um dos três cenários exportados.

## Artefatos da versão 1.0.0

Os arquivos `modelo_regras.json`, `metricas.json`, `testes.csv`, `importancias.csv` e `matriz_confusao.png` em `src/data` são cópias do ZIP original. A matriz renderizada transcreve as contagens do PNG. Linhas são classes reais, colunas são classes previstas, e a ordem é Normal, Anômalo. A diagonal contém 13 e 7 exemplos, e as outras células são zero. O gráfico apresenta as importâncias relativas do CSV em porcentagem.

O conjunto exportado tem 79 registros de treino e 20 de teste. Acurácia, precisão, recall e F1 são 100% nesse conjunto fictício. As faixas e os passos dos sliders são controles da interface. Os limiares de decisão de cada árvore estão no JSON.

## Inferência 1.0.0 e alertas

1. O motor monta o vetor na ordem das seis variáveis do JSON e converte cada valor com `Math.fround`, seguindo a precisão float32 do sklearn.
2. Em cada uma das 50 árvores, começa no nó 0. Segue para o filho esquerdo se a variável for menor ou igual ao limiar e para o direito nos demais casos. Quando o filho esquerdo vale `-1`, usa a proporção da classe anômala naquela folha.
3. A média das 50 proporções é o índice antes da conversão para porcentagem. A classe é Anômalo quando a média excede 0,5. Empates ficam em Normal.
4. Os limites do JSON definem alerta verde abaixo de 30%, amarelo de 30% a menos de 65% e vermelho a partir de 65%. As ações seguem o notebook exportador e exigem revisão humana.

| Cenário | Índice | Classe | Alerta |
| --- | ---: | --- | --- |
| A — rotina | 0% | Normal | Verde |
| B — intermediário | 76% | Anômalo | Vermelho |
| C — elevado | 100% | Anômalo | Vermelho |

## Histórico

O botão **Salvar análise** persiste o identificador, o horário, a versão do modelo e as seis entradas em `localStorage`, sob a chave `nexus-ai.history.v1`. O histórico recalcula o resultado com a versão registrada e permite reabrir a simulação. Análises antigas sem versão são associadas ao modelo 1.0.0. O conteúdo fica no navegador e na origem em que foi salvo.

## Inferência 1.1.0

O artefato `src/data/precision-model.json` guarda a ordem das variáveis, médias, escalas, pesos, intercepto e parâmetros de calibração. O navegador padroniza as entradas com os parâmetros aprendidos no treino, aplica o produto escalar e a função logística e ajusta o logit pela temperatura aprendida na calibração. Cada interação executa o modelo diretamente. O medidor usa o valor calculado, e o texto mostra a representação decimal do resultado em JavaScript. As faixas de alerta e o corte de classe continuam os mesmos, portanto pequenas mudanças no índice ainda podem cruzar um limiar discreto.

Os campos numéricos aceitam ponto ou vírgula decimal e só aplicam valores finitos dentro da faixa do controle. O histórico guarda os valores com a resolução digitada. Os cenários da versão 1.1.0 reutilizam as entradas originais e calculam novas previsões ao selecionar o modelo.

A matriz e as métricas da versão 1.1.0 vêm do teste sintético reservado. Seu gráfico de importância mede a perda média de AP após permutar uma variável no teste em oito repetições. O método difere da importância por impureza do Random Forest original. O gráfico de sensibilidade usa somente pontos previstos, em uma grade sem conexões entre amostras.

## Reproduzir o estudo

Use Python 3.12 em um ambiente virtual separado. O estudo não faz parte da instalação web nem é executado por `INICIAR.bat`. A partir da raiz do repositório, com o ambiente virtual ativo:

```bash
python -m pip install -r training/requirements.txt
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=4 python training/run.py
```

Em PowerShell, defina `$env:OPENBLAS_NUM_THREADS='1'` e `$env:OMP_NUM_THREADS='4'` antes de executar `python training/run.py`. O script usa CPU, semente fixa e grava a base sintética, os pesos, o relatório de métricas e os vetores de paridade Python/navegador. Diferenças numéricas pequenas podem ocorrer entre plataformas.

- Dados e partições: `training/base_sintetica_10000.csv`.
- Paridade de inferência: `training/browser-parity.json`.
- Métricas, médias e desvios dos folds, calibração e curvas: `src/data/precision-report.json`.
- Comparação, critérios de seleção e limitações: [Relatório Precision Update](PRECISION-UPDATE.md).

## Verificação

`npm test` usa Vitest para comparar índice, classe, alerta e ação para os três perfis do CSV. A suíte também verifica os limites dos alertas, o empate da classe, a consistência das métricas com a matriz e o contrato de armazenamento, a paridade e os resultados de sensibilidade e verifica as partições da base sintética. `npm run build` verifica os tipos e compila os arquivos estáticos para `dist`.

Os dados são fictícios e o sistema tem finalidade educacional. Resultados exigem avaliação humana.
