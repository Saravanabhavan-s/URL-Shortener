const crypto = require("crypto");
const { encode } = require("./base62");

function hashCode(url, length) {
  const bytes = crypto.createHash("sha256").update(url).digest();
  const num = bytes.readUIntBE(0, 6);
  const limited = num % 62 ** length;
  return encode(limited).padStart(length, "0");
}

module.exports = { hashCode };
