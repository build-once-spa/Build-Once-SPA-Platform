import type * as TsModule from 'typescript';

type GlobalTarget = 'window' | 'document';

interface ListenerCallInfo {
  readonly target: GlobalTarget;
  readonly eventName: string | undefined;
  readonly line: number;
  readonly exprText: string;
}

const getGlobalTarget = (ts: typeof TsModule, expr: TsModule.Expression): GlobalTarget | undefined => {
  if (ts.isIdentifier(expr) && (expr.text === 'window' || expr.text === 'document')) {
    return expr.text;
  }
  return undefined;
};

const getListenerMethodInfo = (
  ts: typeof TsModule,
  node: TsModule.CallExpression,
): { target: GlobalTarget; method: 'addEventListener' | 'removeEventListener'; eventName: string | undefined } | undefined => {
  if (!ts.isPropertyAccessExpression(node.expression)) return undefined;

  const method = node.expression.name.text;
  if (method !== 'addEventListener' && method !== 'removeEventListener') return undefined;

  const target = getGlobalTarget(ts, node.expression.expression);
  if (!target) return undefined;

  const firstArg = node.arguments[0];
  const eventName = firstArg && ts.isStringLiteral(firstArg) ? firstArg.text : undefined;

  return { target, method, eventName };
};

const objectHasSelfCleanupOption = (ts: typeof TsModule, obj: TsModule.ObjectLiteralExpression): boolean => {
  for (const prop of obj.properties) {
    if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === 'signal') return true;

    if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name)) {
      if (prop.name.text === 'signal') return true;
      if (prop.name.text === 'once' && prop.initializer.kind === ts.SyntaxKind.TrueKeyword) return true;
    }
  }
  return false;
};

const collectSelfCleaningOptionVars = (ts: typeof TsModule, sf: TsModule.SourceFile): ReadonlySet<string> => {
  const vars = new Set<string>();

  const walk = (node: TsModule.Node): void => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer) &&
      objectHasSelfCleanupOption(ts, node.initializer)
    ) {
      vars.add(node.name.text);
    }

    ts.forEachChild(node, walk);
  };

  walk(sf);
  return vars;
};

const hasSelfCleanupArg = (
  ts: typeof TsModule,
  optionsArg: TsModule.Expression | undefined,
  selfCleaningVars: ReadonlySet<string>,
): boolean => {
  if (!optionsArg) return false;
  if (ts.isObjectLiteralExpression(optionsArg)) return objectHasSelfCleanupOption(ts, optionsArg);
  if (ts.isIdentifier(optionsArg)) return selfCleaningVars.has(optionsArg.text);
  return false;
};

const hasPairedRemove = (
  addCall: ListenerCallInfo,
  removes: readonly { target: GlobalTarget; eventName: string | undefined }[],
): boolean => {
  return removes.some(
    (rem) =>
      rem.target === addCall.target &&
      (addCall.eventName === undefined || rem.eventName === undefined || rem.eventName === addCall.eventName),
  );
};

/** Flags non-test `window.addEventListener` / `document.addEventListener` calls lacking paired `removeEventListener`, `{ signal }`, or `{ once: true }` (`RFC-001-PAIRED-GLOBAL-LISTENERS`). */
export const checkPairedGlobalListeners = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  isTest: boolean,
): string[] => {
  if (isTest) return [];

  const selfCleaningVars = collectSelfCleaningOptionVars(ts, sf);
  const unpairedCandidates: ListenerCallInfo[] = [];
  const removes: { target: GlobalTarget; eventName: string | undefined }[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isCallExpression(node)) {
      const info = getListenerMethodInfo(ts, node);

      if (info && info.method === 'removeEventListener') {
        removes.push({ target: info.target, eventName: info.eventName });
      } else if (info && !hasSelfCleanupArg(ts, node.arguments[2], selfCleaningVars)) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        const eventLabel = info.eventName ? `'${info.eventName}'` : (node.arguments[0]?.getText(sf) ?? 'event');
        unpairedCandidates.push({
          target: info.target,
          eventName: info.eventName,
          line,
          exprText: `${info.target}.addEventListener(${eventLabel})`,
        });
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);

  return unpairedCandidates
    .filter((addCall) => !hasPairedRemove(addCall, removes))
    .map(
      (addCall) =>
        `${relPath}:${addCall.line}: ${addCall.exprText} has no paired removeEventListener, { signal }, or { once: true } cleanup (RFC-001-PAIRED-GLOBAL-LISTENERS)`,
    );
};
