# Roteiro do vídeo de demonstração — Shiori (app .NET MAUI)

Duração prevista: **~6 minutos**. O vídeo é gravado no emulador Android (Pixel 7, Android 15) com títulos na tela;
a **narração é gravada pelos integrantes do grupo** por cima, seguindo o texto abaixo (cada cena tem o tempo de tela
para caber a fala). Sugestão: dividir as cenas entre os integrantes (coluna "Quem narra").

| # | Cena | Tempo | Quem narra |
|---|---|---|---|
| 1 | Abertura | 0:00–0:15 | |
| 2 | Login | 0:15–0:40 | |
| 3 | Início | 0:40–1:15 | |
| 4 | Busca | 1:15–1:35 | |
| 5 | Detalhe e lista | 1:35–2:20 | |
| 6 | Personagem, dublador e estúdio | 2:20–2:50 | |
| 7 | Minha lista | 2:50–3:10 | |
| 8 | Perfil e perfil público | 3:10–3:35 | |
| 9 | Calendário e Explorar | 3:35–4:10 | |
| 10 | Swipe, Roleta e Pra você | 4:10–4:55 | |
| 11 | Aba Mais e parte web | 4:55–5:30 | |
| 12 | Como foi feito | 5:30–6:00 | |

---

## 1. Abertura (0:00–0:15)
**Na tela:** ícone 栞 no celular → splash → animação (selo girando, "SHIORI", アニメリスト).
> Este é o Shiori, um aplicativo de lista de animes e mangás, feito em .NET MAUI para Android. Ele usa a mesma conta e os mesmos dados do site do Shiori, e traz o visual de "quadro de mangá" do site para o celular.

## 2. Login (0:15–0:40)
**Na tela:** tela de login; senha errada → mensagem; senha certa → entra.
> No login usamos a mesma conta do site. Se a senha estiver errada, o app mostra a mensagem em português, sem travar. Ao entrar, a sessão fica guardada com segurança no celular, então da próxima vez o app já abre logado.

## 3. Início (0:40–1:15)
**Na tela:** saudação pela hora, destaque "EM ALTA #1", atalhos, "Continuar assistindo" com +1, carrosséis "Em alta" e temporada.
> A tela inicial cumprimenta pela hora do dia e destaca o anime número um em alta, com banner, nota e gêneros. Logo abaixo ficam os atalhos para as funções de descoberta. Em "Continuar assistindo" dá para marcar o próximo episódio com um toque. Os carrosséis "Em alta" e "Temporada" vêm em tempo real da API do AniList.

## 4. Busca (1:15–1:35)
**Na tela:** digita "frieren", resultados; troca para Mangá.
> A busca espera você parar de digitar para não fazer uma requisição por letra, e permite alternar entre anime e mangá.

## 5. Detalhe e lista (1:35–2:20)
**Na tela:** detalhe do Frieren; escolhe "Assistindo"; +1 episódio; nota; favoritar; sinopse; personagens.
> No detalhe aparecem a capa, a nota, os gêneros, a sinopse, o estúdio, os personagens e quando sai o próximo episódio. Aqui adicionamos à lista: escolhemos o status, marcamos episódios e damos nota. As regras são as mesmas do site: ao marcar o primeiro episódio de algo em "Quero ver", ele passa para "Assistindo"; ao chegar no último, vira "Completo". Tudo é salvo na nuvem e aparece no site na hora.

## 6. Personagem, dublador e estúdio (2:20–2:50)
**Na tela:** toca num personagem → página do personagem → toca no dublador → página do dublador → volta → toca no estúdio.
> Cada personagem tem sua página, com descrição e os animes em que aparece. Tocando no dublador, vemos todos os personagens que ele fez. E pelo estúdio chegamos às obras principais dele.

## 7. Minha lista (2:50–3:10)
**Na tela:** abas por status com contagem e cores; troca para Mangá; +1 num item.
> A Minha lista separa os títulos por status, com as mesmas cores do site, e permite avançar episódios direto da lista.

## 8. Perfil e perfil público (3:10–3:35)
**Na tela:** Perfil com números; "Ver perfil completo" → perfil público com rank, favoritos e melhores completos.
> No perfil ficam os números da lista. O perfil público mostra o rank, as estatísticas, os favoritos e os melhores completos, do jeito que outras pessoas veem.

## 9. Calendário e Explorar (3:35–4:10)
**Na tela:** Calendário dos próximos 7 dias, liga "Só os meus"; Explorar com filtros (gênero, ano, formato), rola para carregar mais.
> O calendário mostra os episódios da semana no horário do celular, e dá para filtrar só os da sua lista. No Explorar combinamos filtros de gênero, temporada, ano, formato e país, e a grade carrega mais títulos ao rolar.

## 10. Swipe, Roleta e Pra você (4:10–4:55)
**Na tela:** Swipe arrastando para os lados; Roleta girando; Pra você com "Porque você curtiu…".
> No Swipe é só arrastar: para a direita adiciona em "Quero ver", para a esquerda pula. A Roleta sorteia o próximo anime da sua lista "Quero ver". E o "Pra você" recomenda títulos a partir do que você deu as melhores notas, usando as recomendações da comunidade do AniList.

## 11. Aba Mais e parte web (4:55–5:30)
**Na tela:** aba Mais (seções nativas marcadas); abre Jogos ou Watch party → site dentro do app, já logado.
> A aba Mais reúne todas as funções do Shiori. As marcadas como nativas são telas do app; as demais, como jogos, chat e watch party, abrem o site dentro do aplicativo, já logado com a mesma conta, sem pedir senha de novo.

## 12. Como foi feito (5:30–6:00)
**Na tela:** cartão com as tecnologias e o diagrama de camadas.
> O app foi feito em C# com .NET MAUI, no padrão MVVM. As regras ficam numa biblioteca separada com mais de cem testes automáticos. Os dados vêm do Supabase, que é o banco do site, e da API GraphQL do AniList. Obrigado!

---

### Dicas para gravar a narração
- Gravar cada cena separada facilita refazer só um trecho.
- Ler com calma; se a fala passar do tempo, o vídeo pode ficar congelado no último quadro da cena por alguns segundos.
- Para juntar voz e vídeo: CapCut, Clipchamp (vem no Windows) ou o próprio editor do celular.
