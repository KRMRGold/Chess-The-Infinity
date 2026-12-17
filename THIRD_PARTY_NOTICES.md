# Third-party notices

Chess: The Infinity's own code is licensed under [GNU GPL v3 or later](LICENSE) (`GPL-3.0-or-later`). The three vendored libraries retain their separate upstream terms. Keep the following files alongside the redistributed scripts.

| Library | Exact upstream version | License notice |
| --- | --- | --- |
| chess.js | [0.10.3](https://www.npmjs.com/package/chess.js/v/0.10.3) | [BSD-2-Clause notice](vendor/chess.LICENSE.txt) |
| PGN Parser | [1.4.19](https://www.npmjs.com/package/@mliebelt/pgn-parser/v/1.4.19) | [Apache-2.0 notice](vendor/pgn-parser.LICENSE.txt) |
| Lozza | [11.0](https://github.com/op12no2/lozza/releases/tag/v11.0) | [Upstream permission statement](vendor/lozza.LICENSE.txt), verified against [the exact v11.0 LICENCE](https://github.com/op12no2/lozza/blob/v11.0/LICENCE). Do not relabel this informal permission as MIT. |

Lozza's release JavaScript is wrapped locally for use as a Web Worker; the existing upstream permission statement is preserved. It permits broad use in informal wording and requests project feedback as a courtesy. Confirm explicit redistribution/commercial-use terms if a commercial launch or material modification is planned. Check whether PGN Parser's release archive includes additional notices or bundled dependencies; the retained Apache-2.0 text alone is not proof all release obligations are met.

Prior-art links are research references, not licenses for copied code or assets. Preserve the project license and the individual third-party notices whenever distributing the app, including its website copy.

## Distribution review under GPL-3.0-or-later

The current project license does not relicense vendored libraries. Earlier MIT-licensed revisions retain their original grants. The exact Lozza 11.0 permission statement is informal; explicit permission for redistribution of the GPL-covered combination and compatibility with GPLv3 remain unresolved, not established by the upstream wording or a scanner. Confirm those terms with the rights holder or replace the engine with a verified compatible alternative before distributing a combined GPL-covered build. Confirm bundled PGN Parser dependency obligations as well.

Before distributing a new browser build (including the website copy), review the exact artifact, retain GPL and upstream notices, satisfy GPLv3 section 6 for any non-source forms, and ensure the corresponding source is available as required. This includes separately deployed copies; changing this repository does not update them automatically. Preserve the required notices and verify that no additional restrictions conflict with the GPL.

## Verification

ScanCode Toolkit 33.0.0 inspected all 23 regular files of commit `b96a6937af1c7b5b61e14b9bfa8dbee899ce1dd0`, retrieved and hash-verified against the GitHub tree; no files skipped or unreported. The chess.js script triggered BSD-2-Clause and BSD-3-Clause clues (the latter at its older BSD reference). The exact integrity-verified chess.js 0.10.3 npm artifact declares BSD-2-Clause, and both the script and LICENSE match the vendored bytes. The exact PGN Parser 1.4.19 release UMD script and LICENSE also match byte-for-byte; the archive includes no separately named LICENSE/NOTICE file other than LICENSE, but it declares a pgn-types dependency, whose inclusion/terms in the UMD build remain to be reviewed. Lozza's exact upstream permission statement matches the existing notice; no standardized license was detected. These checks establish provenance and scanner evidence, not a legal compliance verdict.
