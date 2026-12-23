"use client";

import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  CarFront,
  ChevronDown,
  CircleHelp,
  Clock3,
  Headphones,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { EasyRentAvatarWidget } from "@/components/avatar/EasyRentAvatarWidget";
import { EasyRentBitHumanWidget } from "@/components/avatar/EasyRentBitHumanWidget";
import { EasyRentBeyondPresenceWidget } from "@/components/avatar/EasyRentBeyondPresenceWidget";
import { EasyRentSimliWidget } from "@/components/avatar/EasyRentSimliWidget";
import { EasyRentProtofaceWidget } from "@/components/avatar/EasyRentProtofaceWidget";
import type { AvatarProviderId } from "@/lib/providers/types";

const providerNames: Record<AvatarProviderId, string> = {
  anam: "Anam AI",
  bithuman: "bitHuman · Kadek",
  simli: "Simli · Realistic Male",
  protoface: "Protoface · Cartoon Female",
  beyondpresence: "Beyond Presence",
};

const fleet = [
  { category: "Kota & pantai", name: "Brio / Agya", detail: "City car · 4 penumpang", price: "Mulai Rp 250.000", image: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1000&q=85", alt: "Mobil city car melaju di jalan pesisir" },
  { category: "Nyaman sekeluarga", name: "Avanza / Xpander", detail: "MPV · 6 penumpang", price: "Mulai Rp 350.000", image: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1000&q=85", alt: "SUV keluarga untuk perjalanan di Bali" },
  { category: "Ruang lebih lega", name: "Innova Zenix", detail: "Premium MPV · 6 penumpang", price: "Mulai Rp 850.000", image: "https://images.unsplash.com/photo-1609521263047-f8f205293f24?auto=format&fit=crop&w=1000&q=85", alt: "Mobil MPV nyaman untuk keluarga" },
  { category: "Perjalanan bersama", name: "Hiace Commuter", detail: "Van · hingga 14 penumpang", price: "Mulai Rp 1.650.000", image: "https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1000&q=85", alt: "Van untuk perjalanan berkelompok" },
];

export default function Home() {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [micRequest, setMicRequest] = useState<Promise<MediaStream> | null>(null);
  const [avatarProvider, setAvatarProvider] = useState<AvatarProviderId | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<AvatarProviderId | null>(null);
  const [activeProviderReady, setActiveProviderReady] = useState(false);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/avatar/providers", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Status provider belum dapat dimuat.");
        const status = await response.json() as { activeProvider: AvatarProviderId | null; providers: Array<{ id: AvatarProviderId; ready: boolean; enabled: boolean }> };
        if (!cancelled) {
          setActiveProvider(status.activeProvider);
          const active = status.providers.find((provider) => provider.id === status.activeProvider);
          setActiveProviderReady(Boolean(active?.enabled && active.ready));
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setLaunchError(reason instanceof Error ? reason.message : "Status provider belum dapat dimuat.");
      })
      .finally(() => { if (!cancelled) setProvidersLoaded(true); });
    return () => { cancelled = true; };
  }, []);
  const openAssistant = () => {
    setLaunchError(null);
    if (!providersLoaded) {
      setLaunchError("Status avatar sedang dimuat. Coba klik lagi sebentar.");
      return;
    }
    if (!activeProvider) {
      setLaunchError("Provider aktif belum dipilih di .env.local.");
      return;
    }
    if (activeProvider === "beyondpresence" && !activeProviderReady) {
      setLaunchError("Beyond Presence perlu API_KEY_BEYOND_PRESENCE dan BEYOND_PRESENCE_AGENT_ID di .env.local. Salin agent ID dari daftar /api/avatar/beyondpresence/agents setelah key disimpan.");
      return;
    }
    if (activeProvider === "protoface" && !activeProviderReady) {
      setLaunchError("Percakapan Protoface perlu PROTOFACE_EMBED_ID dari Protoface Dashboard. API key/avatar ID saja belum cukup untuk SDK browser.");
      return;
    }
    if (!activeProviderReady) {
      setLaunchError("Konfigurasi provider aktif belum lengkap. Periksa .env.local sebelum memulai sesi.");
      return;
    }
    setAvatarProvider(activeProvider);
    if (activeProvider === "anam" || activeProvider === "beyondpresence") {
      const request = navigator.mediaDevices?.getUserMedia
        ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        : Promise.reject(new Error("Browser ini belum menyediakan akses mikrofon. Gunakan browser versi terbaru."));
      setMicRequest(request);
    } else {
      setMicRequest(null);
    }
    setAvatarOpen(true);
  };
  const closeAssistant = useCallback(() => {
    if (micRequest) {
      void micRequest.then(
        (stream) => stream.getTracks().forEach((track) => track.stop()),
        () => undefined,
      );
    }
    setAvatarOpen(false);
    setMicRequest(null);
    setAvatarProvider(null);
  }, [micRequest]);

  return (
    <main>
      <header className="site-header">
        <a className="brand-lockup" href="#home" aria-label="Easy Rent Bali beranda">
          <span className="brand-icon"><CarFront size={24} strokeWidth={2.2} aria-hidden="true" /></span>
          <span className="brand-name">easy<span>rent</span><small>BALI</small></span>
        </a>
        <nav className={menuOpen ? "main-nav nav-open" : "main-nav"} aria-label="Navigasi utama">
          <a href="#fleet" onClick={() => setMenuOpen(false)}>Pilihan mobil</a>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>Cara menyewa</a>
          <a href="#pickup" onClick={() => setMenuOpen(false)}>Antar-jemput</a>
        </nav>
        <div className="header-actions">
          <a className="header-phone" href="tel:+623619001223"><Phone size={16} aria-hidden="true" /><span>+62 361 900 1223</span></a>
          <button className="header-booking" onClick={openAssistant} type="button">Tanya asisten <ArrowUpRight size={15} aria-hidden="true" /></button>
        </div>
        <button className="mobile-menu-button" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Tutup menu" : "Buka menu"}>
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </header>

      <section className="hero" id="home" aria-labelledby="hero-title">
        <Image className="hero-image" src="https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=2400&q=90" alt="Mobil melaju di jalur terbuka di Bali" fill priority sizes="100vw" />
        <div className="hero-image-shade" />
        <div className="hero-content">
          <div className="hero-copy">
            <p className="hero-kicker"><span /> RENTAL MOBIL BALI · SEJAK 2012</p>
            <h1 id="hero-title">Pulau ini. <span>Jalanmu.</span></h1>
            <p className="hero-description">Temukan sudut Bali yang paling kamu suka, dengan perjalanan yang dimulai sesuai caramu.</p>
            <div className="hero-actions">
              <button className="hero-primary" type="button" onClick={openAssistant}>
                <Headphones size={19} aria-hidden="true" /> Bicara dengan Asisten Easy Rent
              </button>
              <a className="hero-secondary" href="#fleet">Jelajahi mobil <ArrowDown size={16} aria-hidden="true" /></a>
            </div>
            <div className="hero-proof-row">
              <span><BadgeCheck size={17} aria-hidden="true" /> Unit terawat</span>
              <span><Clock3 size={17} aria-hidden="true" /> Siap 24 jam</span>
              <span><MapPin size={17} aria-hidden="true" /> Antar ke lokasimu</span>
            </div>
          </div>
          <div className="hero-route-note">
            <span className="route-note-dot"><MapPin size={14} aria-hidden="true" /></span>
            <span><small>PERJALANAN HARI INI</small><strong>Bandara · Ubud · Uluwatu</strong></span>
            <span className="route-note-arrow"><ArrowUpRight size={17} aria-hidden="true" /></span>
          </div>
        </div>
        <div className="benchmark-status-bar" aria-label="Status benchmark avatar"><span className="benchmark-count">4/4</span><span><strong>Benchmark 4 kandidat</strong><small>Evaluasi · penerimaan live terpisah</small></span><span className="benchmark-divider" /><span><strong>Runtime lokal</strong><small>{activeProvider ? providerNames[activeProvider] : "Provider belum dipilih"}</small></span><span className="benchmark-divider" /><span><strong>Protoface</strong><small>Avatar kartun · managed embed</small><button className="benchmark-action-button" type="button" onClick={openAssistant}>Coba kandidat 4/4</button></span></div>
        <div className="hero-bottom-line"><span>01 — 04</span><span>Jelajah tanpa terburu-buru</span><span>BALI, INDONESIA</span></div>
      </section>

      <section className="booking-strip" aria-label="Mulai rencana sewa">
        <div className="booking-field"><span className="booking-icon"><MapPin size={18} aria-hidden="true" /></span><span><small>LOKASI PENGAMBILAN</small><strong>Bandara Ngurah Rai <ChevronDown size={15} aria-hidden="true" /></strong></span></div>
        <span className="booking-divider" />
        <div className="booking-field"><span className="booking-icon"><CalendarDays size={18} aria-hidden="true" /></span><span><small>TANGGAL MULAI</small><strong>Pilih tanggal <ChevronDown size={15} aria-hidden="true" /></strong></span></div>
        <span className="booking-divider" />
        <div className="booking-field"><span className="booking-icon"><UsersRound size={18} aria-hidden="true" /></span><span><small>PERJALANAN UNTUK</small><strong>2 orang <ChevronDown size={15} aria-hidden="true" /></strong></span></div>
        <button className="booking-search" type="button" onClick={openAssistant}>Tanya ketersediaan <ArrowRight size={17} aria-hidden="true" /></button>
      </section>

      <section className="fleet-section" id="fleet">
        <div className="section-heading">
          <div><p className="section-kicker">PILIHAN MOBIL</p><h2>Teman perjalanan<br /><span>untuk setiap rencana.</span></h2></div>
          <p className="section-summary">Dari jalan kecil ke pantai tersembunyi, temukan mobil yang pas untuk caramu menikmati Bali.</p>
          <button className="text-link" type="button" onClick={openAssistant}>Lihat semua mobil <ArrowRight size={17} aria-hidden="true" /></button>
        </div>
        <div className="fleet-grid">
          {fleet.map((vehicle, index) => (
            <article className="fleet-card" key={vehicle.name}>
              <div className="fleet-image-wrap"><Image src={vehicle.image} alt={vehicle.alt} fill sizes="(max-width: 570px) 48vw, (max-width: 780px) 47vw, (max-width: 1060px) 24vw, 280px" /><span className="fleet-index">0{index + 1}</span><button className="fleet-ask" type="button" onClick={openAssistant} aria-label={`Tanya tentang ${vehicle.name}`}><ArrowUpRight size={19} aria-hidden="true" /></button></div>
              <div className="fleet-card-body"><p className="fleet-category">{vehicle.category}</p><h3>{vehicle.name}</h3><div className="fleet-card-bottom"><span>{vehicle.detail}</span><strong>{vehicle.price}</strong></div></div>
            </article>
          ))}
        </div>
        <p className="development-notice"><Sparkles size={14} aria-hidden="true" /> Tarif yang tampil adalah placeholder untuk demo development. Konfirmasi harga aktual bersama tim Easy Rent.</p>
      </section>

      <section className="service-band" id="how-it-works">
        <div className="service-intro"><p className="section-kicker">DARI PESAN SAMPAI JALAN</p><h2>Lebih mudah,<br /><span>sejak awal.</span></h2><p>Tanyakan kebutuhanmu kapan saja. Asisten Easy Rent membantu menjelaskan pilihan dan langkah sewa.</p><button type="button" className="service-cta" onClick={openAssistant}>Mulai percakapan <ArrowRight size={17} aria-hidden="true" /></button></div>
        <div className="service-steps">
          <article><span className="step-number">01</span><div><h3>Tentukan perjalanan</h3><p>Pilih mobil, tanggal, durasi, dan lokasi serah terima.</p></div><CarFront size={19} aria-hidden="true" /></article>
          <article><span className="step-number">02</span><div><h3>Konfirmasi bersama tim</h3><p>Pastikan unit tersedia dan sepakati rincian kebutuhanmu.</p></div><Phone size={19} aria-hidden="true" /></article>
          <article><span className="step-number">03</span><div><h3>Verifikasi & serah terima</h3><p>Siapkan dokumen, selesaikan pembayaran, lalu periksa kondisi mobil.</p></div><ShieldCheck size={19} aria-hidden="true" /></article>
        </div>
      </section>

      <section className="pickup-section" id="pickup">
        <div className="pickup-map-art" aria-hidden="true"><span className="map-contour map-contour-one" /><span className="map-contour map-contour-two" /><span className="map-pin-main"><MapPin size={25} aria-hidden="true" /></span><span className="map-label map-label-airport">I Gusti Ngurah Rai</span><span className="map-label map-label-ubud">Ubud</span></div>
        <div className="pickup-copy"><p className="section-kicker">KAMU TENTUKAN TITIKNYA</p><h2>Mulai perjalanan<br />langsung dari <span>pintu kedatangan.</span></h2><p>Atur antar atau jemput di Bandara Ngurah Rai maupun hotel. Beri tahu titik dan waktunya supaya tim bisa mengonfirmasi detail layanan.</p><div className="pickup-features"><span><MapPin size={16} aria-hidden="true" /> Bandara & hotel</span><span><CircleHelp size={16} aria-hidden="true" /> Konfirmasi area</span></div><button className="pickup-link" type="button" onClick={openAssistant}>Tanyakan layanan antar-jemput <ArrowRight size={17} aria-hidden="true" /></button></div>
      </section>

      <section className="closing-band">
        <span className="closing-number">BALI / YOUR WAY</span><p>Rencana perjalanan punya banyak detail.<br /><strong>Mulai dari satu pertanyaan.</strong></p><button type="button" onClick={openAssistant}>Bicara dengan Asisten Easy Rent <ArrowUpRight size={17} aria-hidden="true" /></button>
      </section>

      <footer className="site-footer"><a className="brand-lockup footer-brand" href="#home"><span className="brand-icon"><CarFront size={23} aria-hidden="true" /></span><span className="brand-name">easy<span>rent</span><small>BALI</small></span></a><p>Perjalanan terasa lebih dekat.</p><span>© 2026 Easy Rent Bali</span></footer>

      <button className="floating-assistant" type="button" onClick={openAssistant} aria-label="Buka Asisten Easy Rent">
        <span className="floating-avatar-icon"><Headphones size={21} aria-hidden="true" /></span><span className="floating-text">Tanya asisten</span><span className="floating-pulse" />
      </button>
      {launchError ? <div className="launch-error" role="alert">{launchError}</div> : null}
      {avatarOpen && avatarProvider === "anam" && micRequest ? <EasyRentAvatarWidget initialMicRequest={micRequest} onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "bithuman" ? <EasyRentBitHumanWidget onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "simli" ? <EasyRentSimliWidget onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "beyondpresence" && micRequest ? <EasyRentBeyondPresenceWidget initialMicRequest={micRequest} onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "protoface" ? <EasyRentProtofaceWidget onClose={closeAssistant} /> : null}
    </main>
  );
}
