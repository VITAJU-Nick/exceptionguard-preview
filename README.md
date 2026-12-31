# VITAJU ExceptionGuard — synthetic sample demonstration

**Public synthetic-only local evaluation preview. Not a hosted API.** Independent evaluation experiment, not an Aqua Security or Trivy project. This folder contains only a static, synthetic demonstration (not the real local report diagnostic).

ExceptionGuard explores whether explicit uncertainty states could improve review of machine-readable npm vulnerability reports. The separate P0.2 local diagnostic is limited to Trivy schema 2 npm filesystem/repository JSON with portable relative npm lockfile targets. This demo does not parse, scan, compare, suppress, investigate or remediate real findings, and is not a compliance, vulnerability detection, or deployment decision tool.

## Try the fixed examples locally

Requires Node.js 22.13+; no npm install or dependencies.

```sh
node --test demo.test.mjs
node demo.mjs --local-test
```

Run in another terminal:

```sh
curl http://127.0.0.1:8789/v1/demo/normalized
curl http://127.0.0.1:8789/v1/demo/ambiguous
curl http://127.0.0.1:8789/v1/demo/rejected
```

Stop the local process when finished. The default command `node demo.mjs` starts no listener and exits with code 2. Local-test mode binds 127.0.0.1 only. All three routes are exact GET requests with no body or query; results are predetermined synthetic examples. OpenAPI lists only the local test URL, not a market endpoint. Local in-process quotas are test constraints, not guaranteed distributed limits. No external access is enabled.

| Example | Interpretation |
|---|---|
| normalized / UNVERIFIED | Example of normalization without independently verified source |
| ambiguous / UNKNOWN | Example of uncertainty or incomplete representation |
| rejected / REJECT | Example of an invalid/over-limit input being declined |

HTTP 200 means the example was retrieved. **Every response returns `canAuthorizeDeployment: false`; no outcome is a PASS or verified security decision.**

## Feedback

We want to learn whether report triage currently creates repeat manual work and whether clearly separating ambiguous versus unverified reports helps. Please use only synthetic examples. Never send actual scan reports, company details, package names/paths, source code, credentials, personal data, or real vulnerability findings. Do not publish security incident information.

See [FAQ](FAQ.md), [contribution notes](CONTRIBUTING.md), and [security reporting](SECURITY.md). Free to view, download and run locally for evaluation. No broader commercial-use or redistribution license is granted beyond applicable GitHub terms; all rights reserved.


## VITAJU product catalogue and current feedback

- [Explore all twelve VITAJU Guard previews](https://github.com/VITAJU-Nick/VITAJU-Nick#vitaju--guard-series).
- [Read the existing synthetic example](README.md). This is a documentation illustration, not a live API or customer result.
- [Share workflow feedback or documentation issues](https://github.com/VITAJU-Nick/exceptionguard-preview/issues). This is the current GitHub feedback route, superseding any earlier proposed or conditional route above.

Feedback is voluntary: tell us what workflow you would want to review and what outcome would help. Use invented examples only; never share customer records, private configurations, credentials or personal information.
