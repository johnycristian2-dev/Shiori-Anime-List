using Shiori.Core.Auth;

namespace ShioriApp;

/// <summary>
/// Início do app: o tema e o "volta para o Login" quando a sessão acaba no meio do uso
/// (token recusado ou "Sair"). A decisão Login × Início fica na abertura (StartPage).
/// </summary>
public partial class App : Application
{
    private readonly AuthService _auth;

    public App(AuthService auth)
    {
        InitializeComponent();
        _auth = auth;
        UserAppTheme = AppTheme.Dark; // o Shiori é sempre escuro, como o site
        _auth.SignedOut += () => MainThread.BeginInvokeOnMainThread(async () =>
        {
            if (Shell.Current is not null) await Shell.Current.GoToAsync("//login");
        });
    }

    /// <summary>A primeira tela do Shell é a abertura animada (StartPage), que decide Login ou Início.</summary>
    protected override Window CreateWindow(IActivationState? activationState) =>
        new(new AppShell()) { Title = "Shiori" };
}
