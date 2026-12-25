# Collections

This directory contains the **collection files**, which are the central source of truth for scripts and categories within debloat.net.

In addition to the collection files, this folder contains two special files:

- [`.schema.yaml`](./.schema.yaml): Provides the schema definition for collection files.
- [`collection.yaml.d.ts`](./collection.yaml.d.ts): Defines TypeScript typings for the collection files.

The [`changes/`](./changes/) folder records renamed, removed and added scripts and changed presets. Update it together with a collection file. See [`application.md`](./../../../docs/application.md#catalog-changes).

## Additional documentation

- Refer to [`collection-files.md`](./../../../docs/collection-files.md) for details on the structure of these files.
- To validate these files, use the `validate-collections-yaml` script. For instructions, see its [`README.md`](./../../../scripts/validate-collections-yaml/README.md).
