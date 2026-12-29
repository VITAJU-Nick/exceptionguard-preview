# FAQ (public local evaluation preview)

**Is this an alternative to Trivy or a vulnerability scanner?** No. It only illustrates three fixed diagnostic outcome concepts, and has no real report processing.

**Can I use it to approve a vulnerability exception or a deployment?** No. Every response has `canAuthorizeDeployment: false`. No state establishes that an environment is safe or a scan complete.

**How do I test my real report?** Do not submit one to this demo, GitHub, API.market, or support. The separate local diagnostic is not distributed in this preview. It supports only a narrow subset of Trivy schema 2 npm filesystem/repository JSON with exact portable relative lockfile paths; the original file stays local. A future private evaluation would require explicit authorization and separate distribution.

**Why are all endpoints GET and why are queries/bodies disallowed?** They are exact predetermined sample routes. This limits the demo's functional scope, not what an intermediary can receive or log. Do not insert secrets or personal data even into invalid requests.

**What about security and privacy?** No source scan, reports, credentials, authentication service or external origin is included. The local demo does not intentionally log requests. An eventual marketplace proxy may retain complete requests and responses; see API.market's [privacy policy](https://api.market/privacy_policy). Neither a loopback demo nor an error response protects data that has already been transmitted.

**What about pricing?** This is a free local evaluation preview; there is no hosted API, subscription or paid usage. No cost, security, uptime or compliance guarantees are made.
