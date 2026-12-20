import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface ComplexityRow {
  operation: string;
  structure: string;
  timeBestAvg: string;
  timeWorst: string;
  space: string;
}

const COMPLEXITY_ROWS: readonly ComplexityRow[] = [
  {
    operation: 'Add to Cart (lookup + stock + insert)',
    structure: 'Hash Table + Inventory + Linked List',
    timeBestAvg: 'O(1) hash + O(n) tail',
    timeWorst: 'O(n)',
    space: 'O(1) per node',
  },
  {
    operation: 'Check / Update Size Stock',
    structure: 'Parallel Arrays (sizes[] / stock[])',
    timeBestAvg: 'O(s) sizes',
    timeWorst: 'O(s) sizes',
    space: 'O(1)',
  },
  {
    operation: 'Show Inventory (showInventory)',
    structure: 'Array Traversal over Catalog',
    timeBestAvg: 'O(p * s)',
    timeWorst: 'O(p * s)',
    space: 'O(1)',
  },
  {
    operation: 'Insert at Front (insertAtFront)',
    structure: 'Singly Linked List',
    timeBestAvg: 'O(1)',
    timeWorst: 'O(1)',
    space: 'O(1)',
  },
  {
    operation: 'Delete Head (deleteHead)',
    structure: 'Singly Linked List',
    timeBestAvg: 'O(1)',
    timeWorst: 'O(1)',
    space: 'O(1)',
  },
  {
    operation: 'Delete Tail / Remove Item',
    structure: 'Singly Linked List',
    timeBestAvg: 'O(n)',
    timeWorst: 'O(n)',
    space: 'O(1)',
  },
  {
    operation: 'Search by SKU / ID',
    structure: 'Binary Search (sorted array)',
    timeBestAvg: 'O(log n)',
    timeWorst: 'O(log n)',
    space: 'O(1)',
  },
  {
    operation: 'Search by Name',
    structure: 'Linear Search',
    timeBestAvg: 'O(n)',
    timeWorst: 'O(n)',
    space: 'O(k) matches',
  },
  {
    operation: 'Sort by Price (Merge Sort)',
    structure: 'Divide & Conquer (L/R arrays)',
    timeBestAvg: 'O(n log n)',
    timeWorst: 'O(n log n)',
    space: 'O(n)',
  },
  {
    operation: 'Sort by Price (Quick Sort)',
    structure: 'Lomuto Partition',
    timeBestAvg: 'O(n log n)',
    timeWorst: 'O(n²)',
    space: 'O(log n) stack',
  },
  {
    operation: 'Calculate Total Cost',
    structure: 'Recursion over Linked List',
    timeBestAvg: 'O(n)',
    timeWorst: 'O(n)',
    space: 'O(n) call stack',
  },
  {
    operation: 'Undo Last Cart Action',
    structure: 'Stack (LIFO)',
    timeBestAvg: 'O(n) snapshot',
    timeWorst: 'O(n) snapshot',
    space: 'O(n)',
  },
  {
    operation: 'Place / Reserve Order',
    structure: 'Queue (FIFO)',
    timeBestAvg: 'O(1) enqueue',
    timeWorst: 'O(1) enqueue',
    space: 'O(1)',
  },
];

export const ADD_TO_CART_CPP_CODE = `// CS-250 Data Structures & Algorithms — Add to Cart with Inventory (C++17)
#include <iostream>
#include <string>
using namespace std;

// Lecture 1 (OOP): Product Record with Per-Size Inventory Stock
struct Product {
    string sku;
    string name;
    int priceUsd;
    string sizes[6];
    int stock[6];          // Parallel array: stock[i] = units left for sizes[i]
    int sizeCount;

    // Time: O(s) where s = sizeCount | Space: O(1)
    int findSizeIndex(const string& target) const {
        for (int i = 0; i < sizeCount; i++) {
            if (sizes[i] == target) return i;
        }
        return -1;
    }

    bool hasSize(const string& target) const {
        return findSizeIndex(target) != -1;
    }

    int getStock(const string& target) const {
        int idx = findSizeIndex(target);
        return (idx != -1) ? stock[idx] : 0;
    }

    bool decrementStock(const string& target, int qty = 1) {
        int idx = findSizeIndex(target);
        if (idx == -1 || stock[idx] < qty) return false;
        stock[idx] -= qty;
        return true;
    }

    void restoreStock(const string& target, int qty = 1) {
        int idx = findSizeIndex(target);
        if (idx != -1) stock[idx] += qty;
    }
};

// Display current inventory & stock count for every product and size
// Time: O(p * s) | Space: O(1)
void showInventory(Product* catalog[], int count) {
    cout << "\\n--- CURRENT INVENTORY ---\\n";
    for (int i = 0; i < count; i++) {
        Product* p = catalog[i];
        cout << p->sku << " | " << p->name << " ($" << p->priceUsd << ")\\n";
        for (int j = 0; j < p->sizeCount; j++) {
            cout << "   Size " << p->sizes[j] << ": " << p->stock[j] << " in stock";
            if (p->stock[j] == 0) cout << " [OUT OF STOCK]";
            cout << "\\n";
        }
    }
}

struct CartNode {
    Product product;
    string size;
    int quantity;
    CartNode* next;
    CartNode(const Product& p, const string& s, int q, CartNode* n = nullptr)
        : product(p), size(s), quantity(q), next(n) {}
};

class ShoppingCart {
private:
    CartNode* head = nullptr;
    int length = 0;

public:
    // Time: O(1) | Space: O(1)
    void insertAtFront(const Product& p, const string& size, int qty) {
        head = new CartNode(p, size, qty, head);
        length++;
    }

    // Time: O(n) | Space: O(1)
    void insertAtEnd(const Product& p, const string& size, int qty) {
        CartNode* newNode = new CartNode(p, size, qty, nullptr);
        if (head == nullptr) {
            head = newNode;
            length++;
            return;
        }
        CartNode* temp = head;
        while (temp->next != nullptr) temp = temp->next;
        temp->next = newNode;
        length++;
    }

    // Time: O(1) | Space: O(1)
    void deleteHead() {
        if (head == nullptr) return;
        CartNode* temp = head;
        head = head->next;
        delete temp;
        length--;
    }

    // Time: O(n) | Space: O(1)
    void deleteTail() {
        if (head == nullptr) return;
        if (head->next == nullptr) {
            delete head;
            head = nullptr;
            length--;
            return;
        }
        CartNode* temp = head;
        while (temp->next->next != nullptr) temp = temp->next;
        delete temp->next;
        temp->next = nullptr;
        length--;
    }

    // Time: O(n) | Space: O(1)
    CartNode* findNode(const string& sku, const string& size) const {
        CartNode* temp = head;
        while (temp != nullptr) {
            if (temp->product.sku == sku && temp->size == size) return temp;
            temp = temp->next;
        }
        return nullptr;
    }

    // Time: O(n) | Space: O(1)
    void addOrIncrement(const Product& p, const string& size) {
        CartNode* existing = findNode(p.sku, size);
        if (existing != nullptr) existing->quantity++;
        else insertAtEnd(p, size, 1);
    }

    // Safe deep copy (prevents double-free on Undo Stack pop)
    void copyFrom(const ShoppingCart& other) {
        clear();
        CartNode* temp = other.head;
        while (temp != nullptr) {
            insertAtEnd(temp->product, temp->size, temp->quantity);
            temp = temp->next;
        }
    }

    void clear() {
        while (head != nullptr) deleteHead();
    }

    CartNode* getHead() const { return head; }
    ~ShoppingCart() { clear(); }
};

// Lecture 7 (Recursion): Total Shopping Cost
// Time: O(n) | Space: O(n) recursion call stack
int calculateTotalCostRecursive(CartNode* node) {
    if (node == nullptr) return 0; // Base case
    return (node->product.priceUsd * node->quantity)
         + calculateTotalCostRecursive(node->next);
}

// Adding to cart: Hash Table lookup O(1) avg + Stock check O(s)
// + LIFO Undo Stack O(n) + Linked List insert O(n) | Decrements inventory
void addToCart(ProductHashTable& table, ShoppingCart& cart,
               CartUndoStack& undoStack, const string& sku, const string& size) {
    Product* p = table.get(sku);                 // Time: O(1) avg, O(n) worst
    if (p == nullptr) {
        cout << "Product not found: " << sku << "\\n";
        return;
    }
    if (!p->hasSize(size)) {
        cout << "Invalid size: " << sku << " (" << size << ")\\n";
        return;
    }
    int available = p->getStock(size);
    if (available <= 0) {
        cout << "Out of stock: " << p->sku << " (" << size << ") [0 left]\\n";
        return;
    }
    undoStack.push(cart);                        // Save snapshot for Undo
    p->decrementStock(size, 1);                  // Reserve 1 unit from stock
    cart.addOrIncrement(*p, size);               // Time: O(n) | Space: O(1)
    cout << "Added " << p->sku << " (" << size << ") | Stock left: "
         << p->getStock(size) << "\\n";
}

// Undo last cart action AND restore inventory counts accurately
void undoLastAction(ProductHashTable& table, ShoppingCart& cart,
                    CartUndoStack& undoStack) {
    CartNode* curr = cart.getHead();
    while (curr != nullptr) {
        Product* p = table.get(curr->product.sku);
        if (p != nullptr) p->restoreStock(curr->size, curr->quantity);
        curr = curr->next;
    }
    if (!undoStack.popInto(cart)) {
        // Nothing to undo: re-apply current cart deductions
        curr = cart.getHead();
        while (curr != nullptr) {
            Product* p = table.get(curr->product.sku);
            if (p != nullptr) p->decrementStock(curr->size, curr->quantity);
            curr = curr->next;
        }
        return;
    }
    curr = cart.getHead();
    while (curr != nullptr) {
        Product* p = table.get(curr->product.sku);
        if (p != nullptr) p->decrementStock(curr->size, curr->quantity);
        curr = curr->next;
    }
    cout << "Undid last action (inventory restored).\\n";
}`;

export function CppComplexityPanel() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ADD_TO_CART_CPP_CODE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="cpp-details-panel">
      {/* Complexity Breakdown */}
      <section className="rounded-lg border border-white/10 bg-zinc-950/90 p-3.5 sm:p-4">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg tracking-wider text-white sm:text-xl">
            Time &amp; Space Complexity
          </h3>
          <span className="font-signature text-lg text-[#FF2A1F] sm:text-xl">
            CS-250 Big-O Analysis
          </span>
        </div>

        {/* Mobile Stacked Cards */}
        <ul className="space-y-2 sm:hidden">
          {COMPLEXITY_ROWS.map((row) => (
            <li
              key={`m-${row.operation}`}
              className="rounded-md border border-white/10 bg-[#09090d] p-2.5"
            >
              <div className="font-brush text-xs text-white">
                {row.operation}
              </div>
              <div className="font-brush text-[11px] text-zinc-400">
                {row.structure}
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[10px]">
                <div>
                  <span className="block text-zinc-500">Avg</span>
                  <span className="font-mono-tabular text-emerald-400">
                    {row.timeBestAvg}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-500">Worst</span>
                  <span className="font-mono-tabular text-amber-400">
                    {row.timeWorst}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-500">Space</span>
                  <span className="font-mono-tabular text-zinc-200">
                    {row.space}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/15 text-zinc-400">
                <th className="font-brush py-1.5 pr-3 font-normal">Operation</th>
                <th className="font-brush py-1.5 pr-3 font-normal">Data Structure</th>
                <th className="font-brush py-1.5 pr-3 font-normal">Time (Avg)</th>
                <th className="font-brush py-1.5 pr-3 font-normal">Time (Worst)</th>
                <th className="font-brush py-1.5 font-normal">Space</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {COMPLEXITY_ROWS.map((row) => (
                <tr key={row.operation} className="hover:bg-white/[0.03]">
                  <td className="font-brush py-1.5 pr-3 text-zinc-100">
                    {row.operation}
                  </td>
                  <td className="font-brush py-1.5 pr-3 text-zinc-400">
                    {row.structure}
                  </td>
                  <td className="font-mono-tabular py-1.5 pr-3 text-emerald-400 whitespace-nowrap">
                    {row.timeBestAvg}
                  </td>
                  <td className="font-mono-tabular py-1.5 pr-3 text-amber-400 whitespace-nowrap">
                    {row.timeWorst}
                  </td>
                  <td className="font-mono-tabular py-1.5 text-zinc-200 whitespace-nowrap">
                    {row.space}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add to Cart C++ Code Section */}
      <section className="rounded-lg border border-white/10 bg-[#050508] overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 bg-zinc-950/90 px-4 py-2.5">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h3 className="font-display truncate text-lg tracking-wider text-white sm:text-xl">
              Add to Cart C++ Code
            </h3>
            <span className="font-mono-tabular hidden text-[11px] text-zinc-400 sm:inline">
              cart_cs250.cpp
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            data-testid="copy-cpp-btn"
            className="font-brush flex shrink-0 items-center gap-1.5 rounded-md border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100 transition-colors hover:border-[#FF2A1F] hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy C++</span>
              </>
            )}
          </button>
        </div>
        <pre className="max-h-[380px] overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-zinc-200 select-text sm:text-xs">
          <code>{ADD_TO_CART_CPP_CODE}</code>
        </pre>
      </section>
    </div>
  );
}
