# Third-party notices

The [CC0 dedication](LICENSING.md) excludes third-party material.

## Fonts and stylesheets

- **Newsreader.** The site uses the normal and italic Latin variable fonts by
  The Newsreader Project Authors, distributed through `@fontsource-variable/newsreader`
  under the [SIL Open Font License 1.1](static/licenses/newsreader.txt).
- **KaTeX.** Hugo renders math at build time with its embedded KaTeX engine.
  The site serves the stylesheet and fonts from the `katex` package by Khan Academy
  and other contributors under the [MIT license](static/licenses/katex.txt).

Both versions are pinned in [`package.json`](package.json). The site distributes
the [license texts](static/licenses/) under `/licenses/`.

## Pale Blue Dot

NASA’s Voyager 1 spacecraft took [Pale Blue Dot](https://www.jpl.nasa.gov/images/pia00452-solar-system-portrait-earth-as-pale-blue-dot/).
The site crops and resizes the [image](assets/images/Pale_Blue_Dot.png) for browser icons and link previews.

Image courtesy of NASA/JPL. See the [JPL image use policy](https://www.jpl.nasa.gov/jpl-image-use-policy/).
