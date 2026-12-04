namespace Shiori.Core.Web;

/// <summary>Uma seção do site que o app abre na parte web (aba "Mais").</summary>
/// <param name="Icon">Nome do ícone Lucide (o app desenha com a fonte de ícones).</param>
/// <param name="NativeRoute">Rota da tela nativa do app, quando existe (senão abre o site na parte web).</param>
public sealed record SiteSection(string Group, string Title, string Description, string Route, string Icon, string? NativeRoute = null)
{
    public bool IsNative => NativeRoute is not null;
}

/// <summary>
/// Seções do site listadas na aba "Mais". As que têm <see cref="SiteSection.NativeRoute"/> abrem a tela
/// nativa do app; as demais abrem o site na parte web, já logado.
/// </summary>
public static class SiteSections
{
    public static readonly IReadOnlyList<SiteSection> All =
    [
        new("Minhas coisas", "Coleções", "Suas coleções e anotações, salvas no celular (funciona offline)", "/colecoes", "library-big", "colecoes"),

        new("Descobrir", "Explorar", "Filtre por gênero, temporada, formato e nota", "/explorar", "compass", "explore"),
        new("Descobrir", "Swipe", "Arraste para a direita no que quer ver", "/swipe", "layers", "swipe"),
        new("Descobrir", "Calendário", "Episódios da semana e o que estreia", "/calendario", "calendar-days", "calendar"),
        new("Descobrir", "Pra você", "Recomendações pelo seu gosto", "/pra-voce", "sparkles", "foryou"),
        new("Descobrir", "Roleta", "Deixe a sorte escolher o próximo", "/roleta", "dices", "roulette"),
        new("Descobrir", "Maratona", "Planeje uma maratona com tempo total", "/maratona", "popcorn"),
        new("Descobrir", "Comparar", "Compare listas com outra pessoa", "/comparar", "scale"),
        new("Descobrir", "Retrospectiva", "Seu ano em animes", "/retrospectiva", "film"),

        new("Social", "Amigos", "Siga pessoas e veja o que estão vendo", "/amigos", "users"),
        new("Social", "Chat", "Salas de conversa da comunidade", "/chat", "message-circle"),
        new("Social", "Watch party", "Assista junto com chat ao vivo", "/party", "party-popper"),

        new("Jogos", "Jogos", "Animedle, Capa e Maior ou Menor", "/jogos", "gamepad-2"),
        new("Jogos", "Liga", "Ranking e temporadas dos jogos", "/liga", "trophy"),

        new("Conta", "Editar perfil", "Nome, avatar, bio e privacidade", "/perfil/editar", "user-pen"),
        new("Conta", "Temas", "Cores e visual do Shiori", "/temas", "palette"),
        new("Conta", "Sincronizar", "Importar e exportar do AniList e MAL", "/sync", "refresh-cw"),
        new("Conta", "Apoiar", "Shiori Plus e doações", "/apoiar", "heart"),
        new("Conta", "Moderação", "Ferramentas da equipe", "/moderacao", "shield"),

        new("Sobre", "Novidades", "O que vem por aí no Shiori", "/roadmap", "map"),
        new("Sobre", "Feedback", "Mande sugestões e relate problemas", "/feedback", "message-square-text"),
        new("Sobre", "Termos de uso", "Regras do Shiori", "/termos", "file-text"),
        new("Sobre", "Privacidade", "Como seus dados são usados", "/privacidade", "lock"),
    ];
}
