import { defineConfig } from "wxt";
export default defineConfig({
  manifest: {
    name: "LingoTap",
    description: "Translate selected text and collect vocabulary in context.",
    permissions: ["storage", "contextMenus"],
    optional_host_permissions: ["https://*/*", "http://*/*"],
    action: { default_title: "LingoTap" },
  },
});
