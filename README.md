# Parede Arena (versão online)

Site estático para a Vercel, com comunicação em tempo real pelo Supabase Realtime. Sem servidor próprio e sem banco de dados.

## Páginas

| Endereço | Onde abrir | Para quê |
|---|---|---|
| `/` | Projetor (navegador do projetor smart, Fire TV, Chromecast ou celular no HDMI) | Tela do jogo. Gera um código de sala e mostra os QR Codes. |
| `/e?sala=CODIGO` | Celular de quem monta | Editor da arena. Aparece como QR Code na parede durante a montagem. |
| `/c?sala=CODIGO` | Celular dos jogadores | Controle. Aparece como QR Code na parede durante a luta. |

## Colocar no ar

1. **Supabase:** crie um projeto (região São Paulo), abra *Project Settings > API* e copie a *Project URL* e a chave *anon public*.
2. **config.js:** cole os dois valores.
3. **Vercel:** suba esta pasta como projeto (importando de um repositório GitHub ou pela CLI `vercel deploy`). Não precisa de build: é tudo estático.

## Controle

- **Visual de controle de Xbox:** analógico à esquerda, A/B/X/Y à direita.
- **Analógico (esquerda):** andar, abaixar e, para cima, pular (duas vezes = pulo duplo). Dois toques rápidos para o lado = arrancada. Dois toques rápidos para baixo = desce da plataforma.
- **Arma (topo do controle):** Mãos, Bastão ou Arma. Dá para trocar a qualquer momento.
- **X** soco (com bastão: bastonada · com arma: tiro) · **A** chute · **B** defesa (segure) · **Y** especial.
- Abaixado: X é soco baixo, A é rasteira. No ar: X soco aéreo, A voadora.

## Regras

- Sangue: 100. Cada pancada tira de 2 a 5 (soco 3, chute 4, bastão 5, tiro 4, soco baixo 2). Cair da parede tira 10.
- Defesa segura 80% do dano (75% no especial).
- Especial: a barra amarela embaixo do sangue enche batendo e apanhando. Cheia, o Y acende no celular. O especial é uma sequência de 6 golpes que tira 1/3 do sangue e derruba no último.
- Arma: 6 tiros e recarrega sozinha em 1,6 s. Bastão: sem limite, alcance maior.
- Muitos golpes seguidos derrubam. O medidor branco fino enche com os golpes: cheio, o boneco fica tonto.
- Proteína aparece nas plataformas: 5x o tamanho por 7 s, bate mais e apanha menos.

## Cenário

As formas desenhadas no editor (plataformas e blocos) ficam invisíveis na luta: o próprio cenário da parede é o chão e as paredes. Para deixar uma forma riscada na luta (um chão, por exemplo), selecione-a no editor e ligue "Aparece na luta". No editor, tracejado = invisível na luta; contorno cheio = aparece.

## Fundo

A tela do projetor tem fundo preto (no projetor, preto = sem luz). Para usar como camada transparente em OBS ou software de projeção, abra `/?fundo=transparente`.

## Como funciona

- A tela do projetor é a dona do estado: guarda a arena, distribui as vagas P1/P2 e roda a física.
- Editor e controles só enviam mensagens para a sala `parede-arena-CODIGO`.
- Controle sem sinal por 6 segundos libera a vaga.
- Arena e arenas salvas ficam no navegador do projetor. O código da sala também, então ele não muda ao recarregar.
- Para abrir uma sala específica, use `/?sala=CODIGO` na tela.

## Limites do plano gratuito do Supabase

200 conexões simultâneas e 2 milhões de mensagens por mês. Uma luta usa algo em torno de 10 mensagens por segundo, o que dá folga para eventos de vários dias.

## Arquivos

```
index.html   tela do projetor
game.js      motor do jogo (golpes, itens, física)
e.html       editor da arena
c.html       controle
net.js       salas e mensagens (Supabase Realtime)
config.js    URL e chave do Supabase
supabase.js, 591.supabase.js, qrcode.js   bibliotecas locais
vercel.json  URLs limpas (/e e /c)
```
