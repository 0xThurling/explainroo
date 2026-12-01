# How a B-tree index finds a row

> A database index is a shallow tree of pages. Finding one row means following one child per level, not scanning the table.

## definition
A database index is a sorted structure that lives beside the table. [#definition-focus] It stores keys plus pointers to rows, so a lookup can avoid reading the whole table.

## structure
The index is a balanced tree, and each page holds many keys and many child pointers. [#structure-focus] That width is what keeps the tree shallow.

## page
Inside one leaf page the keys sit in sorted order. [#page-focus] Beside each key is a pointer to the heap row, or the row itself in a clustered index.

## leaf
To find key 28, the engine compares it with the separators on each page and takes exactly one child. [#leaf-focus] At the leaf it scans the few remaining keys.

## algorithm
The search is a short loop. [#algorithm-focus] At each internal page it picks one child; at the leaf it compares the adjacent keys and stops.

## path
Here is the same tree with the path to key 28 highlighted. [#path-focus] Seven pages exist, but the lookup touches only the root, one internal page, and one leaf.

## lifecycle
A page read first checks the buffer pool. [#lifecycle-focus] On a hit it costs memory; on a miss the engine reads the page from disk, and that is the slow part.

## depth
With a few hundred children per page, four levels address billions of rows. [#depth-focus] That is why the number of page reads stays small as the table grows.

## check
Before the recap, [#check-focus] why does a B-tree stay shallow even as the table grows?

## caveat
This picture is simplified. [#caveat-focus] Real pages hold many more keys, writes split and merge pages, and every index adds space and write cost.

## recap
An index makes reads cheap because the tree is wide, sorted, and balanced. [#recap-focus] The cost is extra space and extra work on every insert, update, and delete.
