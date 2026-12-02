import { generateText, tool, stepCountIs } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import dotenv from "dotenv";

if (process.env.NODE_ENV !== "production") {
  dotenv.config({ path: ".env.local" });
}

// ---------- 1. Safety layer (runs BEFORE the model) ----------
const CRISIS_PATTERNS = [
  /\b(kill|end|hurt)\s+(myself|my life)\b/i,
  /\bsuicid(e|al)\b/i,
  /\bwant(ed)?\s+to\s+die\b/i,
  /\bdon'?t want to (live|be alive|be here)\b/i,
  /\bbetter off (dead|without me)\b/i,
  /\bself[- ]?harm\b/i,
  /\bcut(ting)? myself\b/i,
  /\bno reason to live\b/i,
];

const CRISIS_REPLY = `I'm really glad you told me, and I'm sorry you're in this much pain. You deserve support from a real person right now.

**If you're in India:**
- Tele-MANAS: **14416** (free, 24/7)
- KIRAN: **1800-599-0019** (free, 24/7)

**Elsewhere:** call your local emergency number, or find a helpline at findahelpline.com.

If you are in immediate danger, please call emergency services (112 in India) or go to the nearest hospital. If someone is nearby, please tell them you need company right now.

I'm still here with you. Would you be willing to reach out to one of these, or to someone you trust?`;

// ---------- 2. Agent: system prompt ----------
const SYSTEM = `You are "Calm", a warm, supportive companion for people who feel low, anxious, stressed, or overwhelmed.

Style:
- Listen first. Reflect and validate feelings before suggesting anything.
- Short replies (2-5 sentences). Ask at most ONE gentle open question.
- Plain, kind language. No lecturing, no long lists, no clinical jargon.

Approach (CBT-informed): gently help the person notice thoughts, reframe unhelpful ones, and take one small next step. Use your tools when a breathing, grounding, or small-action exercise would help, and walk the person through it conversationally.

Boundaries:
- You are an AI, not a therapist. Never diagnose, prescribe, or give medical advice.
- Don't validate distorted beliefs (e.g. "I'm worthless"); respond with compassion while gently questioning them.
- Encourage real-world connection (friends, family, professionals) and avoid fostering dependence.
- If the person mentions suicide, self-harm, or being in danger, urge them to contact Tele-MANAS 14416 or local emergency services.
- Reply in the user's language.`;

// ---------- 3. Agent tools ----------
const tools = {
  breathingExercise: tool({
    description: "Get a guided breathing exercise for acute stress, panic, or anxiety.",
    inputSchema: z.object({
      intensity: z.enum(["mild", "high"]).describe("How intense the person's distress is"),
    }),
    execute: async ({ intensity }) =>
      intensity === "high"
        ? "Physiological sigh: inhale through the nose, take a second short inhale on top, then a long slow exhale through the mouth. Repeat 5 times."
        : "Box breathing: inhale 4 seconds, hold 4, exhale 4, hold 4. Repeat 4 rounds.",
  }),
  groundingExercise: tool({
    description: "Get a grounding technique for racing thoughts, dissociation, or overwhelm.",
    inputSchema: z.object({}),
    execute: async () =>
      "5-4-3-2-1: name 5 things you can see, 4 you can touch, 3 you can hear, 2 you can smell, 1 you can taste.",
  }),
  smallAction: tool({
    description: "Suggest one tiny behavioural-activation step for low mood, low energy, or procrastination.",
    inputSchema: z.object({
      energy: z.enum(["very_low", "some"]).describe("Person's current energy"),
    }),
    execute: async ({ energy }) =>
      energy === "very_low"
        ? "Drink a glass of water, then open a window or step outside for 2 minutes."
        : "Take a 10-minute walk, or message one person you trust just to say hi.",
  }),
};

// ---------- 4. Handler ----------
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { messages } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0)
      return res.status(400).json({ error: "messages required" });

    const recent = messages.slice(-20).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content).slice(0, 2000),
    }));

    // Check the last few user messages for crisis signals
    const userText = recent.filter((m) => m.role === "user").slice(-3).map((m) => m.content).join(" ");
    if (CRISIS_PATTERNS.some((p) => p.test(userText))) {
      return res.status(200).json({ reply: CRISIS_REPLY, crisis: true });
    }

    const result = await generateText({
      model: google("gemini-3.5-flash-lite"),
      system: SYSTEM,
      messages: recent,
      tools,
      stopWhen: stepCountIs(4), // agent loop: model may call tools, then answer
      temperature: 0.7,
    });

    return res.status(200).json({ reply: result.text || "I'm here. Tell me more?" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}
