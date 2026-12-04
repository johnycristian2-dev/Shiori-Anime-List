using ShioriApp.ViewModels;

namespace ShioriApp.Views;

public partial class ColecoesPage : ContentPage
{
    private readonly ColecoesViewModel _vm;

    public ColecoesPage(ColecoesViewModel vm)
    {
        InitializeComponent();
        BindingContext = _vm = vm;
    }

    /// <summary>Recarrega ao voltar de dentro de uma coleção (a quantidade de itens pode ter mudado).</summary>
    protected override async void OnAppearing()
    {
        base.OnAppearing();
        await _vm.CarregarAsync();
    }
}
