import * as zlib from "zlib";

/**
 * A `.m3e` file: one M3E Canvas design, as pretty JSON so git can diff it.
 *
 *   { "kind": "m3e-canvas-file", "version": 1, "doc": <Doc>, "before": <Doc> }
 *
 * `doc` is the upstream document unchanged (what its own "project file" export holds);
 * `before` is the design an AI draft replaced, present only while the draft is under review.
 * The app migrates older documents itself when it opens them.
 */
export const FILE_KIND = "m3e-canvas-file";
export const FILE_VERSION = 1;

/** the upstream document; the extension only checks the outline the app relies on */
export type Doc = { groups: unknown[]; frames: unknown[]; title?: string; [key: string]: unknown };

export type Design = { doc: Doc | null; before: Doc | null };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export const isDoc = (v: unknown): v is Doc => isRecord(v) && Array.isArray(v.groups) && Array.isArray(v.frames);

export class M3eFormatError extends Error {}

/**
 * Reads a file's text. Accepts, besides a `.m3e`:
 *   - an upstream project file (a bare document),
 *   - an upstream backup holding exactly one project.
 * An empty file is a new design: the app seeds it when it opens.
 */
export function parseDesign(text: string): Design {
  if (text.trim() === "") return { doc: null, before: null };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    throw new M3eFormatError(`not JSON: ${(e as Error).message}`);
  }
  if (isRecord(value) && value.kind === FILE_KIND) {
    if (typeof value.version !== "number" || value.version > FILE_VERSION) {
      throw new M3eFormatError(`made by a newer version of the extension (file version ${String(value.version)})`);
    }
    if (value.doc !== null && !isDoc(value.doc)) throw new M3eFormatError("doc is not an M3E Canvas design");
    return { doc: (value.doc as Doc | null) ?? null, before: isDoc(value.before) ? value.before : null };
  }
  if (isDoc(value)) return { doc: value, before: null };
  if (isRecord(value) && value.kind === "m3e-canvas-projects" && Array.isArray(value.projects)) {
    const docs = value.projects.map((p) => (isRecord(p) ? p.doc : null)).filter(isDoc);
    if (docs.length === 1) return { doc: docs[0], before: null };
    throw new M3eFormatError(`a backup of ${docs.length} projects: a .m3e file holds one design`);
  }
  throw new M3eFormatError("not an M3E Canvas design");
}

/** The file's text. The same design always gives the same text, so an unchanged design
 *  never looks edited and a change shows in git as the lines it touched. */
export function serializeDesign(design: Design): string {
  const out: Record<string, unknown> = { kind: FILE_KIND, version: FILE_VERSION, doc: design.doc };
  if (design.before) out.before = design.before;
  return JSON.stringify(out, null, 2) + "\n";
}

/** The design a share link carries (`#docz=` deflated base64url, or `#doc=` plain JSON),
 *  or null when the text holds no link with a design in it. */
export function designFromShareLink(link: string): Doc | null {
  const at = link.indexOf("#");
  if (at < 0) return null;
  const params = new URLSearchParams(link.slice(at + 1));
  try {
    let json: string | null = null;
    const packed = params.get("docz");
    if (packed) {
      const b64 = packed.replace(/-/g, "+").replace(/_/g, "/");
      json = zlib.inflateRawSync(Buffer.from(b64, "base64")).toString("utf8");
    } else {
      json = params.get("doc");
    }
    if (!json) return null;
    const value: unknown = JSON.parse(json);
    return isDoc(value) ? value : null;
  } catch {
    return null;
  }
}
