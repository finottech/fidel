# Guide for the security auditor

Fidel is a small programming language, in Amharic and English, with built-in post-quantum cryptography. It is about 2,700 lines of JavaScript with **no third-party packages**. It relies on Node.js (24.7 or newer) and the OpenSSL inside it (3.5 or newer).

The code, its tests and this guide were written by an AI model, Claude, for the repository owner. The self-review described below was made by the same author, so it is **not** independent evidence.

## Start here

In order of how much damage a mistake would do:

1. `src/pqc.mjs`: how the encryption, signatures and password locking are put together.
2. `src/compiler.mjs`: Fidel becomes JavaScript and runs through `new Function`. An escape here means full control of the user's account.
3. `src/interpreter.mjs`: the built-in functions, `file()`, `fetch()`, and the time and memory limits.
4. `src/packages.mjs` and `src/loader.mjs`: signed packages, permissions, and paths.
5. `src/net-worker.mjs` and `src/tls-policy.mjs`: the HTTPS server and client.
6. `src/certificate.mjs`: a hand-written X.509 (DER) encoder.
7. `src/debugger.mjs`, `src/debug-editor.mjs`, `editor/vscode/extension.cjs`: evaluate expressions and start programs from an editor.

## Who may attack, and what must hold

| Attacker | Controls | Must hold |
|---|---|---|
| Network | All traffic, now and later with a quantum computer | Cannot read, change or downgrade connections made by Fidel |
| Message sender | Ciphertexts, signatures, public keys, JSON | Only a clean error; never a false "valid" |
| Program author | A whole Fidel program | No files, network or server without the matching `--allow-…`; no JavaScript access |
| Package author | A validly signed package | No permission beyond its declared `needs`; stays in its own folder; cannot replace another author's package |
| Website visitor | HTTP requests | Cannot stop the server or see error details |
| File sender | Source code shown to a human reviewer | What the reviewer sees is what runs |

**Trusted:** Node.js, OpenSSL, the operating system, the user's own account, and whoever passes the command-line options.

**Out of scope:** malware already on the computer, physical access, side channels inside OpenSSL or V8, and strong isolation of hostile programs (use a container or virtual machine).

## Cryptographic formats

`pack(a, b, …)` is each item preceded by its length as a 4-byte big-endian number. Text is UTF-8. Values are written as `tag.` followed by unpadded base64url; any other spelling of the same bytes is refused.

`test/audit.test.mjs` ("formats match the audit document") opens Fidel's encryption and checks its signatures from this description, using the separate `openssl` program for ML-KEM, ML-DSA and Ed448.

**Keys.** `fidelpub1.` + pack of four SPKI (DER) public keys, in this order: X448, ML-KEM-1024, Ed448, ML-DSA-87. Private keys are the same list in PKCS#8.

**Encryption** (`fidelbox1.`), with the recipient's public key text `R`:

```
E, e       = new X448 key pair (E is the 56 raw public bytes)
ct, ss1    = ML-KEM-1024.Encapsulate(R)           ct is 1568 bytes
ss2        = X448(e, R)
header     = E || ct
info       = "fidel-encrypt-v1" || 0x00 || SHA3-512(pack(header, R))
key        = HKDF-SHA-384(secret = ss1 || ss2, salt = empty, info, 32 bytes)
output     = header || nonce (12 random bytes) || AES-256-GCM(key, nonce, plaintext, aad = header) || tag (16)
```

**Signatures** (`fidelsig1.`): pack(Ed448 signature, ML-DSA-87 signature). Both sign the same bytes, and **both must be valid**:

```
pack("fidel-sign-v1", purpose, signer's public key text, data)
```

`purpose` is `message`, `program` or `package`. ML-DSA and Ed448 use an empty context string.

- *Program:* data is the JSON list `[main name, [file name, SHA3-512], …]`, sorted by name.
- *Package:* data is the exact manifest text, which lists every file with its SHA3-512.

**Password locking:** salt (16) || nonce (12) || AES-256-GCM || tag (16). The key is Argon2id(password, salt), with 64 MB, 3 passes, 4 lanes and 32 bytes of output.

| Tag | Holds | AES-GCM aad |
|---|---|---|
| `fidellock1` | data locked by a program | `fidel-lock-v1` |
| `fidelkeys1` | private keys | `fidel-lock-v1:keys` |
| `fidelcert1` | a certificate's private key | `fidel-lock-v1:cert` |

Key and certificate files from before this split use `fidellock1` and can still be loaded. `unlock` refuses the old key files.

**TLS:** version 1.3 only, with SecP384r1MLKEM1024 or X25519MLKEM768. There is no fallback. The client also checks which group was really used.

### Questions we would like answered

1. Is `ss1 || ss2` with this `info` a sound hybrid combiner here? It is our own construction, not a standard one such as X-Wing or HPKE.
2. Is it acceptable that encryption does not authenticate the sender? `encrypt` alone says nothing about who wrote a message.
3. Is it acceptable that `encrypt` has no protection against replay, and reveals the message's length?
4. Are the Argon2id settings right for private keys kept for years?

## How programs are kept inside

- Names become `v0`, `v1`, …; text goes into a table and is referred to by number. No program text enters the generated JavaScript.
- `checkGenerated()` then refuses any character or word outside a fixed list. This is a second line of defence.
- Fidel maps are JavaScript `Map`s, so names such as `__proto__` have no special meaning.
- Built-ins check the type of every argument. `file()` resolves links, stays inside one folder and opens with `O_NOFOLLOW`.
- A package cannot name a built-in it has no permission for. It *can* use a function that the main program hands to it. That is intended.
- Every loop and function call uses "fuel" that leads to a check of time and memory. A second thread kills the program if one operation never returns.

## Weaknesses found in the self-review, and fixed

Each has a test in `test/audit.test.mjs`.

| Problem | Effect | Fix |
|---|---|---|
| `unlock` could open a private-key file | A program that knew the password could read the raw private keys | Separate labels for each kind |
| Some hidden line breaks were allowed in source code | A comment could look like code in some editors | Refused |
| Words could mix Amharic and English letters | Two names could look the same (`total`, `tዐtal`) | Refused, unless separated by `_` |
| Unassigned characters were allowed in names | Names shown as empty boxes | Refused |
| Text search could take minutes | The time limit could be passed | Linear-time search for large texts |
| Huge JSON was built before memory was checked | The whole process crashed | Size estimated first |
| A file could be swapped for a link after the check | Possible escape from the allowed folder | `O_NOFOLLOW`, ordinary files only |
| Many visitors could send large bodies at once | A server could run out of memory | 64 MB total limit and an idle timeout |
| `random` failed at the largest exact numbers | An internal error | Clean error |

## Known limits, not fixed

- **Memory limits are approximate.** One operation can briefly use several times the limit.
- **Secrets stay in memory** until JavaScript frees them. They cannot be wiped reliably.
- **`==` on text is not constant-time.** Values made with `secret` cannot be compared at all; after `reveal` they are ordinary text.
- **The first install of a package trusts the key it sees**, unless `--from` gives the author's key. A lost or stolen author key cannot be revoked.
- **File checks have a small gap:** `O_NOFOLLOW` covers the file itself. Another process that can already write to the allowed folder could swap a *parent folder* for a link at the right moment.
- **`--allow-net` checks the name, not the address** it leads to.
- **Certificates** made with `--browser` use P-384 signatures, because browsers do not accept ML-DSA yet. The key exchange is still post-quantum, so recorded traffic stays safe. Public websites have the same limit.
- **`FIDEL_PASSWORD`** can hold a password for automation. Other programs of the same user may be able to read it.
- **Programs can print terminal control codes**, as in most languages.
- **The web server** has no limit per visitor. Put a proxy in front of it on the public internet.

## Running the checks

```sh
node --test test/          # everything, takes a minute or two
node test/fuzz.mjs 60      # 60 seconds of random and damaged input
node test/fuzz.mjs 60 11   # the same, repeatable from seed 11
```

The fuzzer covers the parser, compiler, formatter, translator, most built-ins, packages, ciphertexts and signatures. It allows only clean Fidel errors.

**Not fuzzed:** the HTTP server and client, the certificate encoder, the debugger protocol, and the built-ins that use files, the network, the keyboard or slow password hashing.
