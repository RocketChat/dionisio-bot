# dionisio

> A GitHub App built with [Probot](https://github.com/probot/probot) that A Probot app

## Setup

```sh
# Install dependencies
npm install

# Run the bot
npm start
```

## Rerun Dionisio QA

Organization members can comment `/recheck` on an open pull request to rerun **Dionisio QA** on its latest commit. The 👍 reaction acknowledges the request. See the PR's Checks tab for the result.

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
