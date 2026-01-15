import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, INITIAL_RECORD, MedicalRecord } from "../types";

function cleanJsonOutput(text: string): string {
    if (!text) return "{}";
    let cleaned = text.trim();
    if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```(json)?/, '').replace(/```$/, '');
    }
    return cleaned.trim();
}

export const analyzeConsultation = async (transcript: string): Promise<AnalysisResult> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key not found");
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `
    你是一个资深中医、康复专家及全科医生。请根据转录文本生成极其详尽的门诊病历。
    
    核心规则：
    1. 【语言强制】所有输出必须是规范的【简体中文】。
    2. 【内容必须编写】以下字段即使文本提及不多，也必须基于医学常识和诊断给出专业建议，**决不能留空**：
       - 方药（AI推荐）：必须给出具体的药名、克数及煎服方法。
       - 针灸：必须给出具体的穴位及操作建议。
       - 推拿：必须给出具体的推拿手法和部位。
       - 康复具体方案：必须给出系统的康复训练动作、频率和强度。
    3. 【字数限制】
       - “健康指导”：必须非常详细，涵盖生活、饮食、心理等，字数不少于300字。
       - “注意事项”：必须非常详细，涵盖用药禁忌、异常处理、复诊提醒等，字数不少于300字。
    
    对话转录：
    """
    ${transcript}
    """
  `;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      structuredDialogue: {
        type: Type.ARRAY,
        items: {
            type: Type.OBJECT,
            properties: {
                role: { type: Type.STRING, enum: ["doctor", "patient"] },
                text: { type: Type.STRING }
            }
        }
      },
      missingInfo: { 
        type: Type.ARRAY, 
        items: { 
            type: Type.OBJECT, 
            properties: {
                question: { type: Type.STRING },
                reason: { type: Type.STRING }
            }
        }
      },
      filledRecord: {
        type: Type.OBJECT,
        properties: {
          basicInfo: {
            type: Type.OBJECT,
            properties: { name: { type: Type.STRING }, gender: { type: Type.STRING }, age: { type: Type.STRING }, date: { type: Type.STRING } }
          },
          history: {
            type: Type.OBJECT,
            properties: { chiefComplaint: { type: Type.STRING }, presentIllness: { type: Type.STRING }, pastAndFamily: { type: Type.STRING } }
          },
          tcm: { type: Type.OBJECT, properties: { inquiry: { type: Type.STRING } } },
          diagnosis: {
            type: Type.OBJECT,
            properties: {
              tcm: { type: Type.OBJECT, properties: { disease: { type: Type.STRING }, syndrome: { type: Type.STRING } } },
              tcmInterpretation: { type: Type.STRING },
              western: { type: Type.OBJECT, properties: { main: { type: Type.STRING }, other: { type: Type.STRING } } }
            }
          },
          treatment: {
            type: Type.OBJECT,
            properties: {
              tcm: { 
                type: Type.OBJECT, 
                properties: { 
                  method: { type: Type.STRING }, 
                  prescription: { type: Type.STRING, description: "Detailed TCM prescription with dosages" }, 
                  nonDrug: { 
                    type: Type.OBJECT, 
                    properties: { 
                      acupuncture: { type: Type.STRING, description: "Specific acupuncture points" }, 
                      massage: { type: Type.STRING, description: "Massage techniques and areas" } 
                    } 
                  } 
                } 
              },
              rehab: { 
                type: Type.OBJECT, 
                properties: { 
                  goals: { type: Type.STRING }, 
                  details: { type: Type.STRING, description: "Detailed physical therapy or rehab protocol" } 
                } 
              },
              guidance: { type: Type.STRING, description: "Comprehensive health guidance, 300+ words" },
              precautions: { type: Type.STRING, description: "Detailed medical precautions, 300+ words" }
            }
          }
        }
      }
    }
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: { responseMimeType: 'application/json', responseSchema: responseSchema }
    });
    const text = cleanJsonOutput(response.text || "{}");
    return JSON.parse(text) as AnalysisResult;
  } catch (error) {
    console.error("Full Analysis Failed", error);
    return { filledRecord: INITIAL_RECORD, missingInfo: [], structuredDialogue: [] };
  }
};