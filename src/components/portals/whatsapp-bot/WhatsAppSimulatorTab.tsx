import React from 'react';
import {
  Sparkles,
  ChevronRight,
  CheckCheck,
  PhoneCall,
  QrCode,
  Send,
} from 'lucide-react';
import { Student } from '../../../types';
import { ChatMessage } from './whatsappBotEngine';

interface WhatsAppSimulatorTabProps {
  students: Student[];
  selectedSimStudentId: string;
  setSelectedSimStudentId: (id: string) => void;
  institutionNameBn: string;
  botPhoneNumber?: string;
  autoReplyDelay?: string;
  activeTriggerCount?: number;
  totalTriggerCount?: number;
  messages: ChatMessage[];
  isBotTyping: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  inputText: string;
  setInputText: (val: string) => void;
  onSendMessage: (textToSend?: string) => void;
  onOpenPaymentGateway?: () => void;
  showToast: (msg: string, type?: any) => void;
}

export const WhatsAppSimulatorTab: React.FC<WhatsAppSimulatorTabProps> = ({
  students,
  selectedSimStudentId,
  setSelectedSimStudentId,
  institutionNameBn,
  botPhoneNumber,
  autoReplyDelay,
  activeTriggerCount = 0,
  totalTriggerCount = 4,
  messages,
  isBotTyping,
  messagesEndRef,
  inputText,
  setInputText,
  onSendMessage,
  onOpenPaymentGateway,
  showToast,
}) => {
  const activeStd = students.find((s) => s.id === selectedSimStudentId) || students[0];
  const roll = activeStd?.roll_no || '১০১';
  const quickCommands = [
    { label: `১️⃣ ফলাফল দেখুন (RESULT ${roll})`, cmd: `RESULT ${roll}` },
    { label: `২️⃣ বকেয়া ফি ও বিকাশ লিংক (FEES ${roll})`, cmd: `FEES ${roll}` },
    { label: `৩️⃣ ডিজিটাল হাজিরা রিপোর্ট (ATTENDANCE ${roll})`, cmd: `ATTENDANCE ${roll}` },
    { label: '৪️⃣ আজকের ক্লাস রুটিন (ROUTINE)', cmd: 'ROUTINE' },
    { label: '৫️⃣ সাম্প্রতিক নোটিশ বোর্ড (NOTICE)', cmd: 'NOTICE' },
    { label: '৬️⃣ ছুটির আবেদন দাখিল (LEAVE)', cmd: 'LEAVE জ্বর ও অসুস্থতার জন্য ছুটি চাই' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Explanation & Quick Command triggers */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <h2 className="font-bold text-sm text-slate-800 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            কীভাবে কাজ করে এই হোয়াটসঅ্যাপ বট?
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            অভিভাবকদের কোনো অ্যাপ ইনস্টল করতে হয় না। তারা মাদরাসা/প্রতিষ্ঠানের অফিসিয়াল হোয়াটসঅ্যাপ নম্বরে মেসেজ পাঠালেই বট স্বয়ংক্রিয়ভাবে ডাটাবেজ থেকে তথ্য বিশ্লেষণ করে সুবিন্যস্ত উত্তর পাঠিয়ে দেয়।
          </p>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-3">
            {/* Student Selector for Simulator */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>সিমুলেশনের জন্য শিক্ষার্থী নির্বাচন:</span>
                <span className="text-[10px] text-emerald-600 font-normal">প্রতিষ্ঠানের ডাটাবেজ</span>
              </label>
              <select
                value={selectedSimStudentId}
                onChange={(e) => setSelectedSimStudentId(e.target.value)}
                className="w-full text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name_bn} (রোল: {s.roll_no || s.student_id})
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
              নিচের কমান্ডগুলোতে ক্লিক করে সরাসরি টেস্ট করুন:
            </div>
            <div className="flex flex-col gap-2">
              {quickCommands.map((btn) => (
                <button
                  key={btn.cmd}
                  onClick={() => onSendMessage(btn.cmd)}
                  className="text-left text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 text-slate-700 dark:text-slate-200 font-semibold flex items-center justify-between transition-all cursor-pointer"
                >
                  <span>{btn.label}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Metrics */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
          <h3 className="font-bold text-xs text-slate-700 dark:text-slate-300">
            হোয়াটসঅ্যাপ গেটওয়ে লাইভ স্ট্যাটাস
          </h3>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800">
              <div className="text-lg font-black text-emerald-700 dark:text-emerald-400">
                {autoReplyDelay || '১ সেকেন্ড'}
              </div>
              <div className="text-[10px] text-slate-500">অটো-রিপ্লাই ডিলে</div>
            </div>
            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl border border-indigo-200 dark:border-indigo-800">
              <div className="text-lg font-black text-indigo-700 dark:text-indigo-400">
                {activeTriggerCount.toLocaleString('bn-BD')} / {totalTriggerCount.toLocaleString('bn-BD')}
              </div>
              <div className="text-[10px] text-slate-500">সক্রিয় অটোমেশন ট্রিগার</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Phone Mockup Simulator */}
      <div className="lg:col-span-7 flex justify-center">
        <div className="w-full max-w-md bg-slate-900 p-3.5 rounded-[40px] shadow-2xl border-4 border-slate-800 relative">
          {/* Phone Camera Notch */}
          <div className="w-28 h-4 bg-slate-800 rounded-full mx-auto mb-2" />

          {/* Phone Screen Container */}
          <div className="bg-[#0b141a] h-[580px] rounded-[32px] overflow-hidden flex flex-col font-sans">
            {/* WhatsApp Chat Header */}
            <div className="bg-[#202c33] p-3 flex items-center justify-between text-white border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-sm text-white">
                  {institutionNameBn?.slice(0, 2) || 'শি'}
                </div>
                <div>
                  <div className="text-xs font-bold leading-tight flex items-center gap-1.5">
                    <span className="truncate max-w-[180px]">{institutionNameBn}</span>
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-400 inline" />
                  </div>
                  <div className="text-[10px] text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    অনলাইন • অফিসিয়াল সেলফ-সার্ভিস বট
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-300">
                <button
                  type="button"
                  onClick={() => {
                    const num = (botPhoneNumber || '').trim();
                    if (!num) {
                      showToast('অফিসিয়াল হোয়াটসঅ্যাপ নম্বর এখনো সেট করা হয়নি। কনফিগারেশন ট্যাবে নম্বর যুক্ত করুন।', 'info');
                      return;
                    }
                    if (navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(num).then(
                        () => showToast(`অফিসিয়াল হোয়াটসঅ্যাপ নম্বর কপি হয়েছে: ${num}`, 'success'),
                        () => showToast(`অফিসিয়াল হোয়াটসঅ্যাপ নম্বর: ${num}`, 'info')
                      );
                    } else {
                      showToast(`অফিসিয়াল হোয়াটসঅ্যাপ নম্বর: ${num}`, 'info');
                    }
                  }}
                  className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  title={botPhoneNumber ? `হোয়াটসঅ্যাপ নম্বর কপি করুন (${botPhoneNumber})` : 'অফিসিয়াল নম্বর দেখুন'}
                >
                  <PhoneCall className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* WhatsApp Chat Body */}
            <div
              className="flex-1 p-3 overflow-y-auto space-y-3"
              style={{
                backgroundImage: 'radial-gradient(#1f2c34 1px, transparent 1px)',
                backgroundSize: '16px 16px',
              }}
            >
              {messages.map((msg) => {
                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in duration-200`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-3 text-xs shadow-sm relative ${
                        isUser
                          ? 'bg-[#005c4b] text-white rounded-tr-xs'
                          : 'bg-[#202c33] text-slate-100 rounded-tl-xs'
                      }`}
                    >
                      <div className="whitespace-pre-line leading-relaxed">{msg.text}</div>

                      {/* Render Rich Card if available */}
                      {msg.type === 'result_card' && msg.data && (
                        <div className="mt-2 p-2 bg-[#111b21] rounded-xl border border-emerald-500/30 text-white space-y-1">
                          <div className="flex justify-between items-center text-[11px] font-bold text-emerald-400">
                            <span>{msg.data.name}</span>
                            <span>{msg.data.position}</span>
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-300">
                            <span>প্রাপ্ত গ্রেড: {msg.data.grade}</span>
                            <span>জিপিএ: {msg.data.gpa}</span>
                          </div>
                        </div>
                      )}

                      {msg.type === 'fee_card' && msg.data && (
                        <div className="mt-2 p-2 bg-[#111b21] rounded-xl border border-amber-500/30 text-white space-y-2">
                          <div className="flex justify-between items-center text-[11px] font-bold text-amber-400">
                            <span>বকেয়া পরিমাণ: ৳ {msg.data.dueAmount}</span>
                            <span>{msg.data.month}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (onOpenPaymentGateway) {
                                onOpenPaymentGateway();
                              } else {
                                showToast('পেমেন্ট পোর্টালে প্রবেশ করা হচ্ছে...', 'info');
                              }
                            }}
                            className="w-full py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] rounded-lg cursor-pointer flex items-center justify-center gap-1"
                          >
                            <QrCode className="w-3 h-3" />
                            বিকাশ / নগদ বাংলা কিউআরে পে করুন
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-1 mt-1 text-[9px] text-slate-400">
                        <span>{msg.timestamp}</span>
                        {isUser && <CheckCheck className="w-3 h-3 text-emerald-400" />}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isBotTyping && (
                <div className="flex justify-start">
                  <div className="bg-[#202c33] text-slate-300 text-xs px-3 py-2 rounded-2xl flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.4s]"></span>
                    <span className="text-[10px] text-slate-400 ml-1">উত্তর তৈরি হচ্ছে...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* WhatsApp Chat Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSendMessage();
              }}
              className="bg-[#202c33] p-2 flex items-center gap-2 border-t border-slate-800"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="বার্তা লিখুন (যেমন: RESULT 101, FEES)..."
                className="flex-1 bg-[#2a3942] text-white text-xs px-3.5 py-2.5 rounded-full focus:outline-none placeholder:text-slate-400"
              />
              <button
                type="submit"
                className="w-9 h-9 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 shrink-0"
              >
                <Send className="w-4 h-4 ml-0.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
