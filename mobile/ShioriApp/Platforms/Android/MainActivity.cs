using Android.App;
using Android.Content.PM;
using Android.OS;

namespace ShioriApp;

[Activity(Theme = "@style/Maui.SplashTheme", MainLauncher = true, LaunchMode = LaunchMode.SingleTop, ConfigurationChanges = ConfigChanges.ScreenSize | ConfigChanges.Orientation | ConfigChanges.UiMode | ConfigChanges.ScreenLayout | ConfigChanges.SmallestScreenSize | ConfigChanges.Density)]
public class MainActivity : MauiAppCompatActivity
{
    protected override void OnCreate(Bundle? savedInstanceState)
    {
#if DEBUG
        // Só para testes: adb shell am start -n app.shiori.anime/crc…MainActivity --es shiori_start "//home"
        Views.StartPage.DebugStart = Intent?.GetStringExtra("shiori_start");
#endif
        base.OnCreate(savedInstanceState);
    }
}
