export const SEED_SCENARIOS = [
  {
    slug: 'quicksort-pivot',
    title: 'QuickSort — Partition & Pivot Trace',
    description: 'In-place Lomuto partition QuickSort with live pointer badges, swap highlights, and recursion call stack.',
    mode: 'sorting',
    algorithm: 'quicksort',
    is_featured: true,
    code: `// QuickSort with Lomuto Partitioning
// Edit the array or algorithm and click "Run & Trace"!
const arr = __INPUT_ARRAY__;

function swap(a, i, j) {
  const temp = a[i];
  a[i] = a[j];
  a[j] = temp;
}

function partition(a, low, high) {
  const pivot = a[high];
  let i = low - 1;
  for (let j = low; j < high; j++) {
    if (a[j] <= pivot) {
      i++;
      if (i !== j) swap(a, i, j);
    }
  }
  swap(a, i + 1, high);
  return i + 1;
}

function quickSort(a, low, high) {
  if (low < high) {
    const p = partition(a, low, high);
    quickSort(a, low, p - 1);
    quickSort(a, p + 1, high);
  }
}

quickSort(arr, 0, arr.length - 1);`,
    state_json: {
      array: [64, 25, 88, 12, 47, 19, 73, 35, 52, 10],
    },
  },
  {
    slug: 'dijkstra-network',
    title: "Dijkstra's Shortest Path — Interactive Graph",
    description: 'Drag nodes around, click edges to adjust weights, set start/target nodes, and watch shortest-path relaxation.',
    mode: 'graph',
    algorithm: 'dijkstra',
    is_featured: true,
    code: `// Dijkstra's Shortest Path Algorithm
// Drag nodes on the canvas or edit edge weights!
function dijkstra(graph, startId, targetId) {
  const dist = {};
  const prev = {};
  const visited = new Set();
  const pq = [{ id: startId, d: 0 }];

  for (const node of graph.nodes) {
    dist[node.id] = node.id === startId ? 0 : Infinity;
    prev[node.id] = null;
  }

  while (pq.length > 0) {
    pq.sort((a, b) => a.d - b.d);
    const { id: u, d } = pq.shift();
    if (visited.has(u)) continue;
    visited.add(u);
    if (u === targetId) break;

    for (const edge of graph.neighbors(u)) {
      if (visited.has(edge.to)) continue;
      const alt = d + edge.weight;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
        prev[edge.to] = u;
        pq.push({ id: edge.to, d: alt });
      }
    }
  }
  return { dist, prev };
}`,
    state_json: {
      startNode: 'A',
      targetNode: 'F',
      nodes: [
        { id: 'A', label: 'A', x: 110, y: 200 },
        { id: 'B', label: 'B', x: 260, y: 95 },
        { id: 'C', label: 'C', x: 260, y: 310 },
        { id: 'D', label: 'D', x: 440, y: 100 },
        { id: 'E', label: 'E', x: 440, y: 305 },
        { id: 'F', label: 'F', x: 595, y: 200 },
      ],
      edges: [
        { id: 'e1', from: 'A', to: 'B', weight: 4 },
        { id: 'e2', from: 'A', to: 'C', weight: 2 },
        { id: 'e3', from: 'B', to: 'C', weight: 1 },
        { id: 'e4', from: 'B', to: 'D', weight: 5 },
        { id: 'e5', from: 'C', to: 'E', weight: 8 },
        { id: 'e6', from: 'C', to: 'D', weight: 10 },
        { id: 'e7', from: 'D', to: 'E', weight: 2 },
        { id: 'e8', from: 'D', to: 'F', weight: 6 },
        { id: 'e9', from: 'E', to: 'F', weight: 3 },
      ],
    },
  },
  {
    slug: 'bst-operations',
    title: 'Binary Search Tree — Insert & Search Probe',
    description: 'Watch pointer probes descend left/right subtrees during BST insertion and search queries.',
    mode: 'bst',
    algorithm: 'bst',
    is_featured: true,
    code: `// Binary Search Tree Insert & Search
class Node {
  constructor(val) {
    this.val = val;
    this.left = null;
    this.right = null;
  }
}

function insert(root, val) {
  if (!root) return new Node(val);
  if (val < root.val) {
    root.left = insert(root.left, val);
  } else if (val > root.val) {
    root.right = insert(root.right, val);
  }
  return root;
}

function search(root, target) {
  let curr = root;
  while (curr !== null) {
    if (target === curr.val) return curr;
    curr = target < curr.val ? curr.left : curr.right;
  }
  return null;
}`,
    state_json: {
      values: [50, 30, 70, 20, 40, 60, 80, 15, 35, 65],
      searchTarget: 35,
    },
  },
  {
    slug: 'heap-allocator',
    title: 'Heap Memory Allocator — First-Fit & Coalescing',
    description: 'Visualize dynamic heap allocation, pointer bindings, fragmentation, and adjacent block coalescing on free().',
    mode: 'memory',
    algorithm: 'first-fit',
    is_featured: true,
    code: `// Dynamic Heap Memory Allocator Simulation
// Watch 256-byte arena blocks allocate, fragment, and coalesce!
const arena = new HeapArena(256);

const bufA = arena.malloc("bufA", 48);
const bufB = arena.malloc("bufB", 64);
const bufC = arena.malloc("bufC", 32);
arena.free("bufB");           // Creates 64B free hole
const bufD = arena.malloc("bufD", 28); // First-fit splits hole
const bufE = arena.malloc("bufE", 48); // Placed after bufC
arena.free("bufA");
arena.free("bufD");           // Coalesces adjacent free blocks!
const big  = arena.malloc("big", 80);`,
    state_json: {
      arenaSize: 256,
      strategy: 'first-fit',
      operations: [
        { op: 'malloc', label: 'bufA', size: 48 },
        { op: 'malloc', label: 'bufB', size: 64 },
        { op: 'malloc', label: 'bufC', size: 32 },
        { op: 'free', label: 'bufB' },
        { op: 'malloc', label: 'bufD', size: 28 },
        { op: 'malloc', label: 'bufE', size: 48 },
        { op: 'free', label: 'bufA' },
        { op: 'free', label: 'bufD' },
        { op: 'malloc', label: 'big', size: 80 },
      ],
    },
  },
];
