// The one place that decides what a Fidel connection may use: TLS 1.3 with a hybrid
// post-quantum key exchange. There is no fallback, so a downgrade fails to connect.
export const GROUPS = ['SecP384r1MLKEM1024', 'X25519MLKEM768'];
export const TLS_POLICY = {
  minVersion: 'TLSv1.3',
  maxVersion: 'TLSv1.3',
  ecdhCurve: GROUPS.join(':'),
  ciphers: 'TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256',
};
