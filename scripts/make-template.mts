/**
 * Gera a planilha-modelo do catálogo (public/modelo-catalogo-starfil.xlsx).
 * Uso: npm run template [caminho-de-saída]
 */
import ExcelJS from "exceljs";
import path from "node:path";

const out = process.argv[2] ?? path.join(process.cwd(), "public", "modelo-catalogo-starfil.xlsx");
const wb = new ExcelJS.Workbook();
wb.creator = "Starfil";

const HEAD = { font: { bold: true, color: { argb: "FFFFFFFF" } }, fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF17181A" } } } as const;
const NOTE = { font: { italic: true, color: { argb: "FF5C5A55" } } } as const;

function sheet(name: string, title: string, cols: { h: string; w: number }[], rows: (string | number)[][]) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 2 }] });
  ws.addRow([title]).font = NOTE.font;
  const hr = ws.addRow(cols.map((c) => c.h));
  hr.eachCell((c) => {
    c.font = HEAD.font;
    c.fill = HEAD.fill;
  });
  cols.forEach((c, i) => (ws.getColumn(i + 1).width = c.w));
  rows.forEach((r) => ws.addRow(r));
  return ws;
}

// ---------- Instruções ----------
const ins = wb.addWorksheet("LEIA-ME");
ins.getColumn(1).width = 110;
[
  ["Planilha-modelo do catálogo Starfil"],
  [""],
  ["1. APLICAÇÕES (abas AUTO, CAMINHÃO, ONIBUS, TRATOR, COLHEITADEIRA)"],
  ["   Mesmo formato da planilha que está hoje no site. Uma linha por veículo; em cada coluna de filtro, o código Starfil usado nele."],
  ["   A linha 1 é livre (título). O cabeçalho fica na linha 2. A importação substitui todas as aplicações."],
  ["   ANO DE / ATÉ: ano com 4 dígitos (2012) ou mês/ano (03/2012). ATÉ vazio ou > significa 'até hoje'."],
  ["   COMBUSTÍVEL é o tipo (Flex, Diesel...). COMBUSTÍVEL2 é o código do filtro de combustível."],
  ["   LOCAL AR CABINE: letra do local do filtro de cabine, se houver."],
  ["   Toda aba precisa da coluna MONTADORA (a aba TRATOR atual não tem)."],
  [""],
  ["2. PRODUTOS: um filtro por linha. TIPO: ar, ar segurança, cabine, óleo, combustível, direção ou kit."],
  ["   STATUS: em linha, lançamento, fora de linha ou em desenvolvimento. SUBSTITUÍDO POR: código que substitui um fora de linha."],
  [""],
  ["3. ESPECIFICAÇÕES: um filtro por linha. Cada coluna depois de CÓDIGO vira uma especificação no site."],
  ["   Pode criar colunas novas à vontade. A unidade vai entre parênteses no cabeçalho: ALTURA (mm)."],
  [""],
  ["4. EQUIVALÊNCIAS: uma equivalência por linha. TIPO: concorrente (Mann, Tecfil, Fram...) ou original (número da montadora)."],
  ["   Um filtro pode ter quantas linhas precisar."],
  [""],
  ["Os códigos podem ser escritos com ou sem espaço, ponto, hífen ou barra: o sistema reconhece FPL-2204 e FPL2204 como o mesmo."],
  ["As linhas de exemplo (códigos EX001 a EX004 e os veículos das abas de aplicação) devem ser apagadas antes de importar."],
].forEach(([t], i) => {
  const r = ins.addRow([t]);
  if (i === 0) r.font = { bold: true, size: 14 };
  else if (/^\d\./.test(t)) r.font = { bold: true };
});

// ---------- Aplicações ----------
const APP_COLS = [
  { h: "MONTADORA", w: 18 },
  { h: "MODELO", w: 24 },
  { h: "MOTOR", w: 18 },
  { h: "ANO DE", w: 9 },
  { h: "ATÉ", w: 9 },
  { h: "DESCRIÇÃO", w: 32 },
  { h: "COMBUSTÍVEL", w: 13 },
  { h: "LOCAL AR CABINE", w: 10 },
  { h: "AR CABINE", w: 11 },
  { h: "AR PRIMÁRIO", w: 12 },
  { h: "AR SEGURANÇA", w: 13 },
  { h: "LUBRIFICANTE", w: 13 },
  { h: "COMBUSTÍVEL2", w: 13 },
  { h: "DIREÇÃO", w: 10 },
  { h: "KIT", w: 10 },
];
const T = "Aplicações: uma linha por veículo, código Starfil em cada coluna de filtro";
sheet("AUTO", T, APP_COLS, [
  ["VOLKSWAGEN", "Gol", "1.0 8V 76cv", 2011, 2015, "G5 / G6 - mecânico", "Flex", "A", "FAC204", "FPL2204", "", "FLB1081i", "FC55i", "", ""],
  ["FIAT", "Linea", "1.8 16V", "09/2010", 2016, "E-torq Dualogic", "Flex", "A", "FAC106", "FPL2228", "", "FLO891i", "FC47/1i", "", ""],
]);
sheet("CAMINHÃO", T, APP_COLS, [
  ["MERCEDES BENZ", "AXOR 2533", "OM 926 LA 286cv", 2012, ">", "BlueTec 5", "Diesel", "", "", "FRP148", "", "FLO116", "FCD2018", "FH36", ""],
]);
sheet("ONIBUS", T, APP_COLS, [
  ["SCANIA", "K113", "DSC11-21 / DSC11-23", 1997, ">", "", "Diesel", "", "", "FPA184", "FSR840", "", "FBC420i", "FH36", ""],
]);
sheet("TRATOR", T, APP_COLS, [
  ["MASSEY FERGUSON", "MF4780", "Scania D11", 1984, ">", "", "Diesel", "", "", "FPA184", "FSR840", "", "", "", ""],
]);
sheet("COLHEITADEIRA", T, APP_COLS, [
  ["JOHN DEERE", "W650", "6090HZ", 2008, ">", "", "Diesel", "", "", "FRP3530", "FSR530", "FLO2005", "", "", ""],
]);

// ---------- Produtos ----------
sheet(
  "PRODUTOS",
  "Produtos: um filtro por linha",
  [
    { h: "CÓDIGO", w: 14 },
    { h: "TIPO", w: 16 },
    { h: "DESCRIÇÃO", w: 50 },
    { h: "STATUS", w: 18 },
    { h: "SUBSTITUÍDO POR", w: 17 },
    { h: "EAN", w: 16 },
  ],
  [
    ["EX001", "ar", "Exemplo: filtro de ar do motor, painel", "em linha", "", ""],
    ["EX002", "óleo", "Exemplo: filtro de óleo blindado", "lançamento", "", ""],
    ["EX003", "combustível", "Exemplo: substituído pelo EX004", "fora de linha", "EX004", ""],
  ],
);

// ---------- Especificações ----------
sheet(
  "ESPECIFICAÇÕES",
  "Especificações: cada coluna depois de CÓDIGO vira um campo no site; unidade entre parênteses",
  [
    { h: "CÓDIGO", w: 14 },
    { h: "ALTURA (mm)", w: 13 },
    { h: "DIÂMETRO EXTERNO (mm)", w: 22 },
    { h: "DIÂMETRO INTERNO (mm)", w: 22 },
    { h: "COMPRIMENTO (mm)", w: 17 },
    { h: "LARGURA (mm)", w: 14 },
    { h: "ROSCA", w: 14 },
    { h: "VÁLVULA ANTIRRETORNO", w: 21 },
    { h: "VÁLVULA DE ALÍVIO", w: 18 },
    { h: "PESO (kg)", w: 10 },
  ],
  [
    ["EX001", 50, "", "", 240, 180, "", "", "", 0.2],
    ["EX002", 80, 76, 62, "", "", "3/4\"-16 UNF", "sim", "sim", 0.3],
  ],
);

// ---------- Equivalências ----------
sheet(
  "EQUIVALÊNCIAS",
  "Equivalências: uma por linha; TIPO = concorrente ou original",
  [
    { h: "CÓDIGO STARFIL", w: 16 },
    { h: "MARCA", w: 18 },
    { h: "CÓDIGO DA MARCA", w: 20 },
    { h: "TIPO", w: 14 },
  ],
  [
    ["EX002", "Marca A", "A-123", "concorrente"],
    ["EX002", "Marca B", "B 456/1", "concorrente"],
    ["EX002", "Volkswagen", "000 000 000 X", "original"],
  ],
);

await wb.xlsx.writeFile(out);
console.log(`Modelo gerado em ${out}`);
