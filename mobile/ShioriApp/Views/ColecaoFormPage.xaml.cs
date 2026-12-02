using ShioriApp.ViewModels;

namespace ShioriApp.Views;

/// <summary>Formulário aberto como modal por <see cref="Formularios"/>.</summary>
public partial class ColecaoFormPage : ContentPage
{
    public ColecaoFormPage(ColecaoFormViewModel vm)
    {
        InitializeComponent();
        BindingContext = vm;
    }
}
