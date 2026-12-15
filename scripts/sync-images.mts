/**
 * Lê a pasta de imagens do FTP e atualiza o catálogo.
 * Uso: npm run images   (no servidor, rodar a cada 5 minutos pelo cron)
 */
import "dotenv/config";
import { syncImages } from "@/lib/images/sync";

const src = process.env.IMAGES_SOURCE_DIR;
const out = process.env.IMAGES_OUTPUT_DIR;
if (!src || !out) {
  console.error("Defina IMAGES_SOURCE_DIR (pasta do FTP) e IMAGES_OUTPUT_DIR (imagens otimizadas).");
  process.exit(1);
}
const r = await syncImages(src, out);
console.log(`Imagens: ${r.files} arquivo(s), ${r.created} nova(s), ${r.updated} alterada(s), ${r.removed} removida(s), ${r.orphans} sem produto.`);
process.exit(0);
