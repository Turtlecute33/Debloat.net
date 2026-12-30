# Application

Application layer is mainly responsible for:

- creating an event-based and mutable [application state](#application-state),
- [loading (parsing and compiling)](#loading-parsing-and-compiling) the [application data](#application-data).

📖 Refer to [architecture.md | Layered Application](./architecture.md#layered-application) to read more about the layered architecture.

## Structure

Application layer code exists in [`/src/application`](./../src/application/) and includes following structure:

- [**`collections/`**](./../src/application/collections/): Holds [collection files](./collection-files.md).
- [**`Common/`**](./../src/application/Common/): Contains common functionality in application layer.
- `...`: rest of the application layer source code organized using folders-by-feature structure.

## Application state

It uses [state pattern](https://en.wikipedia.org/wiki/State_pattern) with context and state objects. [`ApplicationContext.ts`](./../src/application/Context/ApplicationContext.ts) the "Context" of state pattern provides an instance of [`CategoryCollectionState.ts`](./../src/application/Context/State/CategoryCollectionState.ts) (the "State" of the state pattern) for every supported collection.

Presentation layer uses a singleton (same instance of) [`ApplicationContext.ts`](./../src/application/Context/ApplicationContext.ts) throughout the application to ensure consistent state.

📖 Refer to [architecture.md | Application State](./architecture.md#application-state) to get an overview of event handling and [presentation.md | Application State](./presentation.md#application-state) for deeper look into how the presentation layer manages state.

## Application data

Application data is collection files using YAML. You can refer to [collection-files.md](./collection-files.md) to read more about the scheme and structure of application data files. You can also check the source code [collection yaml files](./../src/application/collections/) to directly see the application data using that scheme.

Application layer [loads](#loading-parsing-and-compiling) application data into [`Application`](./../src/domain/Application/Application.ts). Once parsed, application layer provides the necessary functionality to presentation layer based on the application data. You can read more about how presentation layer consumes the application data in [presentation.md | Application Data](./presentation.md#application-data).

Application layer enables [data-driven programming](https://en.wikipedia.org/wiki/Data-driven_programming) by leveraging the data to the rest of the source code. It makes it easy for community to contribute on the project by using a declarative language used in collection files.

### Loading (parsing and compiling)

Application layer:

1. Loads the [application data](#application-data).
2. Compiles the application data, including parsing.
   This compiler implementation is simple and **single-pass**, meaning that it
   interleaves **parsing** with some **compilation** tasks.
3. Provides the domain object [`Application.ts`](./../src/domain/Application/Application.ts).

This happens through following abstractions:

- [`ApplicationProvider.ts`](./../src/application/Application/ApplicationProvider.ts): Provides singleton application object (data/state) to rest of the application.
- Loading modules:
  - `ApplicationLoader.ts`: Orchestrates constructing/loading Application object.
  - `ProjectDetailsLoader.ts`: Provides metadata about the application that's not related to any of the collections.
  - [`CollectionsLoader.ts`](./../src/application/Application/Loader/Collections/CollectionsLoader.ts): Loads, parses and compiles the collection data.
    - The build tool loads (or injects) application data ([collection yaml files](./../src/application/collections/)) into the application layer in compile time.
    - It uses [`CollectionCompiler`](./../src/application/Application/Loader/Collections/Compiler/CollectionCompiler.ts) to compile the application:
      - It compiles templating syntax during parsing to create the end scripts.
      - Read more:
        - Templating syntax in [templating.md](./templating.md)
        - How application data uses them through functions in [collection-files.md | Function](./collection-files.md#function).
      - The steps to extend the templating syntax:
        1. Add a new parser under [SyntaxParsers](./../src/application/Application/Loader/Collections/Compiler/Executable/Script/Compiler/Expressions/SyntaxParsers) where you can look at other parsers to understand more.
        2. Register your in [CompositeExpressionParser](./../src/application/Application/Loader/Collections/Compiler/Executable/Script/Compiler/Expressions/Parser/CompositeExpressionParser.ts).

## Opening a saved script

Users can open a script that they saved earlier to get its selection back and to see what changed since then.
The script file itself is the save format: every selected script is printed under its name, and the header has the version and the date.

The code is in [`Selection/Restore/`](./../src/application/Context/State/Selection/Restore/):

1. `SavedScriptParser.ts` reads the names, the revert states, the version, the date and the operating system from the text. It uses the same constants and escape functions as the [code generation](./../src/application/Context/State/Code/Generation/), so a change there needs a look at the parser.
2. `SavedScriptCatalogDetector.ts` finds the operating system. macOS and Linux files look the same, so the catalog that knows the most names wins. If both know the same number, the start code of the file decides.
3. `RestorePlanner.ts` compares the names with the current catalog and the [catalog changes](#catalog-changes). The result is a plan that the user sees and confirms.
4. `RestorePlanApplier.ts` replaces the selection.

Rules for this code:

- The file is read in memory, up to 50 MB. Nothing is uploaded or stored.
- Text from the file is never executed, rendered as HTML or copied into a generated script. Only names that lead to a script in the current catalog can be selected.
- A file without a known name changes nothing.
- New scripts are never selected on their own. A script that was saved to be reverted is never applied.

### Catalog changes

Saved scripts contain names, so a renamed script would be lost without a record of its old name.
[`collections/changes/`](./../src/application/collections/changes/) has this record for every operating system, starting with v0.14.0.

Add an entry when you add, rename or remove a script, or change its `recommend` value:

```yaml
  - date: 2026-11-18
    version: v0.18.3 # Optional, see below
    renamed:
      - from: Old name
        to: New name
    removed:
      - name: Name of the removed script
        reason: The setting does not exist anymore.
    added:
      - name: Name of the new script
        recommend: strict # Leave this out if the script is in no preset
    leftPresets: # `recommend` was removed
      - name: Name of the script
        reason: It breaks printing on some computers.
    levelChanged:
      - name: Name of the script
        from: standard # standard, strict or none
        to: strict # standard or strict
        reason: It turns off location in all apps. # Needed if `from` is standard
```

- `date` is the UTC day on which the change is published. Files saved on that day or before it get the change. Each day is used once, and the oldest day comes first.
- `version` is optional. It decides about files saved on the same day: a file made by this version or a later one already has the change. A file made by an older version never has it, also if it was saved later. Add it only if the change is published together with that new version. Otherwise a file from earlier that day would miss the change.
- The order inside a day is: `renamed`, `removed`, `added`, `leftPresets`, `levelChanged`. Use the new name of a renamed script in the other lists.
- Keep old entries as they are. If a script is renamed twice, add a second entry.
- Use `renamed` only if the script still does the same thing. Otherwise use `removed` and `added`.
- If a script was merged into another one, use `renamed` with the name of that script in `to`.
- `reason` is shown to users when a script is removed, leaves the presets or moves from Standard to Strict. Write one or two short sentences.

[`CatalogChanges.spec.ts`](./../tests/integration/application/collections/CatalogChanges.spec.ts) replays the entries from v0.14.0 and compares the names and presets with the collection files.
If an entry is missing, the test prints it in the format above. Run it with:

```bash
npx vitest run --dir tests/integration/application/collections
```
