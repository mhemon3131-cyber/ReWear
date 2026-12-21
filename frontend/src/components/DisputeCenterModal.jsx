import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  FileText,
  Upload,
  Gavel,
} from 'lucide-react';
import {
  createDispute,
  getDisputes,
  resolveDispute,
  submitDisputeEvidence,
} from '../services/transactionService';

const CATEGORIES = [
  { value: 'NON_DELIVERY', label: 'Non-Delivery' },
  { value: 'CONDITION_MISMATCH', label: 'Item Condition Mismatch' },
  { value: 'ITEM_DAMAGE', label: 'Damage During Use/Transit' },
  { value: 'RENTAL_NON_RETURN', label: 'Rental Non-Return / Overdue' },
  { value: 'PAYMENT_ISSUE', label: 'Payment / Refund Issue' },
];

const REMEDIES = [
  { value: 'FULL_REFUND', label: 'Full Refund' },
  { value: 'PARTIAL_REFUND', label: 'Partial Refund' },
  { value: 'DEPOSIT_RELEASE', label: 'Release Security Deposit' },
  { value: 'DEPOSIT_FORFEIT', label: 'Forfeit Security Deposit' },
  { value: 'REPLACEMENT', label: 'Item Replacement / Credit' },
  { value: 'NO_REFUND', label: 'No Refund (Claim Rejected)' },
];

export default function DisputeCenterModal({ isOpen, onClose, initialDraft, currentUser }) {
  const [activeTab, setActiveTab] = useState('cases'); // 'cases' | 'file' | 'admin'
  const [statusBanner, setStatusBanner] = useState(null);

  const [disputes, setDisputes] = useState([
    {
      id: 'dsp_seed_01',
      caseNumber: 'DSP-2026-2074',
      referenceType: 'ORDER',
      referenceId: 'ORD-2026-8120',
      itemTitle: 'Hand-Embroidered Jamdani Fusion Vest',
      transactionAmountBDT: 1450,
      category: 'CONDITION_MISMATCH',
      title: 'Undisclosed tiny loose thread near collar seam',
      description: 'Listing was marked Like New, but arrived with a 1cm loose stitch near the neckline.',
      reportedByName: 'Nadia Islam',
      reportedByEmail: 'nadia.islam@northsouth.edu',
      againstPartyName: 'Ayesha Khan',
      status: 'UNDER_REVIEW',
      evidence: [
        {
          id: 'ev_seed_01',
          submittedByName: 'Nadia Islam',
          submittedByRole: 'BUYER',
          description: 'Close-up photo showing the loose thread right after opening the reusable mailer.',
          attachmentUrl: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&q=80&w=400',
          submittedAt: new Date(Date.now() - 64800000).toISOString(),
        },
        {
          id: 'ev_seed_02',
          submittedByName: 'Ayesha Khan',
          submittedByRole: 'SELLER',
          description: 'Pre-dispatch campus drop-off photo. Willing to offer ৳200 partial refund for tailoring.',
          submittedAt: new Date(Date.now() - 32400000).toISOString(),
        },
      ],
      adminNotes: 'Reviewing side-by-side photos; seller offered partial tailoring credit.',
      refundAmountBDT: 0,
      createdAt: new Date(Date.now() - 64800000).toISOString(),
    },
  ]);

  // New dispute form
  const [refType, setRefType] = useState('ORDER');
  const [refId, setRefId] = useState('ORD-2026-9481');
  const [itemTitle, setItemTitle] = useState('');
  const [amount, setAmount] = useState(1800);
  const [category, setCategory] = useState('CONDITION_MISMATCH');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [againstParty, setAgainstParty] = useState('Zerin Tasnim');

  // Evidence inline state
  const [evidenceCaseId, setEvidenceCaseId] = useState(null);
  const [evRole, setEvRole] = useState('BUYER');
  const [evDesc, setEvDesc] = useState('');
  const [evUrl, setEvUrl] = useState('');

  // Admin resolution state
  const [resolvingId, setResolvingId] = useState(null);
  const [remedyType, setRemedyType] = useState('PARTIAL_REFUND');
  const [refundAmount, setRefundAmount] = useState(200);
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setStatusBanner(null);

    if (initialDraft) {
      setRefType(initialDraft.referenceType || 'ORDER');
      setRefId(initialDraft.referenceId || '');
      setItemTitle(initialDraft.itemTitle || '');
      setAmount(initialDraft.transactionAmountBDT || 1800);
      setCategory(initialDraft.category || 'CONDITION_MISMATCH');
      setAgainstParty(initialDraft.againstPartyName || 'Counterparty');
      setActiveTab('file');
    } else {
      setActiveTab('cases');
    }

    getDisputes().then((data) => {
      if (Array.isArray(data) && data.length > 0) setDisputes(data);
    });
  }, [isOpen, initialDraft]);

  if (!isOpen) return null;

  const isResolved = (status) => status.startsWith('RESOLVED') || status === 'CLOSED';

  const handleCreateDispute = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    const payload = {
      referenceType: refType,
      referenceId: refId,
      itemTitle: itemTitle || 'ReWear Garment',
      transactionAmountBDT: Number(amount),
      category,
      title,
      description,
      reportedByName: currentUser?.name || 'Mehedi Hasan',
      reportedByEmail: currentUser?.email || 'mhemon3131@gmail.com',
      againstPartyName: againstParty,
    };

    try {
      const serverCase = await createDispute(payload);
      const created = serverCase || {
        id: `dsp_${Date.now()}`,
        caseNumber: `DSP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        ...payload,
        status: 'OPEN',
        evidence: [],
        refundAmountBDT: 0,
        createdAt: new Date().toISOString(),
      };
      setDisputes((prev) => [created, ...prev]);
      setTitle('');
      setDescription('');
      setActiveTab('cases');
      setStatusBanner({
        type: 'success',
        text: `Case ${created.caseNumber} opened. Both parties can now submit evidence.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleAddEvidence = async (disputeId) => {
    if (!evDesc.trim()) return;
    setStatusBanner(null);
    const payload = {
      submittedByName: currentUser?.name || 'Mehedi Hasan',
      submittedByRole: evRole,
      description: evDesc.trim(),
      attachmentUrl: evUrl.trim() || undefined,
    };

    try {
      const updated = await submitDisputeEvidence(disputeId, payload);
      setDisputes((prev) =>
        prev.map((d) =>
          d.id === disputeId
            ? updated || {
                ...d,
                status: 'UNDER_REVIEW',
                evidence: [
                  ...d.evidence,
                  { id: `ev_${Date.now()}`, ...payload, submittedAt: new Date().toISOString() },
                ],
              }
            : d,
        ),
      );
      setEvidenceCaseId(null);
      setEvDesc('');
      setEvUrl('');
      setStatusBanner({ type: 'success', text: 'Evidence attached to case record.' });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleResolve = async (dispute) => {
    const rAmt = Number(refundAmount || 0);
    if (rAmt > dispute.transactionAmountBDT && dispute.transactionAmountBDT > 0) {
      setStatusBanner({
        type: 'error',
        text: `Refund amount (৳${rAmt}) cannot exceed transaction amount (৳${dispute.transactionAmountBDT}).`,
      });
      return;
    }

    setStatusBanner(null);
    const payload = {
      remedyType,
      refundAmountBDT: rAmt,
      resolutionSummary: resolutionSummary || `Case resolved with ${remedyType.replace(/_/g, ' ')}.`,
      adminNotes,
      resolvedBy: 'ReWear Trust & Safety Admin',
    };

    try {
      const updated = await resolveDispute(dispute.id, payload);
      const nextStatus =
        remedyType === 'FULL_REFUND' || remedyType === 'DEPOSIT_RELEASE'
          ? 'RESOLVED_REFUND'
          : remedyType === 'PARTIAL_REFUND'
          ? 'RESOLVED_PARTIAL_REFUND'
          : remedyType === 'REPLACEMENT'
          ? 'RESOLVED_REPLACEMENT'
          : 'RESOLVED_NO_REFUND';

      setDisputes((prev) =>
        prev.map((d) =>
          d.id === dispute.id
            ? updated || {
                ...d,
                status: nextStatus,
                remedyType,
                refundAmountBDT: rAmt,
                resolutionSummary: payload.resolutionSummary,
                adminNotes,
                resolvedBy: payload.resolvedBy,
                resolvedAt: new Date().toISOString(),
              }
            : d,
        ),
      );
      setResolvingId(null);
      setResolutionSummary('');
      setAdminNotes('');
      setStatusBanner({ type: 'success', text: `Case ${dispute.caseNumber} resolved.` });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn overflow-y-auto">
      <div className="bg-[#FFF5EB] w-full max-w-4xl rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-[#E9C7B7] relative my-8 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-[#E9C7B7]/60 text-[#542747] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-[#E9C7B7]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#542747] flex items-center justify-center text-[#FFF5EB] shadow-sm">
              <ShieldAlert className="w-5 h-5 text-[#E58B51]" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">Buyer, Seller & Rental Protection</div>
              <h2 className="text-xl sm:text-2xl font-black text-[#542747]">Resolution & Dispute Center</h2>
            </div>
          </div>

          <div className="flex rounded-xl bg-[#E9C7B7]/50 p-1 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab('cases')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                activeTab === 'cases' ? 'bg-[#542747] text-white' : 'text-[#38302F]'
              }`}
            >
              Active Cases ({disputes.length})
            </button>
            <button
              onClick={() => setActiveTab('file')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                activeTab === 'file' ? 'bg-[#542747] text-white' : 'text-[#38302F]'
              }`}
            >
              Report Issue
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                activeTab === 'admin' ? 'bg-[#542747] text-white' : 'text-[#38302F]'
              }`}
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>Admin Desk</span>
            </button>
          </div>
        </div>

        {/* Banner */}
        {statusBanner && (
          <div
            className={`mb-4 p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              statusBanner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {statusBanner.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              {statusBanner.text}
            </span>
            <button type="button" onClick={() => setStatusBanner(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: CASES & EVIDENCE */}
        {activeTab === 'cases' && (
          <div className="space-y-4">
            {disputes.map((d) => (
              <div key={d.id} className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E9C7B7]">
                  <div>
                    <span className="font-mono font-bold text-[#542747]">{d.caseNumber}</span>
                    <span className="text-[#38302F]/60 ml-2">
                      {d.referenceType} {d.referenceId} • ৳{d.transactionAmountBDT}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      isResolved(d.status)
                        ? 'bg-emerald-100 text-emerald-800'
                        : d.status === 'UNDER_REVIEW'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {d.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase text-[#A94F2C]">{d.category.replace(/_/g, ' ')}</div>
                  <h4 className="font-bold text-sm text-[#542747]">{d.title}</h4>
                  <p className="text-[#38302F]/80 mt-0.5">{d.description}</p>
                  <div className="text-[11px] text-[#38302F]/60 mt-1">
                    Reported by <strong>{d.reportedByName}</strong> against <strong>{d.againstPartyName}</strong> • Item: {d.itemTitle}
                  </div>
                </div>

                {/* Evidence Thread */}
                <div className="bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7] space-y-2">
                  <div className="font-bold text-[#542747] text-[11px] flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-[#A94F2C]" />
                    <span>Submitted Evidence ({d.evidence.length})</span>
                  </div>
                  {d.evidence.length === 0 ? (
                    <div className="text-[11px] text-[#38302F]/60">No evidence uploaded yet.</div>
                  ) : (
                    d.evidence.map((ev) => (
                      <div key={ev.id} className="bg-white p-2.5 rounded-lg border border-[#E9C7B7] text-[11px]">
                        <div className="flex justify-between">
                          <span className="font-bold text-[#542747]">
                            {ev.submittedByName} ({ev.submittedByRole})
                          </span>
                          <span className="text-[10px] text-[#38302F]/50">
                            {new Date(ev.submittedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-[#38302F]/80 mt-0.5">{ev.description}</p>
                        {ev.attachmentUrl && (
                          <a
                            href={ev.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#A94F2C] underline font-semibold inline-block mt-1"
                          >
                            View attached photo
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Resolution Record */}
                {isResolved(d.status) && (
                  <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-[11px] text-emerald-900 space-y-0.5">
                    <div className="font-bold">
                      Resolution: {d.remedyType?.replace(/_/g, ' ')} {d.refundAmountBDT > 0 ? `(Refund: ৳${d.refundAmountBDT})` : ''}
                    </div>
                    <div>{d.resolutionSummary}</div>
                  </div>
                )}

                {/* Add Evidence Button / Form */}
                {!isResolved(d.status) && (
                  <div className="pt-1">
                    {evidenceCaseId === d.id ? (
                      <div className="bg-[#FFF5EB] p-3 rounded-xl border border-[#E58B51]/60 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={evRole}
                            onChange={(e) => setEvRole(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                          >
                            <option value="BUYER">Buyer</option>
                            <option value="SELLER">Seller</option>
                            <option value="RENTER">Renter</option>
                            <option value="OWNER">Owner</option>
                          </select>
                          <input
                            type="url"
                            placeholder="Photo evidence URL (optional)"
                            value={evUrl}
                            onChange={(e) => setEvUrl(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                          />
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Describe your evidence (photos, handover timestamp, message proof)..."
                          value={evDesc}
                          onChange={(e) => setEvDesc(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEvidenceCaseId(null)}
                            className="px-3 py-1 rounded-lg border border-[#E9C7B7] bg-white font-bold text-[#542747]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddEvidence(d.id)}
                            className="px-3 py-1 rounded-lg bg-[#A94F2C] text-white font-bold"
                          >
                            Attach Evidence
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEvidenceCaseId(d.id)}
                        className="px-3 py-1.5 rounded-lg border border-[#E9C7B7] bg-white hover:bg-[#FFF5EB] font-bold text-[#542747] flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#A94F2C]" />
                        <span>Submit Evidence</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TAB 2: FILE A DISPUTE */}
        {activeTab === 'file' && (
          <form onSubmit={handleCreateDispute} className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Transaction Type</label>
                <select
                  value={refType}
                  onChange={(e) => setRefType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                >
                  <option value="ORDER">Order</option>
                  <option value="SWAP">Swap</option>
                  <option value="RENTAL">Rental</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Reference ID</label>
                <input
                  type="text"
                  required
                  value={refId}
                  onChange={(e) => setRefId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Amount (৳)</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Issue Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Other Party Name</label>
                <input
                  type="text"
                  required
                  value={againstParty}
                  onChange={(e) => setAgainstParty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Item Title</label>
                <input
                  type="text"
                  required
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="e.g. Vintage Corduroy Jacket"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Short Summary</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Missing button not disclosed"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#542747] mb-1">Detailed Description</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what happened and what remedy you are requesting..."
                className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#A94F2C] hover:bg-[#8c3e20] text-white font-bold flex items-center gap-1.5"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Open Dispute Case</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: ADMIN RESOLUTION DESK */}
        {activeTab === 'admin' && (
          <div className="space-y-4">
            <div className="bg-[#542747] text-white p-4 rounded-2xl text-xs">
              <div className="font-bold">Administrator Review Desk</div>
              <div className="text-[#E9C7B7] text-[11px]">
                Review submitted evidence from both parties, record resolution notes, and issue eligible refunds or deposit remedies.
              </div>
            </div>

            {disputes.map((d) => (
              <div key={d.id} className="bg-white p-4 rounded-2xl border border-[#E9C7B7] space-y-3 text-xs">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#542747]">{d.caseNumber}</span>
                    <span className="ml-2 font-bold">{d.title}</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FFF5EB] border border-[#E9C7B7]">
                    {d.status.replace(/_/g, ' ')} • {d.evidence.length} evidence item(s)
                  </span>
                </div>

                {isResolved(d.status) ? (
                  <div className="text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200 text-[11px]">
                    Resolved ({d.remedyType?.replace(/_/g, ' ')}) — Refund: ৳{d.refundAmountBDT}. {d.resolutionSummary}
                  </div>
                ) : resolvingId === d.id ? (
                  <div className="bg-[#FFF5EB] p-3 rounded-xl border border-[#E58B51]/60 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-[#542747] mb-0.5">Remedy</label>
                        <select
                          value={remedyType}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRemedyType(val);
                            if (val === 'FULL_REFUND' || val === 'DEPOSIT_RELEASE') setRefundAmount(d.transactionAmountBDT);
                            else if (val === 'NO_REFUND' || val === 'DEPOSIT_FORFEIT' || val === 'REPLACEMENT') setRefundAmount(0);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                        >
                          {REMEDIES.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#542747] mb-0.5">
                          Refund Amount (max ৳{d.transactionAmountBDT})
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={d.transactionAmountBDT}
                          value={refundAmount}
                          onChange={(e) => setRefundAmount(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      placeholder="Public resolution summary shown to both parties"
                      value={resolutionSummary}
                      onChange={(e) => setResolutionSummary(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Internal admin notes (optional)"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setResolvingId(null)}
                        className="px-3 py-1 rounded-lg border border-[#E9C7B7] bg-white font-bold text-[#542747]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve(d)}
                        className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-bold"
                      >
                        Record Resolution
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setResolvingId(d.id);
                        setRefundAmount(Math.min(200, d.transactionAmountBDT));
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#542747] hover:bg-[#A94F2C] text-white font-bold flex items-center gap-1"
                    >
                      <Gavel className="w-3.5 h-3.5 text-[#E58B51]" />
                      <span>Review & Record Decision</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
