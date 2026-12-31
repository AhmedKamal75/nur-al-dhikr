# The page frame: what was measured, how, and what the numbers mean

The frame on the native mushaf page was set to match the web's. This file records the
measurement so the numbers can be checked rather than taken, and so nobody later
"fixes" them to a target that was derived from a scaled render.

## The web reference

Captured at 7ea0b20 in the cloud browser, still `cloud-browser-20261231-070528.png`,
1600x813 device pixels, fullscreen mushaf spread.

Method: scan inward from the page edge along three rows (y = 60, 400, 700) and three
columns (x = 200, 700, 1200), printing every pixel whose channel sum crossed the paper
value. Identical at all six:

    x = 4   rgb(168,130,58)    gold rule, 1px
    x = 5   paper
    x = 9   rgb(201,176,128)   paler second rule, 1px

`rgb(201,176,128)` is the same gold at 60% over the paper: solving each channel gives
alpha 0.60 against rgb(168,130,58) on rgb(251,246,233).

## What the web's own stylesheet says

`assets/css/quran.css`, `.mushaf-page__frame`: `inset: 5px`, `border: 1.5px solid`
gold at 62%, `box-shadow: inset 0 0 0 4px paper, inset 0 0 0 5px` gold at 34%.
`.mushaf-page__corner`: a 22px square with a 2px border.

Rendered at a device pixel ratio of 1 that gives a gold band at 5..6.5px and a second
at 9..10px - which is the 4 and the 9 that were measured, within a pixel. So the
stylesheet and the measurement agree, and the measurement was not of a scaled render.

## What the native page now draws

`MushafGridPage.kt`, Canvas, density 2.625 on the 1080x1857 still:

    outer rule   1dp at 4dp inset   -> x = 58   rgb(168,130,58)
    inner rule   1dp at 9dp inset   -> x = 71   rgb(201,176,128)

Both colours exact to the channel. The separation is 13px = 5dp, which is the web's
4px and 9px at one CSS px to one dp.

## The corner, and a number that was wrong

The corner arm was set to one per cent of the page width (`size.width * 0.01f` =
10.8px at 1080), and the rendered extent was reported as 12px with an explanation that
the stroke width accounted for the difference. That explanation does not reproduce:
`drawLine` uses a Butt cap by default, so the stroke's thickness is perpendicular to
the segment and adds nothing to its length.

Re-measured row by row:

    y = 241    x 59..67    9px    the arm alone, above the 1dp rule
    y = 242..244            the rule itself, full width
    y = 245    x 56..67   12px    the arm MERGED with the perpendicular corner stroke

So the 12 was the joint where the two arms meet, not the arm. The arm is 10.8px by
construction and measures 9px at its own row, the difference being the threshold at
the antialiased tip.

## The corner: decided, and drawn as two sides

The web's `.mushaf-page__corner` is a 22px box with a 2px border, and each corner rule
then removes the two inner sides - `--tl` is `border-block-end: none;
border-inline-end: none`, and the other three do the same. The mark is an L, two sides
of 22px at 2px thick.

The native now draws exactly that: two 22dp sides of 2dp at each corner, at one CSS px
to one dp. Two earlier versions were wrong in the same way, and both are recorded so
neither is repeated - a fixed 16dp arm (four times the mark), then one per cent of the
page width (a proportion applied to a frame drawn in fixed pixels), and then a closed
22dp square, which was the base class read without the per-corner override that removes
its inner sides.
