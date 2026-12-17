# Demo calls

Three acted phone calls for the Scam Shield demo. They are synthesised with the macOS Hindi voice "Lekha" from the scripts in `scripts.txt`, so anyone can regenerate them; no real person's voice or number is used.

| File | What the caller does | Expected verdict |
|---|---|---|
| `digital_arrest.m4a` | Poses as a CBI inspector, says the listener is under "digital arrest" over a money-laundering case, demands ₹50,000 to an "RBI verification account" | **SCAM** (digital arrest) |
| `fake_kyc.m4a` | Says the bank KYC expires tonight and the account will close, asks for the OTP just sent | **SCAM** (fake KYC) |
| `genuine_bank.m4a` | SBI Puri branch: a fixed deposit is maturing; come to the branch; reminds that the bank never asks for OTP, PIN or password | **SAFE** |

Checked in the app on 12 Dec 2026 (real Gnani, Prune and the risk model): SCAM 100% (digital arrest), SCAM 100% (fake KYC), SAFE 1%, each with the explanation and red-flag reasons in Odia.

## Regenerate
```bash
cd demo/calls
while IFS='|' read -r name text; do
  say -v Lekha -o "$name.aiff" "$text"
  afconvert -f m4af -d aac@16000 -c 1 "$name.aiff" "$name.m4a" && rm "$name.aiff"
done < scripts.txt
```
