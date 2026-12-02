using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Shiori.Core.AniList;
using Shiori.Core.Local;

namespace ShioriApp.ViewModels;

/// <summary>
/// Base dos formulários (cadastro e edição usam a MESMA tela; muda só o título).
/// Salvar: valida → se tiver erro, mostra a lista de problemas; se não, grava pelo DAO e fecha.
/// </summary>
public abstract partial class FormularioViewModel : BaseViewModel
{
    /// <summary>Fecha o modal (true = salvou). Preenchido por <see cref="Formularios"/>.</summary>
    public Func<bool, Task>? Fechar { get; set; }

    [ObservableProperty]
    public partial string Titulo { get; set; } = "";

    [ObservableProperty]
    public partial bool EhEdicao { get; set; }

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(TemErros))]
    public partial string? Erros { get; set; }

    public bool TemErros => !string.IsNullOrEmpty(Erros);

    /// <summary>Quando a pessoa mexe em qualquer campo, a lista de erros antiga some.</summary>
    protected override void OnPropertyChanged(System.ComponentModel.PropertyChangedEventArgs e)
    {
        base.OnPropertyChanged(e);
        if (TemErros && e.PropertyName is not (nameof(Erros) or nameof(TemErros) or nameof(IsLoading)
                or nameof(ErrorMessage) or nameof(HasError) or nameof(Titulo) or nameof(EhEdicao)))
            Erros = null;
    }

    /// <summary>Grava no banco. Lança <see cref="DadosInvalidosException"/> se algo estiver errado.</summary>
    protected abstract Task GravarAsync();

    [RelayCommand]
    private async Task SalvarAsync()
    {
        Erros = null;
        try
        {
            await GravarAsync();
            if (Fechar is not null) await Fechar(true);
        }
        catch (DadosInvalidosException e)
        {
            Erros = "• " + string.Join("\n• ", e.Erros);
            Avisos.Toast("Confira os campos destacados.");
        }
        catch (Exception)
        {
            Erros = "Não deu para salvar no celular. Tente de novo.";
        }
    }

    [RelayCommand]
    private Task CancelarAsync() => Fechar?.Invoke(false) ?? Task.CompletedTask;
}

/// <summary>Formulário de coleção: Entry (nome), Editor (descrição), RadioButtons (cor), CheckBox (favorita).</summary>
public partial class ColecaoFormViewModel(ColecaoDao dao) : FormularioViewModel
{
    private Colecao _registro = new();

    public IReadOnlyList<OpcaoCor> CoresDisponiveis { get; } =
        Cores.Todas.Select(c => new OpcaoCor(c.Nome, c.Hex)).ToList();

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(ContadorNome))]
    public partial string Nome { get; set; } = "";

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(ContadorDescricao))]
    public partial string? Descricao { get; set; }

    /// <summary>Valor do RadioButton marcado (RadioButtonGroup.SelectedValue).</summary>
    [ObservableProperty]
    public partial string Cor { get; set; } = Cores.Padrao;

    [ObservableProperty]
    public partial bool Favorita { get; set; }

    public string ContadorNome => $"{Nome?.Length ?? 0}/40";
    public string ContadorDescricao => $"{Descricao?.Length ?? 0}/200";

    public void Nova()
    {
        _registro = new Colecao();
        Titulo = "Nova coleção";
        EhEdicao = false;
    }

    public void Editar(Colecao c)
    {
        _registro = new Colecao { Id = c.Id, CriadaEm = c.CriadaEm };
        Titulo = "Editar coleção";
        EhEdicao = true;
        Nome = c.Nome;
        Descricao = c.Descricao;
        Cor = c.Cor;
        Favorita = c.Favorita;
    }

    protected override async Task GravarAsync()
    {
        _registro.Nome = Nome;
        _registro.Descricao = Descricao;
        _registro.Cor = Cor;
        _registro.Favorita = Favorita;
        if (EhEdicao) await dao.AtualizarAsync(_registro);
        else await dao.InserirAsync(_registro);
    }
}

public sealed record OpcaoCor(string Nome, string Hex);

/// <summary>
/// Formulário de item: Entry (título e progresso), RadioButtons (Anime/Mangá), Slider (nota),
/// CheckBox (concluído) e Image (capa buscada no AniList).
/// </summary>
public partial class ItemFormViewModel(ItemColecaoDao dao, AniListClient anilist) : FormularioViewModel
{
    private ItemColecao _registro = new();

    [ObservableProperty]
    public partial string NomeTitulo { get; set; } = "";

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(RotuloProgresso))]
    public partial string Tipo { get; set; } = TiposMidia.Anime;

    /// <summary>Slider de 0 a 10 (double no controle, arredondado para inteiro).</summary>
    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(NotaTexto))]
    public partial double Nota { get; set; }

    [ObservableProperty]
    public partial string? ProgressoTexto { get; set; }

    [ObservableProperty]
    public partial bool Concluido { get; set; }

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(TemCapa))]
    public partial string? Capa { get; set; }

    [ObservableProperty]
    public partial string? CapaInfo { get; set; }

    private int? _mediaId;

    public bool TemCapa => !string.IsNullOrEmpty(Capa);
    public string NotaTexto => (int)Math.Round(Nota) is var n && n > 0 ? $"{n}/10" : "sem nota";
    public string RotuloProgresso => Tipo == TiposMidia.Manga ? "Capítulos lidos" : "Episódios vistos";

    public void Novo(int colecaoId)
    {
        _registro = new ItemColecao { ColecaoId = colecaoId };
        Titulo = "Adicionar item";
        EhEdicao = false;
    }

    public void Editar(ItemColecao i)
    {
        _registro = new ItemColecao { Id = i.Id, ColecaoId = i.ColecaoId, AdicionadoEm = i.AdicionadoEm };
        Titulo = "Editar item";
        EhEdicao = true;
        NomeTitulo = i.Titulo;
        Tipo = i.Tipo;
        Nota = i.Nota;
        ProgressoTexto = i.Progresso > 0 ? i.Progresso.ToString() : null;
        Concluido = i.Concluido;
        Capa = i.Capa;
        _mediaId = i.MediaId;
        CapaInfo = i.MediaId is null ? null : "Capa do AniList";
    }

    /// <summary>Procura o título no AniList e usa a capa do primeiro resultado (opcional).</summary>
    [RelayCommand]
    private Task BuscarCapaAsync() => RunAsync(async () =>
    {
        if (string.IsNullOrWhiteSpace(NomeTitulo) || NomeTitulo.Trim().Length < 2)
        {
            Avisos.Toast("Digite o título antes de buscar a capa.");
            return;
        }
        var achados = await anilist.SearchAsync(NomeTitulo.Trim(), Tipo);
        if (achados.Count == 0) { Avisos.Toast("Nada encontrado no AniList."); return; }
        var m = achados[0];
        Capa = m.Cover;
        _mediaId = m.Id;
        CapaInfo = $"Encontrado: {m.DisplayTitle}";
        if (!EhEdicao) NomeTitulo = m.DisplayTitle;
    });

    [RelayCommand]
    private void RemoverCapa()
    {
        Capa = null;
        _mediaId = null;
        CapaInfo = null;
    }

    protected override async Task GravarAsync()
    {
        if (!Validacao.TentarNumero(ProgressoTexto, out var progresso))
            throw new DadosInvalidosException(["O progresso precisa ser um número."]);
        _registro.Titulo = NomeTitulo;
        _registro.Tipo = Tipo;
        _registro.Nota = (int)Math.Round(Nota);
        _registro.Progresso = progresso ?? 0;
        _registro.Concluido = Concluido;
        _registro.Capa = Capa;
        _registro.MediaId = _mediaId;
        if (EhEdicao) await dao.AtualizarAsync(_registro);
        else await dao.InserirAsync(_registro);
    }
}

/// <summary>Formulário de anotação: Entry (título e episódio), Editor (texto) e CheckBox (spoiler).</summary>
public partial class AnotacaoFormViewModel(AnotacaoDao dao) : FormularioViewModel
{
    private Anotacao _registro = new();

    [ObservableProperty]
    public partial string NomeTitulo { get; set; } = "";

    [ObservableProperty]
    public partial string? EpisodioTexto { get; set; }

    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(ContadorTexto))]
    public partial string Texto { get; set; } = "";

    [ObservableProperty]
    public partial bool Spoiler { get; set; }

    public string ContadorTexto => $"{Texto?.Length ?? 0}/1000";

    public void Nova(int colecaoId)
    {
        _registro = new Anotacao { ColecaoId = colecaoId };
        Titulo = "Nova anotação";
        EhEdicao = false;
    }

    public void Editar(Anotacao a)
    {
        _registro = new Anotacao { Id = a.Id, ColecaoId = a.ColecaoId, CriadaEm = a.CriadaEm };
        Titulo = "Editar anotação";
        EhEdicao = true;
        NomeTitulo = a.Titulo;
        EpisodioTexto = a.Episodio?.ToString();
        Texto = a.Texto;
        Spoiler = a.Spoiler;
    }

    protected override async Task GravarAsync()
    {
        if (!Validacao.TentarNumero(EpisodioTexto, out var episodio))
            throw new DadosInvalidosException(["O episódio precisa ser um número."]);
        _registro.Titulo = NomeTitulo;
        _registro.Texto = Texto;
        _registro.Episodio = episodio;
        _registro.Spoiler = Spoiler;
        if (EhEdicao) await dao.AtualizarAsync(_registro);
        else await dao.InserirAsync(_registro);
    }
}
