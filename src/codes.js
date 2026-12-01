// codes: turns a URL into a short, fixed-length code.
const crypto = require("crypto");
const { encode } = require("./base62");

// hashCode: sha256 fingerprint of the URL -> `length` base62 characters.
// Same URL + same length = same code, always (deterministic). Different URLs can collide, because we keep
// only a small part of the fingerprint; the database PRIMARY KEY catches that and the server retries with a salt.
function hashCode(url, length) {
  const bytes = crypto.createHash("sha256").update(url).digest(); // 32 bytes
  const num = bytes.readUIntBE(0, 6); // use only the first 6 bytes as one number (the rest is thrown away)
  const limited = num % 62 ** length; // squeeze it into the range of codes of this length
  return encode(limited).padStart(length, "0"); // pad with zeros so every code has exactly `length` characters
}

module.exports = { hashCode };
