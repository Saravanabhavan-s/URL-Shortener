// Node: one entry in the doubly linked list. Stores its own key (so we can delete it from the Map on eviction), its value, and links to the previous and next nodes.
class Node {
  // Creates a node with a key and a value; prev/next start empty (null).
  constructor(key, value) {
    this.key = key;
    this.val = value;
    this.next = null;
    this.prev = null;
    this.expiry = null; // moment (ms since 1970) after which this entry counts as expired; null = never expires
  }
}

// LRUCache: Map + doubly linked list. The Map gives O(1) lookup by key; the list keeps usage order (least recently used next to left, most recent next to right).
class LRUCache {
  // limit = max items. left and right are dummy nodes at the two ends, so inserting/removing never has to handle an empty or one-item list.
  constructor(limit) {
    this.limit = limit;
    this.cache = new Map();
    this.left = new Node(-1, -1);
    this.right = new Node(-1, -1);
    this.left.next = this.right;
    this.right.prev = this.left;
  }

  // insert: puts a node at the most-recently-used end (just before the right dummy). O(1).
  insert(node) {
    const previous = this.right.prev;
    previous.next = node;
    this.right.prev = node;
    node.next = this.right;
    node.prev = previous;
  }

  // remove: unlinks a node from the list by joining its neighbours. O(1). (It does not touch the Map.)
  remove(node) {
    const previous = node.prev;
    const nxt = node.next;
    previous.next = nxt;
    nxt.prev = previous;
  }

  // get: returns the value and marks the key as most recently used (remove + insert). Returns undefined on a miss.
  // An entry past its expiry is removed from the list AND the Map and reported as a miss (lazy expiry: checked only when asked for).
  get(key) {
    if (this.cache.has(key)) {
      let node = this.cache.get(key);
      if (node.expiry !== null && Date.now() > node.expiry) {
        this.remove(node);
        this.cache.delete(key);
        return undefined;
      }
      this.remove(node);
      this.insert(node);
      return node.val;
    }
    return undefined;
  }

  // set: adds or updates a key and makes it most recently used. ttlMs (optional) = how long the entry may live; the expiry is
  // (re)set on every set, for new and existing keys alike.
  // If the cache is now over its limit, evicts the least recently used node (the one after the left dummy) from both the list and the Map.
  set(key, value, ttlMs) {
    let node;
    if (this.cache.has(key)) {
      node = this.cache.get(key);
      node.val = value;
      this.remove(node);
    } else {
      node = new Node(key, value);
      this.cache.set(key, node);
    }

    node.expiry = ttlMs ? Date.now() + ttlMs : null;
    this.insert(node);
    if (this.cache.size > this.limit) {
      const lru = this.left.next;
      this.remove(lru);
      this.cache.delete(lru.key);
    }
  }

  // delete: removes one key from BOTH the list and the Map (they must always agree). Returns true if it was there, false if not.
  delete(key) {
    if (!this.cache.has(key)) {
      return false;
    }
    let node = this.cache.get(key);
    this.remove(node);
    this.cache.delete(key);
    return true;
  }

  // size: how many items are in the cache (a getter, so you write cache.size, not cache.size()).
  get size() {
    return this.cache.size;
  }
}

module.exports = LRUCache;
