// Lists every t("...") text and every backend error that has no Hindi in
// src/constant/translations, and fails if there is one. Run: npm run check:hindi
//
// It reads the text inside t(...), including both sides of a condition. It can't
// follow a variable, as in t(label): keep those labels in hi.ts by hand.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const parse = (file) =>
  ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

function visit(node, onNode) {
  onNode(node);
  ts.forEachChild(node, (child) => visit(child, onNode));
}

/** The texts an expression can turn out to be, as far as the code shows them. */
function textsOf(node) {
  if (ts.isStringLiteralLike(node)) return [node];
  if (ts.isParenthesizedExpression(node)) return textsOf(node.expression);
  if (ts.isConditionalExpression(node)) return [...textsOf(node.whenTrue), ...textsOf(node.whenFalse)];
  if (ts.isBinaryExpression(node) && ["??", "||"].includes(node.operatorToken.getText())) {
    return [...textsOf(node.left), ...textsOf(node.right)];
  }
  return [];
}

function keysOf(file) {
  const keys = new Set();
  visit(parse(join(root, "src/constant/translations", file)), (node) => {
    if (ts.isPropertyAssignment(node) && ts.isStringLiteralLike(node.initializer) && node.initializer.text.trim()) {
      keys.add(node.name.text);
    }
  });
  return keys;
}
const translated = keysOf("hi.ts");
const translatedCodes = keysOf("hiErrors.ts");

const missing = new Map();
let checked = 0;
for (const name of readdirSync(join(root, "src"), { recursive: true })) {
  if (!/\.tsx?$/.test(name)) continue;
  const file = join(root, "src", name);
  const source = parse(file);
  visit(source, (node) => {
    if (!ts.isCallExpression(node) || node.expression.getText() !== "t" || !node.arguments[0]) return;
    for (const text of textsOf(node.arguments[0])) {
      if (!text.text) continue;
      checked += 1;
      if (translated.has(text.text) || missing.has(text.text)) continue;
      const line = source.getLineAndCharacterOfPosition(text.getStart()).line + 1;
      missing.set(text.text, `${relative(root, file)}:${line}`);
    }
  });
}

// new ConflictAppException("CODE", "message"): Hindi for the message or for the code.
const backend = join(root, "../backend/src");
const missingErrors = new Map();
let errorsChecked = 0;
for (const name of readdirSync(backend, { recursive: true })) {
  if (!name.endsWith(".ts") || name.endsWith(".spec.ts") || name.startsWith("scripts")) continue;
  visit(parse(join(backend, name)), (node) => {
    if (!ts.isNewExpression(node) || !node.expression.getText().endsWith("AppException")) return;
    const [code, message] = node.arguments;
    const messages = message ? textsOf(message) : [];
    const hasMessages = messages.length > 0 && messages.every((text) => translated.has(text.text));
    for (const { text } of textsOf(code)) {
      errorsChecked += 1;
      if (!hasMessages && !translatedCodes.has(text)) missingErrors.set(text, `backend/src/${name}`);
    }
  });
}

// A rename of t() or hi.ts must not turn this into a check that always passes.
if (checked === 0 || errorsChecked === 0 || translated.size === 0 || translatedCodes.size === 0) {
  console.error("Found nothing to check. Has t(), AppException or a translation file moved?");
  process.exit(1);
}
if (missing.size > 0) {
  console.error(`${missing.size} text(s) have no Hindi. Add them to src/constant/translations/hi.ts:\n`);
  for (const [text, place] of missing) console.error(`  ${JSON.stringify(text)}  (${place})`);
}
if (missingErrors.size > 0) {
  console.error(`${missingErrors.size} backend error(s) have no Hindi. Add them to src/constant/translations/hiErrors.ts:\n`);
  for (const [code, place] of missingErrors) console.error(`  ${code}  (${place})`);
}
if (missing.size + missingErrors.size > 0) process.exit(1);
console.log(`All ${checked} texts and ${errorsChecked} backend errors have Hindi.`);
