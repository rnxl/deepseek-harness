# Ollama and Open Computer Use

English | [中文](README.zh.md)

This example adds a local Ollama provider and the Open Computer Use MCP server to Harness. The installed models appear under **Ollama (local)** in the standard model picker. Open Computer Use registers its tools through Harness's MCP manager.

1. Start Ollama with `OLLAMA_CONTEXT_LENGTH=16384` or higher and install a local model with tool calling. Harness includes its tool schemas and instructions in the request. For screenshot-driven tasks, use a model that supports both vision and tools.
2. Install [Open Computer Use](https://github.com/iFurySt/open-computer-use). On Windows, use the path to the native `open-computer-use.exe` from the package's `dist/windows/amd64` or `dist/windows/arm64` directory. On macOS, grant the Accessibility and Screen Recording permissions requested by the runtime.
3. From the Harness checkout, build the app, generate the overlay, and launch Web:

   ```sh
   pnpm install --frozen-lockfile
   pnpm run build
   node apps/cli/config/examples/ollama-computer-use/generate.mjs ollama.ocu.patch.yml "/absolute/path/to/open-computer-use"
   pnpm dsh web --patch ./ollama.ocu.patch.yml
   ```

Select an Ollama model and try a read-only first task such as “Use Open Computer Use to list my open apps.” The MCP server runs on the machine that hosts Harness and needs access to its signed-in graphical session.

Discovery runs when the overlay is generated. Generate a new file and launch with that file after pulling or removing models. The generator reads Ollama's local model list and capability metadata. It includes local models that advertise tool calling and enables image input for those that also advertise vision. Set `OLLAMA_HOST` for a different loopback origin. The overlay configures Harness's context and output fallbacks at 16384 and 4096 tokens.

A model's own `num_ctx` overrides the server setting. If the generator reports a small `num_ctx`, create a new tag using an [Ollama Modelfile](https://docs.ollama.com/modelfile) with `FROM <existing-tag>` and `PARAMETER num_ctx 16384`, then regenerate the overlay and select the new tag.

The installed Desktop app uses the same Web runtime. To apply the overlay there, incorporate its two inserted rows into the Desktop profile's `cordis.patch.yml` under your Harness home, then restart Desktop.
