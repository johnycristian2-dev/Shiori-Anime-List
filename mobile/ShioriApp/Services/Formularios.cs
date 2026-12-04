using ShioriApp.ViewModels;

namespace ShioriApp;

/// <summary>
/// Abre um formulário como página MODAL (PushModalAsync: cobre a tela toda, sem abas)
/// e espera a pessoa salvar ou cancelar. Devolve true se salvou.
/// Uso: <c>if (await Formularios.AbrirAsync&lt;ColecaoFormPage, ColecaoFormViewModel&gt;(vm => vm.Editar(c))) ...</c>
/// </summary>
public static class Formularios
{
    public static async Task<bool> AbrirAsync<TPage, TVm>(Action<TVm> preparar)
        where TPage : ContentPage
        where TVm : FormularioViewModel
    {
        var servicos = IPlatformApplication.Current!.Services;
        var pagina = servicos.GetRequiredService<TPage>();
        var vm = (TVm)pagina.BindingContext;
        preparar(vm);

        var resultado = new TaskCompletionSource<bool>();
        vm.Fechar = async salvou =>
        {
            if (resultado.Task.IsCompleted) return;
            resultado.TrySetResult(salvou);
            await Shell.Current.Navigation.PopModalAsync();
        };
        // Se a página sair por outro caminho, conta como "cancelou"
        pagina.Disappearing += (_, _) => resultado.TrySetResult(false);

        await Shell.Current.Navigation.PushModalAsync(pagina);
        return await resultado.Task;
    }
}
