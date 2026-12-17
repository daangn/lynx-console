import { withDefaultConfig } from "@lynx-js/react/testing-library/rstest-config";
import { pluginReactLynx } from "@lynx-js/react-rsbuild-plugin";
import { defineConfig } from "@rstest/core";

// Runs tests in ReactLynx's dual-thread testing environment, so "main thread"
// functions go through the real worklet transform like they do in an app
export default defineConfig({
  extends: withDefaultConfig(),
  plugins: [pluginReactLynx()],
  include: ["test/**/*.test.{ts,tsx}"],
});
