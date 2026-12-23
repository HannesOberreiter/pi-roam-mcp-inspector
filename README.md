# MCP Inspector

Search the tools of every MCP server you can see in Pi Roam, with their agent call names, server health and listing problems. Read only.

![Opening the inspector with Cmd+K, searching tools and opening one](docs/inspector.gif)

## Install

Needs Pi Roam 1.10.0 or newer. Early version: tested by its author only.

```sh
pi-roam plugin install git:github.com/HannesOberreiter/pi-roam-mcp-inspector@v0.2.0
```

## Use it

Press **Cmd+K** (Ctrl+K elsewhere) and choose **MCP Inspector**: it shows the servers in Global. To see a project's or
session's servers too, open that place, press Cmd+K and choose **Switch app…**, then MCP Inspector. Home shows no tile
for it.

- **Servers**: each one's connection, its last problem and how many tools it lists. A row opens the server's Settings.
- **Add MCP server**: opens Pi Roam's own form, where you may add one.
- **Search**: every word, anywhere in a tool's name, title, description, server or call name.
- **Tool details**: the whole description and the name agents call it by, ready to copy.
- **Findings**: tools with no description, tools several servers list under one name, and tools whose call name
  Pi Roam changes with a hash (too long, or not unique).

## Limits

- **No parameters and no test calls.** Pi Roam gives tool schemas and calls to agents only (the MCP server kind's Use).
  The inspector reads as you do and doesn't work around that.
- **No servers from the agents' `mcp.json` files.** Pi Roam doesn't offer their tools to other plugins.
- A server only the agents can see isn't listed. If its name clashes with a listed one, that one's call names can differ.
- Call names repeat Pi Roam's naming rules, which it doesn't export. A change there needs a change here.

The plugin runs in the page only. It stores nothing, sends nothing anywhere and calls no tool.

## Develop

Needs Node 26.15.1 or newer.

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
CHROMIUM_BIN=/path/to/chromium npm run test:browser
```

The browser test starts a throwaway Pi Roam with example MCP servers. It is skipped without `CHROMIUM_BIN`.

`npm run demo` records the GIF above on the same example servers. It needs `CHROMIUM_BIN` and ffmpeg. Run it after a
change to the look.

## Not the official MCP Inspector

This is an unofficial plugin for Pi Roam. To debug a server you are building, use the
[MCP Inspector](https://github.com/modelcontextprotocol/inspector) of the Model Context Protocol project.

## License

[MIT](LICENSE)
