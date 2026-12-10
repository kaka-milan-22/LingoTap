import { defineConfig } from "wxt";
export default defineConfig({
  manifest: {
    name: "LingoTap",
    description: "Turn everyday browsing into English learning. Hear words in context and save them with examples for review.",
    permissions: ["storage", "contextMenus"],
    optional_host_permissions: ["https://*/*", "http://localhost/*", "http://127.0.0.1/*", "http://[::1]/*"],
    action: {
      default_title: "LingoTap",
      default_icon: {
        16: "toolbar/16.png",
        24: "toolbar/24.png",
        32: "toolbar/32.png",
        48: "toolbar/48.png",
      },
    },
  },
});
