using ShioriApp.ViewModels;

namespace ShioriApp.Views;

/// <summary>Formulário aberto como modal por <see cref="Formularios"/>.</summary>
public partial class ItemFormPage : ContentPage
{
    public ItemFormPage(ItemFormViewModel vm)
    {
        InitializeComponent();
        BindingContext = vm;
    }
}
