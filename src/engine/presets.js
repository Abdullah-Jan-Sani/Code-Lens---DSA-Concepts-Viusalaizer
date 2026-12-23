export const DEFAULT_GRAPH_STATE = {
  startNode: 'A',
  targetNode: 'F',
  nodes: [
    { id: 'A', label: 'A', x: 100, y: 200 },
    { id: 'B', label: 'B', x: 255, y: 90 },
    { id: 'C', label: 'C', x: 255, y: 310 },
    { id: 'D', label: 'D', x: 435, y: 95 },
    { id: 'E', label: 'E', x: 435, y: 305 },
    { id: 'F', label: 'F', x: 590, y: 200 },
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
};

export const PRESETS = [
  {
    id: 'quicksort',
    mode: 'sorting',
    algorithm: 'quicksort',
    title: 'QuickSort (Lomuto Partition)',
    description: 'Recursive divide-and-conquer sorting with live pivot, pointer badges, and call stack frames.',
    state: {
      array: [64, 25, 88, 12, 47, 19, 73, 35, 52, 10],
    },
    code: `// QuickSort — C++ Lomuto Partition
#include <vector>
#include <iostream>
using namespace std;

void swap(vector<int>& a, int i, int j) {
    int temp = a[i];
    a[i] = a[j];
    a[j] = temp;
}

int partition(vector<int>& a, int low, int high) {
    int pivot = a[high];
    int i = low - 1;
    for (int j = low; j < high; j++) {
        if (a[j] <= pivot) {
            i++;
            if (i != j) swap(a, i, j);
        }
    }
    swap(a, i + 1, high);
    return i + 1;
}

void quickSort(vector<int>& a, int low, int high) {
    if (low < high) {
        int p = partition(a, low, high);
        quickSort(a, low, p - 1);
        quickSort(a, p + 1, high);
    }
}

int main() {
    vector<int> arr = __INPUT_ARRAY__;
    quickSort(arr, 0, arr.size() - 1);
    return 0;
}`,
  },
  {
    id: 'mergesort',
    mode: 'sorting',
    algorithm: 'mergesort',
    title: 'Merge Sort',
    description: 'Stable O(n log n) recursive merge sort showing auxiliary subarray allocations and in-place writes.',
    state: {
      array: [54, 26, 93, 17, 77, 31, 44, 55, 20],
    },
    code: `// Merge Sort — C++ Divide and Conquer
#include <vector>
#include <algorithm>
using namespace std;

void merge(vector<int>& a, int left, int mid, int right) {
    vector<int> L(a.begin() + left, a.begin() + mid + 1);
    vector<int> R(a.begin() + mid + 1, a.begin() + right + 1);
    int i = 0, j = 0, k = left;

    while (i < (int)L.size() && j < (int)R.size()) {
        if (L[i] <= R[j]) { a[k++] = L[i++]; }
        else { a[k++] = R[j++]; }
    }
    while (i < (int)L.size()) a[k++] = L[i++];
    while (j < (int)R.size()) a[k++] = R[j++];
}

void mergeSort(vector<int>& a, int left, int right) {
    if (left >= right) return;
    int mid = (left + right) / 2;
    mergeSort(a, left, mid);
    mergeSort(a, mid + 1, right);
    merge(a, left, mid, right);
}

int main() {
    vector<int> arr = __INPUT_ARRAY__;
    mergeSort(arr, 0, arr.size() - 1);
    return 0;
}`,
  },
  {
    id: 'bubblesort',
    mode: 'sorting',
    algorithm: 'bubblesort',
    title: 'Bubble Sort (Optimized)',
    description: 'Adjacent comparison & bubbling with early-exit flag when a pass makes zero swaps.',
    state: {
      array: [42, 18, 76, 33, 9, 61, 27, 50],
    },
    code: `// Optimized Bubble Sort — C++
#include <vector>
using namespace std;

void bubbleSort(vector<int>& a) {
    int n = a.size();
    for (int i = 0; i < n - 1; i++) {
        bool swapped = false;
        for (int j = 0; j < n - i - 1; j++) {
            if (a[j] > a[j + 1]) {
                int tmp = a[j];
                a[j] = a[j + 1];
                a[j + 1] = tmp;
                swapped = true;
            }
        }
        if (!swapped) break;
    }
}

int main() {
    vector<int> arr = __INPUT_ARRAY__;
    bubbleSort(arr);
    return 0;
}`,
  },
  {
    id: 'binary-search',
    mode: 'sorting',
    algorithm: 'binary-search',
    title: 'Binary Search Probe',
    description: 'Logarithmic search with low, mid, and high pointer badges narrowing down the target.',
    state: {
      array: [7, 14, 21, 29, 36, 44, 53, 68, 79, 91],
      target: 53,
    },
    code: `// Binary Search — C++
#include <vector>
#include <iostream>
using namespace std;

int binarySearch(vector<int>& a, int target) {
    int low = 0;
    int high = a.size() - 1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}

int main() {
    vector<int> arr = __INPUT_ARRAY__;
    int target = __TARGET_VALUE__;
    int foundIndex = binarySearch(arr, target);
    cout << "Found index: " << foundIndex << endl;
    return 0;
}`,
  },
  {
    id: 'dijkstra',
    mode: 'graph',
    algorithm: 'dijkstra',
    title: "Dijkstra's Shortest Path",
    description: 'Drag nodes, click edges to edit weights, pick Start/Target, and step through priority-queue relaxation.',
    state: DEFAULT_GRAPH_STATE,
    code: `// Dijkstra's Shortest Path — C++
#include <vector>
#include <unordered_map>
#include <queue>
#include <limits>
using namespace std;

void dijkstra(Graph& graph, string startId, string targetId) {
    unordered_map<string, int> dist;
    unordered_map<string, string> prev;
    unordered_map<string, bool> visited;
    priority_queue< pair<int, string>,
                    vector<pair<int, string>>,
                    greater<pair<int, string>> > pq;

    for (const Node& node : graph.nodes) {
        dist[node.id] = (node.id == startId)
            ? 0 : numeric_limits<int>::max();
    }
    pq.push({0, startId});

    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();
        if (visited[u]) continue;
        visited[u] = true;
        if (u == targetId) break;

        for (const Edge& edge : graph.neighbors(u)) {
            if (visited[edge.to]) continue;
            int alt = d + edge.weight;
            if (alt < dist[edge.to]) {
                dist[edge.to] = alt;
                prev[edge.to] = u;
                pq.push({alt, edge.to});
            }
        }
    }
}

int main() {
    Graph graph = __GRAPH__;
    dijkstra(graph, __START_NODE__, __TARGET_NODE__);
    return 0;
}`,
  },
  {
    id: 'bfs',
    mode: 'graph',
    algorithm: 'bfs',
    title: 'Breadth-First Search (BFS)',
    description: 'Level-order graph exploration using a FIFO queue to discover shortest unweighted paths.',
    state: DEFAULT_GRAPH_STATE,
    code: `// Breadth-First Search — C++
#include <vector>
#include <unordered_map>
#include <unordered_set>
#include <queue>
using namespace std;

void bfs(Graph& graph, string startId, string targetId) {
    queue<string> pending;
    unordered_set<string> visited;
    unordered_map<string, string> prev;
    unordered_map<string, int> dist;

    pending.push(startId);
    visited.insert(startId);
    dist[startId] = 0;

    while (!pending.empty()) {
        string u = pending.front();
        pending.pop();
        if (u == targetId) break;

        for (const Edge& edge : graph.neighbors(u)) {
            if (visited.find(edge.to) == visited.end()) {
                visited.insert(edge.to);
                prev[edge.to] = u;
                dist[edge.to] = dist[u] + 1;
                pending.push(edge.to);
            }
        }
    }
}

int main() {
    Graph graph = __GRAPH__;
    bfs(graph, __START_NODE__, __TARGET_NODE__);
    return 0;
}`,
  },
  {
    id: 'bst',
    mode: 'bst',
    algorithm: 'bst',
    title: 'Binary Search Tree (Insert & Search)',
    description: 'Watch recursive insertions build the BST and animated probes trace left/right comparisons.',
    state: {
      values: [50, 30, 70, 20, 40, 60, 80, 15, 35, 65],
      searchTarget: 35,
    },
    code: `// Binary Search Tree — C++ Insert & Search
#include <iostream>
#include <vector>
using namespace std;

struct TreeNode {
    int val;
    TreeNode* left;
    TreeNode* right;
    TreeNode(int v) : val(v), left(nullptr), right(nullptr) {}
};

TreeNode* insertNode(TreeNode* root, int val) {
    if (root == nullptr) return new TreeNode(val);
    if (val < root->val) root->left = insertNode(root->left, val);
    else if (val > root->val) root->right = insertNode(root->right, val);
    return root;
}

TreeNode* search(TreeNode* root, int target) {
    TreeNode* curr = root;
    while (curr != nullptr) {
        if (target == curr->val) return curr;
        if (target < curr->val) curr = curr->left;
        else curr = curr->right;
    }
    return nullptr;
}

int main() {
    vector<int> values = __BST_VALUES__;
    TreeNode* root = nullptr;
    for (int v : values) root = insertNode(root, v);
    TreeNode* found = search(root, __BST_TARGET__);
    return 0;
}`,
  },
  {
    id: 'heap-first-fit',
    mode: 'memory',
    algorithm: 'first-fit',
    title: 'Heap Allocator (First-Fit & Coalescing)',
    description: 'Step through malloc() and free() calls on a 256-byte arena, observing fragmentation and coalescing.',
    state: {
      arenaSize: 256,
      strategy: 'first-fit',
    },
    code: `// Heap Memory Arena — C++ First-Fit
#include <cstddef>

HeapArena arena(256, "first-fit");

auto bufA = arena.malloc("bufA", 48);
auto bufB = arena.malloc("bufB", 64);
auto bufC = arena.malloc("bufC", 32);
arena.free("bufB");            // Frees a 64-byte middle hole
auto bufD = arena.malloc("bufD", 28);
auto bufE = arena.malloc("bufE", 48);
arena.free("bufA");
arena.free("bufD");            // Coalesces adjacent holes
auto big = arena.malloc("big", 80);`,
  },
  {
    id: 'heap-best-fit',
    mode: 'memory',
    algorithm: 'best-fit',
    title: 'Heap Allocator (Best-Fit Strategy)',
    description: 'Compare Best-Fit block selection to minimize wasted hole space across mixed allocations.',
    state: {
      arenaSize: 256,
      strategy: 'best-fit',
    },
    code: `// Heap Memory Arena — C++ Best-Fit
#include <cstddef>

HeapArena arena(256, "best-fit");

auto header = arena.malloc("header", 32);
auto cache  = arena.malloc("cache", 72);
auto index  = arena.malloc("index", 24);
auto frame  = arena.malloc("frame", 48);

arena.free("cache");           // Creates a 72-byte hole
arena.free("frame");           // Creates a 48-byte hole
auto small = arena.malloc("small", 36);
auto large = arena.malloc("large", 64);`,
  },
  {
    id: 'sandbox-fibonacci',
    mode: 'sandbox',
    algorithm: 'recursion',
    title: 'C++20 Sandbox',
    description: 'Compile and run C++20 programs locally with custom standard input and output.',
    state: {
      array: [],
    },
    code: `// Freeform C++ Sandbox — Fibonacci
#include <vector>
#include <iostream>
using namespace std;

int fib(int n, vector<int>& memo) {
    if (n <= 1) return n;
    if (memo[n] != -1) return memo[n];
    int res = fib(n - 1, memo) + fib(n - 2, memo);
    memo[n] = res;
    return res;
}

int main() {
    vector<int> memo(7, -1);
    vector<int> answers;
    for (int i = 0; i <= 6; i++) {
        int val = fib(i, memo);
        answers.push_back(val);
    }
    cout << "Fibonacci: ";
    for (int value : answers) cout << value << " ";
    cout << endl;
    return 0;
}`,
  },
];
