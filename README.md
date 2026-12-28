# Foundry VTT - Cosmere Roleplaying Game System
Welcome to the Foundry VTT Cosmere Roleplaying Game System! This community project provides the core system for running 
the Cosmere Roleplaying Game within Foundry VTT.

## Local Foundry v14 test build

This is an experimental v14-only port of system 3.2.0. It keeps the original
system ID, compendium paths, actor visibility options, and multiple talent
prerequisites. The manifest omits the remote update and download fields to
prevent the official v13 ZIP from replacing this build. The upstream system
browser entry and this branch's source manifest cannot install the local port.

### Build from this checkout

Use Node.js 24 and npm. Run these commands from the repository root in a
clean checkout.

```sh
npm ci --ignore-scripts
npm run build:v14
```

The build checks TypeScript, runs isolated tests against simulated Foundry
APIs, compiles the system and compendiums, and checks the output manifest.
The optional private Docker world seed is unnecessary for this build.
Use `npm run check:v14` to repeat just the type and unit checks. The separate
Playwright suite requires a licensed Foundry instance and the test world.

### Install and test locally

1. Back up your existing system and worlds. Use a separate Foundry v14 user data
   directory for testing. Both versions use the ID `cosmere-rpg`.
2. Stop the test server. Copy the contents of `build/` into a fresh
   `Data/systems/cosmere-rpg/` under the test user data directory. Check that
   `system.json`, `index.js`, `packs/`, and `assets/` are directly inside it.
3. Restart the server. Create an empty world with other modules disabled.
   A compatibility warning is expected until the port is verified in Foundry.
4. Check for startup errors, open both starter rules packs, create actors, and
   compare a limited player's view with the GM view. Add two alternatives to a
   talent prerequisite, remove one, save and reopen the tree. Check stacked
   effects, private rolls, applying damage, and a combat round with unlinked
   tokens. Reopen the world to check persistence.
5. Next try your modules one at a time, then migrate a **copy** of a world.
   Keep the original with its v13 installation for rollback. Report issues
   locally with the Foundry build and console error, keeping world data private.

### Port provenance

Based on [Ellywen 1a400d1](https://github.com/Ellywen/cosmere-rpg-v14/commit/1a400d18b77e00ae0205b316a255be12514f50ed).
The compatibility code comes from [digitalbias 69f21b0](https://github.com/digitalbias/cosmere-rpg/commit/69f21b03a26faab6c0af2a89b18b248ccaa1c0fa)
and The Metalworks v14 work relative to their shared ancestor `49ff9d9`.
The adversary skills dialog includes the visibility fix from
[The Metalworks 8788dea](https://github.com/the-metalworks/cosmere-rpg/commit/8788dea79).
This local port includes AI-assisted changes. Keep it separate from upstream
contributions. Keep the compiled content local and review the included
licenses before any distribution.

## Feature requests and bug reports
If you encounter any bugs or wish to share ideas for new features, please let us know by creating an [Issue](https://github.com/stanavdb/cosmere-rpg/issues). 
For guidelines on how to create Issues, please see [CONTRIBUTING.md](./CONTRIBUTING.md).

## Contributing
Wish to contribute? Check out [CONTRIBUTING.md](./CONTRIBUTING.md).

> [!IMPORTANT]
> Brotherwise Games has adopted a no-AI policy for the Cosmere RPG. To remain aligned with that policy, we do not accept contributions that have been created, in whole or in part, using generative AI tools.
>  
> If your pull request contains any content that was created with the assistance of generative AI, we will be unable to accept it.

## License
The code and original assets in this project are licensed under the [MIT License](./LICENSE).

However, some content in this repository is included with permission from Brotherwise Games and is **not** covered by the MIT License.

This includes (but may not be limited to) the following directories:
- `src/packs/rules/`
- `src/packs/tables/`

These directories contain official material from the *Cosmere Roleplaying Game* and are subject to separate terms.  
Each includes a `LICENSE` file with the relevant details.

Do not copy, redistribute, or reuse this content outside of this project.
