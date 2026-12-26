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
import { EasyRentSpatialRealWidget } from "@/components/avatar/EasyRentSpatialRealWidget";
import type { LiveKitStatusResponse } from "@/lib/livekit/types";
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
  const [livekitStatus, setLivekitStatus] = useState<LiveKitStatusResponse | null>(null);
  const [livekitOpen, setLivekitOpen] = useState(false);
  const [gestureAudioCtx, setGestureAudioCtx] = useState<AudioContext | null>(null);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/livekit/status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Status LiveKit belum dapat dimuat.");
        const payload = (await response.json()) as LiveKitStatusResponse;
        if (!cancelled) {
          setLivekitStatus(payload);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setLaunchError(
            reason instanceof Error ? reason.message : "Status LiveKit belum dapat dimuat.",
          );
        }
      });
    void fetch("/api/avatar/providers", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const status = (await response.json()) as {
          activeProvider: AvatarProviderId | null;
        };
        if (!cancelled) {
          setActiveProvider(status.activeProvider);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const openAssistant = () => {
    setLaunchError(null);
    setAvatarOpen(false);
    setAvatarProvider(null);
    // Unlock AudioContext inside the first click/tap gesture for Safari iOS & Chrome Android autoplay
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => undefined);
        }
        setGestureAudioCtx(ctx);
      }
    } catch {
      setGestureAudioCtx(null);
    }
    setLivekitOpen(true);
  };
  const closeAssistant = useCallback(() => {
    if (micRequest) {
      void micRequest.then(
        (stream) => stream.getTracks().forEach((track) => track.stop()),
        () => undefined,
      );
    }
    if (gestureAudioCtx && gestureAudioCtx.state !== "closed") {
      void gestureAudioCtx.close().catch(() => undefined);
    }
    setGestureAudioCtx(null);
    setLivekitOpen(false);
    setAvatarOpen(false);
    setMicRequest(null);
    setAvatarProvider(null);
  }, [gestureAudioCtx, micRequest]);

  const activeLiveKitCandidate =
    livekitStatus?.providers.find((item) => item.id === livekitStatus.activeProvider) ?? null;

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
        <div className="benchmark-status-bar" aria-label="Status evaluasi final LiveKit">
          <span className="benchmark-count">{activeLiveKitCandidate?.order ?? "1/4"}</span>
          <span>
            <strong>Evaluasi Final LiveKit</strong>
            <small>Branch feat/livekit-1-spatialreal</small>
          </span>
          <span className="benchmark-divider" />
          <span>
            <strong>{activeLiveKitCandidate?.name ?? "SpatialReal"}</strong>
            <small>
              {livekitStatus
                ? livekitStatus.activeStatus === "READY"
                  ? "READY · LiveKit + On-Device 3D"
                  : "PROVIDER_UNCONFIGURED · cek kredensial"
                : activeProvider
                  ? `Memuat status (${providerNames[activeProvider]})`
                  : "Memuat status LiveKit…"}
            </small>
          </span>
          <span className="benchmark-divider" />
          <span>
            <strong>Sandbox Lokal</strong>
            <small>SpatialReal · uji suara &amp; rekam video</small>
            <button className="benchmark-action-button" type="button" onClick={openAssistant}>
              Buka SpatialReal 1/4
            </button>
          </span>
        </div>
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
      {livekitOpen ? (
        <EasyRentSpatialRealWidget
          initialAudioContext={gestureAudioCtx}
          onClose={closeAssistant}
        />
      ) : null}
      {avatarOpen && avatarProvider === "anam" && micRequest ? <EasyRentAvatarWidget initialMicRequest={micRequest} onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "bithuman" ? <EasyRentBitHumanWidget onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "simli" ? <EasyRentSimliWidget onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "beyondpresence" && micRequest ? <EasyRentBeyondPresenceWidget initialMicRequest={micRequest} onClose={closeAssistant} /> : null}
      {avatarOpen && avatarProvider === "protoface" ? <EasyRentProtofaceWidget onClose={closeAssistant} /> : null}
    </main>
  );
}
