"""Erzeugt Tondateien mit Piper. Liest von der Standardeingabe eine JSON-Liste aus {"text", "file"}."""
import json
import re
import sys
import unicodedata

import numpy as np
import soundfile as sf
from piper_tts import PiperVoice, SynthesisConfig

# Was espeak falsch ausspricht, hier in Lautschrift. Links die falschen Laute, rechts die richtigen.
SOUNDS = {
    'fˈɑːkə pˈʊls': 'fˈeɪs pˈʊls',
    'skvˈɑːt': 'skvˈɔt',
    'hˈɪp trˈʊst': 'hˈɪp srˈast',
    'krˈʊnçəs': 'krˈantʃəs',
    'pˈɪkəlˈiːɡɛʃ': 'pˈaɪklˈiːɡəʃ',
    'lˈiːɡɛʃ': 'lˈiːɡəʃ',
    'bˈiːtsɛpskˌʊɐls': 'bˈiːtsɛpskˌœɾls',
    'bəˈɪnheːbən': 'bˈaɪnhˌeːbən',
    'zˈaɪteːbən': 'zˈaɪthˌeːbən',
    'ʃˈuːltˌɛɾ': 'ʃˈʊltɜ',
    'pˈoːlstɜ': 'pˈɔlstɜ',
    'ˌɛlənbˈoːɡən': 'ˈɛlənbˌoːɡən',
    'fˈiːɾfʏslɜ': 'fˈiːɾfyːslɜ',
    'bˌaʊxmaʃˈiːnə': 'bˈaʊxmaʃˌiːnə',
    'rˌuːdɜmaʃˈiːnə': 'rˈuːdɜmaʃˌiːnə',
    'hantˌɛlruːdɜn': 'hantəlrˌuːdɜn',
    'ˌʊntɜˈaɾmʃtʏts': 'ˈʊntɜˌaɾmʃtʏts',
}
LOUDNESS = 0.13
PEAK = 0.95


def level(audio, rate):
    """Schneidet Stille ab und bringt alle Stücke auf dieselbe Lautheit."""
    loud = np.flatnonzero(np.abs(audio) > 0.01)
    audio = audio[max(0, loud[0] - int(rate * 0.03)):loud[-1] + int(rate * 0.06)]
    frames = audio[: len(audio) // 512 * 512].reshape(-1, 512)
    power = (frames ** 2).mean(axis=1)
    spoken = np.sqrt(power[power > power.max() * 0.01].mean())
    # Einzelne Spitzen werden weich begrenzt, sonst blieben Stücke mit harten Anlauten leiser.
    audio = audio * (LOUDNESS / spoken)
    knee = 0.7
    over = np.abs(audio) > knee
    audio[over] = np.sign(audio[over]) * (knee + (PEAK - knee) * np.tanh((np.abs(audio[over]) - knee) / (PEAK - knee)))
    fade = int(rate * 0.01)
    audio[:fade] *= np.linspace(0, 1, fade)
    audio[-fade:] *= np.linspace(1, 0, fade)
    return audio


def main():
    voice = PiperVoice.load(sys.argv[1])
    rate = voice.config.sample_rate
    for piece in json.load(sys.stdin):
        sentences = []
        for phonemes in voice.phonemize(piece['text']):
            sounds = ''.join(phonemes)
            for wrong, right in SOUNDS.items():
                # Piper zerlegt Zeichen wie „ç“ in Buchstabe und Häkchen.
                sounds = sounds.replace(unicodedata.normalize('NFD', wrong), unicodedata.normalize('NFD', right))
            audio = voice.phoneme_ids_to_audio(voice.phonemes_to_ids(list(sounds)), SynthesisConfig(noise_scale=0.5, noise_w_scale=0.333))
            sentences += [level(np.asarray(audio, dtype=np.float64).reshape(-1), rate), np.zeros(int(rate * 0.3))]
        # Nach einem Doppelpunkt geht es ohne lange Pause weiter.
        if re.search(r':\s*$', piece['text']):
            sentences[-1] = np.zeros(int(rate * 0.05))
        sf.write(piece['file'], np.concatenate(sentences), rate, format='MP3')


main()
