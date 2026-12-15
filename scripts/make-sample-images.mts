/** Gera imagens de exemplo em fixtures/ftp para testar a sincronização. Uso: npm run fixture:images */
import sharp from "sharp";
const files: [string, string][] = [
  ["FPL2204.jpg", "#C8102E"],
  ["FPL2204_2.jpg", "#B30F28"],
  ["fc47-1i.JPG", "#17181A"],
  ["FC47-1i_desenho.png", "#5C5A55"],
  ["XYZ999.jpg", "#F5A800"],
];
for (const [name, color] of files) {
  const label = name.replace(/\.[^.]+$/, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="100%" height="100%" fill="#F4F2EE"/><rect x="420" y="180" width="360" height="540" rx="40" fill="${color}"/><text x="600" y="820" font-family="sans-serif" font-size="56" text-anchor="middle" fill="#17181A">${label}</text></svg>`;
  const img = sharp(Buffer.from(svg));
  await (name.endsWith(".png") ? img.png() : img.jpeg({ quality: 80 })).toFile(`fixtures/ftp/${name}`);
}
console.log(`${files.length} imagens em fixtures/ftp`);
