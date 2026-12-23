# dionisio

> A GitHub App built with [Probot](https://github.com/probot/probot) that A Probot app

## Setup

```sh
# Install dependencies
npm install

# Run the bot
npm start
```

## Merge queue retries

When GitHub removes a PR from the merge queue because CI failed or timed out, Dionisio tries to requeue it once for that commit. It rechecks approvals, QA, and mergeability first. Manual removals, merge conflicts, and other removal reasons do not trigger a retry.

## Docker

```sh
# 1. Build container
docker build -t dionisio .

# 2. Start container
docker run -e APP_ID=<app-id> -e PRIVATE_KEY=<pem-value> dionisio
```

## Contributing

If you have suggestions for how dionisio could be improved, or want to report a bug, open an issue! We'd love all and any contributions.

For more, check out the [Contributing Guide](CONTRIBUTING.md).

## License

[ISC](LICENSE) © 2022 Guilherme Gazzo
