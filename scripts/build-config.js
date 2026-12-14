const fs = require("fs");
const path = require("path");

const root = process.cwd();
const outDir = path.join(root, "dist");
const apiKey = process.env.OPENWEATHER_API_KEY || "";

// Recria a pasta de saída a cada build.
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// Copia apenas os ficheiros necessários para o site.
for (const file of ["index.html", "style.css", "script.js"]) {
    fs.copyFileSync(path.join(root, file), path.join(outDir, file));
}

// Gera o config.js com a chave guardada nas variáveis de ambiente da Vercel.
const config = [
    "// Ficheiro gerado automaticamente durante o build da Vercel.",
    `window.OPENWEATHER_API_KEY = ${JSON.stringify(apiKey)};`,
    ""
].join("\n");

fs.writeFileSync(path.join(outDir, "config.js"), config, "utf8");

if (!apiKey) {
    console.warn(
        "[build-config] AVISO: a variável OPENWEATHER_API_KEY não está definida. " +
        "O site será publicado sem chave e não conseguirá obter dados."
    );
} else {
    console.log("[build-config] config.js gerado com a chave da variável de ambiente.");
}
