// Makes a self-signed X.509 certificate (RFC 5280; ML-DSA per RFC 9881).
import c from 'node:crypto';
import net from 'node:net';

const der = (tag, ...parts) => {
  const body = Buffer.concat(parts), n = body.length;
  const len = n < 128 ? [n] : n < 256 ? [0x81, n] : n < 65536 ? [0x82, n >> 8, n & 255] : [0x83, n >> 16, (n >> 8) & 255, n & 255];
  return Buffer.concat([Buffer.from([tag, ...len]), body]);
};
const seq = (...p) => der(0x30, ...p);
const oid = (s) => {
  const [a, b, ...rest] = s.split('.').map(Number);
  const enc = (n) => { const o = [n & 127]; while ((n = Math.floor(n / 128))) o.unshift((n & 127) | 128); return o; };
  return der(6, Buffer.from([a * 40 + b, ...rest.flatMap(enc)]));
};
const bits = (b, unused = 0) => der(3, Buffer.from([unused]), b);
const time = (d) => der(0x17, Buffer.from(d.toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z'));
const ext = (id, critical, value) => seq(oid(id), ...(critical ? [der(1, Buffer.from([255]))] : []), der(4, value));

const ip = (h) => {
  if (net.isIPv4(h)) return Buffer.from(h.split('.').map(Number));
  const [l, r = ''] = h.split('::'), f = (s) => s.split(':').filter(Boolean).map((x) => parseInt(x, 16));
  const a = f(l), b = f(r);
  return Buffer.from([...a, ...Array(8 - a.length - b.length).fill(0), ...b].flatMap((n) => [n >> 8, n & 255]));
};

export function selfSigned(host, { browser = false, days = 365 } = {}) {
  // RFC 1123: parts of 1 to 63 letters, digits or -, no - at either end, and not only digits at the end.
  const good = host.length <= 253 && host.split('.').every((p) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(p)) && !/(^|\.)\d+$/.test(host);
  if (!net.isIP(host) && !good) throw new Error('Not a valid host name or IP address: ' + host);
  const { privateKey, publicKey } = browser ? c.generateKeyPairSync('ec', { namedCurve: 'P-384' }) : c.generateKeyPairSync('ml-dsa-87');
  const alg = seq(oid(browser ? '1.2.840.10045.4.3.3' : '2.16.840.1.101.3.4.3.19'));
  const spki = publicKey.export({ format: 'der', type: 'spki' }), keyId = c.createHash('sha256').update(spki).digest().subarray(0, 20); // RFC 7093
  const serial = c.randomBytes(16); serial[0] = (serial[0] & 0x7f) | 0x40;
  const name = seq(der(0x31, seq(oid('2.5.4.3'), der(0x0c, Buffer.from(host.slice(0, 64))))));
  const now = Date.now();
  const tbs = seq(
    der(0xa0, der(2, Buffer.from([2]))), der(2, serial), alg, name,
    seq(time(new Date(now - 3600e3)), time(new Date(now + days * 86400e3))),
    name, spki,
    der(0xa3, seq(
      ext('2.5.29.19', true, seq()),                              // not a CA: cannot vouch for other sites
      ext('2.5.29.15', true, bits(Buffer.from([0x80]), 7)),       // digital signatures only
      ext('2.5.29.37', false, seq(oid('1.3.6.1.5.5.7.3.1'))),     // web server only
      ext('2.5.29.14', false, der(4, keyId)),                     // which key this is
      ext('2.5.29.17', false, seq(net.isIP(host) ? der(0x87, ip(host)) : der(0x82, Buffer.from(host)))),
    )),
  );
  const cert = seq(tbs, alg, bits(c.sign(browser ? 'sha384' : null, tbs, privateKey)));
  const pem = `-----BEGIN CERTIFICATE-----\n${cert.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`;
  return { cert: pem, key: privateKey.export({ format: 'pem', type: 'pkcs8' }) };
}
