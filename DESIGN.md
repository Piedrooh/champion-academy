# Padrão visual da Champion Academy

Base: Apple Human Interface Guidelines (usabilidade e acessibilidade em primeiro lugar).
Espaço, grade, tipografia e telas responsivas vêm dos outros guias, numa escala só.
Os valores ficam em `hub/tokens.css`. Nenhuma página usa número solto: só os tokens.

## Espaço: uma escala de 4 px (Fluent 2, Atlassian e Carbon concordam nela)
4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64 · 80 (`--s-1` a `--s-10`).
2 px só em borda. Nada de 10, 14, 18, 20 ou 28.
- Dentro de um componente: 4 a 16. Entre componentes: 16 a 24. Entre seções: 48 a 80.
- Folga em volta de um controle com borda: 12 (Apple). Sem borda: 24.

## Grade (Material 3 nos pontos de quebra, Carbon na grade)
| Tela | Largura | Colunas | Margem | Vão |
|---|---|---|---|---|
| Compacta (celular) | até 599 | 4 | 16 | 16 |
| Média (tablet) | 600 a 839 | 8 | 24 | 24 |
| Expandida (PC) | 840 ou mais | 12 | 32 | 24 |
Conteúdo com no máximo 1200 px. Painéis no estilo Ant Design (24 colunas) usam a mesma
grade de 12: meia coluna do Ant = 1 coluna daqui, para não misturar duas grades.
Celular e tablet: um painel. PC: até dois lado a lado.

## Tipografia (escala da Apple, em rem para acompanhar o zoom do aparelho)
Large title 34/41 · Title 1 28/34 · Title 2 22/28 · Title 3 20/25 · Headline 17/22 ·
Body 17/26 · Callout 16/24 · Subhead 15/20 · Footnote 13/18 · Caption 12/16.
Mínimo de 12 px. Linhas de texto com até 70 caracteres.
Saira itálico só em títulos e botões do menu. Nunito no resto.

## Controles
Tudo que se toca tem 44 × 44 px no mínimo (Apple). 12 px entre dois controles.
Cantos: 8 (pequeno), 12 (campo), 16 (cartão), pílula (botão).
Foco visível em todo controle: anel de 3 px na cor de destaque.

## Cor (uma escala só, em lavanda sobre azul-marinho)
Texto em três níveis, como label / secondary / tertiary da Apple e on-surface do Material:
- `--fg-1` título, item escolhido, texto principal (18:1)
- `--fg-2` texto secundário, itens ao lado (10:1)
- `--fg-3` dicas, estados apagados (6,2:1)
Destaque: um só, `--accent` (o verde do Pokémon Champions, #d4e83a), em links, abas, item ativo, botão principal e anel de foco.
Vidro (material da Apple, acrílico do Fluent): `--glass`, `--glass-hover`, `--glass-line`, `--glass-shine`,
`--glass-blur`. O vidro roxo é só do menu inicial. Nas páginas internas, botões secundários, topo e filtros usam a superfície neutra (`--fill`, `--fill-hover`, `--fill-line`), para o roxo não dominar.
Verde e vermelho só para vitória e derrota. Cores de tipo de Pokémon só nos selos de tipo.
Nada de branco, cinza ou cor solta fora dessas variáveis. Cor nunca é o único sinal.

## Movimento
200 ms nas trocas de estado, 300 ms nas maiores. Quem pede menos movimento no
aparelho fica sem animação.

## Controle (Xbox e outros)
`hub/controle.js` entra em todas as páginas. Direcional ou analógico esquerdo move o foco para o
controle mais próximo naquela direção, A aciona, B volta (fecha janela aberta antes), LB e RB trocam
de aba, Start vai ao Hub, analógico direito rola a página. No menu inicial o direcional rola os atalhos.
No Edge do Xbox, a página pede `gamepadInputEmulation = "gamepad"` para receber o controle em vez do cursor.
O anel de foco fica sempre visível enquanto se usa o controle.
