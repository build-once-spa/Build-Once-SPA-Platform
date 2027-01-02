import type * as TsModule from 'typescript';
import { hasFreeReference, unwrapInitializer } from './tdzSelfRefHelper.ts';

const BOOT_PIPELINE_NAMES: ReadonlySet<string> = new Set(['createSpaBootPipeline', 'createBootPipeline']);
const BOOT_PHASE_NAMES: ReadonlySet<string> = new Set([
  'env',
  'prepare',
  'services',
  'mount',
  'preloadRoute',
  'start',
]);
const ALL_PIPELINE_PROPS: ReadonlySet<string> = new Set([...BOOT_PHASE_NAMES, 'dispose']);

const isBootPipelineCall = (ts: typeof TsModule, node: TsModule.CallExpression): boolean => {
  if (ts.isIdentifier(node.expression)) return BOOT_PIPELINE_NAMES.has(node.expression.text);
  if (ts.isPropertyAccessExpression(node.expression)) return BOOT_PIPELINE_NAMES.has(node.expression.name.text);
  return false;
};

const isPageHideAddListener = (ts: typeof TsModule, node: TsModule.CallExpression): boolean => {
  if (!ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'addEventListener') {
    return false;
  }

  const firstArg = node.arguments[0];
  return Boolean(firstArg && ts.isStringLiteral(firstArg) && firstArg.text === 'pagehide');
};

const isDisposeCall = (ts: typeof TsModule, node: TsModule.CallExpression): boolean => {
  const callee = node.expression;
  if (ts.isIdentifier(callee)) return callee.text === 'disposePipeline';

  if (ts.isPropertyAccessExpression(callee)) {
    return callee.name.text === 'dispose' || callee.name.text === 'disposePipeline';
  }

  return false;
};

const getPropName = (ts: typeof TsModule, member: TsModule.ObjectLiteralElementLike): string | undefined => {
  if ((ts.isPropertyAssignment(member) || ts.isMethodDeclaration(member)) && ts.isIdentifier(member.name)) {
    return member.name.text;
  }
  return undefined;
};

const isOnDisposeCall = (ts: typeof TsModule, node: TsModule.CallExpression): boolean => {
  if (ts.isIdentifier(node.expression)) return node.expression.text === 'onDispose';
  if (ts.isPropertyAccessExpression(node.expression)) return node.expression.name.text === 'onDispose';
  return false;
};

const scanBootPhaseNode = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  phaseRoot: TsModule.Node,
  phaseName: string,
  hits: string[],
): void => {
  const walkPhase = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

    if (ts.isCallExpression(node)) {
      if (isOnDisposeCall(ts, node)) return;

      if (isPageHideAddListener(ts, node)) {
        hits.push(
          `${relPath}:${line}: duplicate pagehide listener inside boot pipeline "${phaseName}" phase; the pipeline owns pagehide disposal (RFC-001-SINGLE-LIFECYCLE-OWNER)`,
        );
      } else if (phaseName !== 'dispose' && isDisposeCall(ts, node)) {
        hits.push(
          `${relPath}:${line}: inverted/premature ${node.expression.getText(sf)}() inside boot pipeline "${phaseName}" phase (RFC-001-SINGLE-LIFECYCLE-OWNER)`,
        );
      }
    }

    ts.forEachChild(node, walkPhase);
  };

  walkPhase(phaseRoot);
};

/** Flags self-referential initializer TDZ closures and inverted/duplicate boot pipeline disposal (`RFC-001-SINGLE-LIFECYCLE-OWNER`). */
export const checkSingleLifecycleOwner = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  isTest: boolean,
): string[] => {
  if (isTest) return [];

  const hits: string[] = [];
  const pageHideDisposeLines: number[] = [];

  const visit = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isVariableDeclarationList(node.parent) &&
      (node.parent.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let)) !== 0
    ) {
      const unwrapped = unwrapInitializer(ts, node.initializer);
      const isCallOrNew = ts.isCallExpression(unwrapped) || ts.isNewExpression(unwrapped);

      if (hasFreeReference(ts, unwrapped, node.name.text, isCallOrNew)) {
        hits.push(
          `${relPath}:${line}: self-referential initializer for "${node.name.text}" creates a TDZ closure hazard (RFC-001-SINGLE-LIFECYCLE-OWNER)`,
        );
      }
    }

    if (ts.isCallExpression(node) && isBootPipelineCall(ts, node)) {
      const firstArg = node.arguments[0];
      if (firstArg && ts.isObjectLiteralExpression(firstArg)) {
        for (const prop of firstArg.properties) {
          const propName = getPropName(ts, prop);
          if (propName && ALL_PIPELINE_PROPS.has(propName)) {
            scanBootPhaseNode(ts, sf, relPath, prop, propName, hits);
          }
        }
      }
    }

    if (ts.isCallExpression(node) && isPageHideAddListener(ts, node)) {
      let callsDispose = false;
      const checkDispose = (inner: TsModule.Node): void => {
        if (ts.isCallExpression(inner) && isDisposeCall(ts, inner)) callsDispose = true;
        if (!callsDispose) ts.forEachChild(inner, checkDispose);
      };

      if (node.arguments[1]) checkDispose(node.arguments[1]);
      if (callsDispose) pageHideDisposeLines.push(line);
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);

  for (const dupLine of pageHideDisposeLines.slice(1)) {
    hits.push(
      `${relPath}:${dupLine}: duplicate pagehide -> dispose() registration in same module (RFC-001-SINGLE-LIFECYCLE-OWNER)`,
    );
  }

  return hits;
};
