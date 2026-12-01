# Project Board for Orca · 项目看板

**Scan projects at a glance, then go back to the conversation that owns the work.**

Project Board is a community plugin for viewing local Orca Bot Items by project. The desktop board offers Kanban and list views, project and status filters, exact `#` search, and item details. The right sidebar offers a compact project filter and recent items, including a “Needs you” view.

作者 / Author: **音不绝** · [GitHub](https://github.com/l1155665) · [MIT](LICENSE)

## 安装与使用

1. 本版在 **Windows / Orca Desktop 1.4.283** 验证，其他平台尚未验收。安装时使用 Orca 的插件目录，或运行：

   ```text
   orca plugin install l1155665/orca-project-board@v0.2.0 --json
   ```

   Orca 会列出本次安装的权限。确认仓库和访问范围后，按 Orca 提供的确认命令启用。
2. 在右侧「项目看板」选择一个本机 Bot。「范围 → 仅待你处理」可快速找到需要回复的事项。只有一个本机 Bot 时会自动选中。
3. 完整看板：在标签栏 **+ → 项目看板 · Project Board** 新建一个 `.projectboard` 标签，或在工作区打开仓库内的 `Project Board.projectboard`。标签文件是入口，事项仍由 Orca Items 管理。
4. 事项说明的首行可写 `项目：Atlas` 或 `Project: Atlas`，同名事项归到同一组。兼容已有的 `Multica YY-123` 首行；项目在下一行。已有 Orca 项目也可用标题前缀 `[Atlas]` 归组。其余事项显示在「未分项目」。
5. 回会话：点开看板卡片，复制「会话定位」，在原生 Orca Items 打开原卡，再点 **Chat**。当前宿主没有向插件提供通用的 Bot 会话直达接口。已有的最左侧导航栏只开放内置入口；要从左侧进入，可在 Orca 项目列表使用一个打开了 `.projectboard` 的工作区。

## Permissions and data

- **Trusted worker** runs readable Node.js source with your local user permissions. This plugin uses it to call the Orca CLI (`bot list`, `bot item list/show`, `bot work list`) against the local desktop profile. This is a read-only release for Items; it does not run automations or send Bot messages.
- **Workspace read** reads local project names for grouping. **Plugin storage** remembers the selected Bot; the editor keeps its project and view filters in its own session storage.
- No plugin backend, telemetry, external requests, or bundled task data. Activity and delivery references are rendered as plain text. The limit is 600 recent items for each selected Bot and is marked in the view when reached.

## Develop

From this directory:

```text
orca plugin types . --json
orca plugin validate . --json
orca plugin test . --json
orca plugin check . --json
```

See [the design roadmap](docs/roadmap.md) for entry points, the Multica comparison, and the proposed native chat integration. This is an independent community plugin.
