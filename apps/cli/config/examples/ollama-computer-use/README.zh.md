# Ollama 与 Open Computer Use

[English](README.md) | 中文

此示例将本地 Ollama 提供方和 Open Computer Use MCP 服务器添加到 Harness。已安装的模型显示在常规模型选择器的 **Ollama (local)** 下。Open Computer Use 通过 Harness 的 MCP 管理器注册工具。

1. 将 `OLLAMA_CONTEXT_LENGTH` 设为 16384 或更高后启动 Ollama，并安装支持工具调用的本地模型。Harness 会在请求中包含工具架构和指令。需要根据屏幕截图操作时，请使用同时支持视觉输入和工具调用的模型。
2. 安装 [Open Computer Use](https://github.com/iFurySt/open-computer-use)。在 Windows 上，使用软件包的 `dist/windows/amd64` 或 `dist/windows/arm64` 目录下的原生 `open-computer-use.exe` 路径。在 macOS 上，授予运行时请求的辅助功能和屏幕录制权限。
3. 在 Harness 检出目录中构建应用、生成覆盖配置并启动 Web：

   ```sh
   pnpm install --frozen-lockfile
   pnpm run build
   node apps/cli/config/examples/ollama-computer-use/generate.mjs ollama.ocu.patch.yml "/absolute/path/to/open-computer-use"
   pnpm dsh web --patch ./ollama.ocu.patch.yml
   ```

选择一个 Ollama 模型，先尝试只读任务，例如“用 Open Computer Use 列出我打开的应用”。MCP 服务器在运行 Harness 的机器上启动，需要访问该机器上已登录的图形桌面会话。

生成覆盖配置时会发现模型。拉取或删除模型后，请生成新文件，并用该文件重新启动。生成器读取 Ollama 的本地模型列表和能力元数据，纳入声明支持工具调用的本地模型，并为同时声明支持视觉的模型启用图像输入。要使用其他环回地址，请设置 `OLLAMA_HOST`。覆盖配置将 Harness 的上下文长度和输出长度回退值分别设为 16384 和 4096 个 token。

模型自身的 `num_ctx` 会覆盖服务器设置。如果生成器提示 `num_ctx` 过小，请使用包含 `FROM <existing-tag>` 和 `PARAMETER num_ctx 16384` 的 [Ollama Modelfile](https://docs.ollama.com/modelfile) 创建新标签，然后重新生成覆盖配置并选择新标签。

已安装的 Desktop 应用使用同一个 Web 运行时。要在 Desktop 中应用此覆盖配置，请将其中插入的两个配置项合并到 Harness 主目录下 Desktop profile 的 `cordis.patch.yml`，然后重启 Desktop。
