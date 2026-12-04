using ShioriApp.ViewModels;

namespace ShioriApp.Views;

public partial class HomePage : ContentPage
{
    private readonly HomeViewModel _vm;

    public HomePage(HomeViewModel vm)
    {
        InitializeComponent();
        BindingContext = _vm = vm;
    }

    protected override async void OnAppearing()
    {
        base.OnAppearing();
        await _vm.InitAsync();
    }

    /// <summary>Botão ☰: abre o menu lateral (Flyout) do Shell.</summary>
    private void AoAbrirMenu(object? sender, TappedEventArgs e) => Shell.Current.FlyoutIsPresented = true;
}
