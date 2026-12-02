namespace ShioriApp;

/// <summary>
/// Ícones Lucide (os mesmos do site, pacote lucide-react), usados como fonte: FontFamily="Icons".
/// Uso no XAML: <c>Text="{x:Static app:Icons.Calendar}" Style="{StaticResource Icon}"</c>.
/// Licença ISC em ICONES-LICENCA-ISC.txt. Gerado a partir de lucide-static 1.80.0 (font/codepoints.json).
/// </summary>
public static class Icons
{
    public const string Compass = "\ue09b"; // compass
    public const string Layers = "\ue529"; // layers
    public const string Calendar = "\ue2b9"; // calendar-days
    public const string Sparkles = "\ue412"; // sparkles
    public const string Dices = "\ue2c5"; // dices
    public const string Popcorn = "\ue4be"; // popcorn
    public const string Scale = "\ue212"; // scale
    public const string Film = "\ue0d0"; // film
    public const string Users = "\ue1a4"; // users
    public const string Chat = "\ue116"; // message-circle
    public const string Party = "\ue343"; // party-popper
    public const string Gamepad = "\ue0df"; // gamepad-2
    public const string Trophy = "\ue373"; // trophy
    public const string UserPen = "\ue5fc"; // user-pen
    public const string Palette = "\ue1dd"; // palette
    public const string Refresh = "\ue145"; // refresh-cw
    public const string Heart = "\ue0f2"; // heart
    public const string Shield = "\ue158"; // shield
    public const string Map = "\ue110"; // map
    public const string Feedback = "\ue575"; // message-square-text
    public const string FileText = "\ue0cc"; // file-text
    public const string Lock = "\ue10b"; // lock
    public const string Mail = "\ue10f"; // mail
    public const string Eye = "\ue0ba"; // eye
    public const string EyeOff = "\ue0bb"; // eye-off
    public const string ArrowRight = "\ue049"; // arrow-right
    public const string Star = "\ue176"; // star
    public const string Clock = "\ue087"; // clock
    public const string Clapperboard = "\ue29b"; // clapperboard
    public const string X = "\ue1b2"; // x
    public const string Check = "\ue06c"; // check
    public const string CircleCheck = "\ue226"; // circle-check
    public const string ChevronRight = "\ue06f"; // chevron-right
    public const string Plus = "\ue13d"; // plus
    public const string Minus = "\ue11c"; // minus
    public const string TrendingUp = "\ue191"; // trending-up
    public const string Flame = "\ue0d2"; // flame
    public const string LogOut = "\ue10e"; // log-out
    public const string Pencil = "\ue1f9"; // pencil
    public const string ExternalLink = "\ue0b9"; // external-link
    public const string Trash = "\ue18e"; // trash-2
    public const string Play = "\ue13c"; // play
    public const string Tv = "\ue195"; // tv
    public const string BookOpen = "\ue05f"; // book-open
    public const string Sparkle = "\ue47e"; // sparkle
    public const string Menu = "\ue115"; // menu
    public const string Library = "\ue54e"; // library-big
    public const string NotebookPen = "\ue596"; // notebook-pen
    public const string FolderOpen = "\ue247"; // folder-open
    public const string Close = "\ue1b2"; // x
    public const string Save = "\ue14d"; // save
    public const string Search = "\ue151"; // search

    /// <summary>Ícone pelo nome do Lucide (usado pelas seções da aba Mais, que vêm do Shiori.Core).</summary>
    public static readonly IReadOnlyDictionary<string, string> ByName = new Dictionary<string, string>
    {
        ["compass"] = Compass,
        ["library-big"] = Library,
        ["layers"] = Layers,
        ["calendar-days"] = Calendar,
        ["sparkles"] = Sparkles,
        ["dices"] = Dices,
        ["popcorn"] = Popcorn,
        ["scale"] = Scale,
        ["film"] = Film,
        ["users"] = Users,
        ["message-circle"] = Chat,
        ["party-popper"] = Party,
        ["gamepad-2"] = Gamepad,
        ["trophy"] = Trophy,
        ["user-pen"] = UserPen,
        ["palette"] = Palette,
        ["refresh-cw"] = Refresh,
        ["heart"] = Heart,
        ["shield"] = Shield,
        ["map"] = Map,
        ["message-square-text"] = Feedback,
        ["file-text"] = FileText,
        ["lock"] = Lock,
        ["mail"] = Mail,
        ["eye"] = Eye,
        ["eye-off"] = EyeOff,
        ["arrow-right"] = ArrowRight,
        ["star"] = Star,
        ["clock"] = Clock,
        ["clapperboard"] = Clapperboard,
        ["x"] = X,
        ["check"] = Check,
        ["circle-check"] = CircleCheck,
        ["chevron-right"] = ChevronRight,
        ["plus"] = Plus,
        ["minus"] = Minus,
        ["trending-up"] = TrendingUp,
        ["flame"] = Flame,
        ["log-out"] = LogOut,
        ["pencil"] = Pencil,
        ["external-link"] = ExternalLink,
        ["trash-2"] = Trash,
        ["play"] = Play,
        ["tv"] = Tv,
        ["book-open"] = BookOpen,
        ["sparkle"] = Sparkle,
    };
}
