"""
Gera o PDF de entrega do trabalho (descrição do sistema + prints de todas as telas).

Uso (na raiz do repositório):
    pip install reportlab pillow
    python docs/app/pdf/gerar_pdf.py

Saída: docs/app/Shiori-App-Documentacao.pdf
Para colocar os nomes do grupo, edite a lista INTEGRANTES abaixo e rode de novo.
"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                Image, PageBreak, KeepTogether, NextPageTemplate)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

# ------------------------------------------------------------------ dados da capa
INTEGRANTES = ["Johny Cristian Bolis"]   # nomes do grupo
TURMA = "Turma 2024T2"
DISCIPLINA = "Desenvolvimento Mobile — Trabalho Final"
SITE = "https://shiori.com.br"
GITHUB = "https://github.com/johnycristian2-dev/Shiori-Anime-List/tree/feat/app-maui"

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PRINTS = os.path.join(RAIZ, 'docs', 'app', 'prints')
FONTES = os.path.join(RAIZ, 'mobile', 'ShioriApp', 'Resources', 'Fonts')
SAIDA = os.path.join(RAIZ, 'docs', 'app', 'Shiori-App-Documentacao.pdf')

# Mesmas fontes do app (licença OFL)
pdfmetrics.registerFont(TTFont('Body', os.path.join(FONTES, 'MPLUSRounded1c-Regular.ttf')))
pdfmetrics.registerFont(TTFont('Bold', os.path.join(FONTES, 'MPLUSRounded1c-Bold.ttf')))
pdfmetrics.registerFont(TTFont('Display', os.path.join(FONTES, 'DelaGothicOne-Regular.ttf')))

ROXO = colors.HexColor('#6b4fd8')
LILAS = colors.HexColor('#cbb2ff')
ESCURO = colors.HexColor('#0e0b22')
CINZA = colors.HexColor('#5b5872')
CLARO = colors.HexColor('#f3effd')

S = {
    'capa': ParagraphStyle('capa', fontName='Display', fontSize=40, leading=46, alignment=TA_CENTER, textColor=ESCURO),
    'capa2': ParagraphStyle('capa2', fontName='Bold', fontSize=15, leading=20, alignment=TA_CENTER, textColor=ROXO),
    'capa3': ParagraphStyle('capa3', fontName='Body', fontSize=11, leading=16, alignment=TA_CENTER, textColor=CINZA),
    'h1': ParagraphStyle('h1', fontName='Display', fontSize=20, leading=26, textColor=ESCURO, spaceBefore=4, spaceAfter=10),
    'h2': ParagraphStyle('h2', fontName='Bold', fontSize=13, leading=18, textColor=ROXO, spaceBefore=10, spaceAfter=4),
    'p': ParagraphStyle('p', fontName='Body', fontSize=10, leading=15, textColor=ESCURO, spaceAfter=6),
    'li': ParagraphStyle('li', fontName='Body', fontSize=10, leading=14.5, textColor=ESCURO, leftIndent=12, bulletIndent=2, spaceAfter=2),
    'cel': ParagraphStyle('cel', fontName='Body', fontSize=8.6, leading=11.5, textColor=ESCURO),
    'celb': ParagraphStyle('celb', fontName='Bold', fontSize=8.6, leading=11.5, textColor=ESCURO),
    'code': ParagraphStyle('code', fontName='Courier', fontSize=8.8, leading=12, textColor=ESCURO, backColor=CLARO,
                           borderPadding=6, leftIndent=6, rightIndent=6, spaceBefore=4, spaceAfter=8),
    'tela': ParagraphStyle('tela', fontName='Bold', fontSize=11.5, leading=15, textColor=ESCURO, spaceAfter=3),
    'telap': ParagraphStyle('telap', fontName='Body', fontSize=8.8, leading=12.4, textColor=ESCURO),
}


def p(t, s='p'):
    return Paragraph(t, S[s])


def lista(itens):
    return [Paragraph(i, S['li'], bulletText='•') for i in itens]


def tabela(linhas, larguras, cabecalho=True):
    dados = [[Paragraph(str(c), S['celb'] if (cabecalho and r == 0) else S['cel']) for c in linha]
             for r, linha in enumerate(linhas)]
    t = Table(dados, colWidths=larguras, repeatRows=1 if cabecalho else 0)
    estilo = [('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#d9d2f0')),
              ('VALIGN', (0, 0), (-1, -1), 'TOP'),
              ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]
    if cabecalho:
        estilo.append(('BACKGROUND', (0, 0), (-1, 0), CLARO))
    t.setStyle(TableStyle(estilo))
    return t


def rodape(canvas, doc):
    canvas.saveState()
    canvas.setFont('Body', 8)
    canvas.setFillColor(CINZA)
    canvas.drawString(2 * cm, 1.2 * cm, 'Shiori 栞 — app mobile em .NET MAUI')
    canvas.drawRightString(A4[0] - 2 * cm, 1.2 * cm, f'{doc.page}')
    canvas.restoreState()


# ------------------------------------------------------------------ telas (print + explicação)
# (arquivo, título, explicação, componentes)
TELAS = [
    ('01-abertura', 'Abertura', 'Primeira tela. Anima o logo enquanto lê a sessão salva no aparelho (SecureStorage). '
     'Se a pessoa já entrou antes, vai direto para o Início; senão, abre o Login.', 'Label, Image, animações'),
    ('02-login', 'Login', 'Entrada com a mesma conta do site (Supabase Auth). Valida e-mail e senha antes de enviar, '
     'mostra o erro em português e permite ver/ocultar a senha.', 'Entry, Button, Label, Grid'),
    ('03-inicio', 'Início (tela inicial)', 'Saudação, destaque do anime mais em alta, atalhos para todas as áreas '
     '(grade de botões) e o botão de menu que abre o menu lateral.', 'Grid, Image, Button, ScrollView, RefreshView'),
    ('03b-inicio-rolado', 'Início — continuação', '"Continuar assistindo" (com +1 episódio), atalho para as Coleções e '
     'listas horizontais de animes em alta e da temporada.', 'CollectionView horizontal, Image'),
    ('02-menu-lateral', 'Menu lateral (Flyout)', 'Abre pelo botão de menu (três linhas) ou arrastando da borda esquerda. Lista as 5 abas e a '
     'página própria "Coleções (offline)".', 'Shell Flyout, FlyoutItem'),
    ('04-buscar', 'Buscar', 'Busca no AniList em tempo real (a cada letra) com filtro Anime/Mangá. Os resultados '
     'aparecem numa grade de capas.', 'SearchBar, Button, CollectionView em grade'),
    ('05-detalhe', 'Detalhe do anime/mangá', 'Capa, banner e dados. O bloco "Na minha lista" muda status, episódios '
     '(−1/+1), nota e favorito — tudo sincroniza com o site.', 'Image, Button, Label, Grid'),
    ('05b-detalhe-rolado', 'Detalhe — sinopse e personagens', 'Gêneros, sinopse, estúdio e personagens. Tocar num '
     'personagem ou no estúdio abre a tela dele.', 'CollectionView horizontal'),
    ('06-personagem', 'Personagem', 'Foto, dados, descrição e as obras em que aparece, com o dublador japonês.',
     'Image, Label, CollectionView'),
    ('07-dublador', 'Dublador / equipe', 'Dados da pessoa e os personagens que dublou (com a capa da obra).',
     'CollectionView em grade'),
    ('08-estudio', 'Estúdio', 'Obras do estúdio, das mais populares para as menos, com carregamento infinito.',
     'CollectionView em grade, RemainingItemsThreshold'),
    ('09-minha-lista', 'Minha lista', 'A lista da pessoa, separada por Anime/Mangá e por status (Assistindo, Quero ver, '
     'Completo…). O botão +1 marca o próximo episódio.', 'Button, CollectionView, RefreshView'),
    ('10-perfil', 'Perfil', 'Números da lista (por status, títulos e episódios), editar perfil e sair da conta '
     '(com confirmação).', 'Grid, Label, Button, DisplayAlert'),
    ('11-perfil-publico', 'Perfil público', 'Como os outros veem o perfil: títulos, horas assistidas, favoritos e o que '
     'está vendo agora.', 'FlexLayout, CollectionView'),
    ('12-mais', 'Mais', 'Todas as funções do Shiori agrupadas. As marcadas NATIVO abrem telas do app; as demais abrem a '
     'parte web já logada.', 'CollectionView agrupada'),
    ('13-explorar', 'Explorar', 'Filtros por tipo, ordem, gênero, temporada, ano, formato e país.', 'Picker, CollectionView'),
    ('14-swipe', 'Swipe', 'Cartas de animes: arrastar para a direita adiciona em "Quero ver", para a esquerda pula.',
     'PanGestureRecognizer, Image'),
    ('15-calendario', 'Calendário', 'Episódios dos próximos 7 dias no horário do celular; a chave "Só os meus" filtra '
     'pelos títulos da lista.', 'Switch, CollectionView agrupada'),
    ('16-pra-voce', 'Pra você', 'Recomendações a partir do que a pessoa mais curtiu.', 'CollectionView, Button'),
    ('17-roleta', 'Roleta', 'Sorteia um título da lista "Quero ver".', 'Button, Image, animação'),
    ('18-web-jogos', 'Parte web (Jogos)', 'Funções do site (jogos, chat, watch party…) abrem dentro do app já logadas, '
     'pela mesma conta.', 'WebView'),

    # ---- Coleções (CRUD com SQLite)
    ('20-colecoes-vazia', 'Coleções — lista vazia', 'Área que funciona offline e guarda tudo no SQLite do celular. Sem '
     'registros, mostra um aviso com o que fazer.', 'CollectionView.EmptyView, Button'),
    ('21-colecao-form', 'Coleções — cadastro (CREATE)', 'Formulário modal: nome (com contador), descrição, cor '
     '(escolha exclusiva) e favorita (sim/não).', 'Entry, Editor, RadioButton, CheckBox, Modal'),
    ('22-colecao-validacao', 'Coleções — validação', 'Ao salvar com dados inválidos, aparece a lista de problemas e um '
     'Toast. Nada é gravado até estar certo.', 'Toast, Label de erro'),
    ('23-colecoes-lista', 'Coleções — lista (READ)', 'Favoritas primeiro, faixa com a cor, quantidade de itens, '
     'editar (lápis) e excluir (lixeira).', 'CollectionView, Grid, Button'),
    ('23b-colecoes-busca', 'Coleções — filtro em tempo real', 'Cada letra digitada refaz a consulta no banco '
     '(LIKE no nome e na descrição).', 'SearchBar'),
    ('33-colecao-editar', 'Coleções — edição (UPDATE)', 'A mesma tela do cadastro, já preenchida com o registro.',
     'Entry, Editor, RadioButton, CheckBox'),
    ('24-colecao-vazia', 'Coleção — sem itens', 'Dentro da coleção: cabeçalho com a cor, abas Itens/Anotações e busca.',
     'RadioButton, SearchBar'),
    ('25-item-form', 'Item — cadastro', 'Tipo (Anime/Mangá), título, capa buscada no AniList, progresso (só números), '
     'nota de 0 a 10 e "já terminei".', 'RadioButton, Entry numérico, Image, Slider, CheckBox'),
    ('26-colecao-itens', 'Coleção — itens', 'Itens com capa e resumo. O CheckBox "Concluído" salva na hora.',
     'CollectionView, Image, CheckBox'),
    ('27-colecao-filtro', 'Coleção — filtro de itens', 'Filtro em tempo real pelo título.', 'SearchBar'),
    ('28-concluido-toast', 'Coleção — marcar concluído', 'Marcar o CheckBox grava no banco e mostra um Toast.',
     'CheckBox, Toast'),
    ('29-confirmar-exclusao', 'Confirmação de exclusão (DELETE)', 'Antes de apagar qualquer coisa, o app pergunta. '
     'Excluir uma coleção apaga também os itens e anotações dela.', 'DisplayAlert'),
    ('30-anotacao-form', 'Anotação — cadastro', 'Título, episódio (opcional, só números), texto com contador e '
     '"contém spoiler".', 'Entry, Editor, CheckBox, Grid'),
    ('31-colecao-anotacoes', 'Coleção — anotações', 'Mais recentes primeiro. Anotações com spoiler ficam escondidas na '
     'lista.', 'CollectionView'),
    ('32-anotacao-editar', 'Anotação — edição', 'Tocar numa anotação abre o formulário preenchido para editar.',
     'Entry, Editor, CheckBox'),
]


def bloco_tela(arq, titulo, texto, comps, largura):
    img = Image(os.path.join(PRINTS, arq + '.jpg'), width=4.6 * cm, height=4.6 * cm * 2400 / 1080)
    info = [p(titulo, 'tela'), p(texto, 'telap'), Spacer(1, 4), p(f'<font name="Bold" color="#6b4fd8">Componentes:</font> {comps}', 'telap')]
    t = Table([[img, info]], colWidths=[5.0 * cm, largura - 5.0 * cm])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0)]))
    return t


def montar():
    doc = BaseDocTemplate(SAIDA, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=1.8 * cm,
                          title='Shiori — App Mobile (.NET MAUI)', author=', '.join(INTEGRANTES) or 'Grupo Shiori')
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='f')
    doc.addPageTemplates([PageTemplate(id='capa', frames=[frame]), PageTemplate(id='normal', frames=[frame], onPage=rodape)])
    W = doc.width
    e = []

    # ---------------- capa
    e += [Spacer(1, 4.5 * cm), p('SHIORI', 'capa'), Spacer(1, 6),
          p('Lista de animes e mangás — aplicativo mobile', 'capa2'), Spacer(1, 1.2 * cm),
          p(DISCIPLINA, 'capa3'), p('.NET MAUI · C# · MVVM · SQLite', 'capa3'), Spacer(1, 1.2 * cm)]
    if INTEGRANTES:
        e += [p('<font name="Bold">Integrante' + ('s' if len(INTEGRANTES) > 1 else '') + '</font>', 'capa3')] + [p(n, 'capa3') for n in INTEGRANTES] + [p(TURMA, 'capa3')]
    else:
        e += [p('<font name="Bold">Integrantes:</font> ________________________________', 'capa3')]
    e += [Spacer(1, 1.2 * cm), p(f'Site original: <link href="{SITE}" color="#6b4fd8">{SITE}</link>', 'capa3'),
          p(f'Código-fonte: <link href="{GITHUB}" color="#6b4fd8">{GITHUB}</link>', 'capa3'),
          p('(pasta <font name="Courier">mobile/</font>)', 'capa3'), NextPageTemplate('normal'), PageBreak()]

    # ---------------- 1. descrição
    e += [p('1. O sistema', 'h1'),
          p('O <b>Shiori</b> é uma lista de animes e mangás com recursos sociais. O site já existia '
            '(<font name="Courier">shiori.com.br</font>); este trabalho é o <b>aplicativo de celular</b>, feito em '
            '<b>.NET MAUI</b> (C#), que usa a mesma conta e os mesmos dados do site.'),
          p('Inspiração: o site Shiori', 'h2'),
          p(f'O app foi inspirado no <b>meu site Shiori</b> — <link href="{SITE}" color="#6b4fd8">{SITE}</link> —, '
            'um projeto pessoal que já vinha sendo desenvolvido há bastante tempo, antes desta disciplina. O site já '
            'tinha a lista de animes e mangás, perfis, recursos sociais, jogos e calendário, além de todo o '
            'back-end (banco Supabase com contas e sincronização).'),
          p('A ideia do trabalho foi levar essa experiência para o celular como um <b>app nativo de verdade</b>: '
            'as telas principais foram refeitas em .NET MAUI com o mesmo visual do site (cores, fontes e ícones), '
            'a pessoa entra com a mesma conta e a lista fica sincronizada entre o site e o app. Para os requisitos '
            'da disciplina, foi criada uma área nova só do app, as <b>Coleções</b>, com banco SQLite local e CRUD '
            'completo.'),
          p('O que dá para fazer no app:', 'h2')]
    e += lista([
        '<b>Entrar</b> com a conta do site; a sessão fica salva no aparelho.',
        '<b>Buscar</b> animes e mangás (dados do AniList) e ver <b>detalhes</b>, personagens, dubladores e estúdios.',
        '<b>Gerenciar a lista</b>: status, episódio atual (+1), nota e favoritos — sincroniza com o site.',
        '<b>Descobrir</b>: em alta, temporada, Explorar com filtros, Swipe, Calendário de episódios, Pra você e Roleta.',
        '<b>Perfil</b> com estatísticas e perfil público.',
        '<b>Coleções (offline)</b>: listas pessoais e anotações guardadas no <b>SQLite</b> do celular, com CRUD '
        'completo — é a parte que atende aos requisitos de banco de dados do trabalho.',
        'As funções que só existem no site (jogos, chat, watch party…) abrem dentro do app, já logadas.',
    ])

    # ---------------- 2. requisitos
    e += [p('2. Requisitos do trabalho × onde estão no app', 'h1')]
    req = [
        ['Requisito', 'Onde foi usado'],
        ['Label (TextView)', 'Todas as telas (títulos, contadores "24/40", resumos).'],
        ['Textbox (Entry / Editor)', 'Login; formulários de Coleção, Item e Anotação (Editor para textos longos).'],
        ['Button', 'Salvar, Cancelar, Excluir, +1 episódio, Buscar capa, Girar a roleta…'],
        ['CheckBox', 'Coleção "Favorita"; Item "Já terminei"; Anotação "Contém spoiler"; "Concluído" direto na lista.'],
        ['RadioButton / RadioGroup', 'Cor da coleção (5 opções); tipo Anime/Mangá do item; abas Itens/Anotações.'],
        ['ImageView (Image)', 'Capas, banners, fotos de personagens, avatar e a capa no formulário do item.'],
        ['ListView / RecyclerView', 'CollectionView (no Android vira RecyclerView) em todas as listas.'],
        ['Toast / Snackbar', 'Toast nativo do Android: "Coleção criada!", "Item excluído", "Confira os campos"…'],
        ['Grids', 'Grid nos layouts (cartões, formulários, atalhos do Início) e grades de capas (GridItemsLayout).'],
        ['ContentPage Modal Navigation', 'Formulários das Coleções abrem com PushModalAsync (Services/Formularios.cs).'],
        ['Flyout Pages', 'Menu lateral do Shell (botão de menu) com a página "Coleções (offline)".'],
        ['Navigation Pages', 'Rotas do Shell com botão voltar (Detalhe, Personagem, Estúdio, Coleção…).'],
        ['Tabbed Pages', 'TabBar com 5 abas: Início, Buscar, Minha lista, Perfil, Mais.'],
        ['Outros componentes', 'SearchBar, Slider, Switch, Picker, ScrollView, RefreshView, ActivityIndicator, '
                               'Border, FlexLayout, WebView, gestos (Tap e Pan).'],
        ['CRUD completo', 'Create, Read, Update e Delete nas 3 tabelas (seção 4).'],
        ['SQLite + 3 tabelas', 'Arquivo shiori.db3 com colecoes, itens_colecao e anotacoes (texto, número e booleano).'],
        ['DAO', 'ColecaoDao, ItemColecaoDao e AnotacaoDao (Shiori.Core/Local/Daos.cs).'],
        ['Tela inicial com navegação', 'Início com atalhos + abas + menu lateral.'],
        ['Formulários com validação', 'Regras em Shiori.Core/Local/Validacao.cs; erros listados na tela + Toast.'],
        ['Listas com filtro em tempo real', 'Coleções, itens e anotações (consulta LIKE a cada letra); Busca e Minha lista.'],
        ['Tela de edição', 'O mesmo formulário do cadastro, aberto já preenchido.'],
        ['Confirmação de exclusão', 'Caixa "Excluir …? / Cancelar" antes de apagar qualquer registro.'],
        ['Arquitetura MVVM', 'Views (XAML) + ViewModels (CommunityToolkit.Mvvm) + Models/Serviços em Shiori.Core.'],
    ]
    e += [tabela(req, [5.2 * cm, W - 5.2 * cm])]

    # ---------------- 3. arquitetura
    e += [p('3. Arquitetura e organização (MVVM)', 'h1'),
          p('A solução tem três projetos. A regra é: <b>tela não tem regra de negócio</b> e <b>só o DAO fala com o banco</b>.')]
    e += [tabela([
        ['Projeto / pasta', 'O que tem'],
        ['mobile/ShioriApp', 'O app MAUI (Android, iOS e Windows).'],
        ['  Views/', 'Telas em XAML (o "V" do MVVM). Ex.: ColecoesPage, ColecaoPage, ColecaoFormPage.'],
        ['  ViewModels/', 'Estado e comandos de cada tela (o "VM"). Ex.: ColecoesViewModel, ItemFormViewModel.'],
        ['  Services/', 'Navegação, Toast/confirmação (Avisos.cs), abrir modais (Formularios.cs), ícones.'],
        ['  AppShell.xaml', 'Navegação: abas, menu lateral e rotas.'],
        ['  MauiProgram.cs', 'Injeção de dependências: banco, DAOs, serviços, telas e ViewModels.'],
        ['mobile/Shiori.Core', 'Biblioteca sem tela (o "M"): modelos, regras e acesso a dados.'],
        ['  Local/', 'SQLite: Modelos.cs (3 tabelas), BancoLocal.cs, Daos.cs, Validacao.cs.'],
        ['  Auth/, List/, Profile/', 'Conta (Supabase Auth), lista sincronizada e perfil (Supabase PostgREST).'],
        ['  AniList/, Discover/', 'Dados dos animes (API GraphQL do AniList), calendário, recomendações, roleta.'],
        ['mobile/Shiori.Core.Tests', '116 testes automáticos (xUnit), incluindo o CRUD do SQLite.'],
    ], [5.2 * cm, W - 5.2 * cm])]
    e += [p('Fluxo de uma ação (ex.: salvar uma coleção)', 'h2'),
          p('Botão <b>Salvar</b> (View) → <font name="Courier">SalvarCommand</font> (ViewModel) → '
            '<font name="Courier">ColecaoDao.InserirAsync</font> (valida e grava no SQLite) → o modal fecha → a lista '
            'recarrega pelo DAO → Toast "Coleção criada!".'),
          p('Por que .NET MAUI', 'h2'),
          p('Um só código C# gera o app Android e iOS de verdade (controles nativos). O padrão MVVM com '
            '<i>data binding</i> separa a tela da lógica, e a lógica fica num projeto testável sem emulador.')]

    # ---------------- 4. banco
    e += [p('4. Banco de dados local (SQLite)', 'h1'),
          p('Biblioteca <b>sqlite-net-pcl</b>. O arquivo <font name="Courier">shiori.db3</font> fica na pasta do app '
            '(<font name="Courier">FileSystem.AppDataDirectory</font>) e as tabelas são criadas na primeira abertura.')]
    e += [p('Tabela colecoes', 'h2'), tabela([
        ['Campo', 'Tipo', 'Regra'],
        ['Id', 'inteiro (PK, autoincremento)', ''],
        ['Nome', 'texto', 'obrigatório, 2 a 40 letras'],
        ['Descricao', 'texto', 'opcional, até 200 letras'],
        ['Cor', 'texto (#hex)', 'uma das 5 cores (RadioButton)'],
        ['Favorita', 'booleano', 'CheckBox; favoritas aparecem primeiro'],
        ['CriadaEm', 'data/hora', 'preenchida ao inserir'],
    ], [3.4 * cm, 5 * cm, W - 8.4 * cm])]
    e += [p('Tabela itens_colecao', 'h2'), tabela([
        ['Campo', 'Tipo', 'Regra'],
        ['Id', 'inteiro (PK, autoincremento)', ''],
        ['ColecaoId', 'inteiro (indexado)', 'coleção dona do item'],
        ['Titulo', 'texto', 'obrigatório, até 80 letras'],
        ['Tipo', 'texto', '"ANIME" ou "MANGA" (RadioButton)'],
        ['Nota', 'inteiro', '0 a 10 (Slider)'],
        ['Progresso', 'inteiro', '0 a 5000 (só números)'],
        ['Concluido', 'booleano', 'CheckBox'],
        ['MediaId / Capa', 'inteiro / texto', 'opcionais: id e capa do AniList'],
        ['AdicionadoEm', 'data/hora', ''],
    ], [3.4 * cm, 5 * cm, W - 8.4 * cm])]
    e += [p('Tabela anotacoes', 'h2'), tabela([
        ['Campo', 'Tipo', 'Regra'],
        ['Id', 'inteiro (PK, autoincremento)', ''],
        ['ColecaoId', 'inteiro (indexado)', 'coleção dona da anotação'],
        ['Titulo', 'texto', 'obrigatório, até 60 letras'],
        ['Texto', 'texto', '3 a 1000 letras'],
        ['Episodio', 'inteiro (opcional)', '0 a 5000'],
        ['Spoiler', 'booleano', 'CheckBox; esconde o texto na lista'],
        ['CriadaEm / EditadaEm', 'data/hora', ''],
    ], [3.4 * cm, 5 * cm, W - 8.4 * cm])]
    e += [p('Operações (DAO)', 'h2'), tabela([
        ['Operação', 'Métodos', 'Observação'],
        ['Create', 'InserirAsync', 'valida antes; recusa dados inválidos'],
        ['Read', 'ListarAsync(filtro) / ListarDaColecaoAsync / BuscarAsync', 'filtro com LIKE, ordenado'],
        ['Update', 'AtualizarAsync', 'valida antes'],
        ['Delete', 'ExcluirAsync', 'coleção apaga itens e anotações juntos (transação)'],
    ], [2.4 * cm, 7.4 * cm, W - 9.8 * cm])]

    # ---------------- 5. execução
    e += [PageBreak(), p('5. Como executar', 'h1'), p('Pré-requisitos', 'h2')]
    e += lista(['.NET 10 SDK e a carga de trabalho MAUI: <font name="Courier">dotnet workload install maui</font>',
                'Visual Studio 2022/2026 com "Desenvolvimento .NET MAUI" <b>ou</b> só a linha de comando.',
                'Um celular Android (modo desenvolvedor) ou emulador Android (ex.: Pixel, Android 15).'])
    e += [p('Rodando', 'h2'),
          p('git clone https://github.com/johnycristian2-dev/Shiori-Anime-List.git<br/>'
            'cd Shiori-Anime-List && git checkout feat/app-maui<br/>'
            'cd mobile<br/>'
            'dotnet test Shiori.Core.Tests                              # testes<br/>'
            'dotnet build ShioriApp -t:Run -f net10.0-android            # abre no emulador/celular', 'code'),
          p('No Visual Studio: abra <font name="Courier">mobile/Shiori.slnx</font>, escolha o emulador Android e aperte '
            '▶. Para gerar o APK: <font name="Courier">dotnet publish ShioriApp -f net10.0-android -c Release</font>.'),
          p('Para entrar é preciso uma conta do Shiori (crie grátis no site). A área <b>Coleções</b> funciona sem '
            'internet e não depende da conta.'),
          p('Mais documentação no repositório: <font name="Courier">docs/app/</font> (arquitetura, telas, APIs, '
            'decisões e diagrama ER do banco do site).')]

    # ---------------- 6. telas
    e += [PageBreak(), p('6. Telas do sistema', 'h1'),
          p('Prints tirados do app rodando no emulador Android (Pixel 7, Android 15). Para cada tela: o que faz e os '
            'componentes usados.')]
    for i, (arq, tit, txt, comp) in enumerate(TELAS):
        if arq == '20-colecoes-vazia':
            e += [PageBreak(), p('Coleções — CRUD no SQLite', 'h1')]
        e += [KeepTogether([bloco_tela(arq, tit, txt, comp, W), Spacer(1, 10)])]

    doc.build(e)
    print('PDF gerado em', SAIDA)


if __name__ == '__main__':
    montar()
