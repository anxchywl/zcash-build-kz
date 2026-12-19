# core-4b, please merge before the mainnet sale

core-4 was merged while its independent review was still running. The review found two problems, both fixed here with tests:

1. `topup --record TXID` accepted the txid of an older top-up and removed the guard of the open one, so a later `--send` could have paid twice. It now refuses and keeps the guard.
2. `--record=TXID` in fixture mode labelled a real payment as "nothing is sent".

Also fixed: one spend client test used a 20 ms timeout and failed about 1 run in 5 on a busy machine. It could have turned CI red at random.

core-6 has a review finding too: the export can skip reading the chain for old calls. The fix comes as `pkg/core-6a-verify-export`. Please do not produce evidence before it is merged.
