namespace Shiori.Core.Local;

/// <summary>
/// Regras de validação dos formulários. Ficam aqui (e não na tela) para poderem ser testadas
/// e para o DAO recusar dados inválidos mesmo que alguém pule a tela.
/// Cada método devolve a lista de problemas; lista vazia = pode salvar.
/// </summary>
public static class Validacao
{
    public static List<string> Colecao(Colecao c)
    {
        var erros = new List<string>();
        var nome = c.Nome?.Trim() ?? "";
        if (nome.Length < 2) erros.Add("O nome precisa ter pelo menos 2 letras.");
        if (nome.Length > 40) erros.Add("O nome pode ter no máximo 40 letras.");
        if ((c.Descricao?.Length ?? 0) > 200) erros.Add("A descrição pode ter no máximo 200 letras.");
        if (!Cores.Todas.Any(x => x.Hex == c.Cor)) erros.Add("Escolha uma cor.");
        return erros;
    }

    public static List<string> Item(ItemColecao i)
    {
        var erros = new List<string>();
        var titulo = i.Titulo?.Trim() ?? "";
        if (titulo.Length < 1) erros.Add("Digite o título.");
        if (titulo.Length > 80) erros.Add("O título pode ter no máximo 80 letras.");
        if (i.Tipo is not (TiposMidia.Anime or TiposMidia.Manga)) erros.Add("Escolha Anime ou Mangá.");
        if (i.Nota is < 0 or > 10) erros.Add("A nota vai de 0 a 10.");
        if (i.Progresso is < 0 or > 5000) erros.Add("O progresso vai de 0 a 5000.");
        if (i.ColecaoId <= 0) erros.Add("O item precisa estar numa coleção.");
        return erros;
    }

    public static List<string> Anotacao(Anotacao a)
    {
        var erros = new List<string>();
        var titulo = a.Titulo?.Trim() ?? "";
        var texto = a.Texto?.Trim() ?? "";
        if (titulo.Length < 1) erros.Add("Digite um título.");
        if (titulo.Length > 60) erros.Add("O título pode ter no máximo 60 letras.");
        if (texto.Length < 3) erros.Add("A anotação precisa ter pelo menos 3 letras.");
        if (texto.Length > 1000) erros.Add("A anotação pode ter no máximo 1000 letras.");
        if (a.Episodio is < 0 or > 5000) erros.Add("O episódio vai de 0 a 5000.");
        if (a.ColecaoId <= 0) erros.Add("A anotação precisa estar numa coleção.");
        return erros;
    }

    /// <summary>Lê um número digitado num campo de texto. Vazio = null; inválido = erro.</summary>
    public static bool TentarNumero(string? texto, out int? valor)
    {
        valor = null;
        if (string.IsNullOrWhiteSpace(texto)) return true;
        if (int.TryParse(texto.Trim(), out var n)) { valor = n; return true; }
        return false;
    }
}

/// <summary>Erro de validação lançado pelo DAO (a tela mostra a mensagem).</summary>
public sealed class DadosInvalidosException(IReadOnlyList<string> erros)
    : Exception(string.Join("\n", erros))
{
    public IReadOnlyList<string> Erros { get; } = erros;
}
