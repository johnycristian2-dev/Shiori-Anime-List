import { afterEach, describe, expect, it, vi } from 'vitest';

describe('freio do AniList', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.resetModules();
  });

  it('depois de um bloqueio disfarçado de CORS, o próximo pedido espera antes de sair', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { onLine: true });
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(new Response(JSON.stringify({ data: { ok: 1 } })));
    vi.stubGlobal('fetch', fetchMock);
    const { gql } = await import('./anilist');

    await expect(gql('{x}')).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = gql<{ ok: number }>('{x}');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(1); // ainda freado
    await vi.advanceTimersByTimeAsync(6_000);
    await expect(second).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('não passa de 25 pedidos por minuto', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { onLine: true });
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ data: {} }))));
    vi.stubGlobal('fetch', fetchMock);
    const { gql } = await import('./anilist');
    const all = Array.from({ length: 30 }, () => gql('{x}'));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(fetchMock).toHaveBeenCalledTimes(25);
    await vi.advanceTimersByTimeAsync(60_000);
    await Promise.all(all);
    expect(fetchMock).toHaveBeenCalledTimes(30);
  });
});
