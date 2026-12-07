# Parede Arena (versão online)

Site estático para a Vercel, com comunicação em tempo real pelo Supabase Realtime. Sem servidor próprio e sem banco de dados.

## Páginas

| Endereço | Onde abrir | Para quê |
|---|---|---|
| `/` | Projetor (navegador do projetor smart, Fire TV, Chromecast ou celular no HDMI) | Tela do jogo. Abre no menu principal, gera um código de sala e mostra o QR Code para entrar. |
| `/e?sala=CODIGO` | Celular de quem monta | Editor da arena. Aparece como QR Code na parede durante a montagem. |
| `/c?sala=CODIGO` | Celular dos jogadores | Controle. Aparece como QR Code na parede durante a luta. |

## Colocar no ar

1. **Supabase:** crie um projeto (região São Paulo), abra *Project Settings > API* e copie a *Project URL* e a chave *anon public*.
2. **config.js:** cole os dois valores.
3. **Vercel:** suba esta pasta como projeto (importando de um repositório GitHub ou pela CLI `vercel deploy`). Não precisa de build: é tudo estático.

## Modos de jogo

O menu principal aparece na parede. Escolha pelo celular (menu ≡ › Modo de jogo › Começar) ou no teclado do projetor (1, 2 ou 3 e Enter; Esc volta ao menu).

- **Campanha:** 5 fases contra a máquina, sozinho ou em grupo (todos no mesmo time). Cada fase é mais difícil que a anterior. O time divide as vidas (3 + uma por jogador); quem cai volta perto dos companheiros enquanto houver vida. Ao vencer o chefe, vai para a próxima fase.
- **Versus:** todos contra todos num dos cenários da campanha, com 0 a 3 bonecos da máquina.
- **Arena da parede:** a arena montada no editor, sobre a parede de verdade (como antes).

Não há limite de jogadores: cada celular que escaneia o QR Code entra na hora (P1, P2, P3...), inclusive no meio da fase. No teclado do projetor, T1 joga com A/D/W/S + F/G/R/T e T2 com as setas + K/L/I/O.

Cores: homem escolhe entre azul, verde, vermelho, amarelo...; mulher entre rosa, amarelo, roxo, lilás... Cada jogador ganha uma cor diferente.

## Fases da campanha

| Fase | Cenário e clima | O que tem | Chefe |
|---|---|---|---|
| 1. Cidade em Ruínas | pôr do sol, brasas e vento em rajadas | soldados, carros pegando fogo, parede escalável | Sombra (teleporte, chama reforços) |
| 2. O Prédio | cidade à noite, chuva e raios | entra no hotel pela porta, sobe as escadas andar por andar até o terraço, pega o helicóptero ou pula para os prédios vizinhos | Capitão Corvo (arma, granada, investida, reforços) |
| 3. Telhados na Tempestade | chuva forte, vento que muda de lado, raios a cada poucos segundos | pular de casa em casa; o raio abre buraco no telhado | Relâmpago (chama raios em cima de você, teleporte) |
| 4. Deserto de Aço | tempestade de areia contra você | tanque para você pilotar, tanque inimigo, helicóptero inimigo que solta soldados de paraquedas | General Aço (dentro de um tanque) |
| 5. Torre Final | topo do arranha-céu na tempestade | helicóptero, reforços de paraquedas | Mestre Nêmesis (dentro de um robô gigante com laser, soco-foguete e pisão) |

## Veículos

Encoste no veículo vazio e dê **dois toques para baixo** no analógico para entrar (aparece "▼▼ ENTRAR" em cima dele e a dica no celular). **B** sai.

- **Tanque:** analógico anda; para cima/baixo mira o canhão. X canhão (tiro em arco que explode), A metralhadora. Passa por cima de caixas e atropela.
- **Helicóptero:** voa para todos os lados. X metralhadora para baixo, A míssil. O combustível acaba em 40 s e reabastece com ele pousado. As hélices empurram quem está embaixo.
- Veículo vazio não quebra; com piloto, quebra e explode, e o piloto é jogado para fora.

## Clima

- **Vento:** andar contra ele fica mais lento e ele empurra os bonecos (mais no ar); a faixa da cabeça, o cabelo e o cachecol voam na direção do vento.
- **Chuva:** o chão fica escorregadio.
- **Raio:** o chão pisca e solta faíscas antes; quem estiver embaixo leva o choque. Em telhado ou chão frágil, o raio abre um buraco: cair tira 15 de sangue.

## Controle

- **Visual de controle de Xbox:** analógico à esquerda, A/B/X/Y à direita. Cada toque vibra o celular (Android; iPhone com iOS 18 ou mais novo).
- **Tela cheia:** no Android, ao virar o celular de lado a tela cheia liga no primeiro toque; de pé, volta ao navegador. No iPhone, use Compartilhar > Adicionar à Tela de Início e abra pelo ícone.
- **Menu (≡):** escolher homem ou mulher, a arma, o modo de jogo, a fase e os bonecos da máquina; começar, reiniciar, voltar ao menu principal ou montar a arena (qualquer jogador pode).
- **Analógico:** andar, abaixar e, para cima, pular (duas vezes = mortal para a frente). Dois toques para a frente = arrancada; dois para trás = mortal para trás (esquiva). Dois toques para baixo = entra no veículo ao lado ou desce da plataforma.
- **X** soco (com arma: usa a arma) · **A** chute · **B** defesa (segure) ou sair do veículo · **Y** especial.

## Golpes

O boneco sempre fica de frente para o adversário no chão, então "frente" e "trás" são relativos a ele.

| Comando | Golpe |
|---|---|
| X, X, X, X (acertando) | jab, direto, gancho (joga para cima), palma (arremessa para trás) |
| A, A, A, A (acertando) | chute baixo, chute médio, armada giratória (capoeira), tornado |
| frente + X / frente + A | cotovelada / joelhada |
| trás + X / trás + A | soco giratório / chute alto (joga para cima) |
| baixo + X / baixo + A | soco baixo / rasteira (derruba) |
| no ar: X / baixo + X | soco aéreo / martelo (crava no chão) |
| no ar: A / frente + A / baixo + A | voadora / tornado / chute para baixo (quica em quem acerta) |
| Bastão ou espada: X, X, X | sequência de 3 golpes; o último arremessa |

A sequência só continua se o golpe anterior acertou (estilo KOF). Golpes fortes fazem o boneco voar girando e bater na parede; quem cai fica um instante no chão.

## Armas

| Arma | Como funciona |
|---|---|
| Mãos | soco e chute separados |
| Bastão | alcance maior, 3 golpes em sequência |
| Espada | lâmina de luz, 3 golpes em sequência |
| Arma | 6 tiros, recarrega em 1,6 s |
| Lança-chamas | jato de fogo curto, dano contínuo; o combustível recarrega sozinho |
| Míssil | 2 mísseis com explosão em área que arremessa (7 de dano); recarrega em 3 s |

Com arma de fogo o boneco ganha faixa vermelha na cabeça e bandoleira de balas; com bastão ou espada, faixa branca. A personagem mulher tem cintura, coque e rabo de cavalo.

## Regras

- Sangue: 100, na barra da cor do jogador no topo. Golpes normais tiram de 2 a 5; o míssil tira 7. Cair da parede tira 10 (nas fases, cair num buraco tira 15).
- Sangue espirra a cada golpe e, abaixo de 50, o boneco vai pingando.
- Defesa segura 80% do dano (75% no especial).
- Especial: a barra amarela enche batendo e apanhando. Cheia, o Y acende. Antes do golpe a tela escurece e o boneco carrega uma aura com raios; depois vêm 6 golpes que tiram 1/3 do sangue e arremessam no último.
- Muitos golpes seguidos derrubam. O medidor branco fino enche com os golpes: cheio, o boneco fica tonto.
- O contador "N HITS" mostra a sequência de quem está batendo.
- Proteína aparece nas plataformas: 5x o tamanho por 7 s, bate mais e apanha menos.
- Kit médico (+35 de sangue) cai às vezes de soldado derrotado.

## Cenário

Formas do editor: **Plataforma** (sobe por baixo, pisa em cima), **Bloco** (sólido) e **Parede escalável** (verde). Na parede escalável: encostado nela, analógico para cima agarra; cima e baixo sobem e descem; dá para bater e atirar pendurado; dois toques para o lado pulam da parede; dois toques para baixo soltam; no topo, continuar para cima sobe e fica de pé.

As formas ficam invisíveis na luta: o próprio cenário da parede é o chão e as paredes. Para deixar uma forma riscada na luta, selecione-a e ligue "Aparece na luta". No editor, tracejado = invisível; contorno cheio = aparece.

## Som

Todo som é sintetizado no navegador (sem arquivos): uma trilha para o menu e uma para cada fase (a bateria entra quando o chefe aparece), golpes, armas, canhão, metralhadora, laser, trovão perto e longe, raio, rádio dos reforços, fase concluída e fim de jogo, e o som contínuo de chuva, vento, hélice e motor. O navegador só libera o som depois de um clique ou tecla na tela do projetor (aparece o aviso "Som desligado" até lá).

## Fundo

A tela do projetor tem fundo preto (no projetor, preto = sem luz). Para usar como camada transparente em OBS ou software de projeção, abra `/?fundo=transparente`.

## Como funciona

- A tela do projetor é a dona do estado: guarda a arena, distribui as vagas (P1, P2, P3...) e roda a física, a máquina e a câmera que segue os jogadores.
- Editor e controles só enviam mensagens para a sala `parede-arena-CODIGO`.
- Controle sem sinal por 6 segundos libera a vaga.
- Arena e arenas salvas ficam no navegador do projetor. O código da sala também, então ele não muda ao recarregar.
- Para abrir uma sala específica, use `/?sala=CODIGO` na tela.

## Limites do plano gratuito do Supabase

200 conexões simultâneas e 2 milhões de mensagens por mês. Uma luta usa algo em torno de 10 mensagens por segundo, o que dá folga para eventos de vários dias.

## Arquivos

```
index.html   tela do projetor
game.js      motor dos bonecos (golpes, armas, física, roupas que balançam, desenho)
world.js     fases, cenários, clima, câmera, regras da campanha e do versus
vehicles.js  tanque, helicóptero, robô do chefe e reforços de paraquedas
cpu.js       a máquina: soldados, chefes com poderes e pilotos
sfx.js       sons e trilha (Web Audio)
manifest.webmanifest   abre o controle em tela cheia quando adicionado à Tela de Início
e.html       editor da arena
c.html       controle
net.js       salas e mensagens (Supabase Realtime)
config.js    URL e chave do Supabase
supabase.js, 591.supabase.js, qrcode.js   bibliotecas locais
vercel.json  URLs limpas (/e e /c)
```
