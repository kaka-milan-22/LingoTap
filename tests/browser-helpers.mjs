import { chromium } from "playwright";

// Restore Chrome's normal component updates. Playwright disables the detector
// model via its combined feature switch. Never attach to a personal profile.
export async function browserArgs() {
  const bootstrap = await chromium.launchPersistentContext("", {
    channel: "chromium",
    args: ["--enable-automation"],
  });
  try {
    const cdp = await bootstrap.newCDPSession(await bootstrap.newPage());
    const flags = (await cdp.send("Browser.getBrowserCommandLine")).arguments;
    return {
      headless: true,
      ignoreDefaultArgs: [
        "--disable-extensions",
        "--disable-component-update",
        "--disable-background-networking",
        "--disable-field-trial-config",
        ...flags.filter((x) => x.startsWith("--disable-features=")),
      ],
    };
  } finally {
    await bootstrap.close();
  }
}

export async function button(page, client, pattern, timeout = 5000) {
  const until = Date.now() + timeout;
  let nodes;
  while (Date.now() < until) {
    ({ nodes } = await client.send("Accessibility.getFullAXTree"));
    const node = nodes.find(
      (n) => n.role.value === "button" && pattern.test(n.name?.value),
    );
    if (node) {
      const { model } = await client.send("DOM.getBoxModel", {
        backendNodeId: node.backendDOMNodeId,
      });
      const [x, y, , , right, bottom] = model.border;
      await page.mouse.click((x + right) / 2, (y + bottom) / 2);
      return;
    }
    await page.waitForTimeout(60);
  }
  throw Error(
    "Missing fixture control " +
      pattern +
      " " +
      nodes.filter((n) => n.role.value === "button").map((n) => n.name.value),
  );
}
