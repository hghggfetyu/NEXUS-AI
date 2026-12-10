# NEXUS AI 1.1.0 — Precision Update

A regressão logística calibrada por temperatura foi escolhida para o simulador. O maior salto medido caiu de **22,00 para 1,03 pontos percentuais** (redução de 95,3%) na varredura definida abaixo. No teste sintético comum, o F1 subiu de **0,6292 para 0,7606**, e o Brier caiu de **0,3069 para 0,1340**. O recall caiu de **92,29% para 73,94%** no limiar de classe 0,5. O resultado reflete uma troca entre menos falsos positivos e mais falsos negativos.

## Dados e protocolo

A nova base tem 10.000 máquinas fictícias, 3.760 rótulos positivos e 1.512 casos cujo gerador reduz a margem para aproximá-los da faixa limítrofe. Os regimes leve, nominal, intenso e transitório têm, respectivamente, 2.380, 3.807, 2.423 e 1.390 registros. As variáveis incluem efeitos compartilhados de carga, ruído, interações de temperatura e vibração e perturbações nos regimes transitórios. O sorteio dos rótulos a partir de riscos sintéticos probabilísticos introduz sobreposição entre classes. Regime, identificador e marca limítrofe servem à auditoria. A inferência recebe só as seis variáveis industriais.

1. Divisão estratificada com semente fixa em 6.000 registros de treino, 2.000 de calibração e 2.000 de teste, sem IDs compartilhados. A base original permanece intacta.
2. Validação cruzada de cinco folds estratificados no treino, com padronização ajustada dentro de cada fold para regressão logística e MLP. Os candidatos foram configurados previamente. A MLP fez parada antecipada usando uma fração interna do seu conjunto de ajuste.
3. Ajuste final de cada candidato em todos os 6.000 registros de treino. A seleção da calibração comparou Brier fora do fold no conjunto exclusivo de calibração. O calibrador escolhido foi reajustado com os 2.000 registros desse conjunto.
4. Seleção da família antes de avaliar o teste. Entre candidatos contínuos com AP média a até 0,025 da melhor AP em validação cruzada, foi escolhido o menor salto máximo medido; p95 seria usado em caso de empate. Logística e MLP se qualificaram. A logística obteve a maior AP média de validação e o menor salto máximo.
5. Avaliação final dos candidatos calibrados e do Random Forest 1.0.0 congelado nos mesmos 2.000 registros de teste. O corte de classe foi p > 0,5. PR-AUC é reportada como *average precision* (AP), sem integração trapezoidal.

## Validação cruzada no treino

Média ± desvio padrão dos cinco folds. As probabilidades nesta tabela são as saídas brutas, antes da etapa de calibração.

| Candidato | Precisão | Recall | F1 | ROC-AUC | PR-AUC (AP) | Brier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| RF 500 | 0,7728 ± 0,0211 | 0,7017 ± 0,0179 | 0,7354 ± 0,0177 | 0,8668 ± 0,0087 | 0,8060 ± 0,0098 | 0,1385 ± 0,0052 |
| RF 1000 | 0,7700 ± 0,0198 | 0,6986 ± 0,0176 | 0,7325 ± 0,0174 | 0,8666 ± 0,0085 | 0,8060 ± 0,0094 | 0,1386 ± 0,0051 |
| Logística | 0,7719 ± 0,0249 | 0,7083 ± 0,0135 | 0,7386 ± 0,0148 | 0,8727 ± 0,0078 | 0,8173 ± 0,0065 | 0,1363 ± 0,0044 |
| XGBoost | 0,7716 ± 0,0193 | 0,7026 ± 0,0125 | 0,7354 ± 0,0138 | 0,8695 ± 0,0069 | 0,8105 ± 0,0041 | 0,1372 ± 0,0044 |
| MLP | 0,7596 ± 0,0226 | 0,7057 ± 0,0223 | 0,7314 ± 0,0188 | 0,8686 ± 0,0087 | 0,8094 ± 0,0116 | 0,1403 ± 0,0076 |

## Calibração

Foram comparados o índice bruto, Platt no logit e ajuste por temperatura no logit. Ambos os ajustes são funções aprendidas nos dados de calibração. A tabela apresenta Brier por método em previsões fora do fold na calibração, e Brier antes e depois da escolha no teste reservado. Menor é melhor.

| Candidato | Bruto (cal.) | Platt (cal.) | Temperatura (cal.) | Método escolhido | Bruto (teste) | Final (teste) |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| RF 500 | 0,137232 | 0,137035 | 0,137048 | Platt | 0,136204 | 0,135799 |
| RF 1000 | 0,137211 | 0,137020 | 0,137032 | Platt | 0,136211 | 0,135812 |
| Logística | 0,133606 | 0,133477 | 0,133405 | Temperatura | 0,134468 | 0,134046 |
| XGBoost | 0,136702 | 0,136837 | 0,136753 | Bruto | 0,134433 | 0,134433 |
| MLP | 0,133474 | 0,133512 | 0,133464 | Temperatura | 0,132614 | 0,132314 |

## Teste sintético comum

| Modelo | Precisão | Recall | F1 | ROC-AUC | PR-AUC (AP) | Brier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Random Forest 1.0.0 | 0,4773 | 0,9229 | 0,6292 | 0,8181 | 0,7039 | 0,3069 |
| RF 500 | 0,7776 | 0,7301 | 0,7531 | 0,8701 | 0,8000 | 0,1358 |
| RF 1000 | 0,7803 | 0,7367 | 0,7579 | 0,8701 | 0,8006 | 0,1358 |
| Logística | 0,7831 | 0,7394 | 0,7606 | 0,8758 | 0,8067 | 0,1340 |
| XGBoost | 0,7865 | 0,7101 | 0,7463 | 0,8736 | 0,8041 | 0,1344 |
| MLP | 0,7826 | 0,7420 | 0,7618 | 0,8747 | 0,8059 | 0,1323 |

A logística teve 82,50% de acurácia. Sua matriz no teste contém 1.094 verdadeiros negativos, 154 falsos positivos, 196 falsos negativos e 556 verdadeiros positivos. A MLP teve F1 e Brier ligeiramente melhores neste teste. A escolha já havia sido feita com base na estabilidade e na validação cruzada. Os 100% da versão 1.0.0 no teste original de 20 registros pertencem a outro conjunto e não são comparáveis aos números desta tabela.

## Sensibilidade

Para cada modelo, foram usadas as três entradas dos cenários originais. Cada uma das seis variáveis percorreu individualmente uma grade de 201 pontos em toda a faixa do painel; as outras cinco ficaram fixas. O salto é a diferença absoluta entre duas previsões consecutivas, em pontos percentuais. São 3.600 diferenças por modelo. Os gráficos apresentam os pontos sem interpolação.

| Modelo | Maior salto (p.p.) | p95 (p.p.) |
| --- | ---: | ---: |
| Random Forest 1.0.0 | 22,0000 | 0,0000 |
| RF 500 | 6,6197 | 0,6609 |
| RF 1000 | 6,7666 | 0,6626 |
| Logística | 1,0289 | 0,8781 |
| XGBoost | 14,5229 | 1,0536 |
| MLP | 1,3666 | 0,7723 |

O p95 zero da versão antiga indica muitos trechos planos na grade, embora haja picos de 22 p.p. A logística responde de forma contínua, com mais diferenças pequenas entre pontos vizinhos. Os limites de classe e alerta continuam discretos.

| Variável | Incremento | Maior salto 1.0.0 (p.p.) | Maior salto 1.1.0 (p.p.) |
| --- | ---: | ---: | ---: |
| Temperatura | 0,5 °C | 8,0000 | 0,9651 |
| Vibração | 0,075 mm/s | 22,0000 | 1,0289 |
| Consumo | 0,075 kW | 18,0000 | 0,3823 |
| Pressão | 0,06 bar | 2,0000 | 0,2228 |
| Horas de operação | 50,0 h | 2,0000 | 0,0826 |
| Desde a manutenção | 1,825 dias | 8,0000 | 0,3365 |

## Cenários de referência

| Perfil | Índice 1.0.0 | Índice 1.1.0 |
| --- | ---: | ---: |
| A — rotina | 0% | 0,900418% |
| B — intermediário | 76% | 21,044274% |
| C — elevado | 100% | 98,515515% |

## Limitações

- Os rótulos vêm de um gerador sintético e o modelo original foi treinado com outra distribuição. Os resultados descrevem este ensaio educacional, sem validação em equipamentos reais.
- A calibração só foi estimada para a distribuição do gerador. O índice não representa probabilidade de falha real. A regra de decisão requer revisão humana.
- A sensibilidade foi medida em três perfis e em um tamanho de passo específico por variável. Ela não cobre perturbações simultâneas, nem garante o mesmo comportamento fora das faixas e perfis avaliados.
- Houve uma única divisão final com semente fixa. O teste não estima variabilidade entre bases sintéticas independentes e não foram calculados intervalos de confiança.
- Os artefatos de navegador usam as saídas do modelo; as tabelas deste documento apresentam valores com casas decimais limitadas para leitura.

Consulte a [documentação técnica](TECNICA.md) para reproduzir os artefatos.
