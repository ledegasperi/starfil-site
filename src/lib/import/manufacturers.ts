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
  "M.BENZ": "Mercedes-Benz",
  "M. BENZ": "Mercedes-Benz",
  "M BENZ": "Mercedes-Benz",
  "MERCEDES BENZ.": "Mercedes-Benz",
  "CAT": "Caterpillar",
  "J.I. CASE": "Case",
  "JI CASE": "Case",
  "CAOA CHERY": "Chery",
  "JAC MOTORS": "JAC",
  "MASSEY": "Massey Ferguson",
  "INGERSOLL RAND": "Ingersoll Rand",
  "INGERSOLL": "Ingersoll Rand",
  "INGERSOLL-RAND": "Ingersoll Rand",
  "NEWHOLLAND": "New Holland",
  "JONH DEERE": "John Deere",
  "SLC/JOHN DEERE": "John Deere",
  "VOLKS": "Volkswagen",
  "AGCO": "AGCO",
  "ATLAS-COPCO": "Atlas Copco",
  "ATLAS COPCO": "Atlas Copco",
  "VALMET/VALTRA": "Valtra",
  "CASE/CASE IH": "Case",
  "CASE IH": "Case",
  "FIATALLIS": "Fiat Allis",
  "FIAT ALLIS": "Fiat Allis",
};

/** Siglas que ficam em maiúsculas. */
const ACRONYMS = new Set(["BMW", "DAF", "MAN", "JAC", "BYD", "GWM", "CAOA", "AGCO", "JCB", "CBT", "SEAT", "MWM", "XCMG", "SDLG", "RAM"]);

/** Marcas de máquinas e veículos que costumam aparecer na primeira coluna das abas agrícolas. */
const KNOWN = new Set([
  ...Object.keys(CANONICAL),
  "AGRALE", "AUDI", "BMW", "CASE", "CATERPILLAR", "CHRYSLER", "DAF", "DODGE", "ENGESA", "FIAT", "FORD",
  "GURGEL", "HONDA", "HYUNDAI", "IVECO", "JAC", "JEEP", "KALMAR", "MAN", "MINI", "MITSUBISHI", "NISSAN",
  "PEUGEOT", "PORSCHE", "RENAULT", "SCANIA", "SEAT", "SUZUKI", "TOYOTA", "VALMET", "VALTRA", "VOLVO",
  "YANMAR", "KOMATSU", "JCB", "CBT", "AGCO", "LANDINI", "ADAMS", "ISUZU", "MARCOPOLO",
  "BYD", "CHERY", "GWM", "HAVAL", "JAC", "LIFAN", "RAM", "TROLLER", "XCMG", "SANY", "LIEBHERR", "CLARK",
  "HYSTER", "VOLARE", "NAVISTAR", "INTERNATIONAL", "FOTON", "SINOTRUK", "SHACMAN", "LAMBORGHINI", "STARA",
  "JACTO", "SDLG", "LIUGONG", "DOOSAN", "BOBCAT", "RANDON", "MICHIGAN", "TEREX", "CLAAS", "LOVOL", "DEUTZ", "KUBOTA",
  "LEXUS", "SUBARU", "SSANGYONG", "VOLKSWAGEN",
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
  const p = plain(name).replace(/\s*\/\s*/g, "/");
  if (CANONICAL[p]) return CANONICAL[p];
  return p
    .split(" ")
    .map((w) => (ACRONYMS.has(w) || w.length <= 2 ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(" ")
    // mantém a grafia original quando já vinha com caixa mista (ex.: "Não informada")
    .replace(/^.*$/, (t) => (name !== name.toUpperCase() ? name.trim() : t));
}

/**
 * Se o texto começa com uma montadora conhecida ("SCANIA 124", "M.BENZ L1218"),
 * devolve o nome oficial e o resto. Tenta primeiro os nomes mais longos.
 */
export function splitManufacturerPrefix(text: string): { manufacturer: string; rest: string } | null {
  const words = text.trim().split(/\s+/);
  for (let n = Math.min(3, words.length); n >= 1; n--) {
    const head = words.slice(0, n).join(" ");
    if (KNOWN.has(plain(head))) return { manufacturer: canonicalManufacturer(head), rest: words.slice(n).join(" ") };
  }
  return null;
}

/** Nomes que também são palavras comuns no texto de aplicação ("mini carregadeira"). */
const AMBIGUOUS_IN_TEXT = new Set(["MINI", "SEAT", "RAM", "CAT", "MB", "MF", "JD", "GM", "VW", "MAN", "INTERNATIONAL", "MICHIGAN"]);

/**
 * Montadoras citadas num texto livre ("CITROEN C3 1.2, C4 E PEUGEOT 208").
 * Procura nomes conhecidos em qualquer ponto do texto; siglas curtas só valem
 * no começo de um trecho ("VW: Gol", "MB : Accelo").
 */
export function manufacturersInText(text: string): Set<string> {
  const found = new Set<string>();
  const norm = plain(text).replace(/\bM\.\s?BENZ\b/g, "MERCEDES BENZ").replace(/\bJ\.\s?I\.\s?CASE\b/g, "CASE");
  for (const piece of norm.split(/[,;:.()]|\s+E\s+/)) {
    const words = piece.split(/[^A-Z0-9-]+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      for (let n = 3; n >= 1; n--) {
        if (i + n > words.length) continue;
        const head = words.slice(i, i + n).join(" ");
        if (!KNOWN.has(head)) continue;
        if (AMBIGUOUS_IN_TEXT.has(head) && i > 0) continue;
        found.add(canonicalManufacturer(head));
        i += n - 1;
        break;
      }
    }
  }
  return found;
}
