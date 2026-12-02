"""
Diretor das gravações do vídeo de demonstração (roteiro em docs/app/ROTEIRO-VIDEO.md).

Comanda o app no emulador Android pelo adb — acha elementos pelo texto (uiautomator), toca, digita, rola —
e grava cada cena com `adb shell screenrecord`. Não usa mouse/teclado do computador.

Uso:  python -I director.py <pasta_saida> [cena ...]      (sem cenas = todas)
"""
import os, re, subprocess, sys, time, xml.etree.ElementTree as ET

ADB = os.path.expandvars(r'%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe')
PKG = 'app.shiori.anime'
ACT = PKG + '/crc6434e0bffab9f87f98.MainActivity'
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)


def adb(*args, check=True, capture=True):
    r = subprocess.run([ADB, *args], capture_output=capture, text=True, encoding='utf-8', errors='replace')
    if check and r.returncode != 0:
        raise RuntimeError(f'adb {args}: {r.stderr.strip()}')
    return r.stdout


def sh(cmd):
    return adb('shell', cmd)


def wait(s):
    time.sleep(s)


# ---------------------------------------------------------------- tela

def nodes():
    """Lê os elementos da tela. O uiautomator falha às vezes durante animações: tenta de novo."""
    for _ in range(6):
        adb('shell', 'rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1', check=False)
        xml = adb('exec-out', 'cat', '/sdcard/ui.xml', check=False)
        if '<hierarchy' in xml:
            break
        wait(0.6)
    else:
        return []
    root = ET.fromstring(xml[xml.index('<'):])
    out = []
    for n in root.iter('node'):
        b = re.findall(r'\d+', n.get('bounds', ''))
        if len(b) == 4:
            x1, y1, x2, y2 = map(int, b)
            out.append({'text': n.get('text', ''), 'desc': n.get('content-desc', ''), 'cls': n.get('class', ''),
                        'x': (x1 + x2) // 2, 'y': (y1 + y2) // 2, 'b': (x1, y1, x2, y2)})
    return out


def find(text, exact=False, timeout=12, index=0):
    """Espera um elemento com esse texto (ou content-desc) aparecer e devolve o centro."""
    end = time.time() + timeout
    while time.time() < end:
        current = nodes()
        if exact:
            hits = [n for n in current if n['text'] == text or n['desc'] == text]
        else:
            hits = [n for n in current if text.lower() in (n['text'] + ' ' + n['desc']).lower()]
        hits = [h for h in hits if h['y'] < 2300]  # fora da barra de gestos
        if len(hits) > index:
            return hits[index]
        wait(0.7)
    raise RuntimeError(f'não achei "{text}" na tela')


def tap(x, y, pause=1.2):
    sh(f'input tap {x} {y}')
    wait(pause)


def tap_text(text, pause=1.5, **kw):
    n = find(text, **kw)
    tap(n['x'], n['y'], pause)
    return n


def swipe(x1, y1, x2, y2, ms=450, pause=1.0):
    sh(f'input swipe {x1} {y1} {x2} {y2} {ms}')
    wait(pause)


def scroll_down(times=1, pause=1.2):
    for _ in range(times):
        swipe(540, 1800, 540, 900, 500, pause)


def scroll_up(times=1, pause=1.0):
    for _ in range(times):
        swipe(540, 900, 540, 1800, 500, pause)


def type_text(text, per_char=0.09):
    """Digita como uma pessoa (letra a letra) para aparecer no vídeo."""
    for ch in text:
        sh(f"input text '{ch}'" if ch != ' ' else 'input keyevent 62')
        wait(per_char)


def back(pause=1.3):
    sh('input keyevent 4')
    wait(pause)


def tab(name, pause=2.0):
    """Abas de baixo: Início, Buscar, Minha lista, Perfil, Mais."""
    xs = {'Início': 108, 'Buscar': 324, 'Minha lista': 540, 'Perfil': 756, 'Mais': 972}
    tap(xs[name], 2270, pause)


def start_app(fresh=False, wait_s=6):
    if fresh:
        sh(f'am force-stop {PKG}')
    sh(f'am start -n {ACT}')
    wait(wait_s)


# ---------------------------------------------------------------- gravação

class Record:
    """with Record('03-inicio', 40): ... — grava a tela durante o bloco (máx. 180 s por arquivo)."""

    def __init__(self, name, limit=170):
        self.name, self.limit = name, limit

    def __enter__(self):
        sh(f'rm -f /sdcard/{self.name}.mp4')
        self.proc = subprocess.Popen([ADB, 'shell', 'screenrecord', '--bit-rate', '10000000',
                                      '--time-limit', str(self.limit), f'/sdcard/{self.name}.mp4'])
        wait(1.2)
        return self

    def __exit__(self, *exc):
        wait(1.5)
        sh('pkill -INT screenrecord')  # encerra e fecha o arquivo direito
        self.proc.wait(timeout=20)
        wait(1.5)
        adb('pull', f'/sdcard/{self.name}.mp4', os.path.join(OUT, f'{self.name}.mp4'))
        print('gravado', self.name, flush=True)


# ---------------------------------------------------------------- cenas

def s01_abertura():
    sh(f'am force-stop {PKG}')
    sh('input keyevent 3')  # tela inicial do Android
    wait(2)
    with Record('01-abertura'):
        wait(1.5)
        sh(f'am start -n {ACT}')
        wait(11)


def s03_inicio():
    start_app()
    tab('Início', 3)
    with Record('03-inicio'):
        wait(4)                       # saudação + destaque
        scroll_down(1, 3)             # atalhos
        scroll_down(1, 3)             # continuar assistindo / em alta
        n = find('+1', exact=True, timeout=4) if any(x['text'] == '+1' for x in nodes()) else None
        if n:
            tap(n['x'], n['y'], 2.5)
        swipe(900, 1500, 200, 1500, 600, 2)  # carrossel
        scroll_down(2, 2.5)
        scroll_up(4, 0.6)
        wait(1.5)


def s04_busca():
    start_app()
    tab('Buscar', 2)
    with Record('04-busca'):
        tap(540, 330, 1)  # campo de busca
        type_text('frieren')
        wait(4)
        tap_text('Mangá', 3.5, exact=True)
        tap_text('Anime', 3, exact=True)


def s05_detalhe():
    start_app()
    tab('Buscar', 2)
    tap(540, 330, 1)
    type_text('frieren', 0.03)
    wait(4)
    with Record('05-detalhe'):
        tap(200, 700, 5)                       # primeiro resultado
        scroll_down(1, 2)
        if any('Escolha um status' in n['text'] for n in nodes()):
            tap_text('Assistindo', 3, exact=True)
        for _ in range(2):
            tap_text('+1', 2.2, exact=True)
        tap_text('+', 2, exact=True)
        tap_text('+', 2, exact=True)
        scroll_down(2, 2.5)
        scroll_down(1, 2.5)
        scroll_up(4, 0.6)


def s06_pessoas():
    with Record('06-pessoas'):
        scroll_down(3, 1.5)
        tap_text('Frieren', 5, exact=True, index=1)   # personagem (o 0 é o título)
        scroll_down(1, 2.5)
        scroll_up(1, 1)
        n = [x for x in nodes() if x['y'] > 1000 and x['x'] > 850]
        tap(940, n[0]['y'] if n else 1500, 5)          # dublador ao lado do primeiro anime
        scroll_down(1, 3)
        back(2)
        back(2)
        scroll_down(2, 1.5)
        tap_text('Madhouse', 5)
        scroll_down(1, 3)
        back(2)


def s07_lista():
    start_app()
    tab('Minha lista', 4)
    with Record('07-lista'):
        wait(2)
        tap_text('Quero ver', 2.5)
        tap_text('Completo', 2.5)
        tap_text('Assistindo', 2.5)
        tap_text('+1', 3, exact=True)
        tap_text('Mangá', 2.5, exact=True)
        tap_text('Anime', 2.5, exact=True)


def s08_perfil():
    start_app()
    tab('Perfil', 4)
    with Record('08-perfil'):
        wait(3)
        tap_text('Ver perfil completo', 5)
        scroll_down(1, 2.5)
        scroll_down(1, 2.5)
        back(2)


def s09_calendario_explorar():
    start_app()
    tab('Início', 3)
    with Record('09-calendario-explorar'):
        tap_text('Calendário', 5, exact=True)
        scroll_down(2, 1.8)
        tap_text('Só os meus', 1, exact=True)
        n = [x for x in nodes() if x['cls'].endswith('Switch')]
        if n:
            tap(n[0]['x'], n[0]['y'], 3)
            tap(n[0]['x'], n[0]['y'], 2)
        back(2)
        tap_text('Explorar', 5, exact=True)
        tap_text('Gênero', 2)
        tap_text('Drama', 4, exact=True)
        scroll_down(3, 1.6)
        scroll_up(3, 0.6)
        back(2)


def s10_swipe_roleta_pravoce():
    start_app()
    tab('Início', 3)
    with Record('10-swipe-roleta-pravoce'):
        tap_text('Swipe', 6, exact=True)
        swipe(300, 1200, 1000, 1250, 500, 3)   # direita = Quero ver
        swipe(800, 1200, 50, 1250, 500, 3)     # esquerda = pular
        swipe(300, 1200, 1000, 1250, 500, 3)
        back(2)
        tap_text('Roleta', 4, exact=True)
        tap_text('Girar a roleta', 5)
        tap_text('Girar a roleta', 5)
        back(2)
        tap_text('Pra você', 7, exact=True)
        scroll_down(1, 3)
        back(2)


def s11_mais_web():
    start_app()
    tab('Mais', 3)
    with Record('11-mais-web'):
        wait(2)
        scroll_down(2, 1.5)
        tap_text('Jogos', 12, exact=True)
        scroll_down(1, 3)
        back(3)
        scroll_up(2, 1)


SCENES = {
    '01': s01_abertura, '03': s03_inicio, '04': s04_busca, '05': s05_detalhe, '06': s06_pessoas,
    '07': s07_lista, '08': s08_perfil, '09': s09_calendario_explorar, '10': s10_swipe_roleta_pravoce, '11': s11_mais_web,
}

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    chosen = sys.argv[2:] or list(SCENES)
    for key in chosen:
        print('cena', key, flush=True)
        try:
            SCENES[key]()
        except Exception as e:  # uma cena com problema não derruba as outras
            print('ERRO na cena', key, '-', e, flush=True)
