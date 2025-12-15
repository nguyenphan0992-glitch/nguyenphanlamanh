import { GoogleGenAI, Type as GenAIType } from "@google/genai";
import { AppState, GenerationSettings, ImageAsset, StyleCategory } from "../types";
import { GENERATION_MODEL, ANALYSIS_MODEL, FALLBACK_MODEL } from "../constants";

// Helper to get client with current key
const getClient = () => {
  // Key is injected via environment or window selection flow
  // NOTE: API_KEY must be set in process.env or selected via window.aistudio
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

// Helper to clean JSON string from Markdown code blocks
const cleanAndParseJSON = (text: string) => {
  try {
    // Remove markdown code blocks if present (e.g. ```json ... ```)
    let cleanText = text.replace(/```json\n?|```/g, '').trim();
    // Helper to handle potential BOM or weird whitespace
    cleanText = cleanText.replace(/^\uFEFF/, ''); 
    return JSON.parse(cleanText);
  } catch (e) {
    console.error("JSON Parse Error:", e);
    return null;
  }
};

/**
 * Smart Copywriter: Analyzes product images and context to generate Tagline and CTA.
 */
export const generateSmartCopy = async (
  productImages: ImageAsset[],
  brandName: string,
  productName: string,
  context: string
): Promise<{ tagline: string; cta: string }> => {
  const ai = getClient();

  const parts: any[] = [];
  
  // LIMIT: Only use up to 2 product images for analysis to save tokens/prevent errors
  const analysisImages = productImages.slice(0, 2);

  // Add product images for context
  analysisImages.forEach(img => {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      },
    });
  });

  const prompt = `
    Role: Expert Marketing Copywriter (Vietnamese/English Specialist).
    Task: Generate a catchy Tagline and a Call-To-Action (CTA) for an ad banner.
    
    [INPUT CONTEXT]
    Brand: "${brandName}"
    Product: "${productName}"
    Context/Vibe: "${context}"
    
    [LANGUAGE RULES - STRICT]
    1. AUTOMATIC DETECTION: Analyze the language used in 'Brand', 'Product', and 'Context'.
    2. VIETNAMESE PRIORITY: If ANY of the input text is in Vietnamese (or looks like Vietnamese names), the output MUST be in VIETNAMESE.
    3. QUALITY: 
       - If Vietnamese: Use natural, persuasive marketing language, correct diacritics (có dấu đầy đủ), avoid robotic translation. Double check spelling.
       - If English: Use punchy, modern advertising English.
    
    [OUTPUT FORMAT]
    Return strictly JSON with keys "tagline" and "cta".
  `;
  
  parts.push({ text: prompt });

  try {
    const response = await ai.models.generateContent({
      model: ANALYSIS_MODEL,
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: GenAIType.OBJECT,
          properties: {
            tagline: { type: GenAIType.STRING },
            cta: { type: GenAIType.STRING }
          },
          required: ["tagline", "cta"]
        }
      }
    });

    const json = cleanAndParseJSON(response.text || "{}");
    
    if (!json) {
       return { tagline: "Chất Lượng Đỉnh Cao", cta: "Mua Ngay" };
    }

    return {
      tagline: json.tagline || "Trải Nghiệm Đẳng Cấp",
      cta: json.cta || "Khám Phá Ngay"
    };
  } catch (error) {
    console.error("Smart Copy Error:", error);
    return { tagline: "Sản Phẩm Chất Lượng", cta: "Xem Chi Tiết" };
  }
};

/**
 * Core Logic: Generates the banner using Nano Banana Pro (Gemini 3 Pro Image Preview).
 * Includes automatic fallback to Flash Image if Pro is permission-denied.
 */
export const generateBannerImage = async (
  state: AppState,
  specificInstruction?: string
): Promise<string> => {
  const ai = getClient();
  const { settings, referenceImages, productImages } = state;

  const parts: any[] = [];

  // LIMIT: Restrict number of inputs to prevent payload overload/500 errors
  const refsToSend = referenceImages.slice(0, 3);
  const productsToSend = productImages.slice(0, 2);

  // 1. Add Reference Images (The Style Source)
  refsToSend.forEach((img) => {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      }
    });
  });

  // 2. Add Product Images (The Subject)
  productsToSend.forEach((img) => {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      }
    });
  });

  // 3. Construct the Master Prompt
  let styleInstruction = "";
  switch (settings.styleCategory) {
    case StyleCategory.ELEGANT: styleInstruction = "Use elegant layout. Soft lighting. Luxurious feel. Leave space in the center or bottom for text."; break;
    case StyleCategory.PLAYFUL: styleInstruction = "Use playful composition. Bright colors. Dynamic layout. Leave open space for text bubbles."; break;
    case StyleCategory.BOLD: styleInstruction = "High contrast. Energetic. Create a strong focal point with the product, leaving clean negative space for headlines."; break;
    case StyleCategory.MODERN: styleInstruction = "Minimalist layout. Professional. Clean lines. Leave ample negative space on the left or right."; break;
    case StyleCategory.RETRO: styleInstruction = "Retro textures. Nostalgic color palette. Classic composition."; break;
    case StyleCategory.IMPACT: styleInstruction = "Dramatic lighting. Attention-grabbing. Center focus."; break;
    case StyleCategory.AUTO: styleInstruction = "Analyze the reference images and copy their composition vibe. Ensure there is room for text."; break;
  }

  // ENHANCED PROMPT: CLEAN IMAGE (NO TEXT)
  // This approach prevents model hallucinations and spelling errors by handling text in code.
  const prompt = `
    Task: Create a high-quality advertising background composition.
    
    [INPUTS]
    - The first ${refsToSend.length} images provided are REFERENCE STYLES.
    - The subsequent ${productsToSend.length} images are the PRODUCT ASSETS.
    
    [CRITICAL RULE - NO TEXT]
    - DO NOT generate any text, letters, watermarks, or logos on the image.
    - The image MUST be clean and text-free.
    - We will add the text overlay programmatically later.
    - Focus strictly on the visual composition, lighting, and product integration.

    [DESIGN REQUIREMENTS]
    1. STYLE TRANSFER: Adopt the layout, color palette, and vibe of the REFERENCE images.
    2. PRODUCT INTEGRATION: Place the PRODUCT ASSET into the composition naturally. Remove background from product if needed to fit the scene.
    3. NEGATIVE SPACE: Intelligently leave empty/uncluttered space (negative space) where a Headline and CTA button can be placed later without covering the product.
    4. TYPOGRAPHY STYLE: ${styleInstruction}
    5. ASPECT RATIO: ${settings.aspectRatio}
    
    [ADDITIONAL INSTRUCTIONS]
    ${settings.globalPrompt}
    ${specificInstruction ? `REFINEMENT: ${specificInstruction}` : ''}
    
    Create a highly polished, professional background image.
  `;

  parts.push({ text: prompt });

  const executeGeneration = async (model: string) => {
    let retries = 0;
    const MAX_RETRIES = 2; // Retry twice for 500 errors

    while (true) {
        try {
            const response = await ai.models.generateContent({
            model: model,
            contents: { parts },
            config: {
                imageConfig: {
                aspectRatio: settings.aspectRatio,
                }
            }
            });

            // Extract image
            for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
                return `data:image/png;base64,${part.inlineData.data}`;
            }
            }
            throw new Error("No image generated in response");
        } catch (error: any) {
             const errString = error.toString();
             const isInternalError = errString.includes("500") || 
                                     error.status === 500 || 
                                     error.code === 500 || 
                                     error.message?.includes("Internal error");

             if (isInternalError && retries < MAX_RETRIES) {
                 console.warn(`Model ${model} hit 500 error. Retrying (${retries + 1}/${MAX_RETRIES})...`);
                 retries++;
                 // Exponential backoff
                 await new Promise(resolve => setTimeout(resolve, 1500 * retries));
                 continue;
             }
             throw error;
        }
    }
  };

  try {
    // Attempt with Primary Pro Model
    return await executeGeneration(GENERATION_MODEL);
  } catch (error: any) {
    console.warn(`Primary model ${GENERATION_MODEL} failed:`, error);
    
    const errString = error.toString();
    const isAccessError = errString.includes("403") || 
                          errString.includes("PERMISSION_DENIED") || 
                          errString.includes("not found");

    if (isAccessError) {
      console.warn("Permission Denied on Pro Model. Switching to fallback.");
      try {
        // Fallback to Flash Model
        return await executeGeneration(FALLBACK_MODEL);
      } catch (fallbackError) {
        console.error("Fallback generation also failed:", fallbackError);
        throw error;
      }
    }
    throw error;
  }
};