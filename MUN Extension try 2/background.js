const API_KEY = "csk-rftr6dftjp3jvw6yke53569c2dje6wr3cnw3kd2e696vjxmr";
const API_KEY_2 = "csk-2nn23vntwwkkt8f8mwnmxmwd5vjhy455x28hhxp4nj5ynytt";
const API_URL = "https://api.cerebras.ai/v1/chat/completions";

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Background received message:", request);
  if (request.action === "CALL_AI") {
    // Moderated caucus: 3 separate calls to avoid token limit garbage
    if (request.payload.mode === "moderated_caucus") {
      generateCaucusKit(request.payload.content).then(response => {
        sendResponse(response);
      }).catch(err => {
        sendResponse({ error: err.message });
      });
    } else {
      fetchAI(request.payload).then(response => {
        console.log("AI Response:", response);
        sendResponse(response);
      }).catch(err => {
        console.error("AI Error:", err);
        sendResponse({ error: err.message });
      });
    }
    return true; 
  }
});

// Generate 3 speeches one at a time to avoid token limit hallucinations
async function generateCaucusKit({ country, committee, topic }) {
  // First, get 3 distinct sub-topics
  const topicsPrompt = `
You are an elite MUN coach. Given:
Country: ${country}
Committee: ${committee}
Topic: ${topic}

Generate exactly 3 distinct sub-topic angles for moderated caucus speeches.
Each must be a different strategic angle of the main topic, relevant to ${country}'s position.

Return ONLY valid JSON:
{ "subtopics": ["Sub-topic 1", "Sub-topic 2", "Sub-topic 3"] }
No markdown. No commentary. Only JSON.
`;

  const topicsRes = await callCerebras(topicsPrompt);
  const subtopics = topicsRes.subtopics || ["Regional Cooperation", "Enforcement Mechanisms", "Prevention and Education"];

  // Generate each speech separately
  const speeches = [];
  for (let i = 0; i < 3; i++) {
    const subtopic = subtopics[i];
    const speechPrompt = `
You are an elite MUN coach preparing a delegate.

Country: ${country}
Committee: ${committee}
Main Topic: ${topic}
Sub-topic for this speech: ${subtopic}

Generate ONE complete moderated caucus speech package.

Return ONLY valid JSON with exactly this structure:
{
  "topic": "${subtopic}",
  "motion": "The delegate of ${country} would like to motion for a moderated caucus on the topic of ${subtopic}.",
  "speech": "Honourable Chair, [WRITE THE FULL SPEECH HERE. It must be 130 to 150 words long - no shorter, no longer. Use formal spoken delegate tone. Reflect the actual geopolitical position of ${country} on this sub-topic. Structure: 1-2 sentence context, clear position statement, 2 concrete arguments with reasoning, strong closing line. Do NOT use placeholder text - write the real speech.]",
  "pois": [
    { "q": "Sharp question opponents would ask about THIS specific speech", "a": "2-3 sentence diplomatic defense answer, calm, deflect without admitting fault" },
    { "q": "Sharp question opponents would ask about THIS specific speech", "a": "2-3 sentence diplomatic defense answer, calm, deflect without admitting fault" },
    { "q": "Sharp question opponents would ask about THIS specific speech", "a": "2-3 sentence diplomatic defense answer, calm, deflect without admitting fault" },
    { "q": "Sharp question opponents would ask about THIS specific speech", "a": "2-3 sentence diplomatic defense answer, calm, deflect without admitting fault" },
    { "q": "Sharp question opponents would ask about THIS specific speech", "a": "2-3 sentence diplomatic defense answer, calm, deflect without admitting fault" }
  ]
}

RULES:
- Speech MUST be 130-150 words. Count carefully.
- POIs must target THIS specific speech and sub-topic only.
- ${country}'s real-world position must be accurately reflected.
- No generic filler. No repetition.
No markdown. No commentary. Only JSON.
`;
    const speechRes = await callCerebras(speechPrompt);
    speeches.push(speechRes);
  }

  return { speeches };
}

async function callCerebras(prompt, model = "llama3.1-8b") {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Authorization": `Bearer ${API_KEY_2}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: "system", content: "You are a MUN coach. Return strictly valid JSON only. No preamble. No markdown." },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
      max_tokens: 2048
    })
  });
  const data = await response.json();
  if (!data.choices || !data.choices[0]) throw new Error("No response from AI");
  const raw = data.choices[0].message.content;
  const clean = raw.replace(/```json/g, "").replace(/```/g, "").trim();
  return JSON.parse(clean);
}

async function fetchAI({ mode, content, stance }) {
  // For moderated_caucus, content is an object {country, committee, topic}
  // For all other modes, content is a string
  let prompt = "";
  if (mode === "pois") {
    prompt = `
  You are an elite competitive Model United Nations delegate.
  
  A delegate has just delivered the following speech or argument:
  
  "${content}"
  
  Your task is to generate HIGH-QUALITY Points of Information (POIs).
  
  STRICT RULES:
  - Each POI must be 1–2 sentences MAX.
  - Each POI must be a sharp, direct QUESTION.
  - No explanations.
  - No fluff.
  - No generic wording.
  - No repetition.
  - Each POI must target a specific weakness in the argument.
  - Focus on: feasibility, funding, enforcement, sovereignty, legal authority, political realism, contradictions, unintended consequences.
  
  Generate:
  
  1) 5 AGGRESSIVE POIs
     - Designed to expose contradictions or serious flaws
     - Direct and confrontational but still diplomatic language
  
  2) 5 DIPLOMATIC POIs
     - Polite tone
     - Framed as clarification questions
     - Still strategically probing weaknesses
  
  3) 3 LEGAL/TECHNICAL CHALLENGE POIs
     - Focus on international law, mandate authority, jurisdiction, treaty conflicts, or implementation gaps
  
  Return ONLY valid JSON in this exact structure:
  
  {
    "aggressive": ["question","question","question","question","question"],
    "diplomatic": ["question","question","question","question","question"],
    "legal": ["question","question","question"]
  }
  
  Do not include markdown. Do not include commentary. Only output valid JSON.
  `;
  } else if (mode === "citations") {
    prompt = `
  You are an expert in international law advising a competitive Model United Nations delegate.
  
  Analyze the following claim or statement:
  
  "${content}"
  
  Your task:
  Provide highly relevant and accurate international law citations that either:
  - Support the claim, OR
  - Expose legal weaknesses in it.
  
  CITATION RULES:
  - Only cite real instruments (UN Charter articles, treaties, conventions, Security Council resolutions, General Assembly resolutions, ICJ cases).
  - No fabricated sources.
  - Maximum 8 citations.
  - Prioritize the most legally authoritative sources first.
  - Each relevance explanation must be 1–2 sentences max.
  - Be precise (e.g., "Article 2(7) UN Charter" not just "UN Charter").
  
  Return ONLY valid JSON in this exact format:
  
  {
    "citations": [
      {
        "source": "Exact name and article if applicable",
        "type": "UN Charter | Convention | Resolution | ICJ | Treaty",
        "relevance": "Brief explanation of why this matters strategically"
      }
    ]
  }
  
  No markdown. No commentary. Only JSON.
  `;
  } else if (mode === "amendments") {
    prompt = `
  You are a highly strategic and technically precise Model United Nations delegate.
  
  You will receive a draft resolution or document below:
  
  "${content}"
  
  Your task:
  For up to 8 major operative clauses, generate THREE fully rewritten amendment versions.
  
  CRITICAL:
  You must NOT describe changes.
  You must NOT explain reasoning.
  You must directly REWRITE the clause text as it would appear after amendment.
  
  Each version must be a complete, properly formatted operative clause.
  
  For each clause provide:
  
  1) STRENGTHEN VERSION
     - More binding language (e.g., "Decides", "Requires", "Mandates")
     - Clear enforcement body
     - Defined timeline
     - Specific funding mechanism
     - Measurable implementation elements
  
  2) COMPROMISE VERSION
     - Softer diplomatic language (e.g., "Encourages", "Invites", "Recommends")
     - Flexibility for state sovereignty
     - Voluntary compliance options
     - Broader political acceptability
  
  3) SABOTAGE VERSION
     - Introduce vague timelines
     - Weaken enforcement authority
     - Remove funding clarity
     - Add ambiguous wording
     - Create subtle implementation loopholes
     - But still sound diplomatically legitimate
  
  FORMAT REQUIREMENTS:
  - Use proper UN operative clause structure.
  - Maintain numbering format if present.
  - Write in formal resolution style.
  - No commentary. No bullet explanations. Only amended clause text.
  
  Return ONLY valid JSON:
  
  {
    "amendments": [
      {
        "original_clause": "Original clause text (shortened if needed)",
        "strengthen": "Full rewritten strengthened clause",
        "compromise": "Full rewritten compromise clause",
        "sabotage": "Full rewritten sabotage clause"
      }
    ]
  }
  
  No markdown. No commentary. Only JSON.
  `;
  } else if (mode === "full_speech") {
    prompt = `
  You are an elite Model United Nations delegate aiming to win Best Delegate.
  
  Write a powerful 90-second General Speakers List speech to ${stance} the following resolution or proposal:
  
  "${content}"
  
  SPEECH REQUIREMENTS:
  - Professional diplomatic tone.
  - Clear and confident.
  - Structured logically.
  - No generic filler.
  - No repetition.
  - No vague language.
  - Must sound natural when spoken.
  
  STRUCTURE:
  1. Strong opening hook (1-2 sentences).
  2. Clear statement of position (${stance}).
  3. Three structured arguments:
     - Argument 1 (policy/feasibility)
     - Argument 2 (legal/political realism)
     - Argument 3 (impact/consequences)
  4. Strategic closing line that sounds authoritative.
  
  If ${stance} is "against":
  - Expose implementation flaws.
  - Challenge funding realism.
  - Highlight sovereignty or legal concerns.
  
  If ${stance} is "for":
  - Emphasize practicality.
  - Emphasize cooperation.
  - Emphasize measurable impact.
  
  Return ONLY valid JSON:
  
  { "speech": "Full speech text" }
  
  No markdown. No commentary. Only JSON.
  `;
  } else if (mode === "resolution_analysis") {
    prompt = `
You are an elite Model United Nations strategic analyst.

Analyze the following full resolution draft:

"${content}"

Provide a structured strategic breakdown.

STRICT RULES:
- Be analytical, not descriptive.
- No fluff. No long essays. Maximum clarity.
- Use short bullet points inside arrays.
- Provide numeric scores (0–100).
- Focus on feasibility, enforcement, funding, legal authority, and political realism.
- For vulnerabilities_to_attack: be specific and tactical, not generic. Say exactly what to attack and how.
- For strategic_recommendation: give concrete if-you-are-FOR and if-you-are-AGAINST advice.
- For amendment_priorities: list the top 3 clauses or sections most worth amending and why in one sentence each.
- For debate_framing: suggest the single strongest framing angle and why it wins committee direction.

Return ONLY valid JSON:

{
  "summary": "5-7 sentence executive summary",
  "core_objective": "One clear sentence",
  "key_mechanisms": ["mechanism 1", "mechanism 2"],
  "strengths": ["strength 1", "strength 2"],
  "weaknesses": ["weakness 1", "weakness 2"],
  "vulnerabilities_to_attack": ["specific attack angle 1", "specific attack angle 2"],
  "feasibility_score": 0,
  "legal_grounding_score": 0,
  "political_viability_score": 0,
  "funding_analysis": "Brief analysis of funding realism",
  "enforcement_analysis": "Brief analysis of enforcement mechanisms",
  "strategic_recommendation": "Concrete FOR and AGAINST strategy",
  "amendment_priorities": ["clause/section + why", "clause/section + why", "clause/section + why"],
  "debate_framing": "Best framing angle and why"
}

No markdown. No commentary. Only JSON.
`;
  } else if (mode === "clause_speech") {
    prompt = `
  You are a highly strategic Model United Nations delegate.
  
  Write a sharp 45-60 second moderated caucus speech to ${stance} the following clause:
  
  "${content}"
  
  REQUIREMENTS:
  - Concise and impactful.
  - No fluff.
  - No long introductions.
  - Directly address the clause's wording.
  - Sound natural and spoken, not written.
  
  STRUCTURE:
  1. Immediate stance statement.
  2. Identify one core flaw OR strength in the clause.
  3. Explain the practical consequence.
  4. End with a decisive closing line.
  
  If ${stance} is "against":
  - Focus on vagueness, funding gaps, enforcement issues, sovereignty risks, or unintended consequences.
  
  If ${stance} is "defend":
  - Focus on clarity, practicality, measurable outcomes, and alignment with international norms.
  
  Return ONLY valid JSON:
  
  { "speech": "Speech text" }
  
  No markdown. No commentary. Only JSON.
  `;
  }

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Authorization": `Bearer ${API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.1-8b",
        messages: [
          { role: "system", content: "Professional MUN AI. Return strictly valid JSON only. No preamble." },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" }
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      return { error: `API Error: ${data.error?.message || data.message || "Unknown error"}` };
    }
    if (!data.choices || !data.choices[0]) {
      return { error: "Invalid API response structure" };
    }
    
    const raw = data.choices[0].message.content;
    const clean = raw.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(clean);

  } catch (e) {
    console.error("[Background] Error:", e.message, e);
    return { error: `Error: ${e.message}` };
  }
}