"""Generate data/audio.json: one short MP3 (base64) per text the app can speak.

Keys are the exact text the app asks for (see audioKeyFor/exampleKeyFor in
src/core/content.js). Uses Open JTalk (pip install pyopenjtalk numpy) and ffmpeg.
Run:  python3 tools/build_audio.py
"""
import base64, json, os, subprocess, tempfile, wave
import numpy as np, pyopenjtalk

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Text sent to the synthesizer when it differs from the key. は and へ alone are
# otherwise read as the particles "wa" and "e"; ん alone is too short.
SPEAK_AS = {'は': 'ハ', 'へ': 'ヘ', 'ん': 'ンン', 'ン': 'ンン'}

def keys(content):
    out = []
    for script in content['scripts'].values():
        for it in script['chars']:
            out.append(it.get('say') or it['c'])
            ex = it.get('example')
            if ex:
                out.append(ex.get('say') or ex['word'])
    return list(dict.fromkeys(out))

def encode(samples, sr, tmp):
    a = np.abs(samples); idx = np.where(a > a.max() * 0.02)[0]
    samples = samples[max(0, idx[0] - int(.04 * sr)): idx[-1] + int(.08 * sr)]
    samples = samples / np.abs(samples).max() * 0.9 * 32767
    wav, mp3 = os.path.join(tmp, 'a.wav'), os.path.join(tmp, 'a.mp3')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(samples.astype(np.int16).tobytes())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '22050', '-b:a', '40k', mp3], check=True)
    return base64.b64encode(open(mp3, 'rb').read()).decode(), len(samples) / sr

def main():
    content = json.load(open(os.path.join(ROOT, 'data', 'content.json'), encoding='utf8'))
    out = {}
    with tempfile.TemporaryDirectory() as tmp:
        for k in keys(content):
            x, sr = pyopenjtalk.tts(SPEAK_AS.get(k, k), speed=0.95)
            out[k], dur = encode(x, sr, tmp)
            assert dur > 0.15, (k, dur)
    path = os.path.join(ROOT, 'data', 'audio.json')
    json.dump(out, open(path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print(f'{len(out)} clips, {os.path.getsize(path)} bytes')

if __name__ == '__main__':
    main()
