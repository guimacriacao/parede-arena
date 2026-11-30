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
e.html       editor da arena
c.html       controle
net.js       salas e mensagens (Supabase Realtime)
config.js    URL e chave do Supabase
supabase.js, 591.supabase.js, qrcode.js   bibliotecas locais
vercel.json  URLs limpas (/e e /c)
```
