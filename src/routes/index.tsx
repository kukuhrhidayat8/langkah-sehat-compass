import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Droplets,
  Heart,
  Leaf,
  Lightbulb,
  Scale,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  calculateBmi,
  calculateGoalProgress,
  getBmiCategory,
  getHealthyWeightRange,
  getWeightGoal,
  parseSavedTrackerState,
  type BodyCategory,
  type Sex,
  type StoredProfile,
  type WeightEntry,
} from "@/lib/body-metrics";

const STORAGE_KEY = "soma-weight-tracker-v1";

const categoryDetails: Record<BodyCategory, { label: string; note: string }> = {
  underweight: {
    label: "Kurus",
    note: "Beratmu berada di bawah rentang sehat. Naikkan secara bertahap dengan kebiasaan yang mendukung tubuh.",
  },
  normal: {
    label: "Normal",
    note: "Beratmu berada dalam rentang sehat. Fokus pada kebiasaan seimbang dan menjaga kondisi ini.",
  },
  overweight: {
    label: "Gemuk",
    note: "Perubahan kecil yang konsisten dapat membantu berat bergerak kembali ke rentang sehat.",
  },
  obese: {
    label: "Obesitas",
    note: "Pendampingan tenaga kesehatan dapat membantu menyusun langkah yang aman dan sesuai kondisimu.",
  },
};

interface Tip {
  icon: LucideIcon;
  title: string;
  detail: string;
}

const tips: Record<"general" | BodyCategory, Tip[]> = {
  general: [
    { icon: Leaf, title: "Pilih makanan beragam", detail: "Usahakan ada sayur, buah, sumber protein, dan makanan pokok." },
    { icon: Droplets, title: "Cukupi minum", detail: "Jadikan air putih pilihan utama sepanjang hari." },
    { icon: Activity, title: "Bergerak dengan rutin", detail: "Pilih aktivitas yang terasa nyaman dan bisa kamu lakukan konsisten." },
    { icon: Heart, title: "Jaga waktu istirahat", detail: "Tidur yang cukup membantu tubuh pulih dan menjaga rutinitas." },
    { icon: Scale, title: "Pantau tanpa menghakimi", detail: "Timbang pada waktu yang serupa dan lihat perubahan dari waktu ke waktu." },
  ],
  underweight: [
    { icon: Leaf, title: "Tambah asupan perlahan", detail: "Coba jadwal makan teratur dengan selingan bergizi bila diperlukan." },
    { icon: Heart, title: "Sertakan protein", detail: "Pilih telur, ikan, tempe, tahu, kacang-kacangan, atau sumber lain yang cocok." },
    { icon: Leaf, title: "Pilih makanan padat gizi", detail: "Lengkapi menu dengan makanan beragam, bukan hanya makanan tinggi gula." },
    { icon: Activity, title: "Bangun kekuatan bertahap", detail: "Gerak penguatan ringan dapat membantu menjaga dan membangun otot." },
    { icon: Stethoscope, title: "Cari tahu penyebabnya", detail: "Bila berat turun tanpa disengaja, bicarakan dengan dokter atau ahli gizi." },
  ],
  normal: [
    { icon: Leaf, title: "Pertahankan menu seimbang", detail: "Nikmati makanan beragam dan sertakan sayur serta buah." },
    { icon: Activity, title: "Terus aktif", detail: "Pilih kegiatan yang kamu suka agar lebih mudah menjadi rutinitas." },
    { icon: Droplets, title: "Utamakan air putih", detail: "Minum sesuai kebutuhan dan kurangi minuman manis bila sering dikonsumsi." },
    { icon: Heart, title: "Beri waktu untuk pulih", detail: "Jaga tidur dan kelola stres dengan cara yang terasa cocok." },
    { icon: Scale, title: "Fokus pada kebiasaan", detail: "Berat dapat berubah alami; pantau tren tanpa mengejar angka harian." },
  ],
  overweight: [
    { icon: Leaf, title: "Isi piring lebih beragam", detail: "Tambahkan sayur dan pilih sumber protein yang mengenyangkan." },
    { icon: Droplets, title: "Kurangi minuman manis", detail: "Ganti sebagian minuman berpemanis dengan air putih." },
    { icon: Activity, title: "Tambah gerak sedikit demi sedikit", detail: "Berjalan atau aktivitas ringan juga bisa menjadi awal yang baik." },
    { icon: Heart, title: "Jaga kebiasaan tidur", detail: "Waktu tidur yang teratur mendukung rutinitas harian yang lebih seimbang." },
    { icon: Scale, title: "Pilih laju bertahap", detail: "Hindari diet ekstrem; perubahan perlahan lebih aman untuk dipertahankan." },
  ],
  obese: [
    { icon: Stethoscope, title: "Pertimbangkan pendampingan", detail: "Dokter atau ahli gizi dapat membantu membuat rencana sesuai kebutuhanmu." },
    { icon: Leaf, title: "Mulai dari porsi dan pilihan", detail: "Tambah sayur dan protein, lalu kurangi makanan ultra-proses secara bertahap." },
    { icon: Droplets, title: "Pilih air putih lebih sering", detail: "Mengurangi minuman manis bisa menjadi satu langkah sederhana." },
    { icon: Activity, title: "Cari aktivitas yang nyaman", detail: "Mulai dari gerakan ringan yang aman dan tingkatkan perlahan." },
    { icon: Heart, title: "Hargai kemajuan kecil", detail: "Kebiasaan sehat dan dukungan berkelanjutan lebih penting dari perubahan cepat." },
  ],
};

function localDateString(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function formatWeight(weightKg: number): string {
  return weightKg.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Soma — hitung IMT dan pantau langkah sehatmu" },
      { name: "description", content: "Kalkulator IMT dewasa, rentang berat sehat, catatan mingguan, dan tips sehat yang menyesuaikan kebutuhanmu." },
      { property: "og:title", content: "Soma — langkah kecil menuju sehat" },
      { property: "og:description", content: "Hitung IMT, temukan rentang berat sehat, dan pantau perubahan berat mingguan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SomaHome,
});

function SomaHome() {
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<Sex | "">("");
  const [profile, setProfile] = useState<StoredProfile | null>(null);
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [weightEntryValue, setWeightEntryValue] = useState("");
  const [recordedOn, setRecordedOn] = useState("");
  const [formError, setFormError] = useState("");
  const [entryError, setEntryError] = useState("");
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      setStorageError(true);
    }
    const saved = parseSavedTrackerState(raw);
    if (saved) {
      setProfile(saved.profile);
      setEntries(saved.entries);
      if (saved.profile) {
        setHeight(String(saved.profile.heightCm));
        setWeight(String(saved.profile.weightKg));
        setAge(String(saved.profile.ageYears));
        setSex(saved.profile.sex);
      }
    }
    setRecordedOn(localDateString());
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, entries }));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [entries, isHydrated, profile]);

  function handleCalculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const heightCm = Number(height);
    const weightKg = Number(weight);
    const ageYears = Number(age);

    if (!heightCm || heightCm < 80 || heightCm > 250) {
      setFormError("Masukkan tinggi badan antara 80–250 cm.");
      return;
    }
    if (!weightKg || weightKg < 20 || weightKg > 400) {
      setFormError("Masukkan berat badan antara 20–400 kg.");
      return;
    }
    if (!Number.isInteger(ageYears) || ageYears < 1 || ageYears > 120) {
      setFormError("Masukkan usia dalam tahun, antara 1–120.");
      return;
    }
    if (!sex) {
      setFormError("Pilih jenis kelamin untuk melengkapi data.");
      return;
    }

    setProfile({ heightCm, weightKg, ageYears, sex });
    setFormError("");
  }

  function handleSaveWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const weightKg = Number(weightEntryValue);
    if (!weightKg || weightKg < 20 || weightKg > 400 || !recordedOn) {
      setEntryError("Masukkan berat 20–400 kg dan tanggal penimbangan.");
      return;
    }

    setEntries((current) => [
      { id: crypto.randomUUID(), weightKg, recordedOn },
      ...current,
    ].sort((a, b) => b.recordedOn.localeCompare(a.recordedOn)));
    setWeightEntryValue("");
    setEntryError("");
  }

  const bmi = profile ? calculateBmi(profile.weightKg, profile.heightCm) : null;
  const isAdult = profile ? profile.ageYears >= 18 : false;
  const category = bmi !== null && isAdult ? getBmiCategory(bmi) : null;
  const healthyRange = profile && isAdult ? getHealthyWeightRange(profile.heightCm) : null;
  const goal = category && profile ? getWeightGoal(profile.heightCm, category) : null;
  const currentWeight = entries[0]?.weightKg ?? profile?.weightKg ?? null;
  const progress =
    profile && category && goal && currentWeight !== null
      ? calculateGoalProgress(profile.weightKg, currentWeight, goal.targetKg, goal.direction)
      : null;
  const tipKey = isAdult && category ? category : "general";

  return (
    <div className="soma-page min-h-screen text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <a href="#atas" className="rounded-md text-xl font-semibold tracking-tight text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          Soma<span className="text-primary">.</span>
        </a>
        <nav aria-label="Navigasi utama" className="flex items-center gap-5 text-sm font-medium text-muted-foreground">
          <a className="transition-colors hover:text-foreground" href="#catatan">Catatan</a>
          <a className="transition-colors hover:text-foreground" href="#tips">Tips sehat</a>
        </nav>
      </header>

      <main id="atas" className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <section className="grid items-center gap-8 pb-9 pt-7 sm:pb-12 sm:pt-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <div className="max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs font-medium text-primary shadow-sm">
              <Sparkles aria-hidden="true" className="size-3.5" />
              Langkah sehat, satu per satu
            </div>
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Kenali tubuhmu. <span className="text-primary">Mulai dari sini.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Hitung IMT, temukan rentang berat yang sehat, dan pantau kemajuanmu dengan cara yang lebih tenang.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><ShieldCheck aria-hidden="true" className="size-4 text-primary" /> Tanpa akun</span>
              <span className="inline-flex items-center gap-2"><Heart aria-hidden="true" className="size-4 text-primary" /> Fokus pada kebiasaan</span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[1.75rem] border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8">
            <div className="absolute -right-10 -top-14 size-44 rounded-full bg-secondary/70 blur-3xl" aria-hidden="true" />
            <div className="relative">
              <div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                <Scale aria-hidden="true" className="size-6" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Panduan yang lebih ramah</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Bukan soal cepat. Soal konsisten.</h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                Perubahan sekitar 0,25–0,5 kg per minggu adalah laju bertahap yang disarankan. Setiap tubuh punya ceritanya sendiri.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="calculator-heading" className="scroll-mt-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-primary">MULAI DARI DATA DIRI</p>
              <h2 id="calculator-heading" className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Hitung IMT-mu</h2>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">Standar dewasa Kemenkes</span>
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
            <form onSubmit={handleCalculate} className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7">
              <div className="mb-6">
                <h3 className="text-lg font-semibold">Data tubuhmu</h3>
                <p className="mt-1 text-sm text-muted-foreground">Isi data terbaru untuk melihat hasil perhitungan.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium" htmlFor="height">
                  Tinggi badan <span className="text-muted-foreground">(cm)</span>
                  <Input id="height" className="mt-2 h-11 rounded-xl bg-background" type="number" min="80" max="250" step="0.1" inputMode="decimal" placeholder="Contoh: 165" value={height} onChange={(event) => setHeight(event.target.value)} required />
                </label>
                <label className="block text-sm font-medium" htmlFor="weight">
                  Berat badan <span className="text-muted-foreground">(kg)</span>
                  <Input id="weight" className="mt-2 h-11 rounded-xl bg-background" type="number" min="20" max="400" step="0.1" inputMode="decimal" placeholder="Contoh: 60" value={weight} onChange={(event) => setWeight(event.target.value)} required />
                </label>
                <label className="block text-sm font-medium" htmlFor="age">
                  Usia <span className="text-muted-foreground">(tahun)</span>
                  <Input id="age" className="mt-2 h-11 rounded-xl bg-background" type="number" min="1" max="120" step="1" inputMode="numeric" placeholder="Contoh: 28" value={age} onChange={(event) => setAge(event.target.value)} required />
                </label>
                <fieldset className="min-w-0">
                  <legend className="text-sm font-medium">Jenis kelamin</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {([
                      ["female", "Perempuan"],
                      ["male", "Laki-laki"],
                    ] as const).map(([value, label]) => (
                      <label key={value} className="cursor-pointer">
                        <input className="peer sr-only" type="radio" name="sex" value={value} checked={sex === value} onChange={() => setSex(value)} />
                        <span className="flex h-11 items-center justify-center rounded-xl border border-input bg-background px-2 text-sm font-medium text-muted-foreground transition-colors peer-checked:border-primary peer-checked:bg-secondary peer-checked:text-secondary-foreground peer-focus-visible:outline-hidden peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              {formError && <p role="alert" className="mt-4 text-sm font-medium text-destructive">{formError}</p>}
              <Button className="mt-6 h-12 w-full rounded-xl text-base" type="submit">
                <Scale aria-hidden="true" className="size-4" /> Hitung IMT saya
              </Button>
              <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">IMT dewasa tidak digunakan untuk anak dan remaja di bawah 18 tahun.</p>
            </form>

            <div className="grid gap-5 sm:grid-cols-2">
              <section aria-live="polite" className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:col-span-2 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">HASIL IMT</p>
                    {bmi !== null ? (
                      <div className="mt-2 flex flex-wrap items-baseline gap-3">
                        <span className="text-5xl font-semibold tracking-tight sm:text-6xl">{bmi.toFixed(1)}</span>
                        <span className="text-sm text-muted-foreground">kg/m²</span>
                        {category && <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground">{categoryDetails[category].label}</span>}
                      </div>
                    ) : (
                      <h3 className="mt-2 text-xl font-semibold">Hasilmu dimulai di sini</h3>
                    )}
                  </div>
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <Activity aria-hidden="true" className="size-5" />
                  </div>
                </div>

                {category ? (
                  <p className="mt-4 text-sm leading-6 text-muted-foreground">{categoryDetails[category].note}</p>
                ) : profile && bmi !== null ? (
                  <div className="mt-4 rounded-2xl border border-border bg-muted/70 p-4 text-sm leading-6 text-muted-foreground">
                    <p className="font-medium text-foreground">Untuk usia di bawah 18 tahun</p>
                    <p className="mt-1">Kategori IMT perlu dibandingkan dengan grafik pertumbuhan sesuai usia dan jenis kelamin. Konsultasikan hasilnya ke dokter atau ahli gizi.</p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">Masukkan tinggi dan berat badanmu untuk melihat hasil dan panduan yang sesuai.</p>
                )}

                <div className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
                  <div className="rounded-2xl bg-muted/70 p-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground"><Scale aria-hidden="true" className="size-4 text-primary" /> Rentang berat sehat</div>
                    {healthyRange && category ? (
                      <p className="mt-2 text-xl font-semibold">{formatWeight(healthyRange.minKg)}–{formatWeight(healthyRange.maxKg)} <span className="text-sm font-medium text-muted-foreground">kg</span></p>
                    ) : profile && !isAdult ? (
                      <p className="mt-2 text-sm font-medium text-muted-foreground">Perlu kurva pertumbuhan</p>
                    ) : (
                      <p className="mt-2 text-sm font-medium text-muted-foreground">Akan tampil setelah dihitung</p>
                    )}
                  </div>
                  <div className="rounded-2xl bg-muted/70 p-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {category === "underweight" ? <ArrowUpRight aria-hidden="true" className="size-4 text-primary" /> : <ArrowDownRight aria-hidden="true" className="size-4 text-primary" />}
                      Arah target
                    </div>
                    <p className="mt-2 text-base font-semibold">
                      {!profile ? "Sesuaikan dengan hasil" : !isAdult ? "Utamakan saran ahli" : category === "underweight" ? "Naik bertahap" : category === "normal" ? "Pertahankan" : "Turun bertahap"}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-xs leading-5 text-muted-foreground">
                  Rentang ini memakai IMT dewasa 18,5–22,9. <a className="font-medium text-primary underline-offset-4 hover:underline" href="https://ayosehat.kemkes.go.id/download/hneq/8c0ce9075a5a46d21fb4c03070193974.pdf" target="_blank" rel="noreferrer">Sumber: Kemenkes RI</a>
                </p>
              </section>

              <section aria-labelledby="progress-heading" className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:col-span-2 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-primary">PERJALANANMU</p>
                    <h3 id="progress-heading" className="mt-1 text-xl font-semibold">Progres menuju target</h3>
                  </div>
                  {progress && <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground">{Math.round(progress.percent)}%</span>}
                </div>
                {progress && goal && category ? (
                  <>
                    <div className="mt-5" role="progressbar" aria-label="Progres menuju target berat sehat" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.percent)}>
                      <div className="h-3 overflow-hidden rounded-full bg-secondary">
                        <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${progress.percent}%` }} />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-4 text-sm">
                      <span className="text-muted-foreground">Saat ini <strong className="font-semibold text-foreground">{formatWeight(currentWeight ?? profile?.weightKg ?? 0)} kg</strong></span>
                      <span className="text-right text-muted-foreground">Target awal <strong className="font-semibold text-foreground">{formatWeight(goal.targetKg)} kg</strong></span>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">
                      {category === "normal" ? "Kamu sudah berada dalam rentang sehat. Fokus mempertahankan kebiasaan baik." : progress.remainingKg <= 0 ? "Kamu sudah mencapai target awal rentang sehat. Jaga langkah baikmu." : `Sekitar ${formatWeight(progress.remainingKg)} kg lagi menuju batas rentang sehat.`}
                    </p>
                    {category !== "normal" && <p className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-primary"><CheckCircle2 aria-hidden="true" className="size-4" /> Laju bertahap: 0,25–0,5 kg per minggu</p>}
                  </>
                ) : profile && !isAdult ? (
                  <p className="mt-4 text-sm leading-6 text-muted-foreground">Progres menuju target dewasa tidak ditampilkan untuk usia di bawah 18 tahun. Mintalah bantuan dokter atau ahli gizi.</p>
                ) : (
                  <p className="mt-4 text-sm leading-6 text-muted-foreground">Isi data tubuhmu untuk melihat target awal dan progresmu dari waktu ke waktu.</p>
                )}
              </section>
            </div>
          </div>
        </section>

        <section id="catatan" aria-labelledby="log-heading" className="scroll-mt-6 pt-12 sm:pt-16">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-primary">RUTINITAS MINGGUAN</p>
              <h2 id="log-heading" className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Catat perjalananmu</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground"><ShieldCheck aria-hidden="true" className="size-3.5" /> Tersimpan di perangkat ini</span>
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            <form onSubmit={handleSaveWeight} className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><CalendarDays aria-hidden="true" className="size-5" /></div>
                <div>
                  <h3 className="text-lg font-semibold">Berat minggu ini</h3>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">Catat dengan santai, idealnya pada hari dan waktu yang serupa.</p>
                </div>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium" htmlFor="weekly-weight">
                  Berat badan <span className="text-muted-foreground">(kg)</span>
                  <Input id="weekly-weight" className="mt-2 h-11 rounded-xl bg-background" type="number" min="20" max="400" step="0.1" inputMode="decimal" placeholder="Contoh: 62,5" value={weightEntryValue} onChange={(event) => setWeightEntryValue(event.target.value)} required />
                </label>
                <label className="block text-sm font-medium" htmlFor="recorded-on">
                  Tanggal
                  <Input id="recorded-on" className="mt-2 h-11 rounded-xl bg-background" type="date" value={recordedOn} onChange={(event) => setRecordedOn(event.target.value)} required />
                </label>
              </div>
              {entryError && <p role="alert" className="mt-3 text-sm font-medium text-destructive">{entryError}</p>}
              <Button className="mt-5 h-11 w-full rounded-xl" type="submit" disabled={!profile || !isHydrated}>
                <CalendarDays aria-hidden="true" className="size-4" /> Simpan catatan mingguan
              </Button>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                {!profile ? "Hitung IMT terlebih dahulu untuk memulai catatan." : "Catatan hanya tersimpan di perangkat ini. Jangan gunakan perangkat bersama."}
                {storageError && " Penyimpanan peramban tidak tersedia; catatan baru mungkin tidak tersimpan setelah halaman ditutup."}
              </p>
            </form>

            <section aria-label="Riwayat berat" className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">RIWAYAT</p>
                  <h3 className="mt-1 text-lg font-semibold">Perubahan dari minggu ke minggu</h3>
                </div>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><Activity aria-hidden="true" className="size-5" /></div>
              </div>
              {entries.length ? (
                <ul className="mt-5 divide-y divide-border">
                  {entries.slice(0, 8).map((entry, index) => {
                    const previous = entries[index + 1];
                    const difference = previous ? entry.weightKg - previous.weightKg : null;
                    return (
                      <li key={entry.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{formatDate(entry.recordedOn)}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{difference === null ? "Catatan pertama" : difference === 0 ? "Sama dari catatan sebelumnya" : `${difference > 0 ? "+" : "−"}${formatWeight(Math.abs(difference))} kg dari catatan sebelumnya`}</p>
                        </div>
                        <span className="shrink-0 text-lg font-semibold">{formatWeight(entry.weightKg)} <span className="text-xs font-medium text-muted-foreground">kg</span></span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-5 flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/40 px-4 text-center">
                  <CircleHelp aria-hidden="true" className="size-6 text-primary" />
                  <p className="mt-2 text-sm font-medium">Catatan pertamamu dimulai di sini</p>
                  <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">Timbang secara berkala dan lihat trennya, bukan hanya angka satu hari.</p>
                </div>
              )}
            </section>
          </div>
        </section>

        <section id="tips" aria-labelledby="tips-heading" className="scroll-mt-6 pt-12 sm:pt-16">
          <div className="mb-5 max-w-2xl">
            <p className="text-sm font-semibold text-primary">KEBIASAAN KECIL, DAMPAK BAIK</p>
            <h2 id="tips-heading" className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Tips sehat untukmu</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{category && isAdult ? `Disesuaikan untuk kategori ${categoryDetails[category].label.toLowerCase()}.` : "Langkah umum yang bisa mendukung kesehatan sehari-hari."}</p>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {tips[tipKey].map((tip, index) => {
              const TipIcon = tip.icon;
              return (
                <li key={tip.title} className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary"><TipIcon aria-hidden="true" className="size-5" /></div>
                  <p className="mt-4 text-xs font-semibold tracking-wide text-primary">0{index + 1}</p>
                  <h3 className="mt-1 text-sm font-semibold leading-5">{tip.title}</h3>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">{tip.detail}</p>
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="mt-12 flex items-start gap-3 rounded-2xl border border-border bg-secondary/60 p-4 sm:mt-16 sm:p-5">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-card text-primary"><Stethoscope aria-hidden="true" className="size-4" /></div>
          <div>
            <h2 className="text-sm font-semibold">Ingat, setiap tubuh berbeda</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
              IMT adalah alat skrining, bukan diagnosis medis. Laju perubahan yang disarankan sekitar 0,25–0,5 kg per minggu. Konsultasikan dengan dokter atau ahli gizi, terutama bila berusia di bawah 18 tahun, sedang hamil, memiliki kondisi kesehatan tertentu, atau mengalami perubahan berat tanpa disengaja.
            </p>
          </div>
        </aside>

        <footer className="flex flex-col gap-2 border-t border-border py-7 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© Soma · Bergerak menuju sehat, dengan caramu.</p>
          <p className="inline-flex items-center gap-1.5"><Lightbulb aria-hidden="true" className="size-3.5" /> Pelan-pelan juga tetap maju.</p>
        </footer>
      </main>
    </div>
  );
}