# Aidex creative resource index

Start with this page. Load only the capability, resource records, and recipe needed for the task. These files are repository documentation outside every publishable package.

| Task | Load next |
| --- | --- |
| Find resources and gaps for a capability | `capabilityMap` in [capabilities.json](capabilities.json), then only the matching recipe |
| Evaluate a specific tool or check a prior rejection | Query [resources.jsonl](resources.jsonl) by exact ID and open only its evidence references |
| Review a visual proof | [quality.md](quality.md) |
| Gait, FK/IK, blending, audio sync, documents | [techniques.md](techniques.md) |

```sh
jq '.capabilityMap["asset-certification"]' docs/creative/capabilities.json
jq -c 'select(.id == "khronos-gltf-validator")' docs/creative/resources.jsonl
```

A recommendation is not an approval. Confirm the project's fixtures and dependency versions before using a resource.

Read [catalog.md](catalog.md) for the offline snapshot and planning boundary, [discovery.md](discovery.md) for opt-in metadata intake, and [studio.md](studio.md) for Creative Engine, Shared Content Studio and recipe retrieval. [resource-index.json](resource-index.json) records inventory counts.
