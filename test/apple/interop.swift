// Apple's CryptoKit is a separate implementation of FIPS 203, FIPS 204, HKDF and AES-GCM.
// standards.test.mjs gives this program Fidel's keys and messages; both sides must agree.
import CryptoKit
import Foundation

let input = try JSONSerialization.jsonObject(with: FileHandle.standardInput.readDataToEndOfFile()) as! [String: String]
func data(_ name: String) -> Data { Data(base64Encoded: input[name]!)! }
var out: [String: Any] = [:]

if #available(macOS 26.0, *) {
    let kem = try MLKEM1024.PrivateKey(seedRepresentation: data("kemSeed"), publicKey: nil)
    out["kemPublic"] = kem.publicKey.rawRepresentation.base64EncodedString()
    // Opens a Fidel message: the X448 half comes from the test, because CryptoKit has no X448.
    let shared = try kem.decapsulate(data("ct"))
    let secret = shared.withUnsafeBytes { Data($0) } + data("x448")
    let key = HKDF<SHA384>.deriveKey(inputKeyMaterial: SymmetricKey(data: secret), salt: Data(), info: data("info"), outputByteCount: 32)
    let plain = try AES.GCM.open(AES.GCM.SealedBox(combined: data("sealed")), using: key, authenticating: data("header"))
    out["plain"] = plain.base64EncodedString()
    // The other direction: Apple makes the secret, Fidel's side must find the same one.
    let made = try kem.publicKey.encapsulate()
    out["ct"] = made.encapsulated.base64EncodedString()
    out["shared"] = made.sharedSecret.withUnsafeBytes { Data($0) }.base64EncodedString()

    let dsa = try MLDSA87.PrivateKey(seedRepresentation: data("dsaSeed"), publicKey: nil)
    out["dsaPublic"] = dsa.publicKey.rawRepresentation.base64EncodedString()
    out["valid"] = dsa.publicKey.isValidSignature(data("signature"), for: data("signed"))
    out["tampered"] = dsa.publicKey.isValidSignature(data("signature"), for: data("signed") + Data([0]))
    out["signature"] = try dsa.signature(for: data("signed")).base64EncodedString()
    out["sha3"] = Data(SHA3_512.hash(data: data("signed"))).base64EncodedString()
} else { out["old"] = true }
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: out))
