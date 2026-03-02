(function() {
  if (window.munExtensionLoaded) return;
  window.munExtensionLoaded = true;

  let overlay = null;
  let burnInterval = null;

  chrome.runtime.onMessage.addListener((msg) => {
    console.log("[Content] Received message:", msg);
    if (msg.action === "DISPLAY_RESULT") {
      displayResult(msg.mode, msg.data);
    }
  });

  function displayResult(mode, data) {
    if (overlay) overlay.remove();
    if (burnInterval) clearInterval(burnInterval);

    overlay = document.createElement("div");
    overlay.id = "mun-tactical-overlay";
    
    let title = "";
    let htmlContent = "";
    
    if (mode === "pois") {
      title = "📊 POI Analysis";
      htmlContent = `
        <span class="poi-label">⚔️ Aggressive</span>
        <ul>${(data.aggressive || []).map(i => `<li>${i}</li>`).join('')}</ul>
        <span class="poi-label">🕊️ Diplomatic</span>
        <ul>${(data.diplomatic || []).map(i => `<li>${i}</li>`).join('')}</ul>
        <span class="poi-label">⚖️ Legal Challenges</span>
        <ul>${(data.legal || []).map(i => `<li>${i}</li>`).join('')}</ul>
      `;
    } else if (mode === "citations") {
      title = "📜 Legal Citations";
      const citations = data.citations || [];
      htmlContent = citations.map(c => `
        <div style="margin-bottom: 12px; border-left: 3px solid #c9ada7; padding-left: 10px;">
          <strong>${c.source}</strong>
          <div style="font-size: 10px; color: #9a8c98; margin-top: 2px;">
            <span style="background: #f5ebe0; padding: 2px 6px; border-radius: 2px;">${c.type}</span>
          </div>
          <div style="font-size: 11px; margin-top: 4px; color: #4a4e69;">${c.relevance}</div>
        </div>
      `).join('');
    } else if (mode === "amendments") {
      title = "🧩 Amendment Generator";
      const amendments = data.amendments || [];
      htmlContent = amendments.map((a, idx) => {
        const clauseText = a.original_clause || a.clause || `Clause ${idx + 1}`;
        return `
        <div style="margin-bottom: 16px; border: 1px solid #d6ccc2; padding: 10px; border-radius: 3px;">
          <div style="font-weight: 700; font-size: 11px; color: #4a4e69; margin-bottom: 8px;">Clause ${idx + 1}</div>
          <div style="font-size: 9px; color: #9a8c98; margin-bottom: 10px; padding: 8px; background: #fff; border-left: 2px solid #d6ccc2; font-style: italic;">${clauseText}</div>
          <div style="margin-bottom: 8px;">
            <span style="font-weight: 600; font-size: 10px; color: #2d6a4f;">✓ STRENGTHEN</span>
            <div style="font-size: 10px; color: #4a4e69; margin-top: 3px; line-height: 1.5;">${a.strengthen || "N/A"}</div>
          </div>
          <div style="margin-bottom: 8px;">
            <span style="font-weight: 600; font-size: 10px; color: #4a90e2;">⚖️ COMPROMISE</span>
            <div style="font-size: 10px; color: #4a4e69; margin-top: 3px; line-height: 1.5;">${a.compromise || "N/A"}</div>
          </div>
          <div>
            <span style="font-weight: 600; font-size: 10px; color: #e07a5f;">⚡ SABOTAGE</span>
            <div style="font-size: 10px; color: #4a4e69; margin-top: 3px; line-height: 1.5;">${a.sabotage || "N/A"}</div>
          </div>
        </div>
      `;
      }).join('');
    } else if (mode === "for" || mode === "against") {
      const stance = mode === "for" ? "FOR" : "AGAINST";
      title = `🎤 Speech (${stance})`;
      const wordCount = (data.speech || "").split(/\s+/).length;
      htmlContent = `
        <div class="speech-text">${data.speech}</div>
        <div style="font-size:9px; color:#9a8c98; margin-top:10px; text-align:right;">
          Est. Reading Time: ${Math.round(wordCount/2.5)}s (${wordCount} words)
        </div>
      `;
    } else if (mode === "resolution_analysis") {
      title = "🔍 Resolution Analysis";
      const score = (label, val, color) => `
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="font-size:10px;color:#9a8c98;width:110px;flex-shrink:0;">${label}</span>
          <div style="flex:1;background:#e9ecef;border-radius:2px;height:8px;">
            <div style="width:${val}%;background:${color};height:8px;border-radius:2px;"></div>
          </div>
          <span style="font-size:10px;font-weight:700;color:${color};width:28px;text-align:right;">${val}</span>
        </div>`;
      const list = (items) => (items || []).map(i => `<li style="margin-bottom:4px;">${i}</li>`).join('');
      const section = (label, color, content) => `
        <div style="margin-bottom:12px;">
          <div style="font-weight:700;font-size:10px;color:${color};text-transform:uppercase;letter-spacing:1px;margin-bottom:5px;">${label}</div>
          <div style="font-size:11px;color:#4a4e69;line-height:1.6;">${content}</div>
        </div>`;
      htmlContent = `
        ${section("📋 Summary", "#4a4e69", data.summary || "")}
        ${section("🎯 Core Objective", "#2d6a4f", data.core_objective || "")}
        <div style="margin-bottom:12px;">
          <div style="font-weight:700;font-size:10px;color:#9a8c98;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">📊 Scores</div>
          ${score("Feasibility", data.feasibility_score || 0, "#4a90e2")}
          ${score("Legal Grounding", data.legal_grounding_score || 0, "#2d6a4f")}
          ${score("Political Viability", data.political_viability_score || 0, "#9a8c98")}
        </div>
        ${section("🛠 Key Mechanisms", "#4a4e69", `<ul style="margin:0;padding-left:16px;">${list(data.key_mechanisms)}</ul>`)}
        ${section("💪 Strengths", "#2d6a4f", `<ul style="margin:0;padding-left:16px;">${list(data.strengths)}</ul>`)}
        ${section("⚠️ Weaknesses", "#e07a5f", `<ul style="margin:0;padding-left:16px;">${list(data.weaknesses)}</ul>`)}
        ${section("🎯 Attack Angles", "#c9363a", `<ul style="margin:0;padding-left:16px;">${list(data.vulnerabilities_to_attack)}</ul>`)}
        ${section("💰 Funding", "#9a8c98", data.funding_analysis || "")}
        ${section("🛡 Enforcement", "#9a8c98", data.enforcement_analysis || "")}
        ${section("🧩 Amendment Priorities", "#4a90e2", `<ul style="margin:0;padding-left:16px;">${list(data.amendment_priorities)}</ul>`)}
        ${section("🖼 Debate Framing", "#c9ada7", data.debate_framing || "")}
        ${section("♟ Strategic Rec", "#2b2d42", data.strategic_recommendation || "")}
      `;
    } else if (mode === "moderated_caucus") {
      title = "🎙 Moderated Caucus Kit";
      const speeches = data.speeches || [];
      const nums = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣"];

      htmlContent = speeches.map((s, i) => `
        <div style="margin-bottom:28px;padding-bottom:24px;border-bottom:2px solid #d6ccc2;">

          <div style="font-weight:700;font-size:12px;color:#4a4e69;margin-bottom:12px;">
            🌊 ${i+1}. ${s.topic || ""}
          </div>

          <div style="margin-bottom:12px;">
            <div style="font-size:9px;font-weight:700;color:#9a8c98;text-transform:uppercase;letter-spacing:1px;margin-bottom:5px;">🎤 Motion Line</div>
            <div style="font-size:11px;color:#2b2d42;font-style:italic;line-height:1.7;background:#fff;padding:8px 10px;border-left:3px solid #2d6a4f;">"${s.motion || ""}"</div>
          </div>

          <div style="margin-bottom:12px;">
            <div style="font-size:9px;font-weight:700;color:#9a8c98;text-transform:uppercase;letter-spacing:1px;margin-bottom:5px;">🗣️ Speech</div>
            <div style="font-size:11px;color:#2b2d42;line-height:1.8;white-space:pre-wrap;">${s.speech || ""}</div>
          </div>

          <div>
            <div style="font-size:9px;font-weight:700;color:#e07a5f;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">⚔️ Possible POIs & Responses</div>
            ${(s.pois || []).map((poi, j) => {
              const q = typeof poi === "object" ? poi.q : poi;
              const a = typeof poi === "object" ? poi.a : null;
              return `
              <div style="margin-bottom:10px;">
                <div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:3px;">
                  <span style="flex-shrink:0;font-size:11px;">${nums[j] || (j+1+".")}</span>
                  <span style="font-size:11px;color:#4a4e69;font-weight:700;line-height:1.6;">"${q}"</span>
                </div>
                ${a ? `<div style="font-size:11px;color:#4a4e69;line-height:1.6;padding-left:24px;padding-top:3px;border-left:2px solid #d6ccc2;margin-left:12px;"><span style="font-weight:700;color:#2d6a4f;">Answer: </span>${a}</div>` : ""}
              </div>`;
            }).join('')}
          </div>

        </div>
      `).join('');

    } else {
      title = "📋 Result";
      htmlContent = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
    }
    
    overlay.innerHTML = `
      <div class="mun-header">
        <span>${title}</span>
        <button id="mun-close">✕</button>
      </div>
      <div id="mun-render" class="mun-body">${htmlContent}</div>
      <div id="mun-foot" class="mun-footer"></div>
    `;
    
    document.body.appendChild(overlay);
    dragElement(overlay);
    
    overlay.querySelector("#mun-close").onclick = () => {
      overlay.remove();
      if (burnInterval) clearInterval(burnInterval);
    };
    
    const textToCopy = overlay.querySelector("#mun-render").innerText;
    setupBurn(overlay.querySelector("#mun-foot"), textToCopy);
  }

  function setupBurn(foot, textContent) {
    let timer = 10;
    let paused = false;
    const parentOverlay = overlay;
    
    parentOverlay.onmouseenter = () => paused = true;
    parentOverlay.onmouseleave = () => paused = false;

    foot.innerHTML = `
      <button class="m-btn" id="m-cp">Copy</button>
      <button class="m-btn m-btn-burn" id="m-bn">Burn (${timer}s)</button>
    `;

    foot.querySelector("#m-cp").onclick = (e) => {
      navigator.clipboard.writeText(textContent);
      e.target.innerText = "Copied!";
      setTimeout(() => { e.target.innerText = "Copy"; }, 2000);
    };

    if (burnInterval) clearInterval(burnInterval);
    
    burnInterval = setInterval(() => {
      if (!paused) {
        timer--;
        const btn = foot.querySelector("#m-bn");
        if (btn) btn.innerText = `Burn (${timer}s)`;
        if (timer <= 0) { 
          if (parentOverlay) parentOverlay.remove(); 
          clearInterval(burnInterval); 
        }
      } else {
        const btn = foot.querySelector("#m-bn");
        if (btn) btn.innerText = `Paused (${timer}s)`;
      }
    }, 1000);

    foot.querySelector("#m-bn").onclick = () => {
      if (parentOverlay) parentOverlay.remove();
      clearInterval(burnInterval);
    };
  }

  function dragElement(el) {
    let p1=0, p2=0, p3=0, p4=0;
    const h = el.querySelector(".mun-header");
    h.onmousedown = (e) => {
      el.style.transform = "none";
      p3 = e.clientX; p4 = e.clientY;
      document.onmouseup = () => { document.onmouseup = null; document.onmousemove = null; };
      document.onmousemove = (e) => {
        p1 = p3 - e.clientX; p2 = p4 - e.clientY;
        p3 = e.clientX; p4 = e.clientY;
        el.style.top = (el.offsetTop - p2) + "px";
        el.style.left = (el.offsetLeft - p1) + "px";
        el.style.bottom = "auto"; el.style.right = "auto";
      };
    };
  }
})();