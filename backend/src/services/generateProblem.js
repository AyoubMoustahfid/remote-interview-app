import { GoogleGenAI } from "@google/genai";
import { ENV } from "../lib/env.js";

const genAI = new GoogleGenAI({ apiKey: ENV.GEMINI_API_KEY });

// ===========================================
// 1. Safely parse JSON from Gemini
// ===========================================
function extractBalancedJson(text) {
    let insideString = false;
    let escaped = false;
    let depth = 0;
    let startIndex = -1;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];

        // Handle escape character
        if (ch === "\\" && !escaped) {
            escaped = true;
            continue;
        }

        // Toggle string state only if not escaped
        if (ch === '"' && !escaped) {
            insideString = !insideString;
        }

        if (!insideString) {
            if (ch === "{") {
                if (depth === 0) startIndex = i;
                depth++;
            } else if (ch === "}") {
                depth--;
                if (depth === 0 && startIndex !== -1) {
                    return text.substring(startIndex, i + 1);
                }
            }
        }

        escaped = false;
    }

    return null;
}

function safeJsonParse(raw) {
    let text = raw.trim();

    // Remove code fences
    text = text.replace(/```[\s\S]*?```/g, blk => blk.replace(/```json|```/g, ""));

    // Remove JS-style comments
    text = text.replace(/\/\*[\s\S]*?\*\//g, "");
    text = text.replace(/\/\/.*$/gm, "");

    // Extract JSON safely
    const jsonRaw = extractBalancedJson(text);
    if (!jsonRaw) {
        console.error("❌ Could not find balanced JSON block");
        throw new Error("Balanced JSON object not found");
    }

    let cleaned = jsonRaw;

    // Remove trailing commas
    cleaned = cleaned.replace(/,\s*([}\]])/g, "$1");

    try {
        return JSON.parse(cleaned);
    } catch (err) {
        console.error("❌ Failed cleaned JSON:\n", cleaned);
        throw new Error("safeJsonParse: Could not parse Gemini JSON output");
    }
}



// ===========================================
// 2. Fix multiline strings returned by Gemini
// ===========================================
function normalizeMultiline(value) {
    if (!value) return value;

    const merged = value
        // Remove trailing `' +`
        .replace(/'\s*\+\s*$/gm, "")
        // Remove starting single quotes
        .replace(/^'/gm, "")
        // Remove ending single quotes
        .replace(/'$/gm, "")
        // Replace escaped \n with actual newline
        .replace(/\\n/g, "\n")
        // Fix indentation issues
        .replace(/\\t/g, "\t")
        // Remove accidental JavaDoc "*" alignment issues
        .replace(/^\*\s?/gm, m => m.replace("*", " *"))
        .trim();

    return merged;
}

// ===========================================
// 3. Clean the entire Gemini formatted problem
// ===========================================
function cleanGeminiOutput(rawText) {
    try {
        const parsed = safeJsonParse(rawText);
        const cleaned = { ...parsed };

        // Normalize multi-line code fields
        ["starterCode", "expectedOutput"].forEach(section => {
            if (cleaned[section]) {
                Object.keys(cleaned[section]).forEach(lang => {
                    cleaned[section][lang] = normalizeMultiline(cleaned[section][lang]);
                });
            }
        });

        return cleaned;
    } catch (err) {
        console.log('Failed Clean Gemini Output', err)
    }
}



export async function generateProblemWithGemini(topic) {

    if (!topic) {
        return { error: "No topic provided" };
    }

    const prompt = `
Generate a coding algorithm problem in JSON with this strict format:

{
  "problemId": "",
  "title": "",
  "difficulty": "",
  "category": "",
  "description": {
    "text": "",
    "notes": []
  },
  "examples": [
    {
      "input": "",
      "output": "",
      "explanation": ""
    }
  ],
  "constraints": [],
  "starterCode": {
    "javascript": "",
    "python": "",
    "java": ""
  },
  "expectedOutput": {
    "javascript": "",
    "python": "",
    "java": ""
  }
}

Topic: ${topic}
`;

    const result = await genAI.models.generateContent({
        model: 'gemini-2.0-flash-001',
        contents: prompt
    });
    const response = result.text;
    // console.log('response', response)
    const cleaned = await cleanGeminiOutput(response)


    // console.log('response', cleaned)


    return cleaned;
}
