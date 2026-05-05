# Lenta Bot

Telegram bot that generates PDF graduation ribbons.

## Local development

```bash
npm install
BOT_TOKEN=xxx DB_PATH=./state.db npm run dev
```

Test rendering without Telegram: `http://localhost:3000/test-render?class=11Б`

## Deploy to Fly.io

### One-time setup

1. Install flyctl: `curl -L https://fly.io/install.sh | sh`
2. Login: `fly auth login`
3. Get a Telegram bot token from @BotFather

### Deploy

```bash
fly launch --no-deploy --copy-config       # uses existing fly.toml
fly volumes create lenta_data --size 1     # 1 GB persistent disk for SQLite
fly secrets set BOT_TOKEN=<your_bot_token>
fly deploy
```

After deploy, set the Telegram webhook (replace placeholders):

```
https://lenta-bot.fly.dev/set-webhook?secret=<BOT_TOKEN>
```

### Update

```bash
fly deploy
```

### Logs

```bash
fly logs
```
