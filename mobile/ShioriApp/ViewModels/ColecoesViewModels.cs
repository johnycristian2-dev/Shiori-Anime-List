using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Shiori.Core.Local;
using ShioriApp.Views;

namespace ShioriApp.ViewModels;

// Área "Coleções": CRUD no banco SQLite do celular (Shiori.Core/Local).
// As telas só chamam os DAOs; nenhuma linha de SQL fica aqui.

/// <summary>Tela "Coleções": lista com busca em tempo real, criar, editar e excluir.</summary>
public partial class ColecoesViewModel(ColecaoDao dao) : BaseViewModel
{
    private int _versao;   // descarta resultados antigos quando a pessoa digita rápido

    public ObservableCollection<Colecao> Colecoes { get; } = [];

    /// <summary>Texto da busca. Cada letra digitada refaz a consulta no banco.</summary>
    [ObservableProperty]
    public partial string? Filtro { get; set; }

    [ObservableProperty]
    public partial bool Vazio { get; set; }

    [ObservableProperty]
    public partial string Resumo { get; set; } = "";

    partial void OnFiltroChanged(string? value) => _ = CarregarAsync();

    protected override Task LoadAsync() => CarregarAsync();

    /// <summary>READ: busca no banco com o filtro atual.</summary>
    public async Task CarregarAsync()
    {
        var minha = ++_versao;
        try
        {
            var lista = await dao.ListarAsync(Filtro);
            if (minha != _versao) return;
            Colecoes.Clear();
            foreach (var c in lista) Colecoes.Add(c);
            Vazio = lista.Count == 0;
            Resumo = string.IsNullOrWhiteSpace(Filtro)
                ? $"{lista.Count} coleç{(lista.Count == 1 ? "ão" : "ões")} · {lista.Sum(c => c.QtdItens)} itens"
                : $"{lista.Count} resultado{(lista.Count == 1 ? "" : "s")} para \"{Filtro.Trim()}\"";
            ErrorMessage = null;
        }
        catch (Exception)
        {
            ErrorMessage = "Não deu para ler o banco do celular.";
        }
    }

    /// <summary>CREATE: abre o formulário modal vazio.</summary>
    [RelayCommand]
    private async Task NovaAsync()
    {
        if (await Formularios.AbrirAsync<ColecaoFormPage, ColecaoFormViewModel>(vm => vm.Nova()))
        {
            Avisos.Toast("Coleção criada!");
            await CarregarAsync();
        }
    }

    [RelayCommand]
    private Task AbrirAsync(Colecao c) =>
        Shell.Current.GoToAsync("colecao", new Dictionary<string, object> { ["id"] = c.Id });

    /// <summary>UPDATE: abre o formulário modal com os dados da coleção.</summary>
    [RelayCommand]
    private async Task EditarAsync(Colecao c)
    {
        if (await Formularios.AbrirAsync<ColecaoFormPage, ColecaoFormViewModel>(vm => vm.Editar(c)))
        {
            Avisos.Toast("Coleção atualizada.");
            await CarregarAsync();
        }
    }

    /// <summary>DELETE: pergunta antes, depois apaga (com os itens e anotações).</summary>
    [RelayCommand]
    private async Task ExcluirAsync(Colecao c)
    {
        var detalhe = c.QtdItens > 0 ? $"Os {c.QtdItens} itens e as anotações dela também serão apagados." : "Isso não pode ser desfeito.";
        if (!await Avisos.ConfirmarExclusaoAsync($"Excluir \"{c.Nome}\"?", detalhe)) return;
        await dao.ExcluirAsync(c.Id);
        Avisos.Toast("Coleção excluída.");
        await CarregarAsync();
    }
}

/// <summary>Tela de uma coleção: abas Itens/Anotações (RadioButton), busca e CRUD de cada uma.</summary>
public partial class ColecaoViewModel(ColecaoDao colecoes, ItemColecaoDao itens, AnotacaoDao notas)
    : BaseViewModel, IQueryAttributable
{
    private int _versao;

    [ObservableProperty]
    public partial Colecao? Colecao { get; set; }

    public ObservableCollection<ItemColecao> Itens { get; } = [];
    public ObservableCollection<Anotacao> Anotacoes { get; } = [];

    /// <summary>true = aba Itens; false = aba Anotações (dois RadioButtons do mesmo grupo).</summary>
    [ObservableProperty]
    [NotifyPropertyChangedFor(nameof(MostrandoNotas), nameof(TextoBotaoNovo), nameof(DicaBusca))]
    public partial bool MostrandoItens { get; set; } = true;

    public bool MostrandoNotas
    {
        get => !MostrandoItens;
        set => MostrandoItens = !value;
    }

    public string TextoBotaoNovo => MostrandoItens ? "Adicionar item" : "Nova anotação";
    public string DicaBusca => MostrandoItens ? "Filtrar itens pelo título…" : "Filtrar anotações…";

    [ObservableProperty]
    public partial string? Filtro { get; set; }

    [ObservableProperty]
    public partial string Contagem { get; set; } = "";

    [ObservableProperty]
    public partial bool Vazio { get; set; }

    partial void OnFiltroChanged(string? value) => _ = CarregarAsync();
    partial void OnMostrandoItensChanged(bool value) => _ = CarregarAsync();

    public void ApplyQueryAttributes(IDictionary<string, object> query)
    {
        if (query.TryGetValue("id", out var id)) _id = Convert.ToInt32(id);
    }

    private int _id;

    protected override Task LoadAsync() => CarregarAsync();

    public async Task CarregarAsync()
    {
        var minha = ++_versao;
        try
        {
            var col = await colecoes.BuscarAsync(_id);
            if (col is null) { ErrorMessage = "Esta coleção não existe mais."; return; }
            var listaItens = await itens.ListarDaColecaoAsync(_id, MostrandoItens ? Filtro : null);
            var listaNotas = await notas.ListarDaColecaoAsync(_id, MostrandoNotas ? Filtro : null);
            if (minha != _versao) return;

            Colecao = col;
            Itens.Clear();
            foreach (var i in listaItens) Itens.Add(i);
            Anotacoes.Clear();
            foreach (var a in listaNotas) Anotacoes.Add(a);

            var concluidos = listaItens.Count(i => i.Concluido);
            Contagem = MostrandoItens
                ? $"{listaItens.Count} itens · {concluidos} concluídos"
                : $"{listaNotas.Count} anotaç{(listaNotas.Count == 1 ? "ão" : "ões")}";
            Vazio = MostrandoItens ? listaItens.Count == 0 : listaNotas.Count == 0;
            ErrorMessage = null;
        }
        catch (Exception)
        {
            ErrorMessage = "Não deu para ler o banco do celular.";
        }
    }

    /// <summary>Botão "Adicionar item" / "Nova anotação", conforme a aba.</summary>
    [RelayCommand]
    private async Task NovoAsync()
    {
        var salvou = MostrandoItens
            ? await Formularios.AbrirAsync<ItemFormPage, ItemFormViewModel>(vm => vm.Novo(_id))
            : await Formularios.AbrirAsync<AnotacaoFormPage, AnotacaoFormViewModel>(vm => vm.Nova(_id));
        if (!salvou) return;
        Avisos.Toast(MostrandoItens ? "Item adicionado!" : "Anotação salva!");
        await CarregarAsync();
    }

    [RelayCommand]
    private async Task EditarColecaoAsync()
    {
        if (Colecao is null) return;
        if (await Formularios.AbrirAsync<ColecaoFormPage, ColecaoFormViewModel>(vm => vm.Editar(Colecao)))
        {
            Avisos.Toast("Coleção atualizada.");
            await CarregarAsync();
        }
    }

    [RelayCommand]
    private async Task EditarItemAsync(ItemColecao item)
    {
        if (await Formularios.AbrirAsync<ItemFormPage, ItemFormViewModel>(vm => vm.Editar(item)))
        {
            Avisos.Toast("Item atualizado.");
            await CarregarAsync();
        }
    }

    [RelayCommand]
    private async Task ExcluirItemAsync(ItemColecao item)
    {
        if (!await Avisos.ConfirmarExclusaoAsync($"Excluir \"{item.Titulo}\"?", "O item sai desta coleção.")) return;
        await itens.ExcluirAsync(item.Id);
        Avisos.Toast("Item excluído.");
        await CarregarAsync();
    }

    /// <summary>CheckBox "concluído" direto na lista: salva na hora.</summary>
    public async Task MarcarConcluidoAsync(ItemColecao item, bool concluido)
    {
        if (item.Concluido == concluido) return;   // só a tela se atualizando, nada mudou
        item.Concluido = concluido;
        await itens.AtualizarAsync(item);
        Avisos.Toast(concluido ? $"{item.Titulo}: concluído!" : $"{item.Titulo}: voltou para a fila.");
        await CarregarAsync();
    }

    [RelayCommand]
    private Task AbrirDetalheAsync(ItemColecao item) =>
        item.MediaId is { } id ? Navigation.OpenDetailAsync(id) : Task.CompletedTask;

    [RelayCommand]
    private async Task EditarNotaAsync(Anotacao nota)
    {
        if (await Formularios.AbrirAsync<AnotacaoFormPage, AnotacaoFormViewModel>(vm => vm.Editar(nota)))
        {
            Avisos.Toast("Anotação atualizada.");
            await CarregarAsync();
        }
    }

    [RelayCommand]
    private async Task ExcluirNotaAsync(Anotacao nota)
    {
        if (!await Avisos.ConfirmarExclusaoAsync($"Excluir \"{nota.Titulo}\"?", "A anotação será apagada.")) return;
        await notas.ExcluirAsync(nota.Id);
        Avisos.Toast("Anotação excluída.");
        await CarregarAsync();
    }
}
