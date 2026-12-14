<p align="center">
  <a href="https://weareharbingers.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/harbingers-logo-dark.svg">
      <img src=".github/assets/harbingers-logo.svg" alt="Harbingers" width="208">
    </picture>
  </a>
</p>

<h1 align="center">Harbingers Tools</h1>

<p align="center">
  Small, free web tools for the studio, from <a href="https://weareharbingers.com">Harbingers</a>.<br>
  Each one runs in your browser and saves on your device. Self-host them to sync between devices.
</p>

<p align="center"><a href="https://tools.weareharbingers.com/"><b>Open the tools →</b></a></p>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://tools.weareharbingers.com/punch-list/"><img src="apps/punch-list/public/og.png" alt="Punch List: what's left to track, on every record"></a>
      <h3>Punch List</h3>
      Studio progress board: songs down the side, parts across the top, a light in every cell.
      <p><a href="https://tools.weareharbingers.com/punch-list/"><b>Open Punch List&nbsp;→</b></a> &nbsp;·&nbsp; <a href="apps/punch-list">Source &amp; docs</a></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://tools.weareharbingers.com/patchbay/"><img src="apps/patchbay/public/og.png" alt="Patchbay: every point labelled, every path traced"></a>
      <h3>Patchbay</h3>
      A virtual patchbay rack: label every point, set normalling, patch cables and trace signal flow.
      <p><a href="https://tools.weareharbingers.com/patchbay/"><b>Open Patchbay&nbsp;→</b></a> &nbsp;·&nbsp; <a href="apps/patchbay">Source &amp; docs</a></p>
    </td>
  </tr>
</table>

No account, nothing to install.

## Two ways to use it

| | In your browser | On your own server |
|---|---|---|
| Where | [tools.weareharbingers.com](https://tools.weareharbingers.com/) | A Raspberry Pi, home server or any machine with Node |
| Saves | In that browser only, with JSON export / import | In the browser, and syncs between your devices through the server |
| Setup | None | [Below](#run-it-on-your-own-server) |

tools.weareharbingers.com updates on its own whenever a change lands on `main`.

## Run it on your own server

One small Node server runs every tool on one port: a home page at `/`, Punch List at `/punch-list/` (with the sync API), Patchbay at `/patchbay/`. The wordmark in each tool's header switches between them.

> **Upgrading from when Punch List lived at `/`?** Nothing to do. Your boards stay put, old `/#/…` links and home-screen icons open Punch List at its new address, and the old offline copy at `/` retires itself on the next visit.

```bash
git clone https://github.com/jessespencer/harbingers-tools.git
cd harbingers-tools
npm install
npm run deploy    # build every tool + start (or restart) the "harbingers-tools" pm2 process
```

Then open `http://<server>:4050`. Setting up a Raspberry Pi, backups and updating from your dev machine: [Punch List's install guide](apps/punch-list/docs/INSTALL.md).

> **No login, by design.** Keep it on your own machine, home network or tailnet, never on the open internet. See [SECURITY.md](SECURITY.md).

## Contributing

Bug fixes are welcome as pull requests; for new features or a new tool, [open an issue](https://github.com/jessespencer/harbingers-tools/issues/new/choose) first. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, commands and conventions, and [SECURITY.md](SECURITY.md) how to report a vulnerability privately.

## License

[AGPL-3.0](LICENSE). Use it, change it and self-host it freely; if you run a modified version as a service for other people, share your source with them.
