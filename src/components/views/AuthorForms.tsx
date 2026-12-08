import React, { useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { useDmrs } from '../../context/DmrsContext';
import { DocumentType } from '../../types/dmrs';

export const NewManuscriptForm: React.FC = () => {
  const { currentUser, submitNewManuscript, openManuscript } = useDmrs();
  const [title, setTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [language, setLanguage] = useState<'English' | 'Hindi' | 'Bilingual'>('English');
  const [manuscriptType, setManuscriptType] = useState<
    'Research Paper' | 'Technical Report' | 'Review Article' | 'Monograph'
  >('Research Paper');
  const [department, setDepartment] = useState(currentUser?.department || '');
  const [confidentialLevel, setConfidentialLevel] = useState<
    'Standard' | 'Restricted' | 'Confidential'
  >('Standard');

  const [coAuthors, setCoAuthors] = useState<
    {
      name: string;
      email: string;
      department: string;
      designation: string;
      declarationVerified: boolean;
    }[]
  >([]);

  const [mainFile, setMainFile] = useState('Research_Manuscript_v1.pdf');
  const [englishFile, setEnglishFile] = useState('');
  const [hrdFormFile, setHrdFormFile] = useState('HRD_Form.pdf');
  const [declarationFile, setDeclarationFile] = useState('Declaration.pdf');
  const [undertakingFile, setUndertakingFile] = useState('Undertaking.pdf');
  const [appendixFile, setAppendixFile] = useState('Appendix_A.pdf');

  const [result, setResult] = useState<{ ok: boolean; text: string; id?: string } | null>(null);

  const addCoAuthor = () => {
    setCoAuthors((prev) => [
      ...prev,
      {
        name: '',
        email: '',
        department: currentUser?.department || '',
        designation: 'Scientist C',
        declarationVerified: true,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const documents: {
      documentType: DocumentType;
      label: string;
      filename: string;
      fileSizeKb: number;
    }[] = [];

    if (mainFile.trim()) {
      documents.push({
        documentType: language === 'Hindi' ? 'HINDI_MANUSCRIPT' : 'ORIGINAL_MANUSCRIPT',
        label: language === 'Hindi' ? 'Hindi Research Manuscript (v1)' : 'Original Research Manuscript (v1)',
        filename: mainFile.trim(),
        fileSizeKb: 1850,
      });
    }
    if ((language === 'Hindi' || language === 'Bilingual') && englishFile.trim()) {
      documents.push({
        documentType: 'ENGLISH_TRANSLATION',
        label: 'Mandatory English Version of Hindi Manuscript',
        filename: englishFile.trim(),
        fileSizeKb: 1520,
      });
    }
    if (hrdFormFile.trim()) {
      documents.push({
        documentType: 'HRD_FORM',
        label: 'Prescribed HRD Form',
        filename: hrdFormFile.trim(),
        fileSizeKb: 290,
      });
    }
    if (declarationFile.trim()) {
      documents.push({
        documentType: 'DECLARATION',
        label: 'Signed Authorship Declaration',
        filename: declarationFile.trim(),
        fileSizeKb: 210,
      });
    }
    if (undertakingFile.trim()) {
      documents.push({
        documentType: 'UNDERTAKING',
        label: 'Institutional Undertaking',
        filename: undertakingFile.trim(),
        fileSizeKb: 195,
      });
    }
    if (appendixFile.trim()) {
      documents.push({
        documentType: 'APPENDIX_A',
        label: 'Appendix A Form',
        filename: appendixFile.trim(),
        fileSizeKb: 250,
      });
    }

    const res = await submitNewManuscript({
      title,
      abstract,
      keywords: keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
      language,
      manuscriptType,
      department,
      confidentialLevel,
      coAuthors: coAuthors
        .filter((c) => c.name.trim())
        .map((c, idx) => ({ ...c, authorOrder: idx + 2 })),
      documents,
    });

    setResult({ ok: res.ok, text: res.message, id: res.manuscriptId });
    if (res.ok) {
      setTitle('');
      setAbstract('');
      setKeywordsText('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-slate-900">
          Submit New Manuscript
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Complete manuscript metadata, co-author records, and mandatory institutional forms. A unique reference number will be generated on submission.
        </p>
      </div>

      {result && (
        <div
          className={`p-4 rounded-lg border text-sm flex items-center justify-between gap-4 ${
            result.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{result.text}</span>
          {result.ok && result.id && (
            <button
              type="button"
              onClick={() => openManuscript(result.id!)}
              className="px-3 py-1.5 bg-emerald-800 text-white text-xs font-medium rounded-md whitespace-nowrap shrink-0"
            >
              Open Dossier
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Manuscript Title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter complete title of the research paper or technical report"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Abstract *</label>
          <textarea
            rows={3}
            required
            value={abstract}
            onChange={(e) => setAbstract(e.target.value)}
            placeholder="Concise summary of research objectives, methodology, and findings"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Manuscript Language *
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'English' | 'Hindi' | 'Bilingual')}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="English">English (Hindi Cell skipped)</option>
            <option value="Hindi">Hindi (Triggers Hindi Cell + Requires English Version)</option>
            <option value="Bilingual">Bilingual (Hindi + English)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Manuscript Type
          </label>
          <select
            value={manuscriptType}
            onChange={(e) =>
              setManuscriptType(
                e.target.value as
                  | 'Research Paper'
                  | 'Technical Report'
                  | 'Review Article'
                  | 'Monograph'
              )
            }
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Research Paper">Research Paper</option>
            <option value="Technical Report">Technical Report</option>
            <option value="Review Article">Review Article</option>
            <option value="Monograph">Monograph</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Confidentiality Classification
          </label>
          <select
            value={confidentialLevel}
            onChange={(e) =>
              setConfidentialLevel(e.target.value as 'Standard' | 'Restricted' | 'Confidential')
            }
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Standard">Standard</option>
            <option value="Restricted">Restricted</option>
            <option value="Confidential">Confidential</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Keywords (comma-separated)
          </label>
          <input
            type="text"
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            placeholder="e.g. Lattice Cryptography, Embedded Security, Side-Channel Analysis"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {/* Co-Authors */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Co-Authors</h2>
            <p className="text-xs text-slate-500">
              Co-authors are linked to the manuscript and notified upon final approval.
            </p>
          </div>
          <button
            type="button"
            onClick={addCoAuthor}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Co-Author</span>
          </button>
        </div>

        {coAuthors.map((ca, idx) => (
          <div
            key={idx}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg items-center"
          >
            <input
              type="text"
              placeholder="Co-author Name"
              value={ca.name}
              onChange={(e) => {
                const next = [...coAuthors];
                next[idx].name = e.target.value;
                setCoAuthors(next);
              }}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            />
            <input
              type="email"
              placeholder="Email"
              value={ca.email}
              onChange={(e) => {
                const next = [...coAuthors];
                next[idx].email = e.target.value;
                setCoAuthors(next);
              }}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            />
            <input
              type="text"
              placeholder="Department"
              value={ca.department}
              onChange={(e) => {
                const next = [...coAuthors];
                next[idx].department = e.target.value;
                setCoAuthors(next);
              }}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            />
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                placeholder="Designation"
                value={ca.designation}
                onChange={(e) => {
                  const next = [...coAuthors];
                  next[idx].designation = e.target.value;
                  setCoAuthors(next);
                }}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              />
              <button
                type="button"
                onClick={() => setCoAuthors((prev) => prev.filter((_, i) => i !== idx))}
                className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                aria-label="Remove co-author"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Mandatory Documents */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Mandatory Submission Documents</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {language === 'Hindi' ? 'Hindi Research Manuscript *' : 'Original Research Manuscript *'}
            </label>
            <input
              type="text"
              required
              value={mainFile}
              onChange={(e) => setMainFile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>

          {(language === 'Hindi' || language === 'Bilingual') && (
            <div>
              <label className="block font-medium text-amber-800 mb-1">
                English Version of Hindi Manuscript (Mandatory) *
              </label>
              <input
                type="text"
                required
                value={englishFile}
                onChange={(e) => setEnglishFile(e.target.value)}
                placeholder="English_Translation_v1.pdf"
                className="w-full px-3 py-2 border border-amber-300 bg-amber-50/40 rounded-lg font-mono"
              />
            </div>
          )}

          <div>
            <label className="block font-medium text-slate-700 mb-1">Prescribed HRD Form *</label>
            <input
              type="text"
              required
              value={hrdFormFile}
              onChange={(e) => setHrdFormFile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Signed Declaration *</label>
            <input
              type="text"
              required
              value={declarationFile}
              onChange={(e) => setDeclarationFile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Signed Undertaking *</label>
            <input
              type="text"
              required
              value={undertakingFile}
              onChange={(e) => setUndertakingFile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Appendix A (Optional)</label>
            <input
              type="text"
              value={appendixFile}
              onChange={(e) => setAppendixFile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>
        </div>
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="submit"
          className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors"
        >
          Validate & Submit Manuscript to HRD
        </button>
      </div>
    </form>
  );
};

export const ResubmitManuscriptView: React.FC = () => {
  const { visibleManuscripts, resubmitCorrectedManuscript, openManuscript } = useDmrs();
  const correctionItems = visibleManuscripts.filter(
    (m) =>
      m.currentStatus === 'CORRECTION_REQUIRED' ||
      m.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED'
  );

  const [selectedId, setSelectedId] = useState(correctionItems[0]?.id || '');
  const activeMs = correctionItems.find((m) => m.id === selectedId) || correctionItems[0];
  const [filename, setFilename] = useState(
    activeMs ? `${activeMs.referenceNumber}_Manuscript_v${activeMs.currentVersion + 1}.pdf` : ''
  );
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (correctionItems.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h1 className="font-display text-lg font-semibold text-slate-900">
          Resubmit Corrected Manuscript
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          None of your manuscripts currently require correction or resubmission.
        </p>
      </div>
    );
  }

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMs) return;
    const res = await resubmitCorrectedManuscript(activeMs.id, filename, notes);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setNotes('');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div>
        <h1 className="font-display text-xl font-semibold text-slate-900">
          Resubmit Corrected Manuscript
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Upload a new version without overwriting earlier versions. The workflow will resume directly at the stage that requested corrections.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-xs ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleResubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Select Manuscript Requiring Correction
          </label>
          <select
            value={activeMs?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedId(id);
              const found = correctionItems.find((c) => c.id === id);
              if (found) {
                setFilename(`${found.referenceNumber}_Manuscript_v${found.currentVersion + 1}.pdf`);
              }
            }}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {correctionItems.map((m) => (
              <option key={m.id} value={m.id}>
                {m.referenceNumber} — {m.title} (Current v{m.currentVersion})
              </option>
            ))}
          </select>
        </div>

        {activeMs && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5">
            <div>
              <strong>Requested By Stage:</strong>{' '}
              {activeMs.resumeStageAfterCorrection || activeMs.previousStage}
            </div>
            <div>
              <strong>Action Required:</strong> {activeMs.pendingAction}
            </div>
            {activeMs.correctionRequests.filter((c) => c.status === 'OPEN').map((c) => (
              <div key={c.id} className="text-red-800 pt-1">
                <strong>Reviewer Comments ({c.requestedBy}):</strong> {c.comments}
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Corrected File (Will be stored as Version {(activeMs?.currentVersion || 1) + 1})
          </label>
          <input
            type="text"
            required
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Correction Response Notes
          </label>
          <textarea
            rows={3}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Summarize revisions made in this version..."
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
          >
            Submit Version {(activeMs?.currentVersion || 1) + 1}
          </button>
          {activeMs && (
            <button
              type="button"
              onClick={() => openManuscript(activeMs.id)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              View Full Manuscript Dossier
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

export const UploadDocumentsView: React.FC = () => {
  const { visibleManuscripts, uploadAdditionalDocument } = useDmrs();
  const [msId, setMsId] = useState(visibleManuscripts[0]?.id || '');
  const [docType, setDocType] = useState<DocumentType>('OTHER_SUPPORTING');
  const [label, setLabel] = useState('');
  const [filename, setFilename] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (visibleManuscripts.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
        Submit a manuscript first to attach supporting documents.
      </div>
    );
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await uploadAdditionalDocument(msId, docType, label, filename);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setLabel('');
      setFilename('');
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div>
        <h1 className="font-display text-xl font-semibold text-slate-900">
          Upload Supporting Documents
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Attach supplementary forms, Appendix A, or co-author declarations to your submitted manuscripts.
        </p>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            msg.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {msg.text}
        </div>
      )}

      <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Manuscript</label>
          <select
            value={msId}
            onChange={(e) => setMsId(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {visibleManuscripts.map((m) => (
              <option key={m.id} value={m.id}>
                {m.referenceNumber} — {m.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Document Type</label>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocumentType)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="HRD_FORM">HRD Form</option>
            <option value="DECLARATION">Declaration</option>
            <option value="UNDERTAKING">Undertaking</option>
            <option value="APPENDIX_A">Appendix A</option>
            <option value="CO_AUTHOR_DOCUMENT">Co-Author Document</option>
            <option value="ENGLISH_TRANSLATION">English Translation</option>
            <option value="OTHER_SUPPORTING">Other Supporting Document</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Document Label</label>
          <input
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Revised Appendix A"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Filename</label>
          <input
            type="text"
            required
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            placeholder="Appendix_A_Signed.pdf"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
          />
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Attach Document</span>
          </button>
        </div>
      </form>
    </div>
  );
};
