using Microsoft.Extensions.Logging;
using Shiori.Core.AniList;
using Shiori.Core.Auth;
using Shiori.Core.List;
using Shiori.Core.Profile;
using ShioriApp.Services;
using ShioriApp.ViewModels;
using ShioriApp.Views;

namespace ShioriApp;

/// <summary>
/// Monta o app: fontes e injeção de dependências (DI).
/// Serviços = singletons (um só para o app todo); telas e ViewModels = novos a cada abertura.
/// </summary>
public static class MauiProgram
{
    public static MauiApp CreateMauiApp()
    {
        var builder = MauiApp.CreateBuilder();
        builder
            .UseMauiApp<App>()
            .ConfigureFonts(fonts =>
            {
                // Mesmas fontes do site (Google Fonts, licença OFL — ver FONTES-LICENCA-OFL.txt)
                fonts.AddFont("MPLUSRounded1c-Regular.ttf", "Body");
                fonts.AddFont("MPLUSRounded1c-Bold.ttf", "BodyBold");
                fonts.AddFont("DelaGothicOne-Regular.ttf", "Display");
                // Ícones Lucide (os mesmos do site) — licença ISC em ICONES-LICENCA-ISC.txt
                fonts.AddFont("Lucide.ttf", "Icons");
            });

        // Serviços (Shiori.Core)
        var http = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
        builder.Services.AddSingleton(http);
        builder.Services.AddSingleton<ISessionStore, SecureSessionStore>();
        builder.Services.AddSingleton<AuthService>();
        builder.Services.AddSingleton<ListService>();
        builder.Services.AddSingleton<AniListClient>();
        builder.Services.AddSingleton<ProfileService>();

        // Telas + ViewModels
        builder.Services.AddTransient<StartPage>();
        builder.Services.AddTransient<LoginPage>().AddTransient<LoginViewModel>();
        builder.Services.AddTransient<HomePage>().AddTransient<HomeViewModel>();
        builder.Services.AddTransient<SearchPage>().AddTransient<SearchViewModel>();
        builder.Services.AddTransient<DetailPage>().AddTransient<DetailViewModel>();
        builder.Services.AddTransient<MyListPage>().AddTransient<MyListViewModel>();
        builder.Services.AddTransient<ProfilePage>().AddTransient<ProfileViewModel>();
        builder.Services.AddTransient<MorePage>().AddTransient<MoreViewModel>();
        builder.Services.AddTransient<CharacterPage>().AddTransient<CharacterViewModel>();
        builder.Services.AddTransient<StaffPage>().AddTransient<StaffViewModel>();
        builder.Services.AddTransient<StudioPage>().AddTransient<StudioViewModel>();
        builder.Services.AddTransient<CalendarPage>().AddTransient<CalendarViewModel>();
        builder.Services.AddTransient<ExplorePage>().AddTransient<ExploreViewModel>();
        builder.Services.AddTransient<SwipePage>().AddTransient<SwipeViewModel>();
        builder.Services.AddTransient<RoulettePage>().AddTransient<RouletteViewModel>();
        builder.Services.AddTransient<ForYouPage>().AddTransient<ForYouViewModel>();
        builder.Services.AddTransient<PublicProfilePage>().AddTransient<PublicProfileViewModel>();
        builder.Services.AddTransient<WebPage>();

        // Campos de texto sem o sublinhado do Android (os campos do Shiori têm moldura própria)
        Microsoft.Maui.Handlers.EntryHandler.Mapper.AppendToMapping("SemSublinhado", (handler, _) =>
        {
#if ANDROID
            handler.PlatformView.BackgroundTintList =
                Android.Content.Res.ColorStateList.ValueOf(Android.Graphics.Color.Transparent);
#endif
        });
        Microsoft.Maui.Handlers.SearchBarHandler.Mapper.AppendToMapping("SemSublinhado", (handler, _) =>
        {
#if ANDROID
            var plate = handler.PlatformView.FindViewById(handler.PlatformView.Context!.Resources!.GetIdentifier("search_plate", "id", "android"));
            plate?.SetBackgroundColor(Android.Graphics.Color.Transparent);
#endif
        });

#if DEBUG
        builder.Logging.AddDebug();
#endif
        return builder.Build();
    }
}
