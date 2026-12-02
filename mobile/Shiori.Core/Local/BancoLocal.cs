using SQLite;

namespace Shiori.Core.Local;

/// <summary>
/// Abre o arquivo SQLite (shiori.db3) e cria as 3 tabelas na primeira vez.
/// Uma única conexão para o app todo (registrada como singleton no MauiProgram).
/// </summary>
public sealed class BancoLocal
{
    private readonly SQLiteAsyncConnection _db;
    private readonly SemaphoreSlim _trava = new(1, 1);
    private bool _pronto;

    /// <param name="caminho">Arquivo do banco. No app: FileSystem.AppDataDirectory/shiori.db3.</param>
    public BancoLocal(string caminho)
    {
        _db = new SQLiteAsyncConnection(caminho,
            SQLiteOpenFlags.ReadWrite | SQLiteOpenFlags.Create | SQLiteOpenFlags.SharedCache);
    }

    /// <summary>Devolve a conexão já com as tabelas criadas (CREATE TABLE IF NOT EXISTS).</summary>
    public async Task<SQLiteAsyncConnection> ConexaoAsync()
    {
        if (_pronto) return _db;
        await _trava.WaitAsync();
        try
        {
            if (!_pronto)
            {
                await _db.CreateTableAsync<Colecao>();
                await _db.CreateTableAsync<ItemColecao>();
                await _db.CreateTableAsync<Anotacao>();
                _pronto = true;
            }
        }
        finally { _trava.Release(); }
        return _db;
    }

    public Task FecharAsync() => _db.CloseAsync();
}
