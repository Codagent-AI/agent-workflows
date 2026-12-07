// A join with no work of its own. A block's caller can depend only on the whole block, and it
// waits on the block's last nodes, so a block whose last step can be skipped ends with this
// node, and a block step that needs the caller's upstream to have succeeded starts after it.
