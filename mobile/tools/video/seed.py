"""
Monta uma lista de exemplo na conta logada no emulador, usando o próprio app (busca → detalhe → status, +1, nota).
Uso: python -I seed.py <pasta_qualquer>

ATENÇÃO: rode SÓ numa conta de teste vazia. Ele muda status, episódios, notas e favoritos
de verdade (e isso sincroniza com a nuvem). Nunca use na sua conta pessoal.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import director as d

# (busca, tipo, status, episódios a marcar, nota (cliques no +), favoritar)
ITEMS = [
    ('frieren', 'Anime', 'Completo', 0, 10, True),
    ('dandadan', 'Anime', 'Completo', 0, 9, True),
    ('solo leveling', 'Anime', 'Assistindo', 3, 8, False),
    ('kusuriya no hitorigoto', 'Anime', 'Assistindo', 2, 0, False),
    ('jujutsu kaisen', 'Anime', 'Completo', 0, 8, False),
    ('spy x family', 'Anime', 'Quero ver', 0, 0, False),
    ('chainsaw man', 'Anime', 'Quero ver', 0, 0, False),
    ('kimetsu no yaiba', 'Anime', 'Quero ver', 0, 0, False),
    ('berserk', 'Mangá', 'Assistindo', 4, 10, True),
]


def add(query, kind, status, eps, score, fav):
    d.tab('Buscar', 2)
    # limpa e digita a busca
    d.tap(540, 376, 0.8)
    d.sh('input keyevent KEYCODE_MOVE_END')
    for _ in range(30):
        d.sh('input keyevent 67')
    d.type_text(query, 0.02)
    d.wait(1.0)
    d.tap_text(kind, 3.5, exact=True)
    d.tap(900, 536, 0.8)                    # tira o foco do campo de busca
    d.tap(190, 940, 5)                      # primeiro resultado
    d.tap_text(status, 3, exact=True)
    for _ in range(eps):
        d.tap_text('+1', 1.8, exact=True)
    for _ in range(score):
        d.tap_text('+', 1.3, exact=True)
    if fav:
        d.tap_text('Favoritar', 2)
    d.back(2)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    d.start_app(fresh=True, wait_s=8)
    for item in ITEMS:
        try:
            add(*item)
            print('ok', item[0], flush=True)
        except Exception as e:
            print('ERRO', item[0], e, flush=True)
            d.back(1.5)
