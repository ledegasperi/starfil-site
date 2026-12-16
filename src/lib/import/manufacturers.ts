/**
 * Nomes oficiais de montadora. A planilha usa grafias variadas ("GENERAL
 * MOTORS", "GM", "MERCEDES BENZ"); aqui todas viram uma só. A tabela de
 * apelidos do banco complementa esta lista e é mantida pelo admin.
 */
const CANONICAL: Record<string, string> = {
  "GM": "Chevrolet",
  "GENERAL MOTORS": "Chevrolet",
  "CHEVROLET": "Chevrolet",
  "VW": "Volkswagen",
  "VOLKSWAGEN": "Volkswagen",
  "MERCEDES BENZ": "Mercedes-Benz",
  "MERCEDES-BENZ": "Mercedes-Benz",
  "MB": "Mercedes-Benz",
  "CITROEN": "Citroën",
  "KIA MOTORS": "Kia",
  "KIA": "Kia",
  "MASSEY FERGUSON": "Massey Ferguson",
  "MF": "Massey Ferguson",
  "JOHN DEERE": "John Deere",
  "JD": "John Deere",
  "NEW HOLLAND": "New Holland",
  "LAND ROVER": "Land Rover",
  "ALFA ROMEO": "Alfa Romeo",
  "ASIA MOTORS": "Asia Motors",
  "SANTA MATILDE": "Santa Matilde",
  "MERCEDES BENS": "Mercedes-Benz",
  "MERCEDES": "Mercedes-Benz",
  "HOHN DEERE": "John Deere",
  "MASEY FERGUSON": "Massey Ferguson",
  "KIA MOTOR": "Kia",
  "INGERSOL RAND": "Ingersoll Rand",
  "GENERAL ELETRIC": "General Electric",
};

/** Siglas que ficam em maiúsculas. */
const ACRONYMS = new Set(["BMW", "DAF", "MAN", "JAC", "BYD", "GWM", "CAOA", "AGCO", "JCB", "CBT", "SEAT", "MWM"]);

/** Marcas de máquinas e veículos que costumam aparecer na primeira coluna das abas agrícolas. */
const KNOWN = new Set([
  ...Object.keys(CANONICAL),
  "AGRALE", "AUDI", "BMW", "CASE", "CATERPILLAR", "CHRYSLER", "DAF", "DODGE", "ENGESA", "FIAT", "FORD",
  "GURGEL", "HONDA", "HYUNDAI", "IVECO", "JAC", "JEEP", "KALMAR", "MAN", "MINI", "MITSUBISHI", "NISSAN",
  "PEUGEOT", "PORSCHE", "RENAULT", "SCANIA", "SEAT", "SUZUKI", "TOYOTA", "VALMET", "VALTRA", "VOLVO",
  "YANMAR", "KOMATSU", "JCB", "CBT", "AGCO", "LANDINI", "ADAMS", "ISUZU", "MARCOPOLO",
]);

function plain(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function isKnownManufacturer(name: string): boolean {
  return KNOWN.has(plain(name));
}

export function canonicalManufacturer(name: string): string {
  const p = plain(name);
  if (CANONICAL[p]) return CANONICAL[p];
  return p
    .split(" ")
    .map((w) => (ACRONYMS.has(w) || w.length <= 2 ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(" ")
    // mantém a grafia original quando já vinha com caixa mista (ex.: "Não informada")
    .replace(/^.*$/, (t) => (name !== name.toUpperCase() ? name.trim() : t));
}
