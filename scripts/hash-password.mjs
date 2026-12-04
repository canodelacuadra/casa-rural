// node scripts/hash-password.mjs "mi-contraseña"
// Imprime un hash PBKDF2 listo para: npx wrangler secret put ADMIN_PASSWORD_HASH
const password = process.argv[2];
if (!password) { console.error("Uso: node scripts/hash-password.mjs <contraseña>"); process.exit(1); }

const ITERATIONS = 100_000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const keyMaterial = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" }, keyMaterial, 256);
const b64 = (buf) => Buffer.from(buf).toString("base64");
console.log(`pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(bits)}`);
