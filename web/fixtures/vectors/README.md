# Official test vectors

Data only, copied verbatim from the Zcash project. Used by `tests/unit/official-vectors.test.ts`.

| File | Source | Commit | What we use |
| --- | --- | --- | --- |
| `zip-321.json` | [zcash/zips, zips/zip-0321.rst](https://github.com/zcash/zips/blob/7b9e678ff3eabf8514f9d0e32cfbf11b27e12696/zips/zip-0321.rst) | `7b9e678` | The 13 example URIs (3 valid, 10 invalid) and the 10 amount examples from "Transfer amount" |
| `unified-address.json` | [zcash/zcash-test-vectors, test-vectors/json/unified_address.json](https://github.com/zcash/zcash-test-vectors/blob/6a879331667069e13b206aef42d8713fc9011ecf/test-vectors/json/unified_address.json) (formerly zcash-hackworks) | `6a87933` | The 60 encoded mainnet unified addresses, with account and diversifier index |

What the tests check, 83 vectors in all:

- 10 amounts: the 5 valid ones parse to the right zatoshi, the 5 invalid ones are refused.
- 10 invalid URIs: all refused.
- 3 valid URIs: all refused on purpose. z402 builds and accepts one payment to a unified address in the URI path, so a Sapling recipient or a request for several payments is out of scope.
- 60 unified addresses: each is read as mainnet and unified, refused on testnet, and survives a `buildPaymentUri` and `parsePaymentUri` round trip.

Not checked: our address check reads the prefix only, so the vectors' F4Jumble and Bech32m checksum are left to zecd, which validates an address when it is used.
