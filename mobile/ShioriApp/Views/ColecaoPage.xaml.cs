using Shiori.Core.Local;
using ShioriApp.ViewModels;

namespace ShioriApp.Views;

public partial class ColecaoPage : ContentPage
{
    private readonly ColecaoViewModel _vm;

    public ColecaoPage(ColecaoViewModel vm)
    {
        InitializeComponent();
        BindingContext = _vm = vm;
    }

    protected override async void OnAppearing()
    {
        base.OnAppearing();
        await _vm.CarregarAsync();
    }

    /// <summary>CheckBox não tem Command: o evento repassa para o ViewModel salvar no banco.</summary>
    private async void AoMarcarConcluido(object? sender, CheckedChangedEventArgs e)
    {
        if (sender is CheckBox { BindingContext: ItemColecao item })
            await _vm.MarcarConcluidoAsync(item, e.Value);
    }
}
