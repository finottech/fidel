# ፊደል · Fidel

A programming language you can write in **Amharic or English**, or both in one file, with post-quantum security built in.
Use it as one program that needs nothing else, or with Node.js 24.7 or newer.

```sh
./fidel examples/hello.am.fidel          # run a program
./fidel examples/bank/main.fidel         # modules and classes
./fidel repl                             # try code line by line
./fidel translate en examples/bank/account.fidel
node --test test/*.test.mjs test/test.mjs # run the tests
```

**ኮድ ለመጀመሪያ ጊዜ እየጻፉ ነው?** [በአማርኛ የተዘጋጀው መመሪያ](docs/guide.am.md) ከመጀመሪያው ይጀምራል። (New to coding? The beginner's guide is in Amharic.)

## In the browser

[finottech.github.io/fidel](https://finottech.github.io/fidel/) runs Fidel on a phone or computer with nothing to install, and has the Amharic lessons built in.

- Programs run on the visitor's own device. Code and saved files stay in that browser, and a shared link keeps the code after `#`, which browsers do not send to the website.
- Encryption, web servers, `fetch` and `use` work only in the downloaded version.
- The page is made from the same source: run `node web/build.mjs` after changing `src/`, `web/` or the guide. It writes to `docs/`.
- To put it online: **Settings → Pages → Deploy from a branch**, then `main` and `/docs`.

## Two ways to use Fidel

| | One program | With Node.js |
|---|---|---|
| Needs | Nothing else | Node.js 24.7 or newer |
| Works on | Macs with an Apple chip, and 64-bit Windows | Macs and Windows. Linux should work too, but has not been tested |
| Size | About 140 MB on a Mac, 96 MB on Windows | Under 1 MB |
| Good for | Using Fidel | Changing Fidel itself, or running it on servers |
| Start it with | `./fidel program.fidel`, or `.\fidel.exe program.fidel` on Windows | `./fidel program.fidel`, or `.\fidel.cmd program.fidel` on Windows |

Both are made from the same code and pass the same tests.

To build the one program, download `node-v26.13.1-darwin-arm64.tar.xz` (Mac) or `node-v26.13.1-win-x64.zip` (Windows) from [nodejs.org](https://nodejs.org/dist/v26.13.1/) and run one of these:

```sh
node standalone/build.mjs node-v26.13.1-darwin-arm64.tar.xz   # makes standalone/out/fidel-mac-apple-chip/fidel
node standalone/build.mjs node-v26.13.1-win-x64.zip           # makes standalone/out/fidel-windows/fidel.exe
```

The Windows program can also be built on a Mac, with Node.js 26.13.1 from nodejs.org (the one from Homebrew cannot do it).

It carries its own copy of Node.js and OpenSSL, which **does not update itself**. When Node.js publishes a security fix, build and share a new version.

## The language

```
ክፍል ሰው(ስም፣ ዕድሜ) {                          class Person(name, age) {
    ተግባር ሰላምታ() {                            fn greet() {
        መልስ "ሰላም " + ራስ.ስም                     return "Hello " + self.name
    }                                             }
}                                             }
ይሁን ሀ = ሰው("አልማዝ"፣ ፴)                      let a = Person("Almaz", 30)
ከሆነ ሀ.ዕድሜ >= 18 { አሳይ(ሀ.ሰላምታ()) }           if a.age >= 18 { print(a.greet()) }
```

- Amharic punctuation works: `፣` as comma, `።` or `፤` to end a statement, `«»` for text. Ge'ez numerals such as `፲፪` are numbers.
- Letters that sound the same (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) count as the same letter in variable names and keywords. Map keys and fields after a `.` must be spelled exactly as they were defined.
- Conditions must be true or false. Numbers too large to be exact are an error, never silently wrong.
- `use "file.fidel" as name` loads a module. `try { } catch e { }` handles errors.

## Web servers and clients

```
serve(8443, fn(request) {                          አገልግል(8443፣ ተግባር(ጥያቄ) {
    if request.path == "/" { return "Hello" }          ከሆነ ጥያቄ.መንገድ == "/" { መልስ "ሰላም" }
    return reply(404, "Not found")                     መልስ ምላሽ(404፣ "አልተገኘም")
})                                                 })

let page = fetch("https://example.com/")           ይሁን ገጽ = አምጣ("https://example.com/")
print(page.status, page.body)                      አሳይ(ገጽ.ሁኔታ፣ ገጽ.ይዘት)
```

Run the guestbook example, then open https://localhost:8443. Your browser warns once because you made the certificate yourself.

```sh
./fidel cert --browser mysite localhost
./fidel --allow-serve 8443 --cert mysite.crt examples/web/guestbook.fidel
./fidel --allow-net localhost:8443 --trust-cert mysite.crt examples/web/client.fidel   # in a second terminal
```

- Requests have `method`, `path`, `query`, `headers` and `body` (`ዘዴ`, `መንገድ`, `መጠይቅ`, `ራስጌዎች`, `ይዘት`).
- Return text, a list or map (sent as JSON), or `reply(status, body, type)` where type is `"html"`, `"json"`, `"css"`, `"js"`, `"svg"` or `"text"`.
- `fetch(address, {method: , headers: , body: , timeout: })` sends other kinds of requests. It does not follow redirects by itself.
- Always put visitors' words through `escape_html` before adding them to a page.
- For a public site, use a certificate from a certificate authority: `--cert site.crt`, with its key saved as `site.crt.key`. The server handles one request at a time.

## Tools

```sh
./fidel check app.fidel                  # find mistakes without running anything
./fidel format app.fidel                 # tidy the layout; add --check to only list files that need it
cursor --install-extension editor/fidel.vsix   # or: code --install-extension editor/fidel.vsix
```

`check` and `format` can also be written `መርምር` and `አስተካክል`. The formatter never changes words or comments, and leaves a program alone if it has a mistake.
Formatting a signed program changes its files, so sign it again afterwards.

The editor extension gives you:
- colors for Amharic and English code
- mistakes underlined as you type, and tidy layout every time you save
- word help: type `print` in an Amharic file and it offers `አሳይ`; point at a word to see it in the other language
- commands to translate the open file, and a Run button. The first time, it asks you to choose the `fidel` file in this folder.

After changing any words in the language, run `node editor/build.mjs` and install the extension again.

## Debugger

The debugger pauses a program so you can go line by line and see every value. It also pauses by itself at an error the program does not handle.

**In the terminal**

```sh
./fidel debug examples/bank/main.fidel              # or: ./fidel ፈትሽ …
./fidel debug --break 10 examples/bank/main.fidel    # run to line 10 first
```

| Type | To |
|---|---|
| `n` or `ቀጣይ` | go to the next line (Enter repeats it) |
| `s` or `ግባ` | go into the function being called |
| `o` or `ውጣ` | finish this function |
| `c` or `ቀጥል` | run until the next breakpoint |
| `b 12`, `b 12 if x > 3` | pause at line 12, always or only when something is true |
| `v` or `ዋጋዎች` | show every value |
| `x + 1` | work out anything; write `p s` if your variable has the same name as a command |
| `h` or `እርዳታ` | show all commands |

**In the editor:** click left of a line number to set a breakpoint, then press F5 or the debug button. Answer `ask` questions in the Debug Console.
To give a program permissions there, add them to `launch.json`: `"options": ["--allow-files", "data"]`.

Values made with `secret` and private keys stay hidden in the debugger, unless you type `reveal` yourself. Source code is shown as it is, so do not write passwords in it.
Programs run slower while debugging. Time spent paused does not count towards time limits.

## Packages

A package is a folder of Fidel code, signed by its author into one `.fidelpkg` file. There is no central store: share the file, or put it on any https site.

**Use a package.** Run these in your program's folder (or add `--project <folder>`):
Below, `fidel` stands for the full path to the `fidel` file in this folder.

```sh
fidel add greetings-1.0.0.fidelpkg            # a file, or an https link
fidel packages                                # what is installed, by whom, with which permissions
fidel remove greetings
```

Then write `use "greetings" as g`. In Amharic: `ተጠቀም "ሰላምታ" እንደ ሰ`, and `ጨምር`, `ጥቅሎች`, `አስወግድ` for the commands.

**Share a package**

```sh
fidel new greetings greetings                 # makes a folder with fidel.json and main.fidel
fidel keygen me                               # once; share me.pub, never me.key
fidel pack greetings --key me.key             # makes greetings-1.0.0.fidelpkg
```

To release a new version, raise `version` in `fidel.json`, pack again, and people `add` the new file. See [the example](examples/package).

**What protects you**
- Every file is covered by the author's post-quantum signature, and is checked again each time your program runs.
- The first time you use an author, you see their key and decide. Compare it with them by phone or in person (`fidel fingerprint me.pub` shows it), or pass `--from me.pub`.
- After that, updates must be signed by the same key, and an older version is refused.
- A package cannot use files, the network or the keyboard unless `needs` in its `fidel.json` lists `files`, `network` or `input` and you agree. An update that wants more asks again.
- A package can only load its own files and packages it lists under `requires`, for example `{"other": {"version": "1.0.0", "key": "<author's fingerprint>"}}`.

**What does not:** a signature shows who made a package, not that it is good. A package can still give wrong answers, run slowly, or misuse data you hand to it.
If an author's key is stolen there is no way yet to cancel it. Remove that author's packages.

Commit `fidel.lock` and `packages/` together with your program.

## Speed and limits

Programs are compiled before they run, so misspelled names are reported before anything happens.

```sh
./fidel --max-time 5 --max-memory 128 examples/hello.am.fidel
```

| Option | Meaning | Default |
|---|---|---|
| `--max-time <seconds>` | Stops the whole program | no limit |
| `--max-memory <MB>` | Stops it when it uses more memory | 512 |
| `--request-time <seconds>` | Stops one slow answer from a web server; the server keeps running | 10 |

A program cannot catch or avoid these limits with `try`. The programs in [bench](bench) measure speed.

## Security

| Purpose | Algorithms |
|---|---|
| `encrypt` | ML-KEM-1024 + X448, HKDF-SHA-384, AES-256-GCM |
| `sign`, signed programs | ML-DSA-87 + Ed448, both must be valid |
| `lock`, saved keys | Argon2id (64 MB, 3 passes), AES-256-GCM |
| `hash` | SHA3-512 |
| `serve`, `fetch` | TLS 1.3 only, with SecP384r1MLKEM1024 or X25519MLKEM768 key exchange |
| `fidel cert` | ML-DSA-87 certificates, or ECDSA P-384 with `--browser` |

ML-KEM-1024 and ML-DSA-87 are the NIST post-quantum standards (FIPS 203 and 204) at their highest level. The code comes from OpenSSL.
Each is paired with a classic algorithm, so an attacker has to break both.

**Signed programs.** One signature covers the main file and every module it uses.

```sh
./fidel keygen me                                    # me.key (password-locked) and me.pub
./fidel sign app.fidel --key me.key
./fidel --trust me.pub app.fidel                     # refuses to run if anything was changed
```

**Also protected**
- Private keys and `secret` values cannot be printed, joined to text or turned into JSON.
- Programs cannot touch files unless you pass `--allow-files <folder>`, and then only in that folder. Network access is off too, and there is no way to run other programs.
- Source code with invisible or direction-changing characters, or look-alike letters in names, is refused.

- Connections without post-quantum key exchange are refused in both directions, with no fallback and no unencrypted mode.
- Programs can only contact sites listed in `--allow-net`, and only serve on the port in `--allow-serve`, which is private to your computer by default.
- Servers limit request size and time, refuse changes sent by other websites, and never show visitors the details of an error.

- Programs are compiled to JavaScript, but no name or text from the program is ever copied into that code, and a second check refuses anything unexpected.

**Not protected**
- Public websites still prove who they are with classic certificates, because browsers and certificate authorities do not support post-quantum ones yet. Traffic recorded today stays private, but a future quantum computer could impersonate such a site. Fidel's own `fidel cert` certificates (without `--browser`) do not have this gap.
- The server has no login system or per-visitor rate limit, so put a public site behind a service that handles floods.
- No outside expert has audited this. The guide for one is in [docs/AUDIT.md](docs/AUDIT.md), and [SECURITY.md](SECURITY.md) says how to report a problem. Get an audit before using it for money, health or other people's private data.
- "Post-quantum" means no efficient quantum attack is publicly known. Nobody has a mathematical proof of that for any practical system.
- A virus on your computer, a weak password or a stolen unlocked key defeats any encryption. Secrets are not wiped from memory.
- `encrypt` hides a message but does not prove who sent it. Use `sign` as well.
- A signature does not expire, so an old signed version of a program is still accepted.
- Programs have no time limit unless you set `--max-time`. The memory limit is checked regularly, so a program can go over it briefly.

## Phases

1. **Done:** the bilingual core and post-quantum cryptography
2. **Done:** modules, classes, standard library, signed programs
3. **Done:** web server and client that only accept post-quantum TLS
4. **Done:** compiler, with time and memory limits
5. **Done:** editor extension, formatter, mistake checker, signed packages, debugger
6. Next: an independent security audit, then version 1.0. **Done:** self-review, checks against published standards, fixes, and the guide for the auditor

## License

Fidel is free to use, change and share under the [Apache License 2.0](LICENSE). It comes with no warranty.

## Every word

To change a word or add another language, edit [src/languages.mjs](src/languages.mjs).

### Keywords
| English | አማርኛ |
|---|---|
| `let` | `ይሁን` |
| `fn` | `ተግባር` |
| `return` | `መልስ` |
| `if` | `ከሆነ` |
| `else` | `ካልሆነ` |
| `while` | `እስካለ` |
| `for` | `ለእያንዳንዱ` |
| `in` | `ውስጥ` |
| `break` | `አቁም` |
| `continue` | `ቀጥል` |
| `and` | `እና` |
| `or` | `ወይም` |
| `not` | `አይደለም` |
| `true` | `እውነት` |
| `false` | `ሐሰት`, `ውሸት` |
| `null` | `ባዶ` |
| `try` | `ሞክር` |
| `catch` | `ያዝ` |
| `class` | `ክፍል` |
| `self` | `ራስ` |
| `use` | `ተጠቀም` |
| `as` | `እንደ` |

### Built-in functions
| English | አማርኛ |
|---|---|
| `print` | `አሳይ` |
| `ask` | `ጠይቅ` |
| `length` | `ርዝመት` |
| `range` | `ክልል` |
| `push` | `ጨምር` |
| `remove` | `አስወግድ` |
| `has` | `አለው` |
| `map_keys` | `መለያዎች` |
| `split` | `ክፈል` |
| `join` | `አጣምር` |
| `number` | `ቁጥር` |
| `text` | `ጽሑፍ` |
| `type` | `ዓይነት` |
| `round` | `አጠጋጋ` |
| `floor` | `ወደታች` |
| `random` | `ዕጣ` |
| `geez` | `ግዕዝ` |
| `error` | `ስህተት` |
| `map` | `ለውጥ` |
| `filter` | `አጣራ` |
| `reduce` | `አዋህድ` |
| `sort` | `ደርድር` |
| `reverse` | `ገልብጥ` |
| `slice` | `ቁረጥ` |
| `position` | `ቦታ` |
| `replace` | `ተካ` |
| `trim` | `ከርክም` |
| `upper` | `ትልቅ_ፊደል` |
| `lower` | `ትንሽ_ፊደል` |
| `sqrt` | `ስኩዌር_ሩት` |
| `power` | `ኃይል` |
| `abs` | `ፍጹም_ዋጋ` |
| `to_json` | `ወደ_ጄሰን` |
| `from_json` | `ከጄሰን` |
| `now` | `አሁን` |
| `ethiopian_date` | `የኢትዮጵያ_ቀን` |
| `arguments` | `ግብዓቶች` |
| `ask_secret` | `ምስጢር_ጠይቅ` |
| `hash` | `አሻራ` |
| `new_keys` | `አዲስ_ቁልፎች` |
| `public_key` | `ይፋዊ_ቁልፍ` |
| `encrypt` | `መስጥር` |
| `decrypt` | `ፍታ` |
| `sign` | `ፈርም` |
| `verify` | `አረጋግጥ` |
| `lock` | `ቆልፍ` |
| `unlock` | `ክፈት` |
| `secret` | `ምስጢር` |
| `reveal` | `ግለጥ` |
| `save_keys` | `ቁልፎች_አስቀምጥ` |
| `load_keys` | `ቁልፎች_ጫን` |
| `read_file` | `ፋይል_አንብብ` |
| `write_file` | `ፋይል_ጻፍ` |
| `serve` | `አገልግል` |
| `reply` | `ምላሽ` |
| `fetch` | `አምጣ` |
| `parse_form` | `ቅጽ_አንብብ` |
| `escape_html` | `ኤችቲኤምኤል_ጠብቅ` |
