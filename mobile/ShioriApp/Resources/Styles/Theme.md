# Visual do app — onde mudar cada coisa

Tudo foi tirado do site (`src/index.css`, tema escuro), para app e site parecerem o mesmo produto.

## Cores — `Colors.xaml`

| Nome | Cor | Onde aparece |
|---|---|---|
| `Bg` | `#0c0a1d` | fundo de todas as telas |
| `Panel` | `#1a1538` | cartões, barra de abas |
| `Line` | `#2e2660` | bordas, botões secundários, etiquetas |
| `Ink` | `#f5f1ff` | texto principal |
| `Muted` | `#a59fca` | texto secundário, abas não selecionadas |
| `Pink` | `#cbb2ff` | cor de destaque: botões, aba ativa, ícone |
| `OnPink` | `#1a1240` | texto em cima do rosa |
| `Cyan` | `#3de2ff` | próximo episódio |
| `Yellow` | `#ffe14d` | notas (★) |
| `Danger` | `#ff6b6b` | erros, remover, sair |
| `Status*` | cores dos status | iguais às do site (Assistindo, Quero ver…) |

Trocar uma cor aqui muda o app inteiro. O bloco "Nomes do template" no fim do arquivo só repassa a paleta para os estilos padrão do MAUI.

## Estilos — `Shiori.xaml`

`Display` (títulos grandes), `SectionTitle`, `Caption` (rótulos em caixa alta), `Muted`, `Card` (cartões com borda), `Chip` (etiquetas arredondadas), `Ghost` (botão-link) e `Square` (botões +1/−1).

## Fontes (as mesmas do site)

- **Dela Gothic One** — títulos (`FontFamily="Display"`).
- **M PLUS Rounded 1c** Regular e Bold — textos (`Body` e `BodyBold`), com os caracteres japoneses.
- Arquivos em `Resources/Fonts/`, registrados em `MauiProgram.cs`; licença em `FONTES-LICENCA-OFL.txt` (OFL, pode ir dentro do app).

## "Quadro de mangá" (o visual do site)

- **`MangaFrame`** (`Views/Controls/Decor.cs`): cartão com borda preta e sombra dura deslocada. `Accent` = cor da sombra, `Depth` = deslocamento, `Inner` = espaço interno, `Radius` = cantos. A sombra é uma segunda moldura atrás — a `Shadow` do MAUI não acompanha mudanças de tamanho no Android.
- **`SectionHeader`**: título com o japonês "fantasma" atrás (`Title="Em alta" Jp="トレンド"`).
- **`GlowBackdrop`**: manchas de luz desfocadas que flutuam no fundo (login, abertura, Início).
- **`LogoTile`**: selo rosa com o 栞 (`Size` ajusta tudo).
- Botões: rosa com borda preta e sombra dura (padrão), `Secondary` (escuro), `Ghost` (link), `Square` (+1/−1). Ao tocar, o botão "afunda" (perde a sombra).
- Capas: moldura com a sombra na **cor da própria capa** (cor que o AniList dá para cada título).

## Ícone e abertura

- `Resources/AppIcon/appicon.svg` — fundo do ícone (rosa `#cbb2ff`).
- `Resources/AppIcon/appiconfg.png` — o 栞 em cima do fundo.
- `Resources/Splash/splash.png` — o selo 栞 do splash do Android (fundo `#0c0a1d`, definido no `ShioriApp.csproj`).
- `Views/StartPage.xaml` — abertura animada que vem logo depois do splash (selo girando, nome, 栞 ao fundo) enquanto o app lê a sessão.
- `Resources/Images/tab_*.svg` — ícones das abas (traço simples; a cor é aplicada pelo Shell).
