"""Generate data/audio.json: one short MP3 (base64) per text the app can speak.

Voice: VOICEVOX, speaker 冥鳴ひまり (Meimei Himari, style "ノーマル", id 14).
Credit required by the voice terms: "VOICEVOX:冥鳴ひまり" (shown in Settings -> About).

Keys are the exact text the app asks for (audioKey / exampleAudioKey in
src/core/content.js). Needs Python 3.10+, numpy, ffmpeg and VOICEVOX CORE 0.17:

  B=https://github.com/VOICEVOX
  pip install $B/voicevox_core/releases/download/0.17.1/voicevox_core-0.17.1-cp310-abi3-manylinux_2_34_x86_64.whl
  curl -LO $B/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.23.2/voicevox_onnxruntime-linux-x64-1.23.2.tgz
  curl -LO https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz
  git clone --depth 1 --branch 0.17.1 $B/voicevox_vvm      # voice models (1.vvm has Himari)
  (unpack the two archives)

Run:  VV_ORT=.../libvoicevox_onnxruntime.so.1.23.2 VV_DIC=.../open_jtalk_dic_utf_8-1.11 \
      VV_VVM=.../voicevox_vvm/vvms/1.vvm  python3 tools/build_audio.py
"""
import base64, io, json, multiprocessing, os, subprocess, tempfile, wave
import numpy as np
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLE_ID = 14  # 冥鳴ひまり ノーマル
# Text sent to the synthesizer when it differs from the key. は and へ alone could be
# read as the particles "wa" and "e"; ん alone is too short to hear.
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

def encode(wav_bytes, tmp):
    """Trim silence, normalise, and encode as a small mono MP3. Returns (base64, seconds)."""
    with wave.open(io.BytesIO(wav_bytes)) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64)
    a = np.abs(x); idx = np.where(a > a.max() * 0.02)[0]
    x = x[max(0, idx[0] - int(.04 * sr)): idx[-1] + int(.12 * sr)]
    x = x / np.abs(x).max() * 0.9 * 32767
    wav, mp3 = os.path.join(tmp, 'a.wav'), os.path.join(tmp, 'a.mp3')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(x.astype(np.int16).tobytes())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '40k', mp3], check=True)
    return base64.b64encode(open(mp3, 'rb').read()).decode(), len(x) / sr

def main():
    synth = Synthesizer(Onnxruntime.load_once(filename=os.environ['VV_ORT']), OpenJtalk(os.environ['VV_DIC']),
                        cpu_num_threads=max(multiprocessing.cpu_count(), 2))
    with VoiceModelFile.open(os.environ['VV_VVM']) as m:
        synth.load_voice_model(m)
    content = json.load(open(os.path.join(ROOT, 'data', 'content.json'), encoding='utf8'))
    out = {}
    with tempfile.TemporaryDirectory() as tmp:
        for k in keys(content):
            q = synth.create_audio_query(SPEAK_AS.get(k, k), STYLE_ID)
            q.speed_scale = 0.9
            q.pre_phoneme_length = 0.05
            q.post_phoneme_length = 0.1
            out[k], dur = encode(synth.synthesis(q, STYLE_ID), tmp)
            assert dur > 0.15, (k, dur)
    path = os.path.join(ROOT, 'data', 'audio.json')
    json.dump(out, open(path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print(f'{len(out)} clips, {os.path.getsize(path)} bytes')

if __name__ == '__main__':
    main()
