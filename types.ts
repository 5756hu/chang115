
export interface MedicalRecord {
  basicInfo: {
    name: string;
    gender: string;
    age: string;
    date: string;
  };
  history: {
    chiefComplaint: string;
    presentIllness: string;
    pastAndFamily: string;
  };
  tcm: {
    inquiry: string;
  };
  diagnosis: {
    tcm: {
      disease: string;
      syndrome: string;
    };
    tcmInterpretation: string;
    western: {
      main: string;
      other: string;
    };
  };
  treatment: {
    tcm: {
      method: string;
      prescription: string;
      nonDrug: {
        acupuncture: string;
        massage: string;
      };
    };
    rehab: {
      goals: string;
      details: string;
    };
    guidance: string;
    precautions: string;
  };
}

export interface SavedRecord {
  id: string;
  timestamp: number;
  data: MedicalRecord;
}

export interface ChatMessage {
  role: 'doctor' | 'patient';
  text: string;
}

export interface MissingItem {
  question: string;
  reason: string;
}

export interface AnalysisResult {
  filledRecord: MedicalRecord;
  missingInfo: MissingItem[];
  structuredDialogue: ChatMessage[]; 
}

export const getInitialRecord = (): MedicalRecord => ({
  basicInfo: { 
    name: '', 
    gender: '', 
    age: '', 
    date: new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-') 
  },
  history: { chiefComplaint: '', presentIllness: '', pastAndFamily: '' },
  tcm: { inquiry: '' },
  diagnosis: { 
    tcm: { disease: '', syndrome: '' }, 
    tcmInterpretation: '',
    western: { main: '', other: '' } 
  },
  treatment: {
    tcm: { method: '', prescription: '', nonDrug: { acupuncture: '', massage: '' } },
    rehab: { goals: '', details: '' },
    guidance: '',
    precautions: ''
  }
});

// For backward compatibility in code that might still reference it as a fallback
export const INITIAL_RECORD = getInitialRecord();
