using Shiori.Core.Local;

namespace Shiori.Core.Tests;

/// <summary>Testa o CRUD das 3 tabelas num arquivo SQLite temporário (o mesmo código que roda no celular).</summary>
public class BancoLocalTests : IAsyncLifetime
{
    private readonly string _arquivo = Path.Combine(Path.GetTempPath(), $"shiori-teste-{Guid.NewGuid():N}.db3");
    private BancoLocal _banco = null!;
    private ColecaoDao _colecoes = null!;
    private ItemColecaoDao _itens = null!;
    private AnotacaoDao _notas = null!;

    public Task InitializeAsync()
    {
        _banco = new BancoLocal(_arquivo);
        _colecoes = new ColecaoDao(_banco);
        _itens = new ItemColecaoDao(_banco);
        _notas = new AnotacaoDao(_banco);
        return Task.CompletedTask;
    }

    public async Task DisposeAsync()
    {
        await _banco.FecharAsync();
        try { File.Delete(_arquivo); } catch { /* arquivo temporário */ }
    }

    [Fact]
    public async Task Colecao_crud_completo()
    {
        var id = await _colecoes.InserirAsync(new Colecao { Nome = "  Clássicos  ", Descricao = " ", Cor = "#3de2ff", Favorita = true });
        Assert.True(id > 0);

        var lida = await _colecoes.BuscarAsync(id);
        Assert.Equal("Clássicos", lida!.Nome);   // tira espaços
        Assert.Null(lida.Descricao);             // descrição vazia vira null
        Assert.True(lida.Favorita);

        lida.Nome = "Clássicos dos anos 90";
        lida.Favorita = false;
        await _colecoes.AtualizarAsync(lida);
        Assert.Equal("Clássicos dos anos 90", (await _colecoes.BuscarAsync(id))!.Nome);

        await _colecoes.ExcluirAsync(id);
        Assert.Null(await _colecoes.BuscarAsync(id));
    }

    [Fact]
    public async Task Listar_filtra_conta_itens_e_poe_favoritas_primeiro()
    {
        var a = await _colecoes.InserirAsync(new Colecao { Nome = "Zumbis" });
        var b = await _colecoes.InserirAsync(new Colecao { Nome = "Romance", Descricao = "pra ver com calma", Favorita = true });
        await _itens.InserirAsync(new ItemColecao { ColecaoId = a, Titulo = "Highschool of the Dead" });
        await _itens.InserirAsync(new ItemColecao { ColecaoId = a, Titulo = "Zom 100" });

        var todas = await _colecoes.ListarAsync();
        Assert.Equal(["Romance", "Zumbis"], todas.Select(c => c.Nome));
        Assert.Equal(2, todas.Single(c => c.Id == a).QtdItens);

        Assert.Single(await _colecoes.ListarAsync("calma"));   // acha pela descrição
        Assert.Single(await _colecoes.ListarAsync("zum"));     // sem diferenciar maiúsculas
        Assert.Empty(await _colecoes.ListarAsync("nada disso"));
        Assert.Equal(b, (await _colecoes.ListarAsync("rom"))[0].Id);
    }

    [Fact]
    public async Task Excluir_colecao_apaga_itens_e_anotacoes()
    {
        var id = await _colecoes.InserirAsync(new Colecao { Nome = "Temporária" });
        await _itens.InserirAsync(new ItemColecao { ColecaoId = id, Titulo = "Frieren" });
        await _notas.InserirAsync(new Anotacao { ColecaoId = id, Titulo = "Ep 1", Texto = "Muito bom" });
        var outra = await _colecoes.InserirAsync(new Colecao { Nome = "Fica" });
        await _itens.InserirAsync(new ItemColecao { ColecaoId = outra, Titulo = "Dandadan" });

        await _colecoes.ExcluirAsync(id);

        Assert.Empty(await _itens.ListarDaColecaoAsync(id));
        Assert.Empty(await _notas.ListarDaColecaoAsync(id));
        Assert.Single(await _itens.ListarDaColecaoAsync(outra));
    }

    [Fact]
    public async Task Item_crud_e_ordem()
    {
        var col = await _colecoes.InserirAsync(new Colecao { Nome = "Ação" });
        var j = await _itens.InserirAsync(new ItemColecao { ColecaoId = col, Titulo = "Jujutsu Kaisen", Concluido = true, Nota = 9, Progresso = 24 });
        await _itens.InserirAsync(new ItemColecao { ColecaoId = col, Titulo = "Berserk", Tipo = TiposMidia.Manga, Progresso = 40 });

        var lista = await _itens.ListarDaColecaoAsync(col);
        Assert.Equal(["Berserk", "Jujutsu Kaisen"], lista.Select(i => i.Titulo)); // não concluídos primeiro
        Assert.Equal("Mangá · cap. 40", lista[0].Resumo);
        Assert.Equal("Anime · ep. 24 · nota 9 · concluído", lista[1].Resumo);
        Assert.Single(await _itens.ListarDaColecaoAsync(col, "jujut"));

        var item = (await _itens.BuscarAsync(j))!;
        item.Nota = 10;
        await _itens.AtualizarAsync(item);
        Assert.Equal(10, (await _itens.BuscarAsync(j))!.Nota);

        await _itens.ExcluirAsync(j);
        Assert.Null(await _itens.BuscarAsync(j));
    }

    [Fact]
    public async Task Anotacao_crud_e_filtro_no_texto()
    {
        var col = await _colecoes.InserirAsync(new Colecao { Nome = "Diário" });
        var id = await _notas.InserirAsync(new Anotacao { ColecaoId = col, Titulo = "Final", Texto = "O vilão era o irmão", Episodio = 12, Spoiler = true });

        var nota = (await _notas.BuscarAsync(id))!;
        Assert.True(nota.Spoiler);
        Assert.StartsWith("Contém spoiler", nota.TextoVisivel);
        Assert.Single(await _notas.ListarDaColecaoAsync(col, "vilão"));

        nota.Texto = "Texto novo";
        nota.Spoiler = false;
        await _notas.AtualizarAsync(nota);
        Assert.Equal("Texto novo", (await _notas.BuscarAsync(id))!.TextoVisivel);

        await _notas.ExcluirAsync(id);
        Assert.Empty(await _notas.ListarDaColecaoAsync(col));
    }

    [Fact]
    public async Task Dao_recusa_dados_invalidos()
    {
        var e = await Assert.ThrowsAsync<DadosInvalidosException>(() => _colecoes.InserirAsync(new Colecao { Nome = "A" }));
        Assert.Contains("pelo menos 2 letras", e.Message);

        await Assert.ThrowsAsync<DadosInvalidosException>(() => _itens.InserirAsync(new ItemColecao { ColecaoId = 1, Titulo = "X", Nota = 11 }));
        await Assert.ThrowsAsync<DadosInvalidosException>(() => _notas.InserirAsync(new Anotacao { ColecaoId = 1, Titulo = "X", Texto = "ok" }));
        Assert.Empty(await _colecoes.ListarAsync());
    }

    [Theory]
    [InlineData("", true, null)]
    [InlineData(" 12 ", true, 12)]
    [InlineData("doze", false, null)]
    public void TentarNumero_le_campos_de_texto(string texto, bool ok, int? esperado)
    {
        Assert.Equal(ok, Validacao.TentarNumero(texto, out var valor));
        Assert.Equal(esperado, valor);
    }

    [Fact]
    public void Validacao_de_cor_e_tipo()
    {
        Assert.Contains("Escolha uma cor.", Validacao.Colecao(new Colecao { Nome = "Ok", Cor = "#000000" }));
        Assert.Contains("Escolha Anime ou Mangá.", Validacao.Item(new ItemColecao { ColecaoId = 1, Titulo = "T", Tipo = "LIVRO" }));
        Assert.Empty(Validacao.Item(new ItemColecao { ColecaoId = 1, Titulo = "T", Tipo = TiposMidia.Manga, Nota = 10 }));
    }
}
