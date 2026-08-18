# curastack

Django, in TypeScript, for one operator.

```bash
npx curastack create acme
```

This package is a **bootstrapper**. It clones the private `antillean-industries/curastack`
template using the git credentials you already have, then runs the CLI inside it. There is no
token in this package and nothing to leak — if you cannot read the repository, you get a clear
error and nothing else.

```bash
npx curastack create acme --mailer resend --storage s3 --queue pgboss
npx curastack create acme --template ./local-checkout   # skip the clone
```
