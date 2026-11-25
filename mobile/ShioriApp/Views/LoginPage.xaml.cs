using ShioriApp.ViewModels;

namespace ShioriApp.Views;

public partial class LoginPage : ContentPage
{
    private readonly LoginViewModel _vm;
    private bool _animated;

    public LoginPage(LoginViewModel vm)
    {
        InitializeComponent();
        BindingContext = _vm = vm;
    }

    protected override async void OnAppearing()
    {
        base.OnAppearing();
        _vm.ShowSignOutReason();
        if (_animated) return;
        _animated = true;

        // Entrada: marca desce, cartão sobe (só na primeira vez)
        Brand.Opacity = FormCard.Opacity = SignUp.Opacity = 0;
        Brand.TranslationY = -20;
        FormCard.Scale = 0.94;
        try
        {
            await Task.WhenAll(Brand.FadeToAsync(1, 350), Brand.TranslateToAsync(0, 0, 350, Easing.CubicOut));
            await Task.WhenAll(FormCard.FadeToAsync(1, 300), FormCard.ScaleToAsync(1, 380, Easing.SpringOut));
            await SignUp.FadeToAsync(1, 250);
        }
        catch (Exception) { /* animação é enfeite */ }
        finally
        {
            // garante a posição final mesmo se a animação for interrompida
            Brand.Opacity = FormCard.Opacity = SignUp.Opacity = 1;
            Brand.TranslationY = 0;
            FormCard.Scale = 1;
        }
    }
}
