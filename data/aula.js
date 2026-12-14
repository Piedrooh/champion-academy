/* Champion Academy · conteúdo da aula de introdução e "para que serve" de cada golpe */
window.AULA = {
/* Para que serve cada golpe, em palavras simples (quem nunca jogou a sério) */
usos: {
 'Fake Out':'O golpe mais famoso do VGC. Bate fraco, mas sai antes de todo mundo e faz o alvo perder a vez. Serve para impedir um ataque perigoso no primeiro turno. Só funciona logo que o Pokémon entra em campo.',
 'Flare Blitz':'Ataque de Fogo muito forte. O preço: quem usa perde um pouco de vida junto.',
 'Parting Shot':'Enfraquece os ataques do alvo e, em seguida, quem usou volta para o banco e entra outro. Bom para sair de uma situação ruim deixando o oponente mais fraco.',
 'Darkest Lariat':'Ataque Sombrio sólido que ignora se o alvo aumentou a própria Defesa.',
 'Grassy Glide':'Ataque de Planta que, com o campo de grama ativo, sai antes dos outros golpes. Ótimo para finalizar quem já está machucado.',
 'Wood Hammer':'Ataque de Planta muito forte, mas quem usa perde um pouco de vida junto.',
 'High Horsepower':'Ataque de Terra forte, que acerta só um alvo (não machuca o parceiro).',
 'Tailwind':'Não causa dano. Faz o seu time ficar duas vezes mais rápido por alguns turnos, para você agir antes do oponente.',
 'Moonblast':'Ataque de Fada forte. Ótimo contra Dragões, Lutadores e Sombrios.',
 'Encore':'Obriga o alvo a repetir o último golpe que usou por alguns turnos. Perfeito quando o oponente acabou de usar Protect ou um golpe de status.',
 'Protect':'Não causa dano. O Pokémon fica protegido de quase tudo neste turno. Serve para ganhar tempo, se salvar de um ataque forte ou ver o que o oponente vai fazer. Falha muito se usar dois turnos seguidos.',
 'Sucker Punch':'Ataque Sombrio que sai antes dos outros, mas só funciona se o alvo for atacar. Se ele usar Protect ou um golpe de status, falha.',
 'Kowtow Cleave':'Ataque Sombrio forte que nunca erra.',
 'Iron Head':'Ataque de Aço forte, com chance de fazer o alvo perder a vez se você for mais rápido.',
 'Dazzling Gleam':'Ataque de Fada que acerta os dois oponentes de uma vez (um pouco mais fraco em cada um).',
 'Light of Ruin':'Ataque de Fada enorme, mas quem usa perde metade do dano que causou.',
 'Close Combat':'Um dos ataques Lutadores mais fortes do jogo. Depois de usar, quem usou fica com as defesas mais baixas.',
 'Dire Claw':'Ataque de Veneno com boa chance de deixar o alvo dormindo, envenenado ou paralisado.',
 'Heat Wave':'Ataque de Fogo que acerta os dois oponentes de uma vez. Às vezes erra.',
 'Solar Beam':'Ataque de Planta enorme. Normalmente demora um turno para carregar, mas no sol sai na hora.',
 'Ancient Power':'Ataque de Pedra fraco, com uma pequena chance de melhorar todos os atributos de quem usou.',
 'Earthquake':'Ataque de Terra forte que acerta todo mundo em campo, inclusive o seu parceiro. Use quando o parceiro voa, levita ou está protegido.',
 'Dragon Claw':'Ataque de Dragão simples e confiável.',
 'Rock Slide':'Ataque de Pedra que acerta os dois oponentes e pode fazer cada um perder a vez. Muito usado contra Pokémon voadores e de Fogo.',
 'Wave Crash':'Ataque de Água muito forte, mas quem usa perde um pouco de vida junto.',
 'Last Respects':'Ataque Fantasma que fica mais forte a cada Pokémon do seu time que já caiu.',
 'Aqua Jet':'Ataque de Água fraco que sai antes dos outros. Bom para finalizar.',
 'Low Kick':'Ataque Lutador que fica mais forte contra Pokémon pesados.',
 'Knock Off':'Ataque Sombrio que tira o item do alvo (e bate mais forte se ele tinha um).',
 'Aurora Veil':'Não causa dano. Na neve, cria uma barreira que diminui todo o dano que o seu time leva por 5 turnos.',
 'Shadow Ball':'Ataque Fantasma especial e confiável.',
 'Thunderbolt':'Ataque Elétrico especial e confiável, com chance de paralisar.',
 'Trick Room':'Não causa dano. Por 5 turnos, os Pokémon mais lentos agem primeiro. Times lentos e fortes usam isso para virar o jogo. Sai por último no turno em que é usado.',
 'Psychic':'Ataque Psíquico especial e confiável.',
 'Follow Me':'Não causa dano. Puxa para si os ataques do oponente neste turno, protegendo o parceiro para ele atacar ou preparar algo.',
 'Order Up':'Ataque de Dragão do Dondozo. Com o Tatsugiri dentro dele, ainda melhora um atributo do Dondozo.',
 'Hyper Voice':'Ataque Normal especial que acerta os dois oponentes.',
 'Energy Ball':'Ataque de Planta especial e confiável.',
 'Draco Meteor':'Ataque de Dragão enorme. Depois de usar, o Ataque Especial de quem usou cai bastante.',
 'Muddy Water':'Ataque de Água que acerta os dois oponentes e pode fazê-los errar golpes.',
 'Icy Wind':'Ataque de Gelo fraco nos dois oponentes, mas deixa os dois mais lentos. É controle de velocidade.',
 'Electroweb':'Ataque Elétrico fraco nos dois oponentes, mas deixa os dois mais lentos. É controle de velocidade.',
 'Volt Switch':'Ataque Elétrico que, depois de bater, manda quem usou para o banco e traz outro.',
 'Mist Ball':'Ataque Psíquico forte com boa chance de enfraquecer os ataques especiais do alvo.',
 'Calm Mind':'Não causa dano. Deixa quem usou mais forte nos ataques especiais e mais resistente a eles.',
 'Recover':'Não causa dano. Recupera metade da vida.',
 'Gunk Shot':'Ataque de Veneno muito forte, mas erra com certa frequência.',
 'Earth Power':'Ataque de Terra especial que acerta só um alvo.',
 'Flash Cannon':'Ataque de Aço especial e confiável.',
 'Reflect':'Não causa dano. Diminui o dano dos ataques físicos no seu time por 5 turnos.',
 'Light Screen':'Não causa dano. Diminui o dano dos ataques especiais no seu time por 5 turnos.',
 'Spirit Break':'Ataque de Fada que ainda enfraquece os ataques especiais do alvo.',
 'Snarl':'Ataque Sombrio fraco nos dois oponentes, mas enfraquece os ataques especiais deles.',
 'Dragon Pulse':'Ataque de Dragão especial que pode mirar qualquer Pokémon em campo.',
 'Flip Turn':'Ataque de Água que, depois de bater, manda quem usou para o banco e traz outro.',
 'Scorching Sands':'Ataque de Terra especial com chance de queimar o alvo.',
 'Dragon Energy':'Ataque de Dragão gigante nos dois oponentes, mas fica mais fraco quanto menos vida quem usou tiver.',
 'Dragon Dance':'Não causa dano. Deixa quem usou mais forte e mais rápido.',
 'Quiver Dance':'Não causa dano. Deixa quem usou mais forte, mais resistente e mais rápido.',
 'Giga Drain':'Ataque de Planta que recupera vida de quem usou.',
 'Scald':'Ataque de Água com boa chance de queimar o alvo (queimado bate menos em ataques físicos).',
 'Coil':'Não causa dano. Deixa quem usou mais forte, mais resistente e mais preciso.',
 'Hypnosis':'Não causa dano. Tenta fazer o alvo dormir, mas erra bastante.',
 'Brave Bird':'Ataque Voador muito forte, mas quem usa perde um pouco de vida junto.',
 'Roost':'Não causa dano. Recupera metade da vida.',
 'Helping Hand':'Não causa dano. Deixa o ataque do parceiro 50% mais forte neste turno. Sai antes de tudo.',
 'Extreme Speed':'Ataque Normal que sai antes de quase tudo.',
 'Feint':'Ataque fraco que sai antes dos outros e atravessa o Protect do alvo.',
 'Stomping Tantrum':'Ataque de Terra que fica duas vezes mais forte se o último golpe de quem usou falhou.',
 'Air Slash':'Ataque Voador especial com boa chance de fazer o alvo perder a vez.',
},

/* Aula 0: primeiros passos, para quem nunca jogou a sério */
licao: [
 {pose:'saudacao', titulo:'Bem-vindo', t:`Oi! Eu sou o **Piedro**, e vou te guiar aqui na **Champion Academy**.

Aqui você aprende a jogar **VGC**, o formato oficial de campeonato de Pokémon, jogando batalhas de verdade, turno a turno.

Você não precisa saber nada além do básico: que Pokémon têm tipos, vida e golpes. O resto eu explico agora, em poucos minutos.`},
 {pose:'explica', titulo:'Batalha em duplas', vis:'duplas', t:`No VGC a batalha é **em duplas**: você tem **2 Pokémon em campo** ao mesmo tempo, e o oponente também.

- Cada jogador monta um time de **6**.
- Antes de começar, os dois veem o time inteiro do outro. Essa tela se chama **Team Preview**.
- Aí cada um escolhe **4 dos 6** para a partida, e decide quais **2 abrem**. Os outros 2 ficam no banco.

Ganha quem derrubar os 4 Pokémon do outro.`},
 {pose:'ensina', titulo:'Como é um turno', vis:'turno', t:`Todo turno tem duas partes:

**1. Escolha.** Você e o oponente escolhem ao mesmo tempo, sem ver a escolha do outro, o que cada Pokémon vai fazer: **usar um golpe** (e em quem) ou **trocar** para um do banco.

**2. Ação.** Depois que os dois confirmam, tudo acontece numa ordem.

O jogo inteiro é sobre **adivinhar o que o oponente vai fazer** e escolher a jogada que funciona melhor contra isso.`},
 {pose:'foco', titulo:'Quem age primeiro', vis:'ordem', t:`A ordem do turno segue duas regras:

**1. Trocas acontecem antes de tudo.**

**2. Depois, os golpes.** Primeiro os que têm **prioridade** (um número + no golpe, como o \`Protect\` +4 ou o \`Fake Out\` +3). Entre golpes de mesma prioridade, age primeiro quem tem mais **Velocidade**.

Por isso tanto time tenta ficar mais rápido (\`Tailwind\`) ou deixar o oponente mais lento. E existe o \`Trick Room\`, que inverte tudo: os lentos passam a agir primeiro.`},
 {pose:'explica', titulo:'Lendo um golpe', vis:'golpe', t:`Cada botão de golpe mostra quatro coisas:

- **Tipo** (a cor do botão): Fogo, Água, Planta...
- **Categoria:** **Físico** usa o Ataque de quem bate contra a Defesa do alvo. **Especial** usa o Ataque Especial contra a Defesa Especial. **Status** não causa dano: protege, deixa mais rápido, muda o campo.
- **Poder:** quanto mais alto, mais forte. 80 é médio, 120 é muito forte.
- **Alvo:** um Pokémon só, os **dois oponentes** (dano um pouco menor em cada) ou **todo mundo**, inclusive o seu parceiro.`},
 {pose:'ensina', titulo:'Tipos', vis:'tipos', t:`O tipo do golpe contra o tipo do alvo muda tudo:

- **Super efetivo:** o dobro de dano (Água em Fogo).
- **Pouco efetivo:** metade do dano (Fogo em Água).
- **Imune:** zero (Terra não acerta quem voa).

E tem um bônus: quando o Pokémon usa um golpe **do próprio tipo**, ele bate 50% mais forte. Por isso um Charizard gosta tanto de golpes de Fogo.`},
 {pose:'confiante', titulo:'Os golpes que todo mundo usa', vis:'comuns', t:`Alguns golpes aparecem em quase todo time de VGC. Vale guardar já:

- \`Protect\`: fica protegido de quase tudo por um turno.
- \`Fake Out\`: sai antes de todos e faz o alvo perder a vez, só no primeiro turno em campo.
- \`Tailwind\`: dobra a velocidade do seu time por alguns turnos.
- \`Trick Room\`: os lentos agem primeiro por 5 turnos.
- **Golpes em área** (como \`Heat Wave\` e \`Rock Slide\`): acertam os dois oponentes.

Antes de cada batalha eu mostro o seu time e explico cada golpe dele.`},
 {pose:'explica', titulo:'Itens, habilidades e Mega', vis:'extras', t:`Mais três coisas que você vai ver:

- **Item:** cada Pokémon segura um. Pode curar, deixar mais forte ou mais rápido.
- **Habilidade:** um efeito automático. A mais famosa é **Intimidate**: ao entrar, enfraquece os ataques físicos dos dois oponentes.
- **Mega Evolução:** uma vez por batalha, um Pokémon com a pedra certa vira Mega e fica bem mais forte. Acontece antes dos golpes do turno.`},
 {pose:'comando', titulo:'Pokémon Champions', vis:'champions', t:`As batalhas daqui seguem as regras do **Pokémon Champions**:

- Todo mundo luta no **nível 50**.
- Os times são **abertos**: você pode ver os golpes, o item e a habilidade do oponente. Toque em qualquer Pokémon para conferir.
- O treino de atributos usa **Stat Points** (66 no total, no máximo 32 em cada atributo).`},
 {pose:'saudacao', titulo:'Como usar a Academy', t:`Em cada batalha:

**1.** Primeiro eu apresento o **seu time**, golpe por golpe.
**2.** No **Team Preview**, você escolhe quem abre.
**3.** A cada turno eu explico a situação, você escolhe a jogada e confirma. Se for a mesma do jogador de verdade, o turno acontece. Se não, eu explico a diferença.
**4.** Travou? Toque em \`Dica\`. Esqueceu um golpe? Toque em \`Meu time\` lá em cima.

As batalhas vão da mais simples até uma final de Mundial. Bora começar?`},
],
};
