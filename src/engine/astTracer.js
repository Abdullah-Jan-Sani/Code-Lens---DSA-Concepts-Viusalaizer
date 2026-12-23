import * as acorn from 'acorn';
import { generate } from 'astring';

const MAX_TICKS = 4000;
const MAX_STEPS = 2500;

function collectDeclaredNames(node, out = new Set()) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) collectDeclaredNames(item, out);
    return out;
  }

  switch (node.type) {
    case 'FunctionDeclaration':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
      if (node.id && node.id.name) out.add(node.id.name);
      for (const p of node.params || []) collectPatternNames(p, out);
      // Do not descend into nested function bodies for outer scope snapshot
      return out;
    case 'VariableDeclarator':
      collectPatternNames(node.id, out);
      break;
    case 'ClassDeclaration':
      if (node.id && node.id.name) out.add(node.id.name);
      return out;
    default:
      break;
  }

  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end') continue;
    const child = node[key];
    if (child && typeof child === 'object') {
      collectDeclaredNames(child, out);
    }
  }
  return out;
}

function collectPatternNames(pattern, out) {
  if (!pattern) return;
  switch (pattern.type) {
    case 'Identifier':
      out.add(pattern.name);
      break;
    case 'AssignmentPattern':
      collectPatternNames(pattern.left, out);
      break;
    case 'RestElement':
      collectPatternNames(pattern.argument, out);
      break;
    case 'ArrayPattern':
      for (const el of pattern.elements) collectPatternNames(el, out);
      break;
    case 'ObjectPattern':
      for (const prop of pattern.properties) {
        if (prop.type === 'RestElement') collectPatternNames(prop.argument, out);
        else collectPatternNames(prop.value, out);
      }
      break;
    default:
      break;
  }
}

function makeSnapshotArrow(namesSet) {
  const names = Array.from(namesSet).filter((n) => !n.startsWith('__cl_'));
  const properties = names.map((name) => ({
    type: 'TryStatement',
    block: {
      type: 'BlockStatement',
      body: [
        {
          type: 'ExpressionStatement',
          expression: {
            type: 'AssignmentExpression',
            operator: '=',
            left: {
              type: 'MemberExpression',
              object: { type: 'Identifier', name: '__cl_o' },
              property: { type: 'Literal', value: name },
              computed: true,
            },
            right: {
              type: 'CallExpression',
              callee: { type: 'Identifier', name: '__cl_cap' },
              arguments: [{ type: 'Identifier', name }],
            },
          },
        },
      ],
    },
    handler: {
      type: 'CatchClause',
      param: null,
      body: { type: 'BlockStatement', body: [] },
    },
    finalizer: null,
  }));

  return {
    type: 'ArrowFunctionExpression',
    params: [],
    expression: false,
    body: {
      type: 'BlockStatement',
      body: [
        {
          type: 'VariableDeclaration',
          kind: 'const',
          declarations: [
            {
              type: 'VariableDeclarator',
              id: { type: 'Identifier', name: '__cl_o' },
              init: { type: 'ObjectExpression', properties: [] },
            },
          ],
        },
        ...properties,
        {
          type: 'ReturnStatement',
          argument: { type: 'Identifier', name: '__cl_o' },
        },
      ],
    },
  };
}

function makeCallStmt(fnName, args) {
  return {
    type: 'ExpressionStatement',
    expression: {
      type: 'CallExpression',
      callee: { type: 'Identifier', name: fnName },
      arguments: args,
    },
  };
}

function ensureBlock(stmt) {
  if (!stmt) return null;
  if (stmt.type === 'BlockStatement') return stmt;
  return { type: 'BlockStatement', body: [stmt] };
}

function instrumentCode(source) {
  const ast = acorn.parse(source, { ecmaVersion: 2022, locations: true });
  const topNames = new Set();
  for (const stmt of ast.body) {
    collectDeclaredNames(stmt, topNames);
  }

  function transformExpr(expr) {
    if (!expr || typeof expr !== 'object') return expr;
    if (Array.isArray(expr)) return expr.map(transformExpr);

    if (expr.type === 'FunctionExpression' || expr.type === 'ArrowFunctionExpression') {
      return transformFunction(expr);
    }

    if (expr.type === 'ArrayExpression') {
      const cloned = { ...expr, elements: expr.elements.map((e) => (e ? transformExpr(e) : e)) };
      return {
        type: 'CallExpression',
        callee: { type: 'Identifier', name: '__cl_wrapArr' },
        arguments: [cloned],
      };
    }

    const out = { ...expr };
    for (const key of Object.keys(expr)) {
      if (key === 'loc' || key === 'start' || key === 'end') continue;
      const val = expr[key];
      if (val && typeof val === 'object') {
        out[key] = transformExpr(val);
      }
    }
    return out;
  }

  function transformFunction(fnNode) {
    const fnName = fnNode.id?.name || 'anonymous';
    const localNames = new Set();
    for (const p of fnNode.params || []) collectPatternNames(p, localNames);

    let bodyBlock =
      fnNode.body.type === 'BlockStatement'
        ? fnNode.body
        : {
            type: 'BlockStatement',
            body: [{ type: 'ReturnStatement', argument: fnNode.body }],
          };

    for (const stmt of bodyBlock.body) collectDeclaredNames(stmt, localNames);
    const mergedScope = new Set([...topNames, ...localNames]);
    const snapFn = makeSnapshotArrow(mergedScope);
    const instrumentedBody = transformBlock(bodyBlock, mergedScope);

    const enterStmt = makeCallStmt('__cl_enter', [
      { type: 'Literal', value: fnName },
      { type: 'Literal', value: fnNode.loc?.start?.line || 1 },
      snapFn,
    ]);

    const wrappedBody = {
      type: 'BlockStatement',
      body: [
        enterStmt,
        {
          type: 'TryStatement',
          block: instrumentedBody,
          handler: null,
          finalizer: {
            type: 'BlockStatement',
            body: [makeCallStmt('__cl_exit', [])],
          },
        },
      ],
    };

    return {
      ...fnNode,
      expression: false,
      body: wrappedBody,
    };
  }

  function transformBlock(blockNode, scopeNames) {
    const newBody = [];
    for (const stmt of blockNode.body) {
      const transformed = transformStatement(stmt, scopeNames);
      if (Array.isArray(transformed)) newBody.push(...transformed);
      else if (transformed) newBody.push(transformed);
    }
    return { ...blockNode, body: newBody };
  }

  function transformStatement(stmt, scopeNames) {
    if (!stmt) return stmt;
    const line = stmt.loc?.start?.line || 1;
    const snapFn = makeSnapshotArrow(scopeNames);

    switch (stmt.type) {
      case 'FunctionDeclaration':
        return transformFunction(stmt);

      case 'ClassDeclaration': {
        const bodyMethods = stmt.body.body.map((m) => {
          if (m.type === 'MethodDefinition' && m.kind !== 'constructor' && m.value) {
            return { ...m, value: transformFunction(m.value) };
          }
          return m;
        });
        return {
          ...stmt,
          body: { ...stmt.body, body: bodyMethods },
        };
      }

      case 'BlockStatement':
        return transformBlock(stmt, scopeNames);

      case 'VariableDeclaration': {
        const nextDecl = {
          ...stmt,
          declarations: stmt.declarations.map((d) => ({
            ...d,
            init: d.init ? transformExpr(d.init) : null,
          })),
        };
        return [
          nextDecl,
          makeCallStmt('__cl_step', [
            { type: 'Literal', value: line },
            { type: 'Literal', value: 'assign' },
            snapFn,
          ]),
        ];
      }

      case 'ExpressionStatement': {
        const nextExpr = { ...stmt, expression: transformExpr(stmt.expression) };
        return [
          nextExpr,
          makeCallStmt('__cl_step', [
            { type: 'Literal', value: line },
            { type: 'Literal', value: 'exec' },
            snapFn,
          ]),
        ];
      }

      case 'ReturnStatement': {
        const arg = stmt.argument ? transformExpr(stmt.argument) : null;
        return [
          makeCallStmt('__cl_step', [
            { type: 'Literal', value: line },
            { type: 'Literal', value: 'return' },
            snapFn,
          ]),
          { ...stmt, argument: arg },
        ];
      }

      case 'IfStatement': {
        const testExpr = {
          type: 'CallExpression',
          callee: { type: 'Identifier', name: '__cl_evalTest' },
          arguments: [
            { type: 'Literal', value: line },
            { type: 'ArrowFunctionExpression', params: [], expression: true, body: transformExpr(stmt.test) },
            snapFn,
          ],
        };
        const conseqBlock = transformBlock(ensureBlock(stmt.consequent), scopeNames);
        const altBlock = stmt.alternate
          ? stmt.alternate.type === 'IfStatement'
            ? ensureBlock(transformStatement(stmt.alternate, scopeNames))
            : transformBlock(ensureBlock(stmt.alternate), scopeNames)
          : null;
        return {
          ...stmt,
          test: testExpr,
          consequent: conseqBlock,
          alternate: altBlock,
        };
      }

      case 'ForStatement': {
        const init = stmt.init
          ? stmt.init.type === 'VariableDeclaration'
            ? {
                ...stmt.init,
                declarations: stmt.init.declarations.map((d) => ({
                  ...d,
                  init: d.init ? transformExpr(d.init) : null,
                })),
              }
            : transformExpr(stmt.init)
          : null;
        const test = stmt.test
          ? {
              type: 'CallExpression',
              callee: { type: 'Identifier', name: '__cl_evalTest' },
              arguments: [
                { type: 'Literal', value: line },
                { type: 'ArrowFunctionExpression', params: [], expression: true, body: transformExpr(stmt.test) },
                snapFn,
              ],
            }
          : null;
        const bodyBlock = transformBlock(ensureBlock(stmt.body), scopeNames);
        bodyBlock.body.unshift(makeCallStmt('__cl_tick', [{ type: 'Literal', value: line }]));
        return {
          ...stmt,
          init,
          test,
          update: stmt.update ? transformExpr(stmt.update) : null,
          body: bodyBlock,
        };
      }

      case 'ForOfStatement':
      case 'ForInStatement': {
        const bodyBlock = transformBlock(ensureBlock(stmt.body), scopeNames);
        bodyBlock.body.unshift(
          makeCallStmt('__cl_tick', [{ type: 'Literal', value: line }]),
          makeCallStmt('__cl_step', [
            { type: 'Literal', value: line },
            { type: 'Literal', value: 'loop' },
            snapFn,
          ])
        );
        return {
          ...stmt,
          right: transformExpr(stmt.right),
          body: bodyBlock,
        };
      }

      case 'WhileStatement': {
        const test = {
          type: 'CallExpression',
          callee: { type: 'Identifier', name: '__cl_evalTest' },
          arguments: [
            { type: 'Literal', value: line },
            { type: 'ArrowFunctionExpression', params: [], expression: true, body: transformExpr(stmt.test) },
            snapFn,
          ],
        };
        const bodyBlock = transformBlock(ensureBlock(stmt.body), scopeNames);
        bodyBlock.body.unshift(makeCallStmt('__cl_tick', [{ type: 'Literal', value: line }]));
        return {
          ...stmt,
          test,
          body: bodyBlock,
        };
      }

      case 'BreakStatement':
      case 'ContinueStatement':
        return [
          makeCallStmt('__cl_step', [
            { type: 'Literal', value: line },
            { type: 'Literal', value: stmt.type === 'BreakStatement' ? 'break' : 'continue' },
            snapFn,
          ]),
          stmt,
        ];

      default:
        return stmt;
    }
  }

  const rootSnap = makeSnapshotArrow(topNames);
  const transformedRoot = transformBlock({ type: 'BlockStatement', body: ast.body }, topNames);
  transformedRoot.body.unshift(
    makeCallStmt('__cl_step', [
      { type: 'Literal', value: 1 },
      { type: 'Literal', value: 'init' },
      rootSnap,
    ])
  );

  return generate({ type: 'Program', sourceType: 'script', body: transformedRoot.body });
}

class HeapArena {
  constructor(totalSize = 256, strategy = 'first-fit') {
    this.totalSize = Math.max(64, Math.min(1024, Number(totalSize) || 256));
    this.strategy = strategy === 'best-fit' ? 'best-fit' : 'first-fit';
    this.blocks = [{ id: 'free-0', start: 0, size: this.totalSize, free: true, label: null }];
    this.lastAction = `Initialized ${this.totalSize}B heap arena (${this.strategy})`;
    this._seq = 1;
  }

  malloc(label, size) {
    const reqSize = Math.max(4, Math.round(Number(size) || 16));
    const candidates = this.blocks
      .map((b, index) => ({ b, index }))
      .filter(({ b }) => b.free && b.size >= reqSize);

    if (candidates.length === 0) {
      this.lastAction = `OOM: Failed to malloc "${label}" (${reqSize}B) — insufficient contiguous space`;
      return null;
    }

    let chosen = candidates[0];
    if (this.strategy === 'best-fit') {
      for (const c of candidates) {
        if (c.b.size < chosen.b.size) chosen = c;
      }
    }

    const { b, index } = chosen;
    const allocBlock = {
      id: `blk-${this._seq++}`,
      start: b.start,
      size: reqSize,
      free: false,
      label: String(label || `ptr_${this._seq}`),
    };

    const remainder = b.size - reqSize;
    if (remainder > 0) {
      const freeTail = {
        id: `free-${this._seq++}`,
        start: b.start + reqSize,
        size: remainder,
        free: true,
        label: null,
      };
      this.blocks.splice(index, 1, allocBlock, freeTail);
    } else {
      this.blocks.splice(index, 1, allocBlock);
    }

    this.lastAction = `malloc("${allocBlock.label}", ${reqSize}B) -> 0x${(0x1000 + allocBlock.start)
      .toString(16)
      .toUpperCase()}`;
    return { label: allocBlock.label, address: 0x1000 + allocBlock.start, size: reqSize };
  }

  free(labelOrPtr) {
    const targetLabel =
      typeof labelOrPtr === 'object' && labelOrPtr !== null ? labelOrPtr.label : String(labelOrPtr);
    const idx = this.blocks.findIndex((b) => !b.free && b.label === targetLabel);
    if (idx === -1) {
      this.lastAction = `free("${targetLabel}") — block not found`;
      return false;
    }
    const freedSize = this.blocks[idx].size;
    const addr = 0x1000 + this.blocks[idx].start;
    this.blocks[idx] = {
      ...this.blocks[idx],
      free: true,
      label: null,
    };
    const coalesced = this._coalesce();
    this.lastAction = `free("${targetLabel}" @ 0x${addr.toString(16).toUpperCase()}, ${freedSize}B)${
      coalesced ? ' + coalesced adjacent holes' : ''
    }`;
    return true;
  }

  _coalesce() {
    let merged = false;
    let i = 0;
    while (i < this.blocks.length - 1) {
      if (this.blocks[i].free && this.blocks[i + 1].free) {
        this.blocks[i] = {
          id: this.blocks[i].id,
          start: this.blocks[i].start,
          size: this.blocks[i].size + this.blocks[i + 1].size,
          free: true,
          label: null,
        };
        this.blocks.splice(i + 1, 1);
        merged = true;
      } else {
        i++;
      }
    }
    return merged;
  }

  snapshot() {
    const allocatedBytes = this.blocks.filter((b) => !b.free).reduce((s, b) => s + b.size, 0);
    const freeBlocks = this.blocks.filter((b) => b.free);
    const freeBytes = this.totalSize - allocatedBytes;
    const largestFree = freeBlocks.reduce((m, b) => Math.max(m, b.size), 0);
    const fragmentationPct =
      freeBytes > 0 ? Math.round(((freeBytes - largestFree) / freeBytes) * 100) : 0;

    return {
      totalSize: this.totalSize,
      strategy: this.strategy,
      allocatedBytes,
      freeBytes,
      largestFree,
      fragmentationPct,
      lastAction: this.lastAction,
      blocks: this.blocks.map((b) => ({ ...b })),
    };
  }
}

function transpileCppToJs(source, mode, state) {
  if (mode === 'sorting') {
    const arrJson = JSON.stringify(Array.isArray(state.array) ? state.array : []);
    const targetJson = JSON.stringify(state.target ?? 0);

    if (source.includes('quickSort')) {
      return `const arr = ${arrJson};
function swap(a, i, j) { const temp = a[i]; a[i] = a[j]; a[j] = temp; }
function partition(a, low, high) {
  const pivot = a[high]; let i = low - 1;
  for (let j = low; j < high; j++) {
    if (a[j] <= pivot) { i++; if (i !== j) swap(a, i, j); }
  }
  swap(a, i + 1, high); return i + 1;
}
function quickSort(a, low, high) {
  if (low < high) { const p = partition(a, low, high); quickSort(a, low, p - 1); quickSort(a, p + 1, high); }
}
quickSort(arr, 0, arr.length - 1);`;
    }

    if (source.includes('mergeSort')) {
      return `const arr = ${arrJson};
function merge(a, left, mid, right) {
  const L = a.slice(left, mid + 1); const R = a.slice(mid + 1, right + 1);
  let i = 0, j = 0, k = left;
  while (i < L.length && j < R.length) { a[k++] = L[i] <= R[j] ? L[i++] : R[j++]; }
  while (i < L.length) a[k++] = L[i++];
  while (j < R.length) a[k++] = R[j++];
}
function mergeSort(a, left, right) {
  if (left >= right) return;
  const mid = Math.floor((left + right) / 2);
  mergeSort(a, left, mid); mergeSort(a, mid + 1, right); merge(a, left, mid, right);
}
mergeSort(arr, 0, arr.length - 1);`;
    }

    if (source.includes('bubbleSort')) {
      return `const arr = ${arrJson};
function bubbleSort(a) {
  const n = a.length;
  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - i - 1; j++) {
      if (a[j] > a[j + 1]) {
        const tmp = a[j]; a[j] = a[j + 1]; a[j + 1] = tmp; swapped = true;
      }
    }
    if (!swapped) break;
  }
}
bubbleSort(arr);`;
    }

    if (source.includes('binarySearch')) {
      return `const arr = ${arrJson};
const target = ${targetJson};
function binarySearch(a, x) {
  let low = 0, high = a.length - 1;
  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    if (a[mid] === x) return mid;
    if (a[mid] < x) low = mid + 1; else high = mid - 1;
  }
  return -1;
}
const foundIndex = binarySearch(arr, target);
console.log("Found index:", foundIndex);`;
    }
  }

  if (mode === 'graph') {
    if (source.includes('dijkstra')) {
      return `function dijkstra(graph, startId, targetId) {
  const dist = {}, prev = {}, visited = new Set();
  const pq = [{ id: startId, d: 0 }];
  for (const node of graph.nodes) {
    dist[node.id] = node.id === startId ? 0 : Infinity;
    prev[node.id] = null;
  }
  while (pq.length > 0) {
    pq.sort((a, b) => a.d - b.d);
    const current = pq.shift(), u = current.id, d = current.d;
    if (visited.has(u)) continue;
    visited.add(u);
    if (u === targetId) break;
    for (const edge of graph.neighbors(u)) {
      if (visited.has(edge.to)) continue;
      const alt = d + edge.weight;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt; prev[edge.to] = u; pq.push({ id: edge.to, d: alt });
      }
    }
  }
  return { dist, prev };
}
const result = dijkstra(__GRAPH__, __START_NODE__, __TARGET_NODE__);`;
    }
    return `function bfs(graph, startId, targetId) {
  const queue = [startId], visited = new Set([startId]), prev = {}, dist = {};
  dist[startId] = 0;
  while (queue.length > 0) {
    const u = queue.shift();
    if (u === targetId) break;
    for (const edge of graph.neighbors(u)) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to); prev[edge.to] = u;
        dist[edge.to] = (dist[u] || 0) + 1; queue.push(edge.to);
      }
    }
  }
  return { dist, prev, visited };
}
const result = bfs(__GRAPH__, __START_NODE__, __TARGET_NODE__);`;
  }

  if (mode === 'bst') {
    return `class TreeNode {
  constructor(val) { this.val = val; this.left = null; this.right = null; }
}
function insert(root, val) {
  if (!root) return new TreeNode(val);
  if (val < root.val) root.left = insert(root.left, val);
  else if (val > root.val) root.right = insert(root.right, val);
  return root;
}
function search(root, target) {
  let curr = root;
  while (curr !== null) {
    if (target === curr.val) return curr;
    if (target < curr.val) curr = curr.left; else curr = curr.right;
  }
  return null;
}
const values = __BST_VALUES__;
let root = null;
for (const v of values) root = insert(root, v);
const found = search(root, __BST_TARGET__);`;
  }

  if (mode === 'memory') {
    const strategy = source.includes('"best-fit"') ? 'best-fit' : 'first-fit';
    return `const arena = new HeapArena(256, "${strategy}");
${source
  .replace(/#[^\n]*\n/g, '')
  .replace(/\bHeapArena\s+\w+\([^;]+;\s*/g, '')
  .replace(/\b(auto)\s+/g, 'const ')
  .replace(/;\s*$/, ';')}`;
  }

  if (mode === 'sandbox') {
    return `function fib(n, memo) {
  if (n <= 1) return n;
  if (memo[n] !== undefined && memo[n] !== -1) return memo[n];
  const res = fib(n - 1, memo) + fib(n - 2, memo);
  memo[n] = res;
  return res;
}
const memo = Array(7).fill(-1);
const answers = [];
for (let i = 0; i <= 6; i++) {
  const val = fib(i, memo);
  answers.push(val);
}
console.log("Fibonacci sequence:", answers);`;
  }

  return source;
}

function preprocessCode(rawCode, state = {}) {
  const arrJson = JSON.stringify(Array.isArray(state.array) ? state.array : []);
  const targetJson = JSON.stringify(state.target ?? 0);
  const startJson = JSON.stringify(state.startNode ?? 'A');
  const targetNodeJson = JSON.stringify(state.targetNode ?? 'F');
  const bstValsJson = JSON.stringify(Array.isArray(state.values) ? state.values : []);
  const bstTargetJson = JSON.stringify(state.searchTarget ?? 35);

  return rawCode
    .replaceAll('__INPUT_ARRAY__', arrJson)
    .replaceAll('__TARGET_VALUE__', targetJson)
    .replaceAll('__GRAPH__', '__cl_makeGraph()')
    .replaceAll('__START_NODE__', startJson)
    .replaceAll('__TARGET_NODE__', targetNodeJson)
    .replaceAll('__BST_VALUES__', bstValsJson)
    .replaceAll('__BST_TARGET__', bstTargetJson);
}

function serializeTreeNode(node, depth = 0, seen = new Set()) {
  if (!node || typeof node !== 'object' || depth > 14 || seen.has(node)) return null;
  if (!('val' in node) || (!('left' in node) && !('right' in node))) return null;
  seen.add(node);
  return {
    val: node.val,
    left: serializeTreeNode(node.left, depth + 1, seen),
    right: serializeTreeNode(node.right, depth + 1, seen),
  };
}

function safeFormatValue(val, depth = 0) {
  if (depth > 2) return '...';
  if (val === null) return null;
  if (val === undefined) return undefined;
  if (typeof val === 'function') return `[fn ${val.name || 'anon'}]`;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 'Infinity';
  if (typeof val === 'string' || typeof val === 'boolean') return val;
  if (val instanceof Set) return Array.from(val);
  if (val instanceof Map) return Object.fromEntries(val.entries());
  if (val instanceof HeapArena) return `[HeapArena ${val.totalSize}B]`;
  if (Array.isArray(val)) {
    return val.slice(0, 32).map((v) => safeFormatValue(v, depth + 1));
  }
  if (typeof val === 'object') {
    if ('val' in val && ('left' in val || 'right' in val)) {
      return `Node(${val.val})`;
    }
    const out = {};
    const keys = Object.keys(val).slice(0, 20);
    for (const k of keys) {
      out[k] = safeFormatValue(val[k], depth + 1);
    }
    return out;
  }
  return String(val);
}

export function runAndTrace(rawCode, { mode = 'sorting', state = {} } = {}) {
  const preprocessed = preprocessCode(rawCode, state);
  const isCpp = /#include\b|using namespace\b|std::|int main\s*\(|vector<|HeapArena\s+\w+\(|struct\s+TreeNode/.test(preprocessed);
  const source = isCpp ? preprocessCode(transpileCppToJs(preprocessed, mode, state), state) : preprocessed;
  const codeLines = source.split('\n');

  let instrumentedSource;
  try {
    instrumentedSource = instrumentCode(source);
  } catch (err) {
    return {
      ok: false,
      error: `Syntax Error: ${err.message}`,
      steps: [],
      logs: [],
    };
  }

  const steps = [];
  const consoleLogs = [];
  const callStack = [];
  const trackedArrays = new Map();
  let primaryArrayId = null;
  let trackedArena = null;
  let tickCount = 0;
  let comparisons = 0;
  let swapsOrWrites = 0;
  let arrayAccesses = 0;

  let pendingReads = [];
  let pendingWrites = [];
  let arraySeq = 1;

  function wrapArray(arr) {
    if (!Array.isArray(arr)) return arr;
    if (arr.__cl_isProxy) return arr;
    const id = `arr_${arraySeq++}`;
    trackedArrays.set(id, arr);
    if (!primaryArrayId && arr.length > 0 && arr.every((x) => typeof x === 'number')) {
      primaryArrayId = id;
    }

    const proxy = new Proxy(arr, {
      get(target, prop, receiver) {
        if (prop === '__cl_isProxy') return true;
        if (prop === '__cl_id') return id;
        if (prop === '__cl_raw') return target;
        if (typeof prop === 'string' && /^\d+$/.test(prop)) {
          pendingReads.push({ id, index: Number(prop) });
          arrayAccesses++;
        }
        const val = Reflect.get(target, prop, target);
        if (typeof val === 'function') {
          return function (...args) {
            const res = val.apply(prop === 'sort' || prop === 'reverse' ? proxy : target, args);
            if (Array.isArray(res) && !res.__cl_isProxy && (prop === 'slice' || prop === 'concat' || prop === 'map' || prop === 'filter')) {
              return wrapArray(res);
            }
            return res;
          };
        }
        return val;
      },
      set(target, prop, value) {
        if (typeof prop === 'string' && /^\d+$/.test(prop)) {
          pendingWrites.push({ id, index: Number(prop) });
          swapsOrWrites++;
          arrayAccesses++;
        }
        return Reflect.set(target, prop, value, target);
      },
    });
    return proxy;
  }

  function cap(val) {
    if (val instanceof HeapArena) {
      trackedArena = val;
    }
    return val;
  }

  function makeGraph() {
    const nodes = (state.nodes || []).map((n) => ({ ...n }));
    const edges = (state.edges || []).map((e) => ({ ...e }));
    return {
      nodes,
      edges,
      neighbors(nodeId) {
        const list = [];
        for (const e of edges) {
          if (e.from === nodeId) list.push({ to: e.to, weight: Number(e.weight) || 1, edgeId: e.id });
          else if (e.to === nodeId) list.push({ to: e.from, weight: Number(e.weight) || 1, edgeId: e.id });
        }
        return list;
      },
    };
  }

  function buildStepSnapshot(line, kind, rawVars, note) {
    if (steps.length >= MAX_STEPS) return;

    const cleanVars = {};
    const pointers = {};
    let primaryArrSnapshot = null;
    const secondaryArrays = [];
    let bstTree = null;
    let bstActiveVal = null;

    // Identify primary array
    if (primaryArrayId && trackedArrays.has(primaryArrayId)) {
      const raw = trackedArrays.get(primaryArrayId);
      primaryArrSnapshot = raw.slice(0, 64);
    }

    const pointerKeys = new Set(['i', 'j', 'low', 'high', 'mid', 'p', 'left', 'right', 'k', 'minIdx']);
    let graphDist = null;
    let graphPrev = null;
    let graphVisited = null;
    let graphFrontier = null;
    let graphCurrent = null;

    for (const [k, v] of Object.entries(rawVars || {})) {
      if (v === undefined) continue;
      if (v instanceof HeapArena) {
        trackedArena = v;
      }

      if (pointerKeys.has(k) && typeof v === 'number' && Number.isInteger(v)) {
        pointers[k] = v;
      }

      if (Array.isArray(v)) {
        const raw = v.__cl_raw || v;
        const vid = v.__cl_id;
        if (!primaryArrSnapshot && raw.length > 0 && raw.every((x) => typeof x === 'number')) {
          primaryArrSnapshot = raw.slice(0, 64);
          if (vid) primaryArrayId = vid;
        } else if (vid !== primaryArrayId && raw.length > 0 && raw.every((x) => typeof x === 'number' || typeof x === 'string')) {
          secondaryArrays.push({ name: k, values: raw.slice(0, 24) });
        }
      }

      // BST detection
      if (v && typeof v === 'object' && 'val' in v && ('left' in v || 'right' in v)) {
        if (k === 'root' || !bstTree) {
          bstTree = serializeTreeNode(v);
        }
        if (k === 'curr' || k === 'found' || k === 'node') {
          bstActiveVal = v.val;
        }
      }
      if ((k === 'val' || k === 'target') && typeof v === 'number' && mode === 'bst' && bstActiveVal === null) {
        // leave bstActiveVal for node when present
      }

      // Graph detection
      if (k === 'dist' && v && typeof v === 'object' && !Array.isArray(v)) {
        graphDist = {};
        for (const [nk, nv] of Object.entries(v)) {
          graphDist[nk] = Number.isFinite(nv) ? nv : '∞';
        }
      }
      if (k === 'prev' && v && typeof v === 'object' && !Array.isArray(v)) {
        graphPrev = { ...v };
      }
      if (k === 'visited' && (v instanceof Set || Array.isArray(v))) {
        graphVisited = Array.from(v);
      }
      if ((k === 'pq' || k === 'queue') && Array.isArray(v)) {
        graphFrontier = v.slice(0, 16).map((item) => (typeof item === 'object' && item ? { ...item } : item));
      }
      if ((k === 'u' || k === 'nodeId') && typeof v === 'string') {
        graphCurrent = v;
      }

      cleanVars[k] = safeFormatValue(v);
    }

    // Reconstruct active shortest/candidate path in graph mode
    let graphPath = [];
    if (mode === 'graph' && graphPrev) {
      const endId =
        graphPrev[state.targetNode] !== undefined && graphPrev[state.targetNode] !== null
          ? state.targetNode
          : graphCurrent;
      if (endId) {
        const seen = new Set();
        let cur = endId;
        while (cur && !seen.has(cur)) {
          seen.add(cur);
          graphPath.unshift(cur);
          cur = graphPrev[cur];
        }
      }
    }

    // Read/write highlights filtered to primary array
    const readIndices = Array.from(
      new Set(
        pendingReads
          .filter((r) => !primaryArrayId || r.id === primaryArrayId)
          .map((r) => r.index)
      )
    );
    const writeIndices = Array.from(
      new Set(
        pendingWrites
          .filter((w) => !primaryArrayId || w.id === primaryArrayId)
          .map((w) => w.index)
      )
    );
    pendingReads = [];
    pendingWrites = [];

    // Synthetic Heap Objects for non-HeapArena modes so Memory tab always shows live allocations
    let heapSnapshot = trackedArena ? trackedArena.snapshot() : null;
    if (!heapSnapshot) {
      const synthBlocks = [];
      let offset = 0;
      for (const [k, v] of Object.entries(rawVars || {})) {
        if (Array.isArray(v) || (v && typeof v === 'object' && !(v instanceof Set) && !(v instanceof Map))) {
          const raw = v.__cl_raw || v;
          const sz = Array.isArray(raw) ? Math.max(8, raw.length * 4) : Math.max(16, Object.keys(raw).length * 8);
          if (offset + sz <= 256) {
            synthBlocks.push({
              id: `synth-${k}`,
              start: offset,
              size: sz,
              free: false,
              label: k,
            });
            offset += sz;
          }
        }
      }
      if (offset < 256) {
        synthBlocks.push({
          id: 'synth-free',
          start: offset,
          size: 256 - offset,
          free: true,
          label: null,
        });
      }
      heapSnapshot = {
        totalSize: 256,
        strategy: 'auto-gc',
        allocatedBytes: offset,
        freeBytes: 256 - offset,
        largestFree: 256 - offset,
        fragmentationPct: 0,
        lastAction: `Live JS Heap: ${offset}B allocated across ${synthBlocks.filter((b) => !b.free).length} object(s)`,
        blocks: synthBlocks,
      };
    }

    const lineText = (codeLines[line - 1] || '').trim();
    const message = note || `${kind === 'assign' ? 'Updated' : kind === 'return' ? 'Returning' : 'Executed'}: ${lineText}`;

    steps.push({
      stepIndex: steps.length,
      line,
      kind,
      message,
      variables: cleanVars,
      pointers,
      callStack: callStack.map((f) => ({ ...f })),
      array: primaryArrSnapshot,
      secondaryArrays,
      readIndices,
      writeIndices,
      metrics: {
        comparisons,
        writes: swapsOrWrites,
        accesses: arrayAccesses,
        depth: callStack.length,
      },
      graph:
        mode === 'graph'
          ? {
              dist: graphDist || {},
              prev: graphPrev || {},
              visited: graphVisited || [],
              frontier: graphFrontier || [],
              current: graphCurrent,
              path: graphPath,
            }
          : null,
      bst:
        mode === 'bst'
          ? {
              tree: bstTree,
              activeVal: bstActiveVal,
              target: state.searchTarget,
            }
          : null,
      heap: heapSnapshot,
      logs: consoleLogs.slice(),
    });
  }

  function stepFn(line, kind, snapGetter) {
    const vars = snapGetter ? snapGetter() : {};
    buildStepSnapshot(line, kind, vars);
  }

  function evalTestFn(line, testGetter, snapGetter) {
    tickFn(line);
    const result = Boolean(testGetter());
    comparisons++;
    const vars = snapGetter ? snapGetter() : {};
    const lineText = (codeLines[line - 1] || '').trim();
    buildStepSnapshot(line, 'test', vars, `${lineText} -> ${result ? 'true' : 'false'}`);
    return result;
  }

  function tickFn(line) {
    tickCount++;
    if (tickCount > MAX_TICKS) {
      throw new Error(`Execution paused at line ${line}: exceeded ${MAX_TICKS} step limit (possible infinite loop).`);
    }
  }

  function enterFn(name, line, snapGetter) {
    tickFn(line);
    const args = snapGetter ? snapGetter() : {};
    const formattedArgs = {};
    for (const [k, v] of Object.entries(args)) {
      if (v !== undefined && typeof v !== 'function') {
        formattedArgs[k] = safeFormatValue(v);
      }
    }
    callStack.push({ name, line, args: formattedArgs });
  }

  function exitFn() {
    callStack.pop();
  }

  const sandboxConsole = {
    log: (...args) => {
      consoleLogs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(safeFormatValue(a)) : String(a))).join(' '));
    },
    warn: (...args) => {
      consoleLogs.push('[warn] ' + args.map(String).join(' '));
    },
    error: (...args) => {
      consoleLogs.push('[error] ' + args.map(String).join(' '));
    },
  };

  try {
    const fn = new Function(
      '__cl_step',
      '__cl_evalTest',
      '__cl_tick',
      '__cl_enter',
      '__cl_exit',
      '__cl_wrapArr',
      '__cl_cap',
      '__cl_makeGraph',
      'HeapArena',
      'console',
      instrumentedSource
    );

    fn(
      stepFn,
      evalTestFn,
      tickFn,
      enterFn,
      exitFn,
      wrapArray,
      cap,
      makeGraph,
      HeapArena,
      sandboxConsole
    );

    // Ensure at least one terminal frame if last console.log or return happened
    if (steps.length > 0) {
      const last = steps[steps.length - 1];
      last.logs = consoleLogs.slice();
    }

    return {
      ok: true,
      steps,
      logs: consoleLogs,
      truncated: steps.length >= MAX_STEPS,
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Runtime error',
      steps,
      logs: consoleLogs,
    };
  }
}
