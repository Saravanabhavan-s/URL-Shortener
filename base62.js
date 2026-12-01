const ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function encode(n) {
  if (n === 0) return "0";
  let string = "";
  while (n > 0) {
    let remainder = n % 62;
    string = ALPHABET[remainder] + string;
    n = Math.floor(n / 62);
  }
  return string;
}

module.exports = { ALPHABET, encode };
