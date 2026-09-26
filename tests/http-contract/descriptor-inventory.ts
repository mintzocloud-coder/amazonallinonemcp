/**
 * Static descriptor inventory helpers for the HTTP-contract forever guard.
 *
 * The runtime inventory (all-operations.ts) collects exported descriptor
 * constants; these helpers scan the TypeScript sources directly so the guard
 * can also catch a source module whose descriptors were never wired into the
 * runtime aggregator.
 *
 * Uses the TypeScript compiler AST (already a devDependency) — not regexes —
 * so new descriptor declaration shapes fail loudly instead of slipping past.
 */
import ts from 'typescript';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SOURCE_DIRS = ['src/domains', 'src/ads'];

export function sourceFiles(): string[] {
  const files: string[] = [];
  for (const dir of SOURCE_DIRS) {
    for (const f of readdirSync(dir)) {
      if (f.endsWith('.ts')) files.push(join(dir, f));
    }
  }
  return files.sort();
}

/**
 * Path-template shape matcher shared by the guard: converts a registry path
 * template like `/orders/{orderId}` into a RegExp that a resolved path must
 * satisfy.
 */
export function pathTemplateToRegExp(template: string): RegExp {
  const parts = template.split(/(\{[^}]+\})/g);
  const rx = parts
    .map((part) =>
      part.startsWith('{') ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    )
    .join('');
  return new RegExp('^' + rx + '$');
}

// ---------------------------------------------------------------------------
// Pre-existing-test coverage detector
//
// The guard credits a focused test file with contract coverage for an
// operation ONLY when the file structurally demonstrates a genuine
// mock-backed HTTP assertion:
//
//   (a) the file creates an HTTP mock (`vi.fn()` / the repo's `mockRequest`
//       helper, or a local helper that builds one),
//   (b) the mock is wired into a service under test (passed to a `new
//       Service(...)` constructor or service factory) AND a method is invoked
//       on that service — i.e. the captured calls can only come from the
//       service under test, and
//   (c) the method+path assertions are made on expressions that derive from
//       the mock's captured calls (`<mock>.mock.calls[...]`), either directly
//       or through a variable/destructuring alias bound to a mock-calls
//       expression.
//
// An evasion that merely writes
//   `expect(plainObject.method).toBe('GET'); expect(plainObject.path).toBe('/x');`
// without ever creating a mock, invoking a service, or touching
// `.mock.calls` is REJECTED by (a)/(b)/(c).
// ---------------------------------------------------------------------------

export interface ContractInfo {
  method: string;
  path: string;
}

function isMockFactoryCall(node: ts.Node): boolean {
  if (!ts.isCallExpression(node)) return false;
  const callee = node.expression;
  return (
    (ts.isPropertyAccessExpression(callee) &&
      callee.name.text === 'fn' &&
      ts.isIdentifier(callee.expression) &&
      callee.expression.text === 'vi') ||
    (ts.isIdentifier(callee) && callee.text === 'mockRequest')
  );
}

function subtreeHas(node: ts.Node, pred: (n: ts.Node) => boolean): boolean {
  let hit = false;
  const visit = (n: ts.Node): void => {
    if (hit) return;
    if (pred(n)) {
      hit = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return hit;
}

/** Matches `<anything>.mock.calls` — the captured-calls accessor on a mock. */
function isMockCallsAccess(n: ts.Node): boolean {
  return (
    ts.isPropertyAccessExpression(n) &&
    n.name.text === 'calls' &&
    ts.isPropertyAccessExpression(n.expression) &&
    n.expression.name.text === 'mock'
  );
}

function boundIdentifiers(name: ts.BindingName, out: string[]): void {
  if (ts.isIdentifier(name)) {
    out.push(name.text);
  } else {
    for (const el of name.elements) {
      if (!ts.isOmittedExpression(el)) boundIdentifiers(el.name, out);
    }
  }
}

/** Unwrap property/element/paren/as/non-null chains to the root identifier. */
function rootIdentifier(expr: ts.Expression): ts.Identifier | undefined {
  let e: ts.Expression = expr;
  while (true) {
    if (
      ts.isPropertyAccessExpression(e) ||
      ts.isElementAccessExpression(e)
    ) {
      e = e.expression;
    } else if (
      ts.isParenthesizedExpression(e) ||
      ts.isAsExpression(e) ||
      ts.isNonNullExpression(e) ||
      ts.isSatisfiesExpression(e)
    ) {
      e = e.expression;
    } else {
      break;
    }
  }
  return ts.isIdentifier(e) ? e : undefined;
}

interface FileScanResult {
  /** op id -> test file that genuinely covers it */
  covered: Map<string, string>;
}

/**
 * Scan every tests/**\/*.test.ts (except tests/http-contract) for genuine
 * mock-backed method+path assertions, and map each one to the registry
 * contract ids it covers.
 */
export function extractPreExistingContractCoverage(
  contracts: Record<string, ContractInfo>
): Map<string, string> {
  const covered = new Map<string, string>();

  const collectTests = (dir: string): string[] => {
    const out: string[] = [];
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, f.name);
      if (f.isDirectory()) {
        if (f.name === 'http-contract') continue;
        out.push(...collectTests(p));
      } else if (f.name.endsWith('.test.ts')) {
        out.push(p);
      }
    }
    return out;
  };

  for (const testFile of collectTests('tests')) {
    const perFile = scanTestFile(testFile, contracts);
    for (const [id, f] of perFile.covered) {
      if (!covered.has(id)) covered.set(id, f);
    }
  }
  return covered;
}

function scanTestFile(
  testFile: string,
  contracts: Record<string, ContractInfo>
): FileScanResult {
  const covered = new Map<string, string>();
  const src = readFileSync(testFile, 'utf8');
  const sf = ts.createSourceFile(testFile, src, ts.ScriptTarget.Latest, true);

  // Local helper functions that build an HTTP mock (e.g. `mockClient()`).
  const mockHelperFns = new Set<string>();
  // Identifiers that hold (or forward) an HTTP mock.
  const mockCarriers = new Set<string>();
  // Identifiers bound to a constructed service wired to a mock.
  const serviceVars = new Set<string>();
  // Identifiers bound (directly or via destructuring) to a mock-calls
  // expression, e.g. `const [op] = request.mock.calls[0];`
  const callAliases = new Set<string>();

  const visitDecls = (node: ts.Node): void => {
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      node.body &&
      subtreeHas(node.body, isMockFactoryCall)
    ) {
      mockHelperFns.add(node.name.text);
    }
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) ||
        ts.isFunctionExpression(node.initializer)) &&
      ts.isIdentifier(node.name) &&
      subtreeHas(node.initializer.body, isMockFactoryCall)
    ) {
      mockHelperFns.add(node.name.text);
    }
    if (ts.isVariableDeclaration(node) && node.initializer) {
      const bound: string[] = [];
      boundIdentifiers(node.name, bound);
      if (subtreeHas(node.initializer, isMockFactoryCall)) {
        for (const b of bound) mockCarriers.add(b);
      } else if (
        ts.isCallExpression(node.initializer) &&
        ts.isIdentifier(node.initializer.expression) &&
        mockHelperFns.has(node.initializer.expression.text)
      ) {
        // `const c2 = mockClient(...)` or `const { request } = mockClient(...)`
        // — the whole returned object forwards the mock.
        for (const b of bound) mockCarriers.add(b);
      }
      if (subtreeHas(node.initializer, isMockCallsAccess)) {
        for (const b of bound) callAliases.add(b);
      }
      if (
        ts.isIdentifier(node.name) &&
        (ts.isNewExpression(node.initializer) ||
          ts.isCallExpression(node.initializer)) &&
        subtreeHas(
          node.initializer,
          (n) => ts.isIdentifier(n) && mockCarriers.has(n.text)
        )
      ) {
        serviceVars.add(node.name.text);
      }
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isIdentifier(node.left) &&
      subtreeHas(node.right, isMockFactoryCall)
    ) {
      mockCarriers.add(node.left.text);
    }
    ts.forEachChild(node, visitDecls);
  };
  visitDecls(sf);

  // (b) the service under test must actually be invoked with the mock wired
  // in; otherwise the captured calls could not come from the service.
  const invoked = subtreeHas(
    sf,
    (n) =>
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      ts.isIdentifier(n.expression.expression) &&
      serviceVars.has(n.expression.expression.text)
  );
  if (mockCarriers.size === 0 || !invoked) return { covered };

  // (c) collect method+path assertions made on mock-captured-call expressions,
  // grouped by enclosing it/test block + subject expression.
  interface Group {
    methods: string[];
    paths: string[];
  }
  const groups = new Map<string, Group>();
  // Stack of enclosing it()/test() call nodes, for grouping.
  const itStack: ts.CallExpression[] = [];

  const visitAsserts = (node: ts.Node): void => {
    const isItCall =
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      (node.expression.text === 'it' || node.expression.text === 'test');
    if (isItCall) itStack.push(node);

    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'toBe' &&
      ts.isCallExpression(node.expression.expression) &&
      ts.isIdentifier(node.expression.expression.expression) &&
      node.expression.expression.expression.text === 'expect' &&
      node.expression.expression.arguments.length === 1 &&
      node.arguments.length === 1
    ) {
      const expectArg = node.expression.expression.arguments[0];
      const toBeArg = node.arguments[0];
      let kind: 'method' | 'path' | undefined;
      let subject: ts.Expression | undefined;
      if (
        ts.isPropertyAccessExpression(expectArg) &&
        (expectArg.name.text === 'method' || expectArg.name.text === 'path')
      ) {
        kind = expectArg.name.text as 'method' | 'path';
        subject = expectArg.expression;
      } else if (
        ts.isElementAccessExpression(expectArg) &&
        ts.isStringLiteralLike(expectArg.argumentExpression) &&
        (expectArg.argumentExpression.text === 'method' ||
          expectArg.argumentExpression.text === 'path')
      ) {
        kind = expectArg.argumentExpression.text as 'method' | 'path';
        subject = expectArg.expression;
      }
      if (kind && subject) {
        const fromMockCalls = subtreeHas(subject, isMockCallsAccess);
        const root = rootIdentifier(subject);
        const fromAlias = !!root && callAliases.has(root.text);
        if (fromMockCalls || fromAlias) {
          const literal =
            ts.isStringLiteral(toBeArg) ||
            ts.isNoSubstitutionTemplateLiteral(toBeArg)
              ? toBeArg.text
              : undefined;
          if (literal !== undefined) {
            const key = `${itStack.length ? itStack[itStack.length - 1].pos : -1}::${subject.getText(sf)}`;
            let g = groups.get(key);
            if (!g) {
              g = { methods: [], paths: [] };
              groups.set(key, g);
            }
            if (kind === 'method') g.methods.push(literal);
            else g.paths.push(literal);
          }
        }
      }
    }
    ts.forEachChild(node, visitAsserts);
    if (isItCall) itStack.pop();
  };
  visitAsserts(sf);

  for (const g of groups.values()) {
    // Pair method/path assertions positionally within the same test block
    // and subject (the common read/write test shape).
    const pairs = Math.min(g.methods.length, g.paths.length);
    for (let i = 0; i < pairs; i++) {
      const method = g.methods[i];
      const resolved = g.paths[i];
      for (const [id, expected] of Object.entries(contracts)) {
        if (
          expected.method === method &&
          pathTemplateToRegExp(expected.path).test(resolved)
        ) {
          covered.set(id, testFile);
        }
      }
    }
  }
  return { covered };
}


/** Descriptor IDs visible as string literals in `id:` properties or helper calls. */
const ID_LIKE = /^[a-zA-Z][\w-]*\.[\w.-]+$/;

function isIdLike(value: string): boolean {
  return ID_LIKE.test(value) && value.includes('.');
}

export interface StaticDescriptorId {
  id: string;
  file: string;
  /** true when the descriptor is built inside a method with a runtime path */
  dynamicPath: boolean;
}

interface HelperDef {
  name: string;
  /** id template; ${0}, ${1}, ... stand for positional parameters */
  idTemplate: string;
  /** default values for parameters, by position */
  defaults: Array<string | undefined>;
}

/**
 * Every descriptor ID declared in sources, mapped to its file. Helper-built
 * IDs (e.g. op('x', ...) with `id: \`prefix.${id}\``) are composed from the
 * helper's ID template, using parameter defaults where the call omits them.
 * Anything that cannot be resolved statically is returned in `unresolved`
 * so the guard fails loudly instead of silently missing a descriptor.
 */
export function extractStaticDescriptorIds(): {
  found: StaticDescriptorId[];
  unresolved: Array<{ file: string; detail: string }>;
} {
  const found: StaticDescriptorId[] = [];
  const unresolved: Array<{ file: string; detail: string }> = [];

  for (const file of sourceFiles()) {
    const src = readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
    const consts = new Map<string, string>();
    const helpers: HelperDef[] = [];

    for (const st of sf.statements) {
      if (ts.isVariableStatement(st)) {
        for (const decl of st.declarationList.declarations) {
          if (
            ts.isIdentifier(decl.name) &&
            decl.initializer &&
            (ts.isStringLiteral(decl.initializer) ||
              ts.isNoSubstitutionTemplateLiteral(decl.initializer))
          ) {
            consts.set(decl.name.text, decl.initializer.text);
          }
        }
      }
    }

    /**
     * Strict resolution: string literals, template expressions and
     * concatenations whose every part is a literal or a module-level string
     * constant. Returns undefined when anything is runtime-derived.
     */
    const resolve = (expr: ts.Expression): string | undefined => {
      if (
        ts.isStringLiteral(expr) ||
        ts.isNoSubstitutionTemplateLiteral(expr)
      ) {
        return expr.text;
      }
      if (ts.isIdentifier(expr)) return consts.get(expr.text);
      if (
        ts.isBinaryExpression(expr) &&
        expr.operatorToken.kind === ts.SyntaxKind.PlusToken
      ) {
        const left = resolve(expr.left);
        const right = resolve(expr.right);
        return left !== undefined && right !== undefined
          ? left + right
          : undefined;
      }
      if (ts.isTemplateExpression(expr)) {
        let out = expr.head.text;
        for (const span of expr.templateSpans) {
          const part = resolve(span.expression);
          if (part === undefined) return undefined;
          out += part + span.literal.text;
        }
        return out;
      }
      return undefined;
    };

    /**
     * Best-effort resolution for descriptor IDs: unresolvable identifiers
     * (e.g. runtime action names) become `*`, marking the ID dynamic.
     */
    const resolvePartial = (expr: ts.Expression): string | undefined => {
      if (
        ts.isStringLiteral(expr) ||
        ts.isNoSubstitutionTemplateLiteral(expr)
      ) {
        return expr.text;
      }
      if (ts.isIdentifier(expr)) return consts.get(expr.text) ?? '*';
      if (
        ts.isBinaryExpression(expr) &&
        expr.operatorToken.kind === ts.SyntaxKind.PlusToken
      ) {
        const left = resolvePartial(expr.left);
        const right = resolvePartial(expr.right);
        return left !== undefined && right !== undefined
          ? left + right
          : undefined;
      }
      if (ts.isTemplateExpression(expr)) {
        let out = expr.head.text;
        for (const span of expr.templateSpans) {
          const part = resolvePartial(span.expression);
          if (part === undefined) return undefined;
          out += part + span.literal.text;
        }
        return out;
      }
      return undefined;
    };

    // A descriptor helper is any module-level function/arrow whose body
    // builds an object literal with an `id:` property referencing at least
    // one of its parameters.
    const detectHelper = (
      name: string,
      params: readonly ts.ParameterDeclaration[],
      body: ts.Node | undefined
    ): void => {
      if (!body) return;
      const pnames = params.map((p) =>
        ts.isIdentifier(p.name) ? p.name.text : ''
      );
      const defaults = params.map((p) =>
        p.initializer ? resolve(p.initializer) : undefined
      );
      let template: string | undefined;
      const visitBody = (node: ts.Node): void => {
        if (template !== undefined) return;
        if (
          ts.isPropertyAssignment(node) &&
          ts.isIdentifier(node.name) &&
          node.name.text === 'id'
        ) {
          const init = node.initializer;
          if (
            ts.isStringLiteral(init) ||
            ts.isNoSubstitutionTemplateLiteral(init)
          ) {
            template = init.text;
          } else if (ts.isTemplateExpression(init)) {
            let out = init.head.text;
            let ok = true;
            let usesParam = false;
            for (const span of init.templateSpans) {
              if (ts.isIdentifier(span.expression)) {
                const pi = pnames.indexOf(span.expression.text);
                if (pi >= 0) {
                  out += '${' + pi + '}';
                  usesParam = true;
                } else {
                  const c = resolve(span.expression);
                  if (c === undefined) {
                    ok = false;
                    break;
                  }
                  out += c;
                }
              } else {
                ok = false;
                break;
              }
              out += span.literal.text;
            }
            if (ok && usesParam) template = out;
          }
          return;
        }
        ts.forEachChild(node, visitBody);
      };
      visitBody(body);
      if (template !== undefined) {
        helpers.push({ name, idTemplate: template, defaults });
      }
    };

    for (const st of sf.statements) {
      if (ts.isVariableStatement(st)) {
        for (const decl of st.declarationList.declarations) {
          if (
            ts.isIdentifier(decl.name) &&
            decl.initializer &&
            ts.isArrowFunction(decl.initializer)
          ) {
            detectHelper(
              decl.name.text,
              decl.initializer.parameters,
              decl.initializer.body
            );
          }
        }
      } else if (
        ts.isFunctionDeclaration(st) &&
        st.name &&
        st.body
      ) {
        detectHelper(st.name.text, st.parameters, st.body);
      }
    }
    const helperByName = new Map(helpers.map((h) => [h.name, h]));

    const visit = (node: ts.Node): void => {
      // Skip `id:` properties that live inside a helper definition itself.
      let p: ts.Node | undefined = node.parent;
      let insideHelperDef = false;
      while (p) {
        if (
          (ts.isFunctionDeclaration(p) &&
            p.name &&
            helperByName.has(p.name.text)) ||
          (ts.isVariableDeclaration(p) &&
            ts.isIdentifier(p.name) &&
            helperByName.has(p.name.text))
        ) {
          insideHelperDef = true;
          break;
        }
        p = p.parent;
      }

      if (
        !insideHelperDef &&
        ts.isObjectLiteralExpression(node)
      ) {
        // Only object literals with the descriptor shape (id + method +
        // path) are candidates; this skips payload fields like
        // `id:item.keywordId`.
        let idExpr: ts.Expression | undefined;
        let pathExpr: ts.Expression | undefined;
        for (const prop of node.properties) {
          if (
            ts.isPropertyAssignment(prop) &&
            ts.isIdentifier(prop.name)
          ) {
            if (prop.name.text === 'id') idExpr = prop.initializer;
            if (prop.name.text === 'path') pathExpr = prop.initializer;
          }
        }
        if (idExpr && pathExpr) {
          const id = resolvePartial(idExpr);
          const path = resolve(pathExpr);
          if (id === undefined) {
            unresolved.push({ file, detail: 'id: property' });
          } else if (isIdLike(id.replaceAll('*', 'x'))) {
            found.push({ id, file, dynamicPath: path === undefined || id.includes('*') });
          }
        }
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        helperByName.has(node.expression.text)
      ) {
        const helper = helperByName.get(node.expression.text)!;
        let composed = helper.idTemplate;
        let ok = true;
        composed = composed.replace(
          /\$\{(\d+)\}/g,
          (_m, n: string) => {
            const idx = Number(n);
            const arg = node.arguments[idx];
            const val =
              arg !== undefined
                ? resolve(arg)
                : helper.defaults[idx];
            if (val === undefined) {
              ok = false;
              return '';
            }
            return val;
          }
        );
        if (!ok) {
          unresolved.push({
            file,
            detail: `${helper.name}() arguments`,
          });
        } else if (isIdLike(composed)) {
          found.push({ id: composed, file, dynamicPath: false });
        } else {
          unresolved.push({
            file,
            detail: `${helper.name}() composed id ${composed}`,
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    for (const st of sf.statements) visit(st);
  }
  return { found, unresolved };
}
