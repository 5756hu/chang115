import React from 'react';
import { MissingItem } from '../types';

interface MissingInfoNoteProps {
  questions: MissingItem[];
}

export const MissingInfoNote: React.FC<MissingInfoNoteProps> = ({ questions }) => {
  if (questions.length === 0) return null;

  return (
    <div className="relative bg-yellow-100 p-4 shadow-lg rounded-sm transform rotate-1 transition-transform hover:rotate-0 border-t-8 border-yellow-200/50">
      <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 w-16 h-4 bg-yellow-200/80 shadow-sm opacity-80 rounded-sm"></div>
      <h4 className="font-handwriting font-bold text-red-700 text-lg mb-2 flex items-center">
        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        建议补充询问
      </h4>
      <ul className="list-none pl-1 space-y-3">
        {questions.map((item, idx) => (
          <li key={idx} className="font-handwriting">
            <div className="font-bold text-slate-800 text-sm leading-snug">
              {idx + 1}. {item.question}
            </div>
            <div className="text-xs text-slate-500 italic mt-1 ml-4 border-l-2 border-slate-300 pl-2">
              {item.reason}
            </div>
          </li>
        ))}
      </ul>
      <style>{`
        .font-handwriting {
          font-family: 'Comic Sans MS', 'Chalkboard SE', sans-serif;
        }
      `}</style>
    </div>
  );
};
