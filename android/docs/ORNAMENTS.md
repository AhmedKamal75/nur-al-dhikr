# The page's ornaments

A Madinah page's character is not only its script. The surah band, the basmala's
calligraphic form, the ayah rosettes and the juz marks are drawn, not set - and
they are what makes a page read as a print rather than as text in a nice face.

The rule for all of them: **the ornaments are artwork, the text is type.** Where
the artwork already exists as type, it is used as type. Where it does not, it is
drawn against measurements taken from the print rather than from taste.

## The basmala: it is a glyph, not a drawing

The King Fahd Complex publishes an ornament font, **KFGQPC Arabic Symbols 01**,
version 0.02, and it contains the basmala in about sixty calligraphic forms.

Glyph **U+F023** is the print's basmala. Put beside Ahmed's photograph of page
534 at the same width, it is the same composition - the same long sweep out of
the first letter, the same stretched م, the same shaped word for the Divine Name,
the same long tail. The print's impression is a little heavier and slightly more
compact, which is what printing does to a typeface; the skeleton is identical.

So the basmala line is one glyph from this font, drawn at the line's width. It
needs no justification and no kashida, which is exactly why it can look like the
print when the running text cannot.

**The file, and why it is this file.** The font is distributed both as WOFF2 and
as OTF. Android cannot load WOFF2, and converting it would be a modification,
which the licence forbids - so the **OTF** ships, unmodified, byte for byte:

- file `Symbols1_Ver02.otf`, 319,132 bytes,
  md5 `4354b386501361be78c54ba53b2022c3`
- name table `KFGQPC Arabic Symbols 01`, version 0.02, 98 glyphs
- embedding flag `fsType` 0
- licence: the same EULA text as the Uthmanic text font - free of cost to use,
  copy and distribute; not to be sold, modified or reproduced; provided as is

A WOFF2-to-TTF conversion was made while inspecting the glyphs. It is a
modification of the font and **never enters the tree**.

## The surah band: measured from the print

From Ahmed's photograph of page 534 (576 by 1280 pixels):

- the band is **63px tall**, which is **10.9% of the page's width**;
- it runs from x=15 to x=560, and the page's **outer frame rule** sits at x=15
  and x=559. So the band does not stop short of the frame - its end panels
  **meet the frame's own rule** at both ends, which is why it measures 94.6% of
  the width rather than 100%.

Its colours, sampled from the same photograph, come in three families:

- a green around (110, 122, 78) for the foliage mass,
- a red-brown around (121, 85, 62) for the fine detail and the inner rules,
- an olive-gold around (142, 138, 104) for the outlines.

The photograph is warm-lit and JPEG-compressed, so those are the families rather
than the exact inks; the app's gold is measured from the web app's CSS and is the
authority for gold. What the sampling settles is the **structure**: three
colours, not one, and the red is what gives the band its depth.

The band's panels are not in the ornament font. They are to be drawn, between the
frame's rules, at those proportions.

## The rosettes: still the plain ring

The ayah rosette in the print is an ornate gold medallion with the verse number
inside it. What the page draws today is the text font's own marker - a plain ring
with the number - which is honest but is not the print's ornament. It is not in
the Symbols font either, so it is drawn.

A decorated rosette that is merely decorated will look worse than the plain ring
it replaces, which is why it is the last of the three and the one to get the most
care.
