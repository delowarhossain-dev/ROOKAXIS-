# Website dependencies

The variant studio uses **chessops 0.15.0**, copyright Niklas Fiekas and contributors,
under **GNU GPL version 3 or later**. Its exact installed TypeScript source, package
metadata, README and full license are copied by `npm run prepare:rules` into
`public/vendor/chessops/` and included in the static export at
`/vendor/chessops/`. Upstream source:
<https://github.com/niklasf/chessops/tree/v0.15.0>.
No upstream chessops source is modified. `@badrap/result` uses the MIT license;
its notice is preserved alongside the library source.

chessops is bundled into the variant application. Public distribution of a
combined derivative work must comply with the GPL, including providing the
complete corresponding application source and applicable notices. This file
records the dependency's terms; it does not change the ownership or licensing
of the user's existing website. Retain the website source and resolve its
distribution licensing before publishing the combined build.

The independently running Stockfish engine and other website dependencies are
documented in the **Assets and licenses** section of `README.md`. Their license
terms continue to apply.
