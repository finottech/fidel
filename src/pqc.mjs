// Post-quantum cryptography, using OpenSSL's implementations through Node. No home-made ciphers.
//   Encryption: ML-KEM-1024 (FIPS 203) + X448 -> HKDF-SHA-384 -> AES-256-GCM
//   Signatures: ML-DSA-87 (FIPS 204) + Ed448, and BOTH must be valid
//   Passwords:  Argon2id -> AES-256-GCM
// Hybrids stay safe as long as either the new or the classic half is unbroken.
import c from 'node:crypto';
import { FidelError } from './languages.mjs';

const TYPES = ['x448', 'ml-kem-1024', 'ed448', 'ml-dsa-87'];
const KEM_CT = 1568, X = 56, NONCE = 12, TAG = 16, SALT = 16;
const X_PREFIX = Buffer.from('3042300506032b656f033900', 'hex');

if (typeof c.encapsulate !== 'function' || typeof c.argon2Sync !== 'function')
  throw new Error('Fidel needs Node.js 24.7 or newer (with OpenSSL 3.5+) for post-quantum cryptography.');

const pack = (bufs) => Buffer.concat(bufs.flatMap((b) => { const n = Buffer.alloc(4); n.writeUInt32BE(b.length); return [n, b]; }));
function unpack(buf) {
  const out = [];
  for (let i = 0; i < buf.length;) {
    if (i + 4 > buf.length) throw new Error();
    const n = buf.readUInt32BE(i); i += 4;
    if (i + n > buf.length) throw new Error();
    out.push(buf.subarray(i, i + n)); i += n;
  }
  return out;
}
const encode = (tag, buf) => `${tag}.${buf.toString('base64url')}`;
function decode(tag, s, code) {
  if (!s.startsWith(tag + '.')) throw new FidelError(code);
  const body = s.slice(tag.length + 1), buf = Buffer.from(body, 'base64url');
  if (buf.toString('base64url') !== body) throw new FidelError(code); // reject non-canonical text
  return buf;
}

export class Keys { // private keys; opaque to Fidel programs
  #priv;
  constructor(priv) { this.#priv = priv; this.publicText = encodePublic(priv.map((k) => c.createPublicKey(k))); }
  priv(i) { return this.#priv[i]; }
  export() { return pack(this.#priv.map((k) => k.export({ format: 'der', type: 'pkcs8' }))); }
}
const encodePublic = (pubs) => encode('fidelpub1', pack(pubs.map((k) => k.export({ format: 'der', type: 'spki' }))));
const checkTypes = (keys) => { if (keys.length !== 4 || keys.some((k, i) => k.asymmetricKeyType !== TYPES[i])) throw new Error(); return keys; };

export const newKeys = () => new Keys(TYPES.map((t) => c.generateKeyPairSync(t).privateKey));
export function importKeys(buf) {
  try { return new Keys(checkTypes(unpack(buf).map((d) => c.createPrivateKey({ key: d, format: 'der', type: 'pkcs8' })))); }
  catch { throw new FidelError('badkey'); }
}
function readPublic(text) {
  const buf = decode('fidelpub1', text, 'badkey');
  try {
    const keys = checkTypes(unpack(buf).map((d) => c.createPublicKey({ key: d, format: 'der', type: 'spki' })));
    if (encodePublic(keys) !== text) throw new Error();
    return keys;
  } catch { throw new FidelError('badkey'); }
}

export const hash = (data) => c.createHash('sha3-512').update(data).digest('hex');

// SP 800-56C: key material is destroyed as soon as it has been used. (JavaScript text cannot be.)
const wipe = (...bufs) => { for (const b of bufs) b.fill(0); };

// seal and open use a key once and then destroy it.
function seal(key, plain, aad) {
  const nonce = c.randomBytes(NONCE), g = c.createCipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG });
  g.setAAD(aad);
  wipe(key);
  return Buffer.concat([nonce, g.update(plain), g.final(), g.getAuthTag()]);
}
function open(key, box, aad) {
  const g = c.createDecipheriv('aes-256-gcm', key, box.subarray(0, NONCE), { authTagLength: TAG });
  g.setAAD(aad);
  wipe(key);
  g.setAuthTag(box.subarray(-TAG));
  return Buffer.concat([g.update(box.subarray(NONCE, -TAG)), g.final()]);
}

// The key depends on both shared secrets, both ciphertexts and the recipient's identity.
function messageKey(ssKem, ssX, header, recipient) {
  const info = Buffer.concat([Buffer.from('fidel-encrypt-v1\0'), c.createHash('sha3-512').update(pack([header, Buffer.from(recipient)])).digest()]);
  const secret = Buffer.concat([ssKem, ssX]);
  try { return Buffer.from(c.hkdfSync('sha384', secret, Buffer.alloc(0), info, 32)); } finally { wipe(secret, ssKem, ssX); }
}
export function encrypt(plain, recipient) {
  const [xPub, kemPub] = readPublic(recipient);
  const { sharedKey, ciphertext } = c.encapsulate(kemPub);
  const eph = c.generateKeyPairSync('x448');
  const ssX = c.diffieHellman({ privateKey: eph.privateKey, publicKey: xPub });
  const header = Buffer.concat([eph.publicKey.export({ format: 'der', type: 'spki' }).subarray(-X), ciphertext]);
  return encode('fidelbox1', Buffer.concat([header, seal(messageKey(sharedKey, ssX, header, recipient), plain, header)]));
}
export function decrypt(text, keys) {
  const buf = decode('fidelbox1', text, 'decrypt');
  if (buf.length < X + KEM_CT + NONCE + TAG) throw new FidelError('decrypt');
  try {
    const header = buf.subarray(0, X + KEM_CT);
    const ephPub = c.createPublicKey({ key: Buffer.concat([X_PREFIX, header.subarray(0, X)]), format: 'der', type: 'spki' });
    const ssX = c.diffieHellman({ privateKey: keys.priv(0), publicKey: ephPub });
    const ssKem = c.decapsulate(keys.priv(1), header.subarray(X));
    return open(messageKey(ssKem, ssX, header, keys.publicText), buf.subarray(X + KEM_CT), header);
  } catch { throw new FidelError('decrypt'); }
}

// "purpose" keeps a signed message from ever being accepted as a signed program.
const signedData = (purpose, data, pub) => pack([Buffer.from('fidel-sign-v1'), Buffer.from(purpose), Buffer.from(pub), data]);
export function sign(data, keys, purpose = 'message') {
  const d = signedData(purpose, data, keys.publicText);
  return encode('fidelsig1', pack([c.sign(null, d, keys.priv(2)), c.sign(null, d, keys.priv(3))]));
}
export function verify(data, sig, pubText, purpose = 'message') {
  const pub = readPublic(pubText), d = signedData(purpose, data, pubText);
  try {
    const parts = unpack(decode('fidelsig1', sig, 'badkey'));
    if (parts.length !== 2) return false;
    const a = c.verify(null, d, pub[2], parts[0]), b = c.verify(null, d, pub[3], parts[1]);
    return a && b;
  } catch { return false; }
}

// Each kind of locked thing has its own label, so a program's unlock() can never open a private-key file.
const KINDS = { data: 'fidellock1', keys: 'fidelkeys1', cert: 'fidelcert1' };
const label = (kind) => Buffer.from(kind === 'data' ? 'fidel-lock-v1' : `fidel-lock-v1:${kind}`);
const stretch = (password, salt) => {
  if (!password.length) throw new FidelError('password');
  return c.argon2Sync('argon2id', { message: password, nonce: salt, parallelism: 4, tagLength: 32, memory: 65536, passes: 3 });
};
export function lock(plain, password, kind = 'data') {
  const salt = c.randomBytes(SALT);
  const box = seal(stretch(password, salt), plain, label(kind));
  if (kind !== 'data') wipe(plain); // an exported private key
  return encode(KINDS[kind], Buffer.concat([salt, box]));
}
export function unlock(text, password, kind = 'data') {
  // Key and certificate files made before the labels were separated still open.
  const as = kind !== 'data' && text.startsWith('fidellock1.') ? 'data' : kind;
  const buf = decode(KINDS[as], text, 'decrypt');
  if (buf.length < SALT + NONCE + TAG) throw new FidelError('decrypt');
  const key = stretch(password, buf.subarray(0, SALT));
  let plain;
  try { plain = open(key, buf.subarray(SALT), label(as)); } catch { throw new FidelError('decrypt'); }
  if (kind === 'data') { // ... but such an old key file must not be opened as ordinary data
    let isKeys = true;
    try { importKeys(plain); } catch { isKeys = false; }
    if (isKeys) throw new FidelError('decrypt');
  }
  return plain;
}
