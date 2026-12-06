/**
 * Safe recursive-descent scientific calculator evaluator (DEG mode for UK KS3 Maths).
 * Supports +, -, *, /, ^, parentheses, unary minus, pi, sqrt, sin, cos, tan.
 * Never uses eval() or Function().
 */

type Token =
  | { type: "num"; value: number }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "^" }
  | { type: "fn"; value: "sin" | "cos" | "tan" | "sqrt" }
  | { type: "lparen" }
  | { type: "rparen" };

function tokenize(expr: string): Token[] | null {
  const s = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/\s+/g, "")
    .toLowerCase();

  if (!s) return null;

  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if ((ch >= "0" && ch <= "9") || ch === ".") {
      let end = i;
      let dots = 0;
      while (end < s.length && ((s[end] >= "0" && s[end] <= "9") || s[end] === ".")) {
        if (s[end] === ".") dots++;
        end++;
      }
      if (dots > 1) return null;
      const val = Number(s.slice(i, end));
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: "num", value: val });
      i = end;
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    if (ch === "(") {
      tokens.push({ type: "lparen" });
      i++;
      continue;
    }

    if (ch === ")") {
      tokens.push({ type: "rparen" });
      i++;
      continue;
    }

    if (s.startsWith("pi", i)) {
      const prev = tokens[tokens.length - 1];
      if (prev && (prev.type === "num" || prev.type === "rparen")) {
        tokens.push({ type: "op", value: "*" });
      }
      tokens.push({ type: "num", value: Math.PI });
      i += 2;
      continue;
    }

    let matchedFn: "sin" | "cos" | "tan" | "sqrt" | null = null;
    for (const fn of ["sqrt", "sin", "cos", "tan"] as const) {
      if (s.startsWith(fn, i)) {
        matchedFn = fn;
        i += fn.length;
        break;
      }
    }
    if (matchedFn) {
      const prev = tokens[tokens.length - 1];
      if (prev && (prev.type === "num" || prev.type === "rparen")) {
        tokens.push({ type: "op", value: "*" });
      }
      tokens.push({ type: "fn", value: matchedFn });
      continue;
    }

    return null;
  }

  return tokens;
}

export function evaluateScientificExpression(expression: string): number | null {
  const tokens = tokenize(expression);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (
      peek()?.type === "op" &&
      ((peek() as { type: "op"; value: string }).value === "+" ||
        (peek() as { type: "op"; value: string }).value === "-")
    ) {
      const op = (consume() as { type: "op"; value: "+" | "-" }).value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (
      peek()?.type === "op" &&
      ((peek() as { type: "op"; value: string }).value === "*" ||
        (peek() as { type: "op"; value: string }).value === "/")
    ) {
      const op = (consume() as { type: "op"; value: "*" | "/" }).value;
      const right = parsePower();
      if (op === "/" && right === 0) throw new Error("Division by zero");
      left = op === "*" ? left * right : left / right;
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === "op" && (peek() as { type: "op"; value: string }).value === "^") {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === "op" && (peek() as { type: "op"; value: string }).value === "-") {
      consume();
      return -parseUnary();
    }
    if (peek()?.type === "op" && (peek() as { type: "op"; value: string }).value === "+") {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error("Unexpected end");

    if (tok.type === "num") {
      consume();
      return tok.value;
    }

    if (tok.type === "fn") {
      consume();
      const arg = parseUnary();
      if (tok.value === "sqrt") {
        if (arg < 0) throw new Error("Negative sqrt");
        return Math.sqrt(arg);
      }
      const rad = (arg * Math.PI) / 180;
      if (tok.value === "sin") return Math.sin(rad);
      if (tok.value === "cos") return Math.cos(rad);
      return Math.tan(rad);
    }

    if (tok.type === "lparen") {
      consume();
      const val = parseExpression();
      if (peek()?.type !== "rparen") throw new Error("Missing )");
      consume();
      return val;
    }

    throw new Error("Unexpected token");
  }

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Number(result.toPrecision(12));
  } catch {
    return null;
  }
}
