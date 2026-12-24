# Guide for the security auditor

Fidel is a small programming language, in Amharic and English, with built-in post-quantum cryptography. It is about 2,800 lines of JavaScript with **no third-party packages**. It relies on Node.js (24.7 or newer) and the OpenSSL inside it (3.5 or newer).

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

The second round, against the published standards below, found these. The tests are in `test/standards.test.mjs` and `test/debug.test.mjs`.

| Problem | Effect | Fix |
|---|---|---|
| Error messages contained raw control codes (CWE-150, CWE-117) | A website visitor could rewrite the server owner's terminal or fake log lines | Shown as `\u001b`; an error is always one line |
| Key passwords could have 12 characters | Below NIST SP 800-63B-4 | At least 15; repeated and very common ones refused |
| `TRACE` requests and control characters in paths were accepted | Against OWASP ASVS advice | Refused |
| Some protective web headers were missing | Pages could be stored or misused by other sites | Added, including HSTS |
| Key material stayed in memory after use | Easier to steal from a memory dump | Buffers overwritten after use |
| Certificates accepted invalid host names | A certificate that some clients refuse | RFC 1123 rules |
| Damaged or early editor messages | The debugger crashed, or kept running after the editor closed | Handled |

## Standards checked

This is a self-check, **not a certification**.

| Standard | What was checked | Result |
|---|---|---|
| FIPS 203, FIPS 204 | Keys, encryption and signatures compared both ways with Apple CryptoKit, a separate implementation | Agree |
| FIPS 203 7.2, RFC 7748 6.2, RFC 8032 5.2.7 | Invalid keys and altered signatures | Refused |
| FIPS 202, RFC 7748, RFC 8032, RFC 9106, GCM test case 14 | Published example values | Match |
| SP 800-38D | Every AES-GCM key is used once, with a random 96-bit nonce and full 128-bit tag | Meets |
| SP 800-56C | ML-KEM secret first, context bound into the key, intermediate secrets destroyed | Follows; please confirm |
| Wycheproof (commit `cb2308fa`) | 1,676 tests of known mistakes in ML-KEM-1024, ML-DSA-87, X448, Ed448, AES-256-GCM and HKDF-SHA-384 | All correct |
| RFC 9106 | Argon2id with the second recommended setting (64 MB, 3 passes, 4 lanes) | Meets |
| SP 800-63B-4 | Length, blocklist, no composition rules, Unicode accepted | Mostly: the blocklist is very small, and Unicode is not normalized |
| RFC 8446, RFC 9325 | Older versions, classic-only groups and weaker ciphers | Refused |
| RFC 5280, RFC 1123, RFC 9525 | Certificates pass `openssl verify -x509_strict`; expired, early, misused and misnamed ones | Meets; refused |
| RFC 9112 | 17 malformed or smuggled HTTP requests | Refused |
| OWASP ASVS 5 | The parts on injection, headers, TLS, cryptography, files and logging | Gaps above fixed. Login and session chapters do not apply |
| CWE Top 25 | Code read for each class that applies to JavaScript | Gaps above fixed |

**Not met, or not checked:**

- **FIPS 140-3:** this needs a validated cryptographic module and a paid laboratory. X448 and Argon2id are not FIPS-approved.
- **NIST ACVP:** this official test collection has not been run. Wycheproof has, but the runner calls OpenSSL the way `src/pqc.mjs` does, so it mostly tests the building blocks and not how Fidel combines them. Post-quantum public keys do go through Fidel's own functions: OpenSSL alone accepted 11 keys with extra bytes at the end, and Fidel refuses them. Node cannot take the random input for ML-KEM encryption, so there the runner only checks that good keys work and bad ones are refused.
- **NIST SSDF and SLSA:** there are no signed releases, no protected build and no second reviewer.
- **CNSA 2.0:** the algorithms match for encryption and signatures (ML-KEM-1024, ML-DSA-87, AES-256), but TLS also allows X25519MLKEM768, which browsers use.

## The one-file program

`standalone/bundle.mjs` joins the source files into one, and `standalone/build.mjs` puts it inside the official Node.js program. The build accepts only a file with the published SHA-256. `NODE_OPTIONS` is ignored by the result. The tests can run against it: `FIDEL_TEST_PROGRAM=standalone/out/fidel-mac-apple-chip/fidel node --test test/*.test.mjs`.

- It is not signed by an identified developer, so macOS and Windows warn people who download it. The Windows build removes the signature of Node.js, which would no longer be true.
- The OpenSSL inside is as old as the build. It must be rebuilt for every Node.js security release.
- The Windows program comes out byte for byte the same on a Mac and on Windows. The Mac program has not been compared between computers.

## Windows

`src/windows.mjs` holds what is different there. `.github/workflows/windows.yml` builds the program on a Windows computer and runs the tests, only when the branch `windows-test` is pushed.

- File names that reach other computers (`\\server\share`), drives, hidden streams or devices (`NUL`) are refused before the disk is touched, because only looking at a network path can send the user's login to that server.
- Key files are locked to their owner with `icacls`. An administrator can still take them over, as on any system. They are also encrypted.
- Windows has no `O_NOFOLLOW`. A program running as the same user could swap a file for a link between the check and the opening.
- The time limit message is in English there, because the thread that prints it cannot show Amharic.

## The browser version

`web/engine.mjs` runs the same lexer, parser, compiler and interpreter in a worker thread. `web/build.mjs` replaces the Node.js modules and the cryptography with stubs, and the built-ins that need them give an error.

- Programs are compiled with `new Function` there too, so the rules in `src/compiler.mjs` are what keeps a shared program from running its own JavaScript. As a second step, the worker removes `fetch`, `WebSocket` and similar functions before any program runs.
- The page's content policy allows no inline code and no connections. A shared program is opened as text and runs only when the person presses Run.
- `ask` works by running the program again with the earlier answers, random numbers and time. A program that computes for long between questions becomes slower with each question.
- Limits on output, list growth and saved files replace the memory limit where the browser does not report memory use.
- `ask_secret` answers are kept in memory while the program runs. The browser version is for learning, not for real secrets.

## Known limits, not fixed

- **Memory limits are approximate.** One operation can briefly use several times the limit.
- **Text secrets stay in memory** until JavaScript frees them. Key buffers are overwritten after use, but text, such as passwords, cannot be.
- **`==` on text is not constant-time.** Values made with `secret` cannot be compared at all; after `reveal` they are ordinary text.
- **The first install of a package trusts the key it sees**, unless `--from` gives the author's key. A lost or stolen author key cannot be revoked.
- **File checks have a small gap:** `O_NOFOLLOW` covers the file itself. Another process that can already write to the allowed folder could swap a *parent folder* for a link at the right moment.
- **`--allow-net` checks the name, not the address** it leads to.
- **Certificates** made with `--browser` use P-384 signatures, because browsers do not accept ML-DSA yet. The key exchange is still post-quantum, so recorded traffic stays safe. Public websites have the same limit.
- **`FIDEL_PASSWORD`** can hold a password for automation. Other programs of the same user may be able to read it.
- **Control codes** printed by a program are made harmless on a terminal, but files and pipes get the exact text.
- **The web server** has no limit per visitor. Put a proxy in front of it on the public internet.

## Running the checks

```sh
node --test test/*.test.mjs   # everything, takes a minute or two
node test/fuzz.mjs 60         # 60 seconds of random and damaged input
node test/fuzz.mjs 60 11      # the same, repeatable from seed 11
node test/fuzz-net.mjs 60     # the parts that listen or write binary formats
node test/wycheproof.mjs <folder>   # needs the test files from github.com/C2SP/wycheproof
```

`fuzz.mjs` covers the parser, compiler, formatter, translator, most built-ins, packages, ciphertexts and signatures. It allows only clean Fidel errors. `fuzz-net.mjs` covers the web server, the web client, the certificate encoder and the debugger protocol.

**Not fuzzed:** the built-ins that use files, the keyboard or slow password hashing.
