# Documentação técnica

A aplicação usa React, TypeScript, Vite, Tailwind CSS e Recharts. O código de inferência em `src/model.ts` roda no navegador. O formulário recalcula o índice a cada alteração e pode copiar os valores de um dos três cenários exportados.

## Artefatos

Os arquivos `modelo_regras.json`, `metricas.json`, `testes.csv`, `importancias.csv` e `matriz_confusao.png` em `src/data` são cópias do ZIP original. A matriz renderizada transcreve as contagens do PNG. Linhas são classes reais, colunas são classes previstas, e a ordem é Normal, Anômalo. A diagonal contém 13 e 7 exemplos, e as outras células são zero. O gráfico apresenta as importâncias relativas do CSV em porcentagem.

O conjunto exportado tem 79 registros de treino e 20 de teste. Acurácia, precisão, recall e F1 são 100% nesse conjunto fictício. As faixas e os passos dos sliders são controles da interface. Os limiares de decisão de cada árvore estão no JSON.

## Inferência e alertas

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

O botão **Salvar análise** persiste o identificador, o horário e as seis entradas em `localStorage`, sob a chave `nexus-ai.history.v1`. O histórico recalcula o resultado com o modelo empacotado e permite reabrir os valores da análise. O conteúdo fica no navegador e na origem em que foi salvo.

## Verificação

`npm test` usa Vitest para comparar índice, classe, alerta e ação para os três perfis do CSV. A suíte também verifica os limites dos alertas, o empate da classe, a consistência das métricas com a matriz e o contrato de armazenamento. `npm run build` verifica os tipos e compila os arquivos estáticos para `dist`.

Os dados são fictícios e o sistema tem finalidade educacional. Resultados exigem avaliação humana.

## Extensão multimodelo

Esta página descreve o modelo original, preservado. A arquitetura Kaggle, sua API, seus campos independentes, métricas e limitações estão em [KAGGLE.md](KAGGLE.md). A opção Kaggle exige a API local; o modelo original continua executando no navegador.
