# shopee-mcp

[![npm](https://img.shields.io/npm/v/@dvgamerr-app/shopee-mcp?style=flat-square)](https://www.npmjs.com/package/@dvgamerr-app/shopee-mcp)
[![license](https://img.shields.io/github/license/dvgamerr-app/shopee-mcp?style=flat-square)](./LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/dvgamerr-app/shopee-mcp/ci.yml?branch=main&style=flat-square)](https://github.com/dvgamerr-app/shopee-mcp/actions)
[![GitHub Repo](https://img.shields.io/badge/GitHub-shopee--mcp-24292f?style=flat-square&logo=github)](https://github.com/dvgamerr-app/shopee-mcp)

Forked from [bintangtimurlangit/shopee-mcp](https://github.com/bintangtimurlangit/shopee-mcp), moved to Bun and the Apostate browser.

An MCP server for **exploring Shopee** — product search, prices, reviews, shops and flash sales — from any MCP client (Claude Desktop, Claude Code, etc.). Discovery only: no seller features.

> **Login required, read-only.** Shopee blocks anonymous requests, so this **unofficial** server reads public data through your own logged-in browser session (see [Why a browser?](#why-a-browser)). Signed out it is read-only; signed in it also offers [experimental account tools](#account-mode-experimental) for your orders, cart, vouchers, likes and follows.

**Full reference:** [Documentation](./docs/README.md) · **Changelog:** [CHANGELOG.md](./CHANGELOG.md) · **Versioning & releases:** [docs/RELEASES.md](./docs/RELEASES.md)

## Tools

| Tool                   | What it returns                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_products`      | Keyword search with sorting, **filters** (price range, min rating, seller location, Shopee Mall only) & pagination — prices, sold counts, IDs, URLs.       |
| `get_product_detail`   | One product — price & discount, rating, sold count, stock, category, **specs**, **shipping** (fee, free-shipping threshold, ETA), **seller**, description. |
| `get_product_variants` | Every variant of a listing — model IDs, variant names, per-variant prices and availability. Opt into `includeStock` for exact counts.                      |
| `get_product_reviews`  | Rating summary (star breakdown, with-media/comment counts) and pages of buyer reviews — filter by star rating, comments, or media.                         |
| `get_shop_info`        | A seller's profile by shop ID or username — badges, rating, products, followers, chat response rate/time, join date, last active.                          |
| `get_shop_products`    | One shop's catalogue, with sorting (popular, newest, top sales, price) & pagination.                                                                       |
| `get_flash_sale`       | The current Flash Sale — session window, upcoming sessions, and deals with flash vs. original price and how much stock is claimed.                         |
| `check_login_status`   | Whether the saved browser session is logged into Shopee — check this first instead of waiting on a slow failure.                                           |

### Tool annotations

Per the [MCP annotations spec](https://modelcontextprotocol.io/) — every default tool is read-only, with no side effects.

| Tool                   | Read-only | Idempotent | Destructive |
| ---------------------- | :-------: | :--------: | :---------: |
| `search_products`      |     ✓     |     ✓      |      –      |
| `get_product_detail`   |     ✓     |     ✓      |      –      |
| `get_product_variants` |     ✓     |     ✓      |      –      |
| `get_product_reviews`  |     ✓     |     ✓      |      –      |
| `get_shop_info`        |     ✓     |     ✓      |      –      |
| `get_shop_products`    |     ✓     |     ✓      |      –      |
| `get_flash_sale`       |     ✓     |     –      |      –      |
| `check_login_status`   |     ✓     |     ✓      |      –      |

## Account mode (experimental)

When the saved session is **logged in**, the server also offers tools that work on **your own account**. When it isn't, you get the read-only tools above and the account tools are hidden. The server checks the login in the background at startup and whenever `check_login_status` runs or a request reports a lapsed session, and tells your MCP client to refresh its tool list (`notifications/tools/list_changed`). Set `SHOPEE_ACCOUNT_TOOLS=off` to stay read-only even while logged in.

**Read your account**

| Tool                | What it returns                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| `get_orders`        | Your orders by tab (all, to ship, to receive, completed, cancelled) — status, shop, items, totals. |
| `get_order_detail`  | One order — items, total paid, payment channel, timeline, courier, tracking number & events.       |
| `get_my_vouchers`   | Vouchers in your wallet — benefit, scope, minimum spend, expiry, code.                             |
| `get_coins`         | Shopee Coins balance and recent coin transactions.                                                 |
| `get_notifications` | Order updates, promotions, or Shopee updates.                                                      |
| `get_cart`          | Your cart grouped by shop — items, variants, quantities, prices, model IDs.                        |
| `get_shop_vouchers` | A shop's claimable vouchers, and which ones you've already claimed.                                |

**Act on your account** — these modify your Shopee account:

| Tool                 | What it does                                                                |
| -------------------- | --------------------------------------------------------------------------- |
| `add_to_cart`        | Adds a product — the exact variant via `modelId` — in a quantity of 1-20.   |
| `update_cart_item`   | Changes a cart line's quantity, or removes it with `quantity: 0`.           |
| `like_product`       | Likes or unlikes a product.                                                 |
| `follow_shop`        | Follows or unfollows a shop.                                                |
| `claim_shop_voucher` | Claims one of a shop's vouchers into your wallet (a claim can't be undone). |

How they stay safe:

- **Nothing checks out, pays, or touches addresses, payment methods, passwords, or chat.** Order detail omits your address and phone number.
- Every action clicks **Shopee's own button** on the real page (never a hand-crafted request), then reports only what Shopee's response confirmed.
- They check the current state first — liking a liked product, or claiming a claimed voucher, changes nothing.
- They refuse rather than guess: a multi-variant listing needs an explicit `modelId`, `add_to_cart` verifies the quantity box shows exactly what you asked for and never falls back to "Buy Now", and `claim_shop_voucher` only clicks when the page's voucher buttons line up with the shop's voucher list.

They drive Shopee's UI, so a site redesign can break them — hence _experimental_. The cart tools build on [@DystopiaOwO](https://github.com/DystopiaOwO)'s fork.

## Why a browser?

Shopee does **not** expose an open API or server-rendered product HTML. Its `/api/v4/*` endpoints are guarded by an anti-fraud gate (`error 90309999`) that requires per-request signature headers (`af-ac-enc-dat`, `x-sap-sec`, …) minted by Shopee's own obfuscated SDK. Plain `fetch`, headless Chromium, and even a hand-rolled fetch from inside the page all get rejected.

So this server:

1. Drives **[Apostate](https://github.com/heretic-tech/apostate)** — a Chromium with its fingerprint (user agent, GPU, screen, fonts) patched in C++, free and with no license key — against a **persistent profile you log into once**.
2. **Navigates to the real Shopee page and intercepts the response** its own app fetches, so the request carries valid signatures.

The browser must run **headed** (Shopee detects headless); on a server use a virtual display (`xvfb`).

## Install

Pick one. The **executable** needs nothing else installed; the other two need [Bun](https://bun.sh/) 1.2+. None of them needs Node.js.

### Option A: download the executable (recommended)

Each [release](https://github.com/dvgamerr-app/shopee-mcp/releases) has one file per platform, built with `bun build --compile`. The same file is the server and the login.

| Platform              | File                         |
| --------------------- | ---------------------------- |
| Windows x64           | `shopee-mcp-windows-x64.exe` |
| Linux x64             | `shopee-mcp-linux-x64`       |
| Linux arm64           | `shopee-mcp-linux-arm64`     |
| macOS (Apple silicon) | `shopee-mcp-darwin-arm64`    |

**Linux / macOS**: download it, make it executable and put it on your `PATH` as `shopee-mcp`:

```bash
# Use shopee-mcp-linux-arm64 or shopee-mcp-darwin-arm64 for the other platforms.
curl -fL -o shopee-mcp https://github.com/dvgamerr-app/shopee-mcp/releases/latest/download/shopee-mcp-linux-x64
chmod +x shopee-mcp
sudo mv shopee-mcp /usr/local/bin/
```

**Windows** (PowerShell):

```powershell
$dir = "$env:LOCALAPPDATA\shopee-mcp"
New-Item -ItemType Directory -Force $dir | Out-Null
Invoke-WebRequest https://github.com/dvgamerr-app/shopee-mcp/releases/latest/download/shopee-mcp-windows-x64.exe -OutFile "$dir\shopee-mcp.exe"
```

Then either add that folder to your `PATH` or use the full path (`%LOCALAPPDATA%\shopee-mcp\shopee-mcp.exe`) wherever this README says `shopee-mcp`.

The files are not code-signed, so your OS may stop the first run:

- **Windows:** SmartScreen or Smart App Control may block `shopee-mcp.exe`, or the Apostate browser it downloads. Allow it, or build it yourself (option B).
- **macOS:** a file downloaded in a browser is quarantined; clear it with `xattr -d com.apple.quarantine shopee-mcp`. If macOS still kills it, sign it locally with `codesign --sign - shopee-mcp`.

### Option B: build the executable yourself

```bash
git clone https://github.com/dvgamerr-app/shopee-mcp.git
cd shopee-mcp
bun install
bun run build        # dist/shopee-mcp-<os>-<arch>[.exe] for this machine
bun run build all    # or every platform above, cross-compiled
```

Copy the file from `dist/` and install it as in option A. The executable runs without Bun, so you can build on one machine and copy it to another.

### Option C: Bun package

```bash
bun add -g @dvgamerr-app/shopee-mcp
```

This puts **`shopee-mcp`** on your `PATH`, as with option A. Or run it without installing: `bunx @dvgamerr-app/shopee-mcp`.

To work on the code, run it from a checkout instead: `bun install`, then `bun run login` and `bun src/index.ts`. There is no build step.

## Set up

### 1. Log in once

Shopee blocks anonymous requests, so you sign in one time. This saves a session to `~/.shopee-mcp/chrome-profile`.

```bash
shopee-mcp login
```

- The first run downloads the Apostate browser (~200 MB) and caches it.
- A browser window opens. Log in, then press Enter in the terminal.
- On a desktop or WSLg the window appears normally. On a machine with no display, use `xvfb-run -a shopee-mcp login`.
- Run it again only when the session expires.

### 2. Register with your MCP client

Point the client at the executable by its **absolute path**. The server opens a **headed** browser, so it needs a display. On a machine without one, wrap the command in `xvfb-run`.

Claude Desktop / Claude Code `mcpServers` entry:

```json
{
  "mcpServers": {
    "shopee": {
      "command": "/usr/local/bin/shopee-mcp",
      "args": []
    }
  }
}
```

- **Windows:** `"command": "C:\\Users\\<you>\\AppData\\Local\\shopee-mcp\\shopee-mcp.exe"`.
- **No display:** `"command": "xvfb-run"`, `"args": ["-a", "/usr/local/bin/shopee-mcp"]`.
- **From a source checkout:** `"command": "bun"`, `"args": ["/absolute/path/to/shopee-mcp/src/index.ts"]`.

More clients (Claude Code CLI, Hermes, Cursor and others) are in [docs/CONFIGURATION.md](./docs/CONFIGURATION.md#mcp-configuration-all-clients).

## Configuration

All optional — see `.env.example`. Set them in the `"env"` block of your MCP client config, or in a `.env` file in the directory the server starts in.

| Variable               | Default                        | Purpose                                                               |
| ---------------------- | ------------------------------ | --------------------------------------------------------------------- |
| `SHOPEE_DOMAIN`        | `shopee.co.th`                 | Regional Shopee domain (`.co.th`, `.co.id`, `.com.my`, `.sg`, `.tw`). |
| `SHOPEE_LOCALE`        | _derived from domain_          | Browser locale override.                                              |
| `SHOPEE_TIMEZONE`      | _derived from domain_          | Browser timezone override.                                            |
| `SHOPEE_PROFILE_DIR`   | `~/.shopee-mcp/chrome-profile` | Where the saved login lives.                                          |
| `SHOPEE_HEADLESS`      | `false`                        | Keep `false` — headless is detected.                                  |
| `SHOPEE_ACCOUNT_TOOLS` | `auto`                         | `auto`: account tools while logged in. `off`: always read-only.       |
| `CACHE_TTL_MS`         | `30000`                        | In-memory cache lifetime.                                             |
| `DEBUG`                | `false`                        | Log startup/debug info to stderr.                                     |

Tool timings and client timeouts: see [docs/CONFIGURATION.md](./docs/CONFIGURATION.md#tools-and-request-timeouts).

## Development

```bash
bun run lint         # eslint
bun run format       # prettier --write (format:check to verify)
bun run typecheck
bun run test:unit    # offline unit tests (no login/display needed)
bun run test             # live smoke test (needs a display; use xvfb-run on servers)
bun run dev          # bun --watch
bun run build        # standalone executable into dist/ (build all: every platform)
```

More detail: **[docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md)**.

## Troubleshooting

| Symptom                                       | Likely cause / fix                                                                                                      |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `🔒 Not signed in` / anonymous-request errors | No/expired session → run `shopee-mcp login`.                                                                            |
| `error 90309999` or empty results             | Shopee's anti-bot gate rejected the request. Ensure you're logged in and running **headed** (or via `xvfb-run`); retry. |
| A read returns empty for a valid product      | Shopee lazy-loads; retry, and run with `DEBUG=true` to inspect.                                                         |
| Empty or stale results right after a change   | In-memory cache — lower `CACHE_TTL_MS` or wait for the TTL to expire.                                                   |
| Headless / server has no display              | Wrap the command in `xvfb-run -a …`.                                                                                    |

## Caveats

- **Login required.** Shopee blocks anonymous browsing: with no session, `get_shop_info` still works and every other tool returns a friendly "run `shopee-mcp login`" prompt.
- **Anti-bot is a moving target.** The Apostate browser can go stale as Shopee updates detection; newer shopee-mcp releases pick up newer Apostate builds.
- Respect Shopee's Terms of Service. This is for personal market exploration, not scraping at scale.
- **Regions.** Thailand (`shopee.co.th`) is the default. Indonesia, Malaysia, Singapore and Taiwan get the matching locale, timezone and currency when you set `SHOPEE_DOMAIN`. The account action tools (like, follow, voucher claim, cart) find Shopee's buttons by their English, Indonesian or Chinese labels, so on a Thai-language page they refuse instead of clicking.

## Contributing & security

[CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md) · [Code of Conduct](./CODE_OF_CONDUCT.md)

## License

[MIT](./LICENSE)

---

## Disclaimer

This is an **unofficial** project. It is **not affiliated with, authorized, maintained, sponsored, or endorsed by Shopee or Sea Limited**.

It works by driving a real logged-in browser session against Shopee's web app, which can change without notice — a tool may break when Shopee updates its site or anti-bot behavior. Signed out it reads only public data; signed in, its experimental account tools read your own orders, cart, vouchers and notifications, and can change your cart, likes, follows and claimed vouchers — never checkout, payment, or account settings.

You are responsible for using this software in compliance with [Shopee's Terms of Service](https://shopee.co.id/docs/terms) and applicable law. Use reasonable request volumes. All product names, logos, and brands are property of their respective owners.
