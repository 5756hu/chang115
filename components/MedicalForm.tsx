import React from 'react';
import { MedicalRecord } from '../types';

interface MedicalFormProps {
  data: MedicalRecord;
  onChange?: (data: MedicalRecord) => void; 
}

const SectionHeader: React.FC<{ title: string }> = ({ title }) => (
  <h3 className="text-lg font-bold text-slate-800 border-b-2 border-slate-200 pb-1 mb-3 mt-6">
    {title}
  </h3>
);

const TextArea: React.FC<{ 
    label: string; 
    value: string; 
    rows?: number; 
    onChange?: (val: string) => void;
    placeholder?: string;
}> = ({ label, value, rows = 2, onChange, placeholder }) => (
  <div className="mb-3">
    <label className="block text-sm font-semibold text-slate-700 mb-1">{label}</label>
    <textarea
      className={`w-full p-2 text-sm border border-slate-300 rounded bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none resize-none transition-colors ${!onChange ? 'bg-slate-50' : ''}`}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      readOnly={!onChange}
      rows={rows}
      placeholder={placeholder}
    />
  </div>
);

const TextInput: React.FC<{
    label: string;
    value: string;
    onChange?: (val: string) => void;
    className?: string;
    placeholder?: string;
}> = ({ label, value, onChange, className = "", placeholder }) => (
     <div className={`flex flex-col ${className}`}>
        <span className="font-semibold text-xs text-slate-500 mb-1">{label}</span>
        <input
            type="text"
            className={`w-full p-1.5 text-sm border border-slate-300 rounded bg-white text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none transition-colors ${!onChange ? 'bg-slate-50' : ''}`}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            readOnly={!onChange}
            placeholder={placeholder}
        />
    </div>
);

export const MedicalForm: React.FC<MedicalFormProps> = ({ data, onChange }) => {

  const updateBasic = (key: keyof MedicalRecord['basicInfo'], val: string) => {
     onChange?.({ ...data, basicInfo: { ...data.basicInfo, [key]: val } });
  };

  const updateHistory = (key: keyof MedicalRecord['history'], val: string) => {
     onChange?.({ ...data, history: { ...data.history, [key]: val } });
  };

  const updateTcm = (key: keyof MedicalRecord['tcm'], val: string) => {
     onChange?.({ ...data, tcm: { ...data.tcm, [key]: val } });
  };

  const updateDiagnosisTcm = (key: keyof MedicalRecord['diagnosis']['tcm'], val: string) => {
     onChange?.({ 
        ...data, 
        diagnosis: { 
            ...data.diagnosis, 
            tcm: { ...data.diagnosis.tcm, [key]: val } 
        } 
     });
  };
  
  const updateDiagnosisWestern = (key: keyof MedicalRecord['diagnosis']['western'], val: string) => {
     onChange?.({ 
        ...data, 
        diagnosis: { 
            ...data.diagnosis, 
            western: { ...data.diagnosis.western, [key]: val } 
        } 
     });
  };

  const updateDiagnosisField = (key: 'tcmInterpretation', val: string) => {
      onChange?.({
          ...data,
          diagnosis: { ...data.diagnosis, [key]: val }
      });
  };

  const updateTreatmentTcm = (key: keyof MedicalRecord['treatment']['tcm'], val: string) => {
     onChange?.({ 
        ...data, 
        treatment: { 
            ...data.treatment, 
            tcm: { ...data.treatment.tcm, [key]: val } 
        } 
     });
  };

  const updateTreatmentNonDrug = (key: keyof MedicalRecord['treatment']['tcm']['nonDrug'], val: string) => {
      onChange?.({
          ...data,
          treatment: {
              ...data.treatment,
              tcm: {
                  ...data.treatment.tcm,
                  nonDrug: { ...data.treatment.tcm.nonDrug, [key]: val }
              }
          }
      });
  };

  const updateTreatmentRehab = (key: keyof MedicalRecord['treatment']['rehab'], val: string) => {
      onChange?.({
          ...data,
          treatment: {
              ...data.treatment,
              rehab: { ...data.treatment.rehab, [key]: val }
          }
      });
  };

  const updateTreatmentField = (key: 'guidance' | 'precautions', val: string) => {
      onChange?.({
          ...data,
          treatment: { ...data.treatment, [key]: val }
      });
  };

  const handleDownload = () => {
    const htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset="utf-8">
        <title>门诊病历</title>
        <style>
          body { font-family: 'SimSun', 'Songti SC', serif; padding: 40px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          td, th { border: 1px solid #000; padding: 8px; vertical-align: top; }
          h2 { text-align: center; color: #1e3a8a; }
          h3 { background-color: #f8fafc; padding: 8px; border-bottom: 2px solid #1e3a8a; margin-top: 25px; }
          .label { font-weight: bold; color: #334155; }
          .content { margin-bottom: 15px; white-space: pre-wrap; }
        </style>
      </head>
      <body>
        <h2>中医/中西医结合门诊病历</h2>
        
        <h3>一、 基本信息</h3>
        <table>
          <tr>
            <td><span class="label">姓名：</span>${data.basicInfo.name || '暂无'}</td>
            <td><span class="label">性别：</span>${data.basicInfo.gender || '暂无'}</td>
            <td><span class="label">年龄：</span>${data.basicInfo.age || '暂无'}</td>
            <td><span class="label">日期：</span>${data.basicInfo.date}</td>
          </tr>
        </table>

        <h3>二、 病史采集</h3>
        <p><span class="label">1、主诉：</span><br/>${data.history.chiefComplaint || '暂无'}</p>
        <p><span class="label">2、现病史：</span><br/>${data.history.presentIllness || '暂无'}</p>
        <p><span class="label">3、既往史：</span><br/>${data.history.pastAndFamily || '暂无'}</p>

        <h3>三、中医问诊</h3>
        <p><span class="label">四诊合参：</span><br/>${data.tcm.inquiry || '暂无'}</p>

        <h3>四、 诊断</h3>
        <p><span class="label">1、中医诊断：</span><br/>
           疾病：${data.diagnosis.tcm.disease || '暂无'}<br/>
           证候：${data.diagnosis.tcm.syndrome || '暂无'}
        </p>
        <p><span class="label">中医病机解读：</span><br/>${data.diagnosis.tcmInterpretation || '暂无'}</p>
        <p><span class="label">2、西医诊断：</span><br/>
           主要诊断：${data.diagnosis.western.main || '暂无'}<br/>
           其他诊断：${data.diagnosis.western.other || '暂无'}
        </p>

        <h3>五、 中西医结合诊疗计划</h3>
        <p><span class="label">1、中医治疗：</span><br/>
           <b>治法：</b>${data.treatment.tcm.method || '暂无'}<br/>
           <b>方药（AI推荐）：</b><br/>${data.treatment.tcm.prescription || '暂无'}<br/>
           <b>非药物疗法：</b><br/>
           针灸：${data.treatment.tcm.nonDrug.acupuncture || '暂无'}<br/>
           推拿：${data.treatment.tcm.nonDrug.massage || '暂无'}
        </p>
        <p><span class="label">2、康复治疗：</span><br/>
           <b>近期目标：</b>${data.treatment.rehab.goals || '暂无'}<br/>
           <b>具体方案：</b><br/>${data.treatment.rehab.details || '暂无'}
        </p>
        <p><span class="label">3、健康指导：</span><br/>${data.treatment.guidance || '暂无'}</p>
        <p><span class="label">4、注意事项：</span><br/>${data.treatment.precautions || '暂无'}</p>
      </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.basicInfo.name || '患者'}_门诊病历_${data.basicInfo.date}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white p-6 shadow-md rounded-lg h-full overflow-y-auto font-sans flex flex-col">
      <div className="flex-1">
        <h2 className="text-2xl font-bold text-center text-blue-900 mb-6">中医/中西医结合门诊病历</h2>

        <SectionHeader title="一、 基本信息" />
        <div className="grid grid-cols-4 gap-4 mb-4">
          <TextInput label="姓名" value={data.basicInfo.name} onChange={(v) => updateBasic('name', v)} placeholder="点击输入" />
          <TextInput label="性别" value={data.basicInfo.gender} onChange={(v) => updateBasic('gender', v)} placeholder="点击输入" />
          <TextInput label="年龄" value={data.basicInfo.age} onChange={(v) => updateBasic('age', v)} placeholder="点击输入" />
          <TextInput label="看诊日期" value={data.basicInfo.date} onChange={(v) => updateBasic('date', v)} />
        </div>

        <SectionHeader title="二、 病史采集" />
        <TextArea label="1、主诉：" value={data.history.chiefComplaint} rows={2} onChange={(v) => updateHistory('chiefComplaint', v)} placeholder="请手动输入或等待AI识别..." />
        <TextArea label="2、现病史（发病经过与当前情况）：" value={data.history.presentIllness} rows={6} onChange={(v) => updateHistory('presentIllness', v)} placeholder="请手动输入或等待AI识别..." />
        <TextArea label="3、既往史（个人史与家族史）：" value={data.history.pastAndFamily} rows={4} onChange={(v) => updateHistory('pastAndFamily', v)} placeholder="请手动输入或等待AI识别..." />

        <SectionHeader title="三、中医问诊" />
        <TextArea 
          label="四诊合参（寒热、汗出、头身胸腹、饮食、二便、睡眠等）：" 
          value={data.tcm.inquiry} 
          rows={6} 
          onChange={(v) => updateTcm('inquiry', v)}
          placeholder="可在此手动录入问诊细节..."
        />

        <SectionHeader title="四、 诊断" />
        <div className="mb-4">
          <span className="font-bold text-sm text-blue-800 block mb-2">1、中医诊断：</span>
          <div className="pl-4 border-l-2 border-blue-100 space-y-2">
            <TextInput label="疾病诊断" value={data.diagnosis.tcm.disease} onChange={(v) => updateDiagnosisTcm('disease', v)} />
            <TextInput label="证候诊断" value={data.diagnosis.tcm.syndrome} onChange={(v) => updateDiagnosisTcm('syndrome', v)} />
          </div>
        </div>
        <TextArea label="中医病机现代医学解读：" value={data.diagnosis.tcmInterpretation} rows={4} onChange={(v) => updateDiagnosisField('tcmInterpretation', v)} />
        
        <div className="mb-4">
          <span className="font-bold text-sm text-slate-700 block mb-2">2、西医诊断：</span>
          <div className="pl-4 border-l-2 border-slate-200 space-y-2">
            <TextInput label="主要诊断" value={data.diagnosis.western.main} onChange={(v) => updateDiagnosisWestern('main', v)} />
            <TextInput label="其他诊断" value={data.diagnosis.western.other} onChange={(v) => updateDiagnosisWestern('other', v)} />
          </div>
        </div>

        <SectionHeader title="五、 中西医结合诊疗计划" />
        <div className="mb-6">
          <span className="font-bold text-sm block mb-2">1、中医治疗：</span>
          <div className="pl-2 border-l-2 border-green-100 space-y-3">
             <TextInput label="治则治法" value={data.treatment.tcm.method} onChange={(v) => updateTreatmentTcm('method', v)} />
             <TextArea label="方药（AI推荐/必填）：" value={data.treatment.tcm.prescription} rows={6} onChange={(v) => updateTreatmentTcm('prescription', v)} placeholder="此处必须包含具体药方、克数..." />
             
             <div className="bg-green-50/50 p-2 rounded">
                 <div className="text-sm font-semibold mb-2 text-green-800">非药物疗法（必填）：</div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <TextArea label="针灸" value={data.treatment.tcm.nonDrug.acupuncture} rows={3} onChange={(v) => updateTreatmentNonDrug('acupuncture', v)} placeholder="具体穴位及操作..." />
                    <TextArea label="推拿" value={data.treatment.tcm.nonDrug.massage} rows={3} onChange={(v) => updateTreatmentNonDrug('massage', v)} placeholder="手法及重点部位..." />
                 </div>
             </div>
          </div>
        </div>

        <div className="mb-6">
          <span className="font-bold text-sm block mb-2">2、康复治疗：</span>
          <div className="pl-2 border-l-2 border-orange-100 space-y-3">
             <TextInput label="近期目标" value={data.treatment.rehab.goals} onChange={(v) => updateTreatmentRehab('goals', v)} placeholder="如：缓解肩颈酸胀，改善头晕..." />
             <TextArea label="具体康复方案（必填）：" value={data.treatment.rehab.details} rows={6} onChange={(v) => updateTreatmentRehab('details', v)} placeholder="具体的物理训练、频率等方案..." />
          </div>
        </div>

        <TextArea label="3、健康指导：" value={data.treatment.guidance} rows={12} onChange={(v) => updateTreatmentField('guidance', v)} placeholder="AI 将在此输出详细的生活、饮食、情志指导..." />
        <TextArea label="4、注意事项：" value={data.treatment.precautions} rows={12} onChange={(v) => updateTreatmentField('precautions', v)} placeholder="AI 将在此输出详尽的禁忌、应急处理及复诊说明..." />
      </div>

      <div className="mt-6 pt-4 border-t border-slate-200 flex justify-end">
        <button
          onClick={handleDownload}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg shadow-lg font-bold transition-all hover:scale-105 active:scale-95"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          导出 Word 病历
        </button>
      </div>
    </div>
  );
};