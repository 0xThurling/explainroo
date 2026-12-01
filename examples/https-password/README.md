# How HTTPS protects a password

A generated live explainer that distinguishes transport security from server
trust. It covers the problem with HTTP, certificate identity, session-key
agreement, encrypted requests, server-side decryption and hashing, tamper
detection, and the limits of a padlock.

```bash
node bin/explainroo.js live videos/https-password --spec examples/https-password/spec.json
node bin/explainroo.js check videos/https-password
```

`script.md` and `scenes.js` are generated from `spec.json`.
