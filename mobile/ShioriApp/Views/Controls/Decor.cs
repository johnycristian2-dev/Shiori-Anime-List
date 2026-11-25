using Microsoft.Maui.Controls.Shapes;

namespace ShioriApp.Views.Controls;

/// <summary>
/// Título de seção com o japonês "fantasma" atrás (como no site):
/// <c>&lt;controls:SectionHeader Title="Em alta" Jp="トレンド" /&gt;</c>
/// </summary>
public sealed class SectionHeader : ContentView
{
    public static readonly BindableProperty TitleProperty =
        BindableProperty.Create(nameof(Title), typeof(string), typeof(SectionHeader), "", propertyChanged: (b, _, n) => ((SectionHeader)b)._title.Text = (string)n);

    public static readonly BindableProperty JpProperty =
        BindableProperty.Create(nameof(Jp), typeof(string), typeof(SectionHeader), "", propertyChanged: (b, _, n) => ((SectionHeader)b)._jp.Text = (string)n);

    public static readonly BindableProperty SubtitleProperty =
        BindableProperty.Create(nameof(Subtitle), typeof(string), typeof(SectionHeader), null, propertyChanged: (b, _, n) =>
        {
            var h = (SectionHeader)b;
            h._subtitle.Text = (string?)n;
            h._subtitle.IsVisible = !string.IsNullOrEmpty((string?)n);
        });

    private readonly Label _title = new() { Style = (Style)Application.Current!.Resources["SectionTitle"] };
    private readonly Label _jp = new() { Style = (Style)Application.Current!.Resources["JpGhost"], TranslationY = -14, TranslationX = -4 };
    private readonly Label _subtitle = new() { Style = (Style)Application.Current!.Resources["Muted"], FontSize = 12, IsVisible = false };

    public SectionHeader()
    {
        Padding = new Thickness(16, 18, 16, 6);
        Content = new Grid
        {
            Children =
            {
                _jp,
                new VerticalStackLayout { Spacing = 0, Children = { _title, _subtitle } },
            },
        };
    }

    public string Title { get => (string)GetValue(TitleProperty); set => SetValue(TitleProperty, value); }
    public string Jp { get => (string)GetValue(JpProperty); set => SetValue(JpProperty, value); }
    public string? Subtitle { get => (string?)GetValue(SubtitleProperty); set => SetValue(SubtitleProperty, value); }
}

/// <summary>
/// Fundo com "manchas de luz" desfocadas que flutuam devagar (o banner-fx do site).
/// Coloque como primeiro filho de um Grid; não recebe toques.
/// </summary>
public sealed class GlowBackdrop : Grid
{
    private readonly Ellipse[] _blobs;
    private bool _running;

    public GlowBackdrop()
    {
        InputTransparent = true;
        IsClippedToBounds = true;
        _blobs =
        [
            Blob("#cbb2ff", 340, LayoutOptions.Start, LayoutOptions.Start, -120, -80),
            Blob("#3de2ff", 300, LayoutOptions.End, LayoutOptions.End, 110, 90),
            Blob("#ff7ad9", 220, LayoutOptions.End, LayoutOptions.Start, 80, 120),
        ];
        foreach (var b in _blobs) Children.Add(b);
        Loaded += (_, _) => { _running = true; _ = AnimateAsync(); };
        Unloaded += (_, _) => _running = false;
    }

    private static Ellipse Blob(string hex, double size, LayoutOptions h, LayoutOptions v, double x, double y) => new()
    {
        WidthRequest = size,
        HeightRequest = size,
        HorizontalOptions = h,
        VerticalOptions = v,
        TranslationX = x,
        TranslationY = y,
        Opacity = 0.85,
        Fill = new RadialGradientBrush(
            [new GradientStop(Color.FromArgb(hex).WithAlpha(0.55f), 0), new GradientStop(Color.FromArgb(hex).WithAlpha(0f), 1)],
            new Point(0.5, 0.5), 0.5),
    };

    private async Task AnimateAsync()
    {
        var random = new Random();
        while (_running)
        {
            var moves = _blobs.Select(b => b.TranslateToAsync(
                b.TranslationX + random.Next(-40, 41), b.TranslationY + random.Next(-40, 41), 4000, Easing.SinInOut));
            await Task.WhenAll(moves);
        }
    }
}

/// <summary>
/// "Quadro de mangá": cartão com borda preta e sombra dura deslocada, feita com uma segunda
/// moldura atrás (e não com Shadow, que no Android não acompanha quando o cartão muda de tamanho).
/// <c>&lt;controls:MangaFrame Accent="{StaticResource Cyan}" Inner="16"&gt;...&lt;/controls:MangaFrame&gt;</c>
/// </summary>
public sealed class MangaFrame : ContentView
{
    public static readonly BindableProperty AccentProperty =
        BindableProperty.Create(nameof(Accent), typeof(Color), typeof(MangaFrame), Color.FromArgb("#cbb2ff"));

    public static readonly BindableProperty InnerProperty =
        BindableProperty.Create(nameof(Inner), typeof(Thickness), typeof(MangaFrame), new Thickness(0));

    public static readonly BindableProperty RadiusProperty =
        BindableProperty.Create(nameof(Radius), typeof(double), typeof(MangaFrame), 18.0);

    public static readonly BindableProperty FillProperty =
        BindableProperty.Create(nameof(Fill), typeof(Color), typeof(MangaFrame), Color.FromArgb("#1a1538"));

    public static readonly BindableProperty DepthProperty =
        BindableProperty.Create(nameof(Depth), typeof(double), typeof(MangaFrame), 6.0);

    /// <summary>Cor da sombra deslocada (rosa por padrão).</summary>
    public Color Accent { get => (Color)GetValue(AccentProperty); set => SetValue(AccentProperty, value); }

    /// <summary>Espaço interno do cartão.</summary>
    public Thickness Inner { get => (Thickness)GetValue(InnerProperty); set => SetValue(InnerProperty, value); }

    public double Radius { get => (double)GetValue(RadiusProperty); set => SetValue(RadiusProperty, value); }

    /// <summary>Cor de fundo do cartão.</summary>
    public Color Fill { get => (Color)GetValue(FillProperty); set => SetValue(FillProperty, value); }

    /// <summary>Quanto a sombra fica deslocada (px).</summary>
    public double Depth { get => (double)GetValue(DepthProperty); set => SetValue(DepthProperty, value); }

    public MangaFrame()
    {
        ControlTemplate = new ControlTemplate(() =>
        {
            var shape = new RoundRectangle();
            shape.SetBinding(RoundRectangle.CornerRadiusProperty, Templated(nameof(Radius)));
            var backShape = new RoundRectangle();
            backShape.SetBinding(RoundRectangle.CornerRadiusProperty, Templated(nameof(Radius)));

            var back = new Border { Stroke = Colors.Black, StrokeThickness = 2.5, StrokeShape = backShape };
            back.SetBinding(BackgroundColorProperty, Templated(nameof(Accent)));
            back.SetBinding(MarginProperty, new Binding(nameof(Depth), source: RelativeBindingSource.TemplatedParent,
                converter: new FuncConverter(d => new Thickness((double)d!, (double)d!, 0, 0))));

            var front = new Border { Stroke = Colors.Black, StrokeThickness = 2.5, StrokeShape = shape, Content = new ContentPresenter() };
            front.SetBinding(BackgroundColorProperty, Templated(nameof(Fill)));
            front.SetBinding(Border.PaddingProperty, Templated(nameof(Inner)));
            front.SetBinding(MarginProperty, new Binding(nameof(Depth), source: RelativeBindingSource.TemplatedParent,
                converter: new FuncConverter(d => new Thickness(0, 0, (double)d!, (double)d!))));

            return new Grid { Children = { back, front } };
        });
    }

    private static Binding Templated(string path) => new(path, source: RelativeBindingSource.TemplatedParent);

    private sealed class FuncConverter(Func<object?, object?> convert) : IValueConverter
    {
        public object? Convert(object? value, Type targetType, object? parameter, System.Globalization.CultureInfo culture) => convert(value);
        public object? ConvertBack(object? value, Type targetType, object? parameter, System.Globalization.CultureInfo culture) => throw new NotSupportedException();
    }
}

/// <summary>Selo do logo: quadrado rosa com borda preta, sombra dura e o 栞. <c>Size</c> ajusta tudo junto.</summary>
public sealed class LogoTile : Border
{
    public static readonly BindableProperty SizeProperty =
        BindableProperty.Create(nameof(Size), typeof(double), typeof(LogoTile), 96.0, propertyChanged: (b, _, _) => ((LogoTile)b).Apply());

    private readonly Label _glyph = new()
    {
        Text = "栞",
        FontFamily = "BodyBold",
        TextColor = Color.FromArgb("#1a1240"),
        HorizontalOptions = LayoutOptions.Center,
        VerticalOptions = LayoutOptions.Center,
    };

    public double Size { get => (double)GetValue(SizeProperty); set => SetValue(SizeProperty, value); }

    public LogoTile()
    {
        BackgroundColor = Color.FromArgb("#cbb2ff");
        Stroke = Colors.Black;
        HorizontalOptions = LayoutOptions.Center;
        Content = _glyph;
        Apply();
    }

    private void Apply()
    {
        var size = Size;
        WidthRequest = HeightRequest = size;
        StrokeThickness = Math.Max(2, size * 0.03);
        StrokeShape = new RoundRectangle { CornerRadius = size * 0.26 };
        Shadow = new Shadow { Brush = Colors.Black, Offset = new Point(size * 0.06, size * 0.06), Radius = 0, Opacity = 1 };
        _glyph.FontSize = size * 0.56;
    }
}
