const statusEl = document.getElementById("status");

// All button handlers
document.getElementById("b-for").onclick = () => run("for");
document.getElementById("b-agn").onclick = () => run("against");
document.getElementById("b-poi").onclick = () => run("pois");
document.getElementById("b-cite").onclick = () => run("citations");
document.getElementById("b-amend").onclick = () => runWithMode("amendments", "Generating amendments...", "✓ Amendments generated");
document.getElementById("b-analyze").onclick = () => runWithMode("resolution_analysis", "Analyzing resolution...", "✓ Analysis complete");
document.getElementById("b-caucus").onclick = () => runCaucus();

async function getContent() {
  const glink = document.getElementById("glink").value;
  const textInput = document.getElementById("textInput").value;

  if (glink) {
    const docId = glink.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (!docId) {
      updateStatus("Invalid Google Doc link", "error");
      return null;
    }
    try {
      updateStatus("Fetching document...", "loading");
      const text = await fetch(`https://docs.google.com/document/d/${docId[1]}/export?format=txt`).then(r => r.text());
      return text.substring(0, 4000);
    } catch (e) {
      updateStatus("Failed to fetch doc: " + e.message, "error");
      return null;
    }
  } else if (textInput) {
    return textInput.substring(0, 4000);
  } else {
    updateStatus("Provide a Google Doc link or text", "error");
    return null;
  }
}

function sendToTab(mode, res, successMsg) {
  chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
    if (tabs[0]?.id) {
      chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        files: ['content.js']
      }).then(() => {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: "DISPLAY_RESULT",
          mode,
          data: res
        }).then(() => {
          updateStatus(successMsg, "success");
          setTimeout(() => window.close(), 1000);
        }).catch(err => {
          updateStatus("Failed to display: " + err.message, "error");
        });
      }).catch(err => {
        updateStatus("Failed to inject script: " + err.message, "error");
      });
    }
  });
}

async function run(mode) {
  const content = await getContent();
  if (!content) return;

  updateStatus("AI is thinking...", "loading");

  try {
    const payload = { mode, content };
    if (mode === "for") { payload.stance = "for"; payload.mode = "full_speech"; }
    else if (mode === "against") { payload.stance = "against"; payload.mode = "full_speech"; }

    const res = await chrome.runtime.sendMessage({ action: "CALL_AI", payload });

    if (!res || res.error) { updateStatus("AI Error: " + (res?.error || "No response"), "error"); return; }

    sendToTab(mode, res, "✓ Displayed on page");

  } catch (e) {
    updateStatus("Error: " + e.message, "error");
  }
}

async function runWithMode(mode, loadingMsg, successMsg) {
  const content = await getContent();
  if (!content) return;

  updateStatus(loadingMsg, "loading");

  try {
    const res = await chrome.runtime.sendMessage({
      action: "CALL_AI",
      payload: { mode, content }
    });

    if (!res || res.error) { updateStatus("AI Error: " + (res?.error || "No response"), "error"); return; }

    sendToTab(mode, res, successMsg);

  } catch (e) {
    updateStatus("Error: " + e.message, "error");
  }
}

async function runCaucus() {
  const country = document.getElementById("c-country").value.trim();
  const committee = document.getElementById("c-committee").value.trim();
  const topic = document.getElementById("c-topic").value.trim();

  if (!country || !committee || !topic) {
    updateStatus("Fill in country, committee & topic", "error");
    return;
  }

  updateStatus("Generating caucus kit...", "loading");

  try {
    const res = await chrome.runtime.sendMessage({
      action: "CALL_AI",
      payload: {
        mode: "moderated_caucus",
        content: { country, committee, topic }
      }
    });

    if (!res || res.error) { updateStatus("AI Error: " + (res?.error || "No response"), "error"); return; }

    sendToTab("moderated_caucus", res, "✓ Caucus kit ready");

  } catch (e) {
    updateStatus("Error: " + e.message, "error");
  }
}

function updateStatus(text, type = "loading") {
  const el = document.getElementById("status");
  el.textContent = text;
  el.className = "status " + type;
}