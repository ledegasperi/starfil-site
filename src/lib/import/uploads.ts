import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const dir = () => path.resolve(process.env.UPLOAD_DIR ?? "./.uploads");
const TOKEN_RE = /^[a-f0-9]{24}$/;

/** Guarda a planilha enviada até o usuário confirmar a importação. */
export async function savePendingUpload(name: string, data: ArrayBuffer) {
  const token = randomBytes(12).toString("hex");
  await mkdir(dir(), { recursive: true });
  await writeFile(path.join(dir(), `${token}.xlsx`), Buffer.from(data));
  await writeFile(path.join(dir(), `${token}.json`), JSON.stringify({ name }));
  return token;
}

export async function readPendingUpload(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  try {
    const [data, meta] = await Promise.all([
      readFile(path.join(dir(), `${token}.xlsx`)),
      readFile(path.join(dir(), `${token}.json`), "utf8"),
    ]);
    return { data, name: (JSON.parse(meta) as { name: string }).name };
  } catch {
    return null;
  }
}

export async function discardPendingUpload(token: string) {
  if (!TOKEN_RE.test(token)) return;
  await Promise.all([
    rm(path.join(dir(), `${token}.xlsx`), { force: true }),
    rm(path.join(dir(), `${token}.json`), { force: true }),
  ]);
}
