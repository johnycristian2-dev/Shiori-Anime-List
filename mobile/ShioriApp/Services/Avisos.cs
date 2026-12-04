namespace ShioriApp;

/// <summary>
/// Mensagens rápidas e confirmações.
/// - Toast: mensagem curta que some sozinha (o Toast nativo do Android).
/// - Confirmar: caixa "Tem certeza?" antes de excluir.
/// </summary>
public static class Avisos
{
    /// <summary>Mostra um Toast (Android). No Windows, que não tem Toast, só registra no log.</summary>
    public static void Toast(string mensagem, bool longo = false)
    {
        MainThread.BeginInvokeOnMainThread(() =>
        {
#if ANDROID
            var contexto = Platform.CurrentActivity ?? Android.App.Application.Context;
            Android.Widget.Toast.MakeText(contexto, mensagem,
                longo ? Android.Widget.ToastLength.Long : Android.Widget.ToastLength.Short)?.Show();
#else
            System.Diagnostics.Debug.WriteLine($"[Toast] {mensagem}");
#endif
        });
    }

    /// <summary>Pergunta antes de apagar. Devolve true se a pessoa tocou em "Excluir".</summary>
    public static Task<bool> ConfirmarExclusaoAsync(string titulo, string mensagem) =>
        Shell.Current.DisplayAlertAsync(titulo, mensagem, "Excluir", "Cancelar");
}
