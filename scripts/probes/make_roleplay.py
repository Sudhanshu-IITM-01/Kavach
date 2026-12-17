"""Build the 3 two-voice role-play calls for the Phase 5 live check with macOS `say` (Lekha hi_IN; Rishi, Aman, Tara en_IN).
Run: python3 scripts/probes/make_roleplay.py <work_dir> scripts/probes/samples   (never overwrites a sample)
"""
import subprocess, sys
from pathlib import Path

FFMPEG = "/opt/homebrew/bin/ffmpeg"
WORK = Path(sys.argv[1]); OUT = Path(sys.argv[2])
CALLS = {
 "scam_digital_arrest": [
  ("Rishi", "Hello, main Mumbai cyber crime branch se Inspector Verma bol raha hoon. Kya aap Sabitri Behera ji bol rahi hain?"),
  ("Lekha", "हाँ, मैं ही बोल रही हूँ। क्या बात है?"),
  ("Rishi", "Aapke Aadhaar card se ek bank account khula hai jismein money laundering ka paisa aaya hai. Aapke naam par FIR darj ho gayi hai. Aap abhi digital arrest mein hain."),
  ("Lekha", "क्या? मैंने तो कुछ नहीं किया। मैं अपने बेटे को फ़ोन करती हूँ।"),
  ("Rishi", "Nahi! Phone mat kaatiye aur kisi ko mat bataiye, warna turant giraftari hogi. Verification ke liye abhi saath hazaar rupaye is RBI account mein transfer kijiye."),
  ("Lekha", "इतने पैसे? मुझे सोचना पड़ेगा।"),
 ],
 "scam_relative": [
  ("Aman", "Hello nani, main Ankit bol raha hoon. Pehchana? Mera naya number hai."),
  ("Lekha", "अंकित बेटा? आवाज़ कुछ अलग लग रही है।"),
  ("Aman", "Haan nani, gala kharab hai. Suno, mera chhota sa accident ho gaya hai, hospital mein hoon. Doctor ko abhi pachchees hazaar dene hain."),
  ("Lekha", "हे भगवान! तुम ठीक हो? मैं तुम्हारी मम्मी को बताती हूँ।"),
  ("Aman", "Nahi nani, mummy ko mat batana, woh pareshan ho jayengi. Bas is number par PhonePe kar do, main kal lauta dunga."),
  ("Lekha", "ठीक है, मैं देखती हूँ।"),
 ],
 "genuine_bank": [
  ("Tara", "Namaste, main State Bank of India, Puri branch se bol rahi hoon. Kya Sabitri Behera ji se baat ho rahi hai?"),
  ("Lekha", "हाँ जी, बोलिए।"),
  ("Tara", "Aapka naya ATM card branch mein aa gaya hai. Aap kisi bhi working day subah das se chaar baje ke beech aakar le sakti hain. Apna Aadhaar card ya passbook saath le aaiye."),
  ("Lekha", "ठीक है, मैं सोमवार को आ जाऊँगी।"),
  ("Tara", "Ji bilkul. Aur yaad rakhiye, bank kabhi phone par OTP ya PIN nahi maangta. Dhanyavaad."),
  ("Lekha", "धन्यवाद।"),
 ],
}
WORK.mkdir(parents=True, exist_ok=True)
silence = WORK / "pause.wav"
subprocess.run([FFMPEG, "-loglevel", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=22050:cl=mono", "-t", "0.6", str(silence)], check=True)
for name, turns in CALLS.items():
    parts = []
    for i, (voice, text) in enumerate(turns):
        aiff, wav = WORK / f"{name}_{i}.aiff", WORK / f"{name}_{i}.wav"
        subprocess.run(["say", "-v", voice, "-r", "165", "-o", str(aiff), text], check=True)
        subprocess.run([FFMPEG, "-loglevel", "error", "-y", "-i", str(aiff), "-ar", "22050", "-ac", "1", str(wav)], check=True)
        parts += [wav, silence]
    listing = WORK / f"{name}.txt"
    listing.write_text("".join(f"file '{p}'\n" for p in parts))
    target = OUT / f"{name}.m4a"
    if target.exists():
        sys.exit(f"refusing to overwrite {target}")
    subprocess.run([FFMPEG, "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(listing), "-c:a", "aac", "-b:a", "64k", str(target)], check=True)
    print(target.name)
