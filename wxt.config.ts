import { defineConfig } from "wxt";
export default defineConfig({
  manifest: {
    default_locale: "en",
    name: "__MSG_extensionName__",
    description: "__MSG_extensionDescription__",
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
