import { defineConfig } from "wxt";
export default defineConfig({
  manifest: {
    name: "LingoTap",
    description: "Turn everyday browsing into English learning. Hear words in context and save them with examples for review.",
    permissions: ["storage", "contextMenus"],
    optional_host_permissions: ["https://*/*", "http://*/*"],
    action: { default_title: "LingoTap" },
  },
});
