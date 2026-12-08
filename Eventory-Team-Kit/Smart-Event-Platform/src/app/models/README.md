# models/ (shared folder)

Empty on purpose. Add TypeScript interfaces here when each owner implements their resource.

- Use the exact field names agreed in `docs/mockapi-resources.md` and `AGENTS.md`.
- The resource owner writes the interface for their resource (for example Ahmad writes `order.ts`); others import it instead of redefining it.
- Nested shapes (`items`, `payment`, `requirements`, `menu`, `addresses`, ...) and enum values are still open team decisions (`docs/shared-contracts.md`). Agree on them before writing the interface.
- Status values: use only the agreed lists (`docs/shared-contracts.md`).
