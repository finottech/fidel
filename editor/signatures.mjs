// What to put between the brackets of each built-in, shown in the editor.
export const SIGNATURES = {
  print: 'values…', ask: 'question', length: 'value', range: 'from, to', push: 'list, value', remove: 'list or map, position or key', has: 'list, map or text, value',
  map_keys: 'map', split: 'text, separator', join: 'list, separator', number: 'text', text: 'value', type: 'value', round: 'number', floor: 'number', random: 'lowest, highest',
  geez: 'number', error: 'message', map: 'list, function', filter: 'list, function', reduce: 'list, start, function', sort: 'list, key function', reverse: 'list or text',
  slice: 'list or text, from, to', position: 'list or text, value', replace: 'text, old, new', trim: 'text', upper: 'text', lower: 'text', sqrt: 'number', power: 'number, exponent',
  abs: 'number', to_json: 'value', from_json: 'text', now: '', ethiopian_date: 'seconds', arguments: '', ask_secret: 'question', hash: 'text', new_keys: '', public_key: 'keys',
  encrypt: 'text, public key', decrypt: 'encrypted text, keys', sign: 'text, keys', verify: 'text, signature, public key', lock: 'text, password', unlock: 'locked text, password',
  secret: 'text', reveal: 'secret', save_keys: 'keys, password', load_keys: 'locked keys, password', read_file: 'file name', write_file: 'file name, text',
  serve: 'port, function', reply: 'status, body, type', fetch: 'address, options', parse_form: 'text', escape_html: 'text',
};
