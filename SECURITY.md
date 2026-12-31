# Security policy

Report vulnerabilities privately to **isudheerbabu.dev@gmail.com**. Include the affected package and version or commit, the impact, and sanitized evidence. Do not include live credentials or publish a public issue while coordinating a fix.

This policy covers Aidex packages, bundled skills, CI and release workflows, and the trust boundaries of provider, MCP, tool and filesystem integrations. Report the affected release even if it differs from the current branch. A long-term support window has not been announced.

Maintainers will confirm scope, affected versions and containment privately. If a package or resource is compromised, pause affected releases or activation, revoke compromised credentials or approvals, identify affected artifacts by version and digest, and coordinate an advisory and replacement release. Only maintainers with the appropriate authority should deprecate affected versions or change registry or repository settings.

The [2.0.0 release scope](docs/release/2.0.0-release-scope.md) lists supported and disabled capabilities. See the [Shield audit](docs/security/aidex-shield-audit.md) for host and library responsibilities and the [release security procedure](docs/release/phase-01a3-release-security.md) for release gates.
