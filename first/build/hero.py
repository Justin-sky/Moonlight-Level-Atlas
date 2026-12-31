"""只读演示输入、移速记录和场地配置，推算月光森林玩家的逐帧位置。"""
import csv
import io
import json
import math
import struct
from pathlib import Path


BUILD = Path(__file__).resolve().parent
ROOT = BUILD.parents[2]
DATA = ROOT / 'UnityVisual' / 'Assets' / 'Data'
REPORT = ROOT / 'UnityPort' / 'Reports'
FP = 1 << 16
TICK = FP // 30


def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f, delimiter='\t'))


def read_arena():
    # MissionData.Deserialize, MapRect.FixPosInGame。仅支持本章单块无障碍场地。
    f = io.BytesIO((DATA / 'Maps/Waves/SeriesS/S_1_1.bytes').read_bytes())

    def read(fmt):
        return struct.unpack('<' + fmt, f.read(struct.calcsize('<' + fmt)))

    w, h, sky = read('ii?')
    origin_x, _, origin_z = read('qqq')
    assert (w, h, sky) == (13, 33, False)
    assert read('8i')[:4] == (0, 0, w, h)
    read('qqq8i')  # 空域原点和矩形
    rectangles = [[read('8i') for _ in range(read('i')[0])] for _ in range(4)]
    assert list(map(len, rectangles)) == [1, 0, 0, 0]
    assert all(f.read(w * h))
    doors = [read('qqqi') for _ in range(read('i')[0])]
    x, _, z, _ = next(item for item in doors if item[-1] == 3)
    assert x == z == 0
    return x, z, origin_x, origin_x + w * FP, origin_z - h * FP, origin_z


def read_radius():
    # Character_entity 第一行 100001 为圆形判定，Shape[0] 是原始半径。
    table = DATA / 'Tables/Progression/Characters/Character_entity.bytes'
    with table.open('rb') as f:
        _, _, actor, _, _, flags = struct.unpack('>5iH', f.read(22))
        f.read(flags * 4)
        length, radius = struct.unpack('>Hq', f.read(10))
    assert actor == 100001 and length == 1 and radius == 19661
    return radius


def trajectory():
    b = (DATA / 'Replays/ChapterInput.bytes').read_bytes()
    log = rows(REPORT / 'route.tsv')
    assert b == (REPORT / 'route.bytes').read_bytes()
    assert log == rows(REPORT / 'second.tsv')
    result = next(r for r in rows(DATA / 'Replays/ReplayResults.txt') if r['Chapter'] == '1')
    for k in ['Frame', 'Wave', 'State', 'Kills', 'HP', 'Damage']:
        assert log[-1][k] == result[k], k
    assert result['Seed'] == '1027' and not result['Profile']
    assert all(k <= 16 or 128 <= k <= 130 for k in b)
    choices = [idx - count for count, idx in enumerate(j for j, cmd in enumerate(b) if cmd >= 128)]
    moves = [k for k in b if k < 128]
    skills = list(map(int, log[-1]['Skills'].split(',')))
    assert len(choices) == len(skills) == int(result['Choices']) == 19
    assert len(moves) == int(result['Frame']) == 11278
    assert {int(r['Wave']) for r in log} == set(range(1, 51)) - {39, 45, 49}
    # 演示切波帧提前返回，全部恰好是停止命令。选卡不消耗战斗帧。
    speeds = {int(r['Frame']): round(float(r['Speed']) * FP) for r in log}
    assert set(choices) <= speeds.keys()
    assert all(moves[n - 1] == 0 for n in speeds if n)
    assert [(n, v) for i, (n, v) in enumerate(speeds.items()) if not i or v != list(speeds.values())[i - 1]] == [
        (0, 327680), (4106, 393215), (5387, 442365), (6179, 416150)]
    # Skill_Main 10613 同时施加移速 -8% 与体型 +20%。其他已选技能不改变半径。
    scaled_after = choices[skills.index(10613)]
    assert scaled_after == 6179
    radius = read_radius()
    x, z, left, right, bottom, top = read_arena()
    # LocalReplay 和 LocalBattle.UpdateHero 使用 16 向输入及 Q16.16 定点乘法。
    dirs = [(0, 0)] + [(round(math.cos(i * math.pi / 8) * FP),
                        round(math.sin(i * math.pi / 8) * FP)) for i in range(16)]
    assert all(128 < ((a*a) >> 16) + ((b*b) >> 16) <= FP for a, b in dirs[1:])
    xy = [[0, 0]]
    speed = speeds[0]
    for i, move in enumerate(moves):
        speed = speeds.get(i, speed)
        margin = radius if i < scaled_after else (radius * (FP + FP // 5)) >> 16
        step = (speed * TICK) >> 16
        dx, dz = dirs[move]
        x = min(right - margin, max(left + margin, x + ((dx * step) >> 16)))
        z = min(top - margin, max(bottom + margin, z + ((dz * step) >> 16)))
        xy.append([round(x / FP, 2), round(z / FP, 2)])
    assert len(xy) == 11279
    return {
        'xy': xy,
        'note': '按演示输入、分段移速和场地边界推算玩家位置。每秒 30 帧，选卡暂停不计时，坐标保留两位小数。未逐帧核对实机位置。'
    }


if __name__ == '__main__':
    data = trajectory()
    (BUILD / 'hero.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('Verified 11278 input frames, 19 choices, 50 waves and replay result.')
