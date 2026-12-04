using SQLite;

namespace Shiori.Core.Local;

// Tabelas do banco LOCAL (SQLite no celular) da área "Coleções".
// Funciona offline e é só do aparelho: não vai para a nuvem.
// Os atributos ([Table], [PrimaryKey]...) dizem ao sqlite-net como criar cada tabela.

/// <summary>Tabela 1 — uma coleção pessoal (ex.: "Animes pra ver com a namorada").</summary>
[Table("colecoes")]
public class Colecao
{
    [PrimaryKey, AutoIncrement]
    public int Id { get; set; }

    /// <summary>Texto obrigatório (2 a 40 letras).</summary>
    [NotNull, MaxLength(40)]
    public string Nome { get; set; } = "";

    /// <summary>Texto opcional (até 200 letras).</summary>
    [MaxLength(200)]
    public string? Descricao { get; set; }

    /// <summary>Cor da etiqueta, em hexadecimal (#cbb2ff). Escolhida por RadioButton.</summary>
    [NotNull]
    public string Cor { get; set; } = Cores.Padrao;

    /// <summary>Booleano: aparece primeiro na lista. Marcado por CheckBox.</summary>
    public bool Favorita { get; set; }

    public DateTime CriadaEm { get; set; } = DateTime.Now;

    /// <summary>Não é coluna: quantos itens a coleção tem (preenchido pelo DAO).</summary>
    [Ignore]
    public int QtdItens { get; set; }
}

/// <summary>Tabela 2 — um anime ou mangá dentro de uma coleção.</summary>
[Table("itens_colecao")]
public class ItemColecao
{
    [PrimaryKey, AutoIncrement]
    public int Id { get; set; }

    /// <summary>Chave estrangeira: a coleção dona deste item.</summary>
    [Indexed, NotNull]
    public int ColecaoId { get; set; }

    [NotNull, MaxLength(80)]
    public string Titulo { get; set; } = "";

    /// <summary>"ANIME" ou "MANGA" (escolha exclusiva — RadioButton).</summary>
    [NotNull]
    public string Tipo { get; set; } = TiposMidia.Anime;

    /// <summary>Número: nota de 0 a 10 (0 = sem nota).</summary>
    public int Nota { get; set; }

    /// <summary>Número: episódios/capítulos vistos.</summary>
    public int Progresso { get; set; }

    /// <summary>Booleano: já terminou? (CheckBox)</summary>
    public bool Concluido { get; set; }

    /// <summary>Opcional: id do AniList, para abrir o Detalhe do título.</summary>
    public int? MediaId { get; set; }

    /// <summary>Opcional: endereço da capa (imagem).</summary>
    public string? Capa { get; set; }

    public DateTime AdicionadoEm { get; set; } = DateTime.Now;

    [Ignore]
    public string TipoTexto => Tipo == TiposMidia.Manga ? "Mangá" : "Anime";

    [Ignore]
    public string Resumo =>
        $"{TipoTexto} · {(Tipo == TiposMidia.Manga ? "cap." : "ep.")} {Progresso}" +
        (Nota > 0 ? $" · nota {Nota}" : "") + (Concluido ? " · concluído" : "");
}

/// <summary>Tabela 3 — uma anotação (diário) dentro de uma coleção.</summary>
[Table("anotacoes")]
public class Anotacao
{
    [PrimaryKey, AutoIncrement]
    public int Id { get; set; }

    [Indexed, NotNull]
    public int ColecaoId { get; set; }

    [NotNull, MaxLength(60)]
    public string Titulo { get; set; } = "";

    [NotNull, MaxLength(1000)]
    public string Texto { get; set; } = "";

    /// <summary>Número opcional: episódio a que a anotação se refere.</summary>
    public int? Episodio { get; set; }

    /// <summary>Booleano: esconde o texto até tocar (CheckBox "contém spoiler").</summary>
    public bool Spoiler { get; set; }

    public DateTime CriadaEm { get; set; } = DateTime.Now;
    public DateTime EditadaEm { get; set; } = DateTime.Now;

    [Ignore]
    public string TextoVisivel => Spoiler ? "Contém spoiler — toque para editar e ler." : Texto;

    [Ignore]
    public string Rodape => (Episodio is { } e ? $"Ep. {e} · " : "") + EditadaEm.ToString("dd/MM/yyyy HH:mm");
}

public static class TiposMidia
{
    public const string Anime = "ANIME";
    public const string Manga = "MANGA";
}

/// <summary>Cores de etiqueta disponíveis (as mesmas do visual do app).</summary>
public static class Cores
{
    public const string Padrao = "#cbb2ff";
    public static readonly IReadOnlyList<(string Nome, string Hex)> Todas =
    [
        ("Lilás", "#cbb2ff"),
        ("Ciano", "#3de2ff"),
        ("Amarelo", "#ffe14d"),
        ("Rosa", "#ff7eb6"),
        ("Verde", "#7cf29a"),
    ];
}
