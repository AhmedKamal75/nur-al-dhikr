# Our text splits these words where the print counts one; the units below are
# placement units, not text changes. Each unit's span is written in 1-BASED
# token numbers - the terms the grid's ranges count units in - and
# MushafLines.unitWords converts them to 0-based token indexes in one named
# place. The spans must cover every token of the verse exactly once, in order;
# read raw as indexes they dropped the verse's first word off the page.
# MushafLinesSpansTest holds the whole book to that coverage.
GROUPS = {(37,130): [[1,2],[3,3],[4,4]]}