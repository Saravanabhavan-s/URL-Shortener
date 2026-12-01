// base62: writes a number using 62 symbols per position (0-9, a-z, A-Z), like hex but with more symbols.
// More symbols per position = shorter text: 62^7 is about 3.5 trillion, so 7 characters can name that many links.
// The position of a character in ALPHABET is its value (so "Z" = 61).
const ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

// encode: number -> base62 text. Examples: 0 -> "0", 61 -> "Z", 62 -> "10", 125 -> "21".
// Method: repeatedly take the remainder after dividing by 62 (the last digit), then divide the number by 62.
function encode(n) {
  if (n === 0) return "0";
  let string = "";
  while (n > 0) {
    const remainder = n % 62;
    string = ALPHABET[remainder] + string; // put each new digit at the FRONT
    n = Math.floor(n / 62);
  }
  return string;
}

module.exports = { ALPHABET, encode };
