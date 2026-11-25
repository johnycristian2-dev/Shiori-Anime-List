using Shiori.Core.Auth;

namespace ShioriApp.Views;

/// <summary>
/// Abertura: anima o logo enquanto lê a sessão guardada no aparelho e depois vai para
/// o Login (sem sessão) ou para o Início (com sessão).
/// </summary>
public partial class StartPage : ContentPage
{
    /// <summary>Só em DEBUG: rota inicial para testes (variável SHIORI_START ou extra "shiori_start" no Android).</summary>
    public static string? DebugStart { get; set; }

    private readonly AuthService _auth;
    private bool _started;

    public StartPage(AuthService auth)
    {
        InitializeComponent();
        _auth = auth;
    }

    protected override async void OnAppearing()
    {
        base.OnAppearing();
        if (_started) return;
        _started = true;

        var restore = _auth.RestoreAsync();
        var minimum = Task.Delay(1500); // tempo para a animação aparecer, mesmo com sessão instantânea
        await PlayIntroAsync();
        var session = await restore;
        await minimum;
        await Task.WhenAll(Logo.ScaleToAsync(1.15, 160), this.FadeToAsync(0, 220));

        var route = session is null ? "//login" : "//home";
#if DEBUG
        var start = (DebugStart ?? Environment.GetEnvironmentVariable("SHIORI_START"))?.Trim().TrimStart('/');
        if (!string.IsNullOrEmpty(start))
            route = start is "home" or "search" or "mylist" or "profile" or "more" or "login" ? "//" + start : "//home/" + start;
#endif
        try { await Shell.Current.GoToAsync(route); }
        catch (Exception)
        {
            // nunca deixa a abertura derrubar o app: cai no caminho normal
            await Shell.Current.GoToAsync(session is null ? "//login" : "//home");
        }
    }

    private async Task PlayIntroAsync()
    {
        try
        {
            await Task.WhenAll(
                Logo.FadeToAsync(1, 200),
                Logo.ScaleToAsync(1, 650, Easing.SpringOut),
                Logo.RotateToAsync(0, 650, Easing.SpringOut),
                Watermark.FadeToAsync(0.05, 900));
            await Task.WhenAll(Texts.FadeToAsync(1, 350), Texts.TranslateToAsync(0, 0, 350, Easing.CubicOut));
            await Footer.FadeToAsync(1, 250);
        }
        catch (Exception) { /* animação é enfeite: se falhar, segue */ }
    }
}
