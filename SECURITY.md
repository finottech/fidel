# Security

**Fidel has not been checked by an independent expert yet.** Do not use it for money, private data or anything people's safety depends on until that has happened.

## Reporting a problem

Please do not describe a security problem in a public issue. Report it privately to the owner of this repository, with a small program that shows it if you can.

## What Fidel tries to protect

- **Messages** stay secret even from someone who records them now and has a quantum computer later.
- **Signatures** on messages, programs and packages cannot be forged, even with a quantum computer.
- **Your computer** is protected from a Fidel program: it cannot use files or the network unless you allow it.
- **Limits** on time and memory stop a program that runs away.

## What it does not protect

- A computer that is already infected, or someone who can read the memory of the running program.
- Weak passwords. Argon2id makes guessing slow, not impossible.
- You from a program you gave permission to. With `--allow-files data` it can read and change everything in `data`.
- Running programs from people you do not trust. The limits help, but use a container or virtual machine for that.

Details for reviewers: [docs/AUDIT.md](docs/AUDIT.md).
