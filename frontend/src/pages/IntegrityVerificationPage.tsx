import React, { useState, useEffect } from 'react';
import {
  CheckCircle2, XCircle, AlertTriangle, ShieldCheck,
  RefreshCw, UploadCloud, File, Copy, Check, Info,
  Search, ShieldAlert, ArrowRight, Eye
} from 'lucide-react';
import { api } from '../services/api';
import { Artifact, VerificationRecord } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { HashDisplay } from '../components/common/HashDisplay';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const IntegrityVerificationPage: React.FC = () => {
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [selectedArtifactId, setSelectedArtifactId] = useState<string>('');
  const [selectedArtifact, setSelectedArtifact] = useState<Artifact | null>(null);

  const [loading, setLoading] = useState(true);
  const [verifyingStored, setVerifyingStored] = useState(false);
  const [storedResult, setStoredResult] = useState<VerificationRecord | null>(null);

  // Tamper candidate testing state
  const [candidateFile, setCandidateFile] = useState<File | null>(null);
  const [verifyingCandidate, setVerifyingCandidate] = useState(false);
  const [candidateResult, setCandidateResult] = useState<any | null>(null);

  // History state
  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [overviewStats, setOverviewStats] = useState<any | null>(null);

  const fetchInitial = async () => {
    try {
      setLoading(true);
      const [artList, overview] = await Promise.all([
        api.getArtifacts(),
        api.getIntegrityOverview(),
      ]);
      setArtifacts(artList);
      setOverviewStats(overview);
      if (artList.length > 0) {
        setSelectedArtifactId(artList[0].id);
        setSelectedArtifact(artList[0]);
        loadHistory(artList[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = async (artId: string) => {
    setHistoryLoading(true);
    try {
      const records = await api.getVerificationHistory(artId);
      setHistory(records);
    } catch (err) {
      console.error(err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchInitial();
  }, []);

  const handleSelectArtifact = (artId: string) => {
    setSelectedArtifactId(artId);
    const found = artifacts.find(a => a.id === artId) || null;
    setSelectedArtifact(found);
    setStoredResult(null);
    setCandidateResult(null);
    setCandidateFile(null);
    if (found) loadHistory(found.id);
  };

  // Run bitstream check on the actual physical file stored in BuildVault
  const handleVerifyStored = async () => {
    if (!selectedArtifact) return;
    setVerifyingStored(true);
    setStoredResult(null);
    try {
      const res = await api.verifyStoredArtifact(selectedArtifact.id);
      setStoredResult(res);
      loadHistory(selectedArtifact.id);
      api.getIntegrityOverview().then(setOverviewStats);
    } catch (err: any) {
      alert(`Verification error: ${err.message}`);
    } finally {
      setVerifyingStored(false);
    }
  };

  // Tamper demonstration: upload candidate file
  const handleCandidateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArtifact || !candidateFile) return;
    setVerifyingCandidate(true);
    setCandidateResult(null);
    try {
      const res = await api.verifyCandidateTamper(selectedArtifact.id, candidateFile);
      setCandidateResult(res);
      loadHistory(selectedArtifact.id);
      api.getIntegrityOverview().then(setOverviewStats);
    } catch (err: any) {
      alert(`Candidate test error: ${err.message}`);
    } finally {
      setVerifyingCandidate(false);
    }
  };

  // 1-Click Simulated Bit-Flip Attack
  const handleSimulateAttack = async () => {
    if (!selectedArtifact) return;
    setVerifyingCandidate(true);
    setCandidateResult(null);
    try {
      const res = await api.simulateTamperAttack(selectedArtifact.id);
      setCandidateResult(res);
      loadHistory(selectedArtifact.id);
      api.getIntegrityOverview().then(setOverviewStats);
    } catch (err: any) {
      alert(`Simulation error: ${err.message}`);
    } finally {
      setVerifyingCandidate(false);
    }
  };

  if (loading) return <LoadingSpinner message="Connecting to SHA-256 verification engine..." />;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">SHA-256 Integrity Engine</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Streaming bitstream verification, immutable fingerprint audits, and tampering detection simulator.
          </p>
        </div>
      </div>

      {/* Top Overview Cards */}
      {overviewStats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <span className="text-xs font-medium text-slate-400 block mb-1">TOTAL ARTIFACTS</span>
            <span className="text-2xl font-bold text-white">{overviewStats.total_artifacts}</span>
            <span className="text-[11px] text-slate-500 block mt-1">Cataloged in vault</span>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <span className="text-xs font-medium text-emerald-400 block mb-1">VERIFIED BITSTREAMS</span>
            <span className="text-2xl font-bold text-emerald-400">{overviewStats.verified_count}</span>
            <span className="text-[11px] text-slate-500 block mt-1">100% SHA-256 match</span>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <span className="text-xs font-medium text-rose-400 block mb-1">TAMPER ALERTS</span>
            <span className="text-2xl font-bold text-rose-400">{overviewStats.failed_count}</span>
            <span className="text-[11px] text-slate-500 block mt-1">Detected mismatches</span>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <span className="text-xs font-medium text-cyan-400 block mb-1">INTEGRITY PASS RATE</span>
            <span className="text-2xl font-bold text-cyan-400">{overviewStats.integrity_rate_percent}%</span>
            <span className="text-[11px] text-slate-500 block mt-1">Across all verifications</span>
          </div>
        </div>
      )}

      {/* Artifact Selection Bar */}
      <div className="bg-card border border-border rounded-xl p-5">
        <label className="block text-xs font-semibold text-slate-300 mb-2">
          Select Artifact to Verify or Test Tampering
        </label>
        <select
          value={selectedArtifactId}
          onChange={(e) => handleSelectArtifact(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-medium"
        >
          {artifacts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} v{a.version} ({a.file_name}) — Recorded SHA-256: {a.sha256.substring(0, 16)}...
            </option>
          ))}
        </select>
      </div>

      {selectedArtifact && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Mode 1: Real Stored Binary Verification */}
          <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 rounded-lg bg-cyan-950/60 border border-cyan-800/40 text-cyan-400">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Physical Vault Verification</h2>
                  <p className="text-xs text-slate-400">
                    Streams the actual stored binary from local disk and recalculates its SHA-256 hash.
                  </p>
                </div>
              </div>

              <div className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 space-y-2 mt-4 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-mono">Original Registered Fingerprint</span>
                  <span className="font-mono text-cyan-400 break-all select-all font-semibold">
                    {selectedArtifact.sha256}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-800 text-slate-400 text-[11px]">
                  <span>Status: <StatusBadge status={selectedArtifact.verification_status} type="verification" /></span>
                  <span>Stage: <StatusBadge status={selectedArtifact.release_stage} type="stage" /></span>
                </div>
              </div>

              {storedResult && (
                <div
                  className={`mt-4 p-4 rounded-xl border text-xs space-y-2 ${
                    storedResult.status === 'verified'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    {storedResult.status === 'verified' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                    <span>
                      {storedResult.status === 'verified'
                        ? 'INTEGRITY VERIFIED — ZERO MODIFICATIONS DETECTED'
                        : 'INTEGRITY FAILURE — TAMPERING OR CORRUPTION DETECTED!'}
                    </span>
                  </div>
                  <div className="space-y-1 font-mono text-[11px] pt-1">
                    <div>
                      <span className="opacity-75">Calculated SHA-256: </span>
                      <span className="font-bold">{storedResult.calculated_sha256}</span>
                    </div>
                    <p className="opacity-90">{storedResult.notes}</p>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={handleVerifyStored}
              disabled={verifyingStored}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center gap-2 shadow-md shadow-cyan-600/30 transition-all disabled:opacity-50"
            >
              {verifyingStored ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{verifyingStored ? 'Streaming & Computing SHA-256...' : 'Run Vault Verification'}</span>
            </button>
          </div>

          {/* Mode 2: Tampering Demonstration & Candidate Verification */}
          <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 rounded-lg bg-rose-950/60 border border-rose-800/40 text-rose-400">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Tampering Simulator & Candidate Tester</h2>
                  <p className="text-xs text-slate-400">
                    Upload any modified file or trigger a 1-click supply chain mutation to verify mismatch detection.
                  </p>
                </div>
              </div>

              {/* 1-Click Attack Simulator Button */}
              <div className="p-3 bg-rose-950/20 border border-rose-800/40 rounded-lg mt-3 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-rose-300 block">1-Click Live Attack Demo</span>
                  <span className="text-[11px] text-slate-400">Mutates 1 bit in binary stream to test tamper alert</span>
                </div>
                <button
                  type="button"
                  onClick={handleSimulateAttack}
                  disabled={verifyingCandidate}
                  className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{verifyingCandidate ? 'Testing...' : 'Simulate Bit-Flip'}</span>
                </button>
              </div>

              <form onSubmit={handleCandidateTest} className="space-y-3 mt-4">
                <div className="border border-dashed border-slate-700 hover:border-slate-500 rounded-lg p-4 bg-slate-900/60 text-center relative cursor-pointer">
                  <input
                    type="file"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setCandidateFile(e.target.files[0]);
                        setCandidateResult(null);
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <UploadCloud className="w-6 h-6 text-slate-400" />
                    {candidateFile ? (
                      <span className="text-xs font-medium text-cyan-400">
                        Candidate: {candidateFile.name} ({(candidateFile.size / 1024).toFixed(1)} KB)
                      </span>
                    ) : (
                      <>
                        <span className="text-xs text-slate-300">
                          Select or drag candidate/test file here
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Upload any modified file to test tamper rejection
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!candidateFile || verifyingCandidate}
                  className="w-full py-2.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-800/40 flex items-center justify-center gap-2 transition-all disabled:opacity-40"
                >
                  {verifyingCandidate ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-rose-400" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                  )}
                  <span>{verifyingCandidate ? 'Evaluating Candidate...' : 'Verify Candidate Against Original'}</span>
                </button>
              </form>

              {candidateResult && (
                <div
                  className={`mt-4 p-4 rounded-xl border text-xs space-y-2.5 ${
                    candidateResult.match
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    {candidateResult.match ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                    <span>
                      {candidateResult.match
                        ? 'CANDIDATE MATCHES REGISTERED FINGERPRINT'
                        : 'TAMPERING DETECTED: FINGERPRINTS DO NOT MATCH!'}
                    </span>
                  </div>

                  <div className="space-y-1.5 font-mono text-[11px] pt-1">
                    <div className="bg-slate-950 p-2 rounded border border-slate-800 space-y-1">
                      <div>
                        <span className="text-slate-400">Registered: </span>
                        <span className="text-cyan-400 font-bold">{candidateResult.original_sha256}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Candidate:  </span>
                        <span className="text-rose-400 font-bold">{candidateResult.calculated_sha256}</span>
                      </div>
                    </div>
                    <p className="opacity-90">{candidateResult.notes}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Verification History for Selected Artifact */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Verification History Audit Trail</h2>
            <p className="text-xs text-slate-400">Every check is recorded with timestamp, validator identity, and calculated hash.</p>
          </div>
        </div>

        {historyLoading ? (
          <LoadingSpinner message="Loading verification records..." />
        ) : history.length === 0 ? (
          <p className="text-xs text-slate-500 p-8 text-center">No verification records logged for this artifact.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 border-b border-border">
                <tr>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Calculated SHA-256</th>
                  <th className="py-3 px-4 font-semibold">Validator</th>
                  <th className="py-3 px-4 font-semibold">Candidate File</th>
                  <th className="py-3 px-4 font-semibold">Notes</th>
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <StatusBadge status={rec.status} type="verification" />
                    </td>
                    <td className="py-3 px-4">
                      <HashDisplay hash={rec.calculated_sha256} />
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">{rec.verified_by}</td>
                    <td className="py-3 px-4 font-mono text-slate-400">{rec.candidate_filename || 'Stored Vault File'}</td>
                    <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={rec.notes}>{rec.notes}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{new Date(rec.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
