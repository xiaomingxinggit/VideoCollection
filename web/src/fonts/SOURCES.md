# Marker glyph fallback

The two local WOFF2 files are single-character subsets of the Noto Project's
regular fonts, distributed under the included SIL Open Font License 1.1.
They only supply uncommon characters used in video classification markers.

| File | Unicode | Upstream font |
| --- | --- | --- |
| `marker-punctuation.woff2` | U+2E1D `⸝` | [Noto Sans Regular](https://github.com/notofonts/noto-fonts/blob/main/hinted/ttf/NotoSans/NotoSans-Regular.ttf) |
| `marker-tagalog.woff2` | U+170A `ᜊ` | [Noto Sans Tagalog Regular](https://github.com/notofonts/noto-fonts/blob/main/hinted/ttf/NotoSansTagalog/NotoSansTagalog-Regular.ttf) |

Subset with fontTools 4.69.1, retaining license and copyright name records.
The original files' character maps and the resulting subsets were verified for
their respective code points. CSS loads these local files only for the listed
Unicode characters; ordinary text uses the user's system fonts.
