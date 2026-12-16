chrome.runtime.onMessage.addListener((event, sender, reply) => {
  if (event === "offscreen") {
    chrome.offscreen
      .createDocument({
        url: "probe.html?offscreen",
        reasons: ["DOM_PARSER"],
        justification:
          "Probe document-only API exposure in an isolated test profile.",
      })
      .then(() => reply(true));
    return true;
  }
  if (event === "offscreen-status") {
    chrome.runtime.sendMessage("probe-offscreen").then(reply);
    return true;
  }
});
