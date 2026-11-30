# Roll20 and other VTTs

A full render (`node maps/<name>/map.mjs`, no `--draft`) writes to `out/<name>/`:

| file | use |
|---|---|
| `<name>.jpg` | the map image, squares × 70 px (or your `pxPerSquare`) |
| `<name>.uvtt` | Universal VTT: the image plus its grid in one file |
| `<name>-pins.json` | named points in Roll20 page pixels (70 per square) from the top-left |
| `<name>.svg` | vector original (fonts embedded): print, edit, or paint over |

## Roll20

1. **Page Toolbar → add page**, open its **Page Settings**. Set the page size in squares
   to the numbers `finishMap` printed (e.g. 60 × 50) and the cell width to 1.
2. Set the scale: one square = the map's square (e.g. 20 m, or 5 ft). Roll20's measuring
   tool then reads true distances.
3. Drag `<name>.jpg` onto the **Map & Background** layer; in its context menu choose
   **Advanced → Set Dimensions** and enter the page size in pixels (squares × 70), with
   the image at position 0, 0 (top-left). It now sits exactly on the grid.
4. Roll20 also accepts `.uvtt` through **Page Menu → Create Page → Upload Background**
   (Universal VTT import), which sets the page size from the file. Check the scale afterwards.
5. Pins: each entry has `title`, `x`, `y` (page pixels), `notes`. Place map pins or
   tokens at those points by hand, or with an API script if you have one.

Roll20 limits the size of each upload by account tier. If the JPG is refused, lower
`pxPerSquare` (50) or use bigger squares and render again.

## Foundry VTT

Import `<name>.uvtt` with a Universal Battlemap Importer module, or create a scene with
the JPG as background, grid size = `pxPerSquare`, grid distance = the square size.

## Owlbear Rodeo, Fantasy Grounds, others

Use the JPG and set the grid to `pxPerSquare` pixels per square; the image starts on a
grid line at the top-left.
