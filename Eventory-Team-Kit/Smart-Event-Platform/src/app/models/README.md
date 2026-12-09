# models/ (shared folder)

Commerce defines the shared `Cart` and `Order` models here. Each owner adds the interfaces for their resources.

- Use the exact field names agreed in `docs/mockapi-resources.md` and `AGENTS.md`.
- The resource owner writes the interface for their resource (for example Ahmad writes `order.ts`); others import it instead of redefining it.
- Commerce uses the shapes and enum values authorized by Ahmad. Confirm remaining shared shapes and enum values before writing their interfaces (`docs/shared-contracts.md`).
- Status values: use only the agreed lists (`docs/shared-contracts.md`).
