using ShioriApp.ViewModels;

namespace ShioriApp.Views;

/// <summary>Formulário aberto como modal por <see cref="Formularios"/>.</summary>
public partial class AnotacaoFormPage : ContentPage
{
    public AnotacaoFormPage(AnotacaoFormViewModel vm)
    {
        InitializeComponent();
        BindingContext = vm;
    }
}
