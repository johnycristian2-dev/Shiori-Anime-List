namespace Shiori.Core.Local;

// DAOs (Data Access Object): a ÚNICA parte do app que escreve SQL / fala com o SQLite.
// As telas (ViewModels) só chamam estes métodos: Listar, Buscar, Inserir, Atualizar, Excluir.

/// <summary>CRUD da tabela "colecoes".</summary>
public sealed class ColecaoDao(BancoLocal banco)
{
    /// <summary>
    /// READ — lista as coleções, favoritas primeiro, já com a quantidade de itens.
    /// <paramref name="filtro"/> procura no nome e na descrição (busca em tempo real).
    /// </summary>
    public async Task<List<Colecao>> ListarAsync(string? filtro = null)
    {
        var db = await banco.ConexaoAsync();
        var like = $"%{filtro?.Trim() ?? ""}%";
        var lista = await db.QueryAsync<Colecao>(
            """
            SELECT * FROM colecoes
            WHERE Nome LIKE ? OR IFNULL(Descricao, '') LIKE ?
            ORDER BY Favorita DESC, Nome COLLATE NOCASE
            """, like, like);

        // Quantidade de itens de cada coleção (QtdItens não é coluna, então vem numa 2ª consulta)
        var contagem = await db.QueryAsync<Contagem>(
            "SELECT ColecaoId, COUNT(*) AS Qtd FROM itens_colecao GROUP BY ColecaoId");
        var porColecao = contagem.ToDictionary(x => x.ColecaoId, x => x.Qtd);
        foreach (var c in lista) c.QtdItens = porColecao.GetValueOrDefault(c.Id);
        return lista;
    }

    private sealed class Contagem
    {
        public int ColecaoId { get; set; }
        public int Qtd { get; set; }
    }

    /// <summary>READ — uma coleção pelo id (null se não existir).</summary>
    public async Task<Colecao?> BuscarAsync(int id)
    {
        var db = await banco.ConexaoAsync();
        return await db.FindAsync<Colecao>(id);
    }

    /// <summary>CREATE — valida e insere. Devolve o id novo.</summary>
    public async Task<int> InserirAsync(Colecao c)
    {
        Normalizar(c);
        Conferir(Validacao.Colecao(c));
        var db = await banco.ConexaoAsync();
        c.CriadaEm = DateTime.Now;
        await db.InsertAsync(c);
        return c.Id;
    }

    /// <summary>UPDATE — valida e salva as mudanças.</summary>
    public async Task AtualizarAsync(Colecao c)
    {
        Normalizar(c);
        Conferir(Validacao.Colecao(c));
        var db = await banco.ConexaoAsync();
        await db.UpdateAsync(c);
    }

    /// <summary>DELETE — apaga a coleção E os itens e anotações dela (tudo ou nada).</summary>
    public async Task ExcluirAsync(int id)
    {
        var db = await banco.ConexaoAsync();
        await db.RunInTransactionAsync(t =>
        {
            t.Execute("DELETE FROM itens_colecao WHERE ColecaoId = ?", id);
            t.Execute("DELETE FROM anotacoes WHERE ColecaoId = ?", id);
            t.Execute("DELETE FROM colecoes WHERE Id = ?", id);
        });
    }

    private static void Normalizar(Colecao c)
    {
        c.Nome = c.Nome?.Trim() ?? "";
        c.Descricao = string.IsNullOrWhiteSpace(c.Descricao) ? null : c.Descricao.Trim();
    }

    internal static void Conferir(List<string> erros)
    {
        if (erros.Count > 0) throw new DadosInvalidosException(erros);
    }
}

/// <summary>CRUD da tabela "itens_colecao".</summary>
public sealed class ItemColecaoDao(BancoLocal banco)
{
    /// <summary>READ — itens de uma coleção; o filtro procura no título. Não concluídos primeiro.</summary>
    public async Task<List<ItemColecao>> ListarDaColecaoAsync(int colecaoId, string? filtro = null)
    {
        var db = await banco.ConexaoAsync();
        var like = $"%{filtro?.Trim() ?? ""}%";
        return await db.QueryAsync<ItemColecao>(
            """
            SELECT * FROM itens_colecao
            WHERE ColecaoId = ? AND Titulo LIKE ?
            ORDER BY Concluido, Titulo COLLATE NOCASE
            """, colecaoId, like);
    }

    public async Task<ItemColecao?> BuscarAsync(int id)
    {
        var db = await banco.ConexaoAsync();
        return await db.FindAsync<ItemColecao>(id);
    }

    public async Task<int> InserirAsync(ItemColecao i)
    {
        i.Titulo = i.Titulo?.Trim() ?? "";
        ColecaoDao.Conferir(Validacao.Item(i));
        var db = await banco.ConexaoAsync();
        i.AdicionadoEm = DateTime.Now;
        await db.InsertAsync(i);
        return i.Id;
    }

    public async Task AtualizarAsync(ItemColecao i)
    {
        i.Titulo = i.Titulo?.Trim() ?? "";
        ColecaoDao.Conferir(Validacao.Item(i));
        var db = await banco.ConexaoAsync();
        await db.UpdateAsync(i);
    }

    public async Task ExcluirAsync(int id)
    {
        var db = await banco.ConexaoAsync();
        await db.DeleteAsync<ItemColecao>(id);
    }
}

/// <summary>CRUD da tabela "anotacoes".</summary>
public sealed class AnotacaoDao(BancoLocal banco)
{
    /// <summary>READ — anotações de uma coleção (mais recentes primeiro); filtro no título e no texto.</summary>
    public async Task<List<Anotacao>> ListarDaColecaoAsync(int colecaoId, string? filtro = null)
    {
        var db = await banco.ConexaoAsync();
        var like = $"%{filtro?.Trim() ?? ""}%";
        return await db.QueryAsync<Anotacao>(
            """
            SELECT * FROM anotacoes
            WHERE ColecaoId = ? AND (Titulo LIKE ? OR Texto LIKE ?)
            ORDER BY EditadaEm DESC
            """, colecaoId, like, like);
    }

    public async Task<Anotacao?> BuscarAsync(int id)
    {
        var db = await banco.ConexaoAsync();
        return await db.FindAsync<Anotacao>(id);
    }

    public async Task<int> InserirAsync(Anotacao a)
    {
        Normalizar(a);
        ColecaoDao.Conferir(Validacao.Anotacao(a));
        var db = await banco.ConexaoAsync();
        a.CriadaEm = a.EditadaEm = DateTime.Now;
        await db.InsertAsync(a);
        return a.Id;
    }

    public async Task AtualizarAsync(Anotacao a)
    {
        Normalizar(a);
        ColecaoDao.Conferir(Validacao.Anotacao(a));
        var db = await banco.ConexaoAsync();
        a.EditadaEm = DateTime.Now;
        await db.UpdateAsync(a);
    }

    public async Task ExcluirAsync(int id)
    {
        var db = await banco.ConexaoAsync();
        await db.DeleteAsync<Anotacao>(id);
    }

    private static void Normalizar(Anotacao a)
    {
        a.Titulo = a.Titulo?.Trim() ?? "";
        a.Texto = a.Texto?.Trim() ?? "";
    }
}
