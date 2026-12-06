"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ThumbsUp,
  User,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  formatRelativeTimeId,
  getSupabaseBrowserClient,
  REPORT_AREAS,
  REPORT_CATEGORIES,
  ReportCategory,
  TransitReportRow,
} from "@/lib/supabase";

const FALLBACK_LOCAL_REPORTS: TransitReportRow[] = [
  {
    id: "local-1",
    area: "Stasiun Manggarai",
    category: "Lancar",
    message:
      "Akses jembatan penghubung LRT Jakarta Fase 1B ke peron KRL Manggarai terpantau lancar.",
    reporter_name: "Komuter",
    confirm_count: 3,
    created_at: new Date(Date.now() - 8 * 60_000).toISOString(),
  },
  {
    id: "local-2",
    area: "TOD Dukuh Atas",
    category: "Fasilitas",
    message:
      "Terowongan Kendal dan eskalator JPM arah LRT Dukuh Atas beroperasi normal.",
    reporter_name: "Komuter",
    confirm_count: 2,
    created_at: new Date(Date.now() - 22 * 60_000).toISOString(),
  },
];

function getCategoryStyle(category: ReportCategory): string {
  switch (category) {
    case "Kepadatan":
      return "bg-amber-50 text-amber-900 border-amber-200";
    case "Hujan / Genangan":
      return "bg-sky-50 text-sky-900 border-sky-200";
    case "Pengalihan":
      return "bg-rose-50 text-rose-900 border-rose-200";
    case "Lancar":
      return "bg-emerald-50 text-emerald-900 border-emerald-200";
    default:
      return "bg-[#F6F5F1] text-zinc-700 border-zinc-200";
  }
}

export default function LiveReportsBoard() {
  const [reports, setReports] = useState<TransitReportRow[]>([]);
  const [mode, setMode] = useState<"loading" | "supabase" | "local" | "error">(
    "loading"
  );
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<ReportCategory | "Semua">(
    "Semua"
  );

  // Form state
  const [area, setArea] = useState<string>(REPORT_AREAS[0]);
  const [category, setCategory] = useState<ReportCategory>("Kepadatan");
  const [reporterName, setReporterName] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Track reports already confirmed by this device
  const [confirmedIds, setConfirmedIds] = useState<string[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const loadLocalFallback = useCallback(() => {
    try {
      const saved = localStorage.getItem("jabotran_reports_v2");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setReports(parsed);
          return;
        }
      }
    } catch {
      // ignore
    }
    setReports(FALLBACK_LOCAL_REPORTS);
  }, []);

  const fetchReports = useCallback(async () => {
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (!res.ok) {
        setMode("local");
        loadLocalFallback();
        return;
      }
      const data = await res.json();
      if (data.mode === "supabase") {
        setMode("supabase");
        setReports(Array.isArray(data.reports) ? data.reports : []);
      } else if (data.mode === "error") {
        setMode("error");
        setFeedback({
          type: "error",
          text:
            data.error ||
            "Gagal membaca Supabase. Pastikan schema.sql sudah dijalankan.",
        });
        loadLocalFallback();
      } else {
        setMode("local");
        loadLocalFallback();
      }
    } catch {
      setMode("local");
      loadLocalFallback();
    }
  }, [loadLocalFallback]);

  useEffect(() => {
    try {
      const savedName = localStorage.getItem("jabotran_reporter_name");
      if (savedName) setReporterName(savedName);
      const savedConfirmed = localStorage.getItem("jabotran_confirmed_ids");
      if (savedConfirmed) {
        const parsed = JSON.parse(savedConfirmed);
        if (Array.isArray(parsed)) setConfirmedIds(parsed);
      }
    } catch {
      // ignore
    }

    fetchReports();
    const tick = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, [fetchReports]);

  // Subscribe to Supabase Realtime for instant cross-user updates
  useEffect(() => {
    if (mode !== "supabase") return;
    const client = getSupabaseBrowserClient();
    if (!client) return;

    const channel = client
      .channel("public:transit_reports")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "transit_reports" },
        (payload) => {
          const incoming = payload.new as TransitReportRow;
          if (!incoming?.id) return;
          setReports((prev) => {
            if (prev.some((r) => r.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 30);
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "transit_reports" },
        (payload) => {
          const updated = payload.new as TransitReportRow;
          if (!updated?.id) return;
          setReports((prev) =>
            prev.map((r) =>
              r.id === updated.id
                ? { ...r, confirm_count: updated.confirm_count }
                : r
            )
          );
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      setRealtimeConnected(false);
      client.removeChannel(channel);
    };
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMsg = message.trim();
    if (cleanMsg.length < 6) {
      setFeedback({
        type: "error",
        text: "Tulis informasi minimal 6 karakter agar jelas bagi pengguna lain.",
      });
      return;
    }

    const cleanName = reporterName.trim().slice(0, 30) || "Komuter";
    try {
      if (reporterName.trim()) {
        localStorage.setItem("jabotran_reporter_name", cleanName);
      }
    } catch {
      // ignore
    }

    setSubmitting(true);
    setFeedback(null);

    if (mode === "supabase") {
      try {
        const res = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            area,
            category,
            message: cleanMsg,
            reporterName: cleanName,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFeedback({
            type: "error",
            text: data.error || "Gagal mengirim laporan.",
          });
        } else {
          if (data.report) {
            setReports((prev) => {
              if (prev.some((r) => r.id === data.report.id)) return prev;
              return [data.report, ...prev].slice(0, 30);
            });
          }
          setMessage("");
          setFeedback({
            type: "success",
            text: "Laporan terkirim secara real-time ke semua pengguna!",
          });
          setTimeout(() => setFeedback(null), 3500);
        }
      } catch {
        setFeedback({
          type: "error",
          text: "Koneksi gagal saat mengirim laporan.",
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Local fallback mode when Supabase is not configured yet
    const newRow: TransitReportRow = {
      id: `local-${Date.now()}`,
      area,
      category,
      message: cleanMsg,
      reporter_name: cleanName,
      confirm_count: 1,
      created_at: new Date().toISOString(),
    };
    setReports((prev) => {
      const next = [newRow, ...prev].slice(0, 20);
      try {
        localStorage.setItem("jabotran_reports_v2", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setMessage("");
    setSubmitting(false);
    setFeedback({
      type: "success",
      text: "Laporan tersimpan lokal di perangkat Anda.",
    });
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleConfirm = async (id: string) => {
    if (confirmedIds.includes(id) || confirmingId === id) return;
    setConfirmingId(id);

    const markConfirmed = () => {
      setConfirmedIds((prev) => {
        const next = [...prev, id].slice(-50);
        try {
          localStorage.setItem("jabotran_confirmed_ids", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    };

    if (mode === "supabase") {
      try {
        const res = await fetch("/api/reports", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (res.ok) {
          const data = await res.json();
          setReports((prev) =>
            prev.map((r) =>
              r.id === id
                ? {
                    ...r,
                    confirm_count:
                      typeof data.confirm_count === "number"
                        ? data.confirm_count
                        : r.confirm_count + 1,
                  }
                : r
            )
          );
          markConfirmed();
        }
      } catch {
        // ignore
      } finally {
        setConfirmingId(null);
      }
      return;
    }

    // Local fallback
    setReports((prev) => {
      const next = prev.map((r) =>
        r.id === id ? { ...r, confirm_count: r.confirm_count + 1 } : r
      );
      try {
        localStorage.setItem("jabotran_reports_v2", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    markConfirmed();
    setConfirmingId(null);
  };

  const filteredReports = useMemo(() => {
    if (categoryFilter === "Semua") return reports;
    return reports.filter((r) => r.category === categoryFilter);
  }, [reports, categoryFilter]);

  return (
    <div className="space-y-2.5">
      {/* Header + Live Sync Status Badge */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
          <MessageSquarePlus className="w-3.5 h-3.5" />
          Laporan Kondisi Lapangan (24 Jam)
        </div>

        <div className="flex items-center gap-1.5">
          {mode === "supabase" ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Wifi className="w-3 h-3" />
              {realtimeConnected ? "Live Global" : "Terhubung"}
            </span>
          ) : mode === "loading" ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-400">
              <Loader2 className="w-3 h-3 animate-spin" />
              Memuat
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
              <WifiOff className="w-3 h-3" />
              Mode Lokal
            </span>
          )}
          <button
            type="button"
            onClick={fetchReports}
            title="Muat ulang laporan terbaru"
            className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 transition"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Submit Report Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2"
      >
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={area}
            onChange={(e) => setArea(e.target.value)}
            aria-label="Lokasi stasiun atau koridor"
            className="text-xs bg-[#F6F5F1] border border-zinc-200 rounded-lg px-2 py-1.5 text-zinc-800 font-semibold focus:outline-none focus:border-zinc-900"
          >
            {REPORT_AREAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ReportCategory)}
            aria-label="Kategori laporan"
            className="text-xs bg-[#F6F5F1] border border-zinc-200 rounded-lg px-2 py-1.5 text-zinc-800 font-semibold focus:outline-none focus:border-zinc-900"
          >
            {REPORT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="relative flex items-center">
          <User className="absolute left-2.5 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
          <input
            type="text"
            value={reporterName}
            maxLength={30}
            onChange={(e) => setReporterName(e.target.value)}
            placeholder="Nama / inisial Anda (opsional, default: Komuter)"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F6F5F1] border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-zinc-900"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={message}
            maxLength={240}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Info kondisi saat ini (misal: Peron 9 Manggarai padat, lift mati)..."
            className="flex-1 text-xs bg-[#F6F5F1] border border-zinc-200 rounded-lg px-2.5 py-2 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-zinc-900"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-bold shrink-0 transition"
            aria-label="Kirim laporan"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {feedback && (
          <div
            className={`rounded-lg px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 ${
              feedback.type === "error"
                ? "bg-rose-50 text-rose-900 border border-rose-200"
                : "bg-emerald-50 text-emerald-900 border border-emerald-200"
            }`}
          >
            {feedback.type === "error" ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Check className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </form>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1">
        {(["Semua", ...REPORT_CATEGORIES] as const).map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2 py-1 rounded-md text-[10.5px] font-bold border transition ${
                active
                  ? "bg-zinc-900 text-white border-zinc-900"
                  : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Reports Feed */}
      <div className="space-y-1.5">
        {filteredReports.length === 0 ? (
          <div className="rounded-xl bg-white border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500">
            Belum ada laporan untuk kategori ini dalam 24 jam terakhir. Jadilah
            yang pertama berbagi kondisi lapangan!
          </div>
        ) : (
          filteredReports.map((rep) => {
            const alreadyConfirmed = confirmedIds.includes(rep.id);
            return (
              <div
                key={rep.id}
                className="rounded-xl bg-white border border-zinc-200 p-2.5 text-xs space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-zinc-900 leading-snug">
                    {rep.area}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${getCategoryStyle(
                      rep.category
                    )}`}
                  >
                    {rep.category}
                  </span>
                </div>
                <p className="text-[11.5px] text-zinc-700 leading-relaxed">
                  {rep.message}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-100 text-[10.5px] text-zinc-500">
                  <span className="truncate">
                    {rep.reporter_name} •{" "}
                    {formatRelativeTimeId(rep.created_at, nowMs)}
                  </span>
                  <button
                    type="button"
                    disabled={alreadyConfirmed || confirmingId === rep.id}
                    onClick={() => handleConfirm(rep.id)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-bold transition tabular-nums shrink-0 ${
                      alreadyConfirmed
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-[#F6F5F1] border-zinc-200 text-zinc-700 hover:border-zinc-900 hover:text-zinc-950"
                    }`}
                    title="Konfirmasi kondisi ini masih terjadi"
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>Masih Terjadi ({rep.confirm_count})</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
